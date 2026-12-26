"""
MySQL Connection Pool & ACID Transaction Manager for Smart Nivas
Implements robust connection handling and database_transaction_scope()
with explicit begin(), commit(), and rollback() semantics.
Follows SOLID principles and strict variable naming standards.
"""

from contextlib import contextmanager
import queue
from typing import Generator, Any
import weakref
import pymysql
from pymysql.cursors import DictCursor

from backend_api.environment_configuration import (
    global_application_configuration,
    ApplicationEnvironmentConfiguration,
)


def _close_connection_quietly(connection: Any) -> None:
    """Closes a raw PyMySQL connection without raising if already closed."""
    if connection is None:
        return
    try:
        connection.close()
    except Exception:
        pass


def _drain_idle_connection_pool(
    idle_connections: "queue.LifoQueue[pymysql.Connection]",
) -> None:
    """Drains and closes all idle connections remaining in the pool."""
    while True:
        try:
            idle_connection = idle_connections.get_nowait()
        except queue.Empty:
            break
        _close_connection_quietly(idle_connection)


class _PooledMySQLConnectionProxy:
    """
    Lightweight proxy around a pooled pymysql.Connection.
    Calling close() rolls back any uncommitted state and returns the connection
    to the pool instead of tearing down the underlying TCP/MySQL session.
    """

    def __init__(
        self,
        raw_connection: pymysql.Connection,
        pool_manager: "MySQLConnectionPoolManager",
    ) -> None:
        self._raw_connection: pymysql.Connection = raw_connection
        self._pool_manager: MySQLConnectionPoolManager = pool_manager
        self._released: bool = False

    def close(self) -> None:
        if self._released:
            return
        self._released = True
        self._pool_manager._release_connection(self._raw_connection)

    def __enter__(self) -> "_PooledMySQLConnectionProxy":
        return self

    def __exit__(self, exc_type: Any, exc_val: Any, exc_tb: Any) -> None:
        self.close()

    def __getattr__(self, attribute_name: str) -> Any:
        return getattr(self._raw_connection, attribute_name)


class MySQLConnectionPoolManager:
    """
    Manages pooled connections and transactional scopes for MySQL InnoDB database operations.
    Reuses persistent PyMySQL connections across requests to avoid exhausting
    server-side max_connections_per_hour limits.
    """

    def __init__(
        self,
        application_configuration: ApplicationEnvironmentConfiguration = global_application_configuration,
    ) -> None:
        self._application_configuration: ApplicationEnvironmentConfiguration = (
            application_configuration
        )
        configured_pool_size: int = int(
            getattr(application_configuration, "mysql_connection_pool_size", 10) or 10
        )
        self._max_pool_size: int = max(1, configured_pool_size)
        self._idle_connections: queue.LifoQueue[pymysql.Connection] = (
            queue.LifoQueue(maxsize=self._max_pool_size)
        )
        self._finalizer = weakref.finalize(
            self, _drain_idle_connection_pool, self._idle_connections
        )

    def _open_raw_connection(self) -> pymysql.Connection:
        """Opens a brand-new raw PyMySQL connection configured with DictCursor."""
        return pymysql.connect(
            host=self._application_configuration.mysql_database_host,
            port=self._application_configuration.mysql_database_port,
            user=self._application_configuration.mysql_database_user,
            password=self._application_configuration.mysql_database_password,
            database=self._application_configuration.mysql_database_name,
            charset="utf8mb4",
            cursorclass=DictCursor,
            autocommit=False,
            connect_timeout=10,
        )

    @staticmethod
    def _is_connection_alive(connection: pymysql.Connection) -> bool:
        """Verifies that a pooled connection is still open and responsive."""
        if not getattr(connection, "open", False):
            return False
        try:
            connection.ping(reconnect=False)
            return True
        except Exception:
            return False

    def _acquire_connection(self) -> pymysql.Connection:
        """Checks out a healthy connection from the pool, or opens a new one if empty."""
        while True:
            try:
                candidate_connection = self._idle_connections.get_nowait()
            except queue.Empty:
                return self._open_raw_connection()

            if self._is_connection_alive(candidate_connection):
                return candidate_connection

            _close_connection_quietly(candidate_connection)

    def _release_connection(self, connection: pymysql.Connection) -> None:
        """
        Resets any uncommitted transaction/snapshot state and returns the connection
        to the pool, or closes it if broken or the pool is already full.
        """
        if connection is None or not getattr(connection, "open", False):
            return

        try:
            # Ends any implicit REPEATABLE READ snapshot from read-only queries
            connection.rollback()
        except Exception:
            _close_connection_quietly(connection)
            return

        try:
            self._idle_connections.put_nowait(connection)
        except queue.Full:
            _close_connection_quietly(connection)

    def close_all_connections(self) -> None:
        """Closes all idle connections currently held in the pool."""
        _drain_idle_connection_pool(self._idle_connections)

    def create_database_connection(self) -> _PooledMySQLConnectionProxy:
        """
        Acquires a pooled MySQL connection wrapped in a proxy whose close()
        returns the connection to the pool for reuse.
        """
        pooled_raw_connection: pymysql.Connection = self._acquire_connection()
        return _PooledMySQLConnectionProxy(pooled_raw_connection, self)

    @contextmanager
    def database_transaction_scope(
        self,
    ) -> Generator[DictCursor, None, None]:
        """
        ACID Transaction Context Manager.
        Explicitly begins transaction, provides DictCursor to caller,
        commits on clean exit, and performs complete rollback on any exception.
        """
        active_database_connection = self.create_database_connection()
        active_database_cursor: DictCursor = active_database_connection.cursor()
        try:
            active_database_connection.begin()
            yield active_database_cursor
            active_database_connection.commit()
        except Exception as transaction_runtime_exception:
            try:
                active_database_connection.rollback()
            except Exception:
                pass
            raise transaction_runtime_exception
        finally:
            try:
                active_database_cursor.close()
            except Exception:
                pass
            active_database_connection.close()

    @contextmanager
    def database_read_scope(
        self,
    ) -> Generator[DictCursor, None, None]:
        """
        Read-only query context manager for non-transactional or read-only queries.
        Automatically closes cursor and returns connection to the pool.
        """
        active_database_connection = self.create_database_connection()
        active_database_cursor: DictCursor = active_database_connection.cursor()
        try:
            yield active_database_cursor
        finally:
            try:
                active_database_cursor.close()
            except Exception:
                pass
            active_database_connection.close()


# Global singleton connection pool manager instance
global_database_connection_manager = MySQLConnectionPoolManager()


def database_transaction_scope() -> Generator[DictCursor, None, None]:
    """
    Convenience wrapper providing global transactional cursor context.
    Usage:
        with database_transaction_scope() as database_cursor:
            database_cursor.execute(...)
    """
    return global_database_connection_manager.database_transaction_scope()


def database_read_scope() -> Generator[DictCursor, None, None]:
    """
    Convenience wrapper providing global read-only cursor context.
    """
    return global_database_connection_manager.database_read_scope()
