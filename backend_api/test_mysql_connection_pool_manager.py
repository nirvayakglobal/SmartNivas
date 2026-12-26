"""
Unit tests for MySQLConnectionPoolManager connection pooling behavior.
Uses mocked pymysql.connect so tests run offline without touching MySQL.
"""

from types import SimpleNamespace
from unittest.mock import MagicMock, patch
import pytest

from backend_api.database.mysql_connection_pool_manager import (
    MySQLConnectionPoolManager,
)


def _make_mock_config(pool_size: int = 2) -> SimpleNamespace:
    return SimpleNamespace(
        mysql_database_host="127.0.0.1",
        mysql_database_port=3306,
        mysql_database_user="test_user",
        mysql_database_password="test_password",
        mysql_database_name="test_db",
        mysql_connection_pool_size=pool_size,
    )


def _make_fake_connection(alive: bool = True) -> MagicMock:
    conn = MagicMock()
    conn.open = True
    cursor = MagicMock()
    conn.cursor.return_value = cursor
    if not alive:
        conn.ping.side_effect = RuntimeError("Lost connection to MySQL server")
    return conn


def test_reuses_pooled_connection_across_requests():
    fake_conn = _make_fake_connection()
    with patch(
        "backend_api.database.mysql_connection_pool_manager.pymysql.connect",
        return_value=fake_conn,
    ) as mock_connect:
        manager = MySQLConnectionPoolManager(_make_mock_config(pool_size=2))

        for _ in range(10):
            with manager.database_read_scope() as cur:
                cur.execute("SELECT 1")

        for _ in range(10):
            with manager.database_transaction_scope() as cur:
                cur.execute("UPDATE t SET a = 1")

        assert mock_connect.call_count == 1
        assert fake_conn.close.call_count == 0
        assert fake_conn.begin.call_count == 10
        assert fake_conn.commit.call_count == 10
        # 10 read scopes + 10 transaction scopes each roll back on release
        assert fake_conn.rollback.call_count == 20

        manager.close_all_connections()
        assert fake_conn.close.call_count == 1


def test_discards_stale_connection_and_opens_replacement():
    stale_conn = _make_fake_connection(alive=True)
    fresh_conn = _make_fake_connection(alive=True)

    with patch(
        "backend_api.database.mysql_connection_pool_manager.pymysql.connect",
        side_effect=[stale_conn, fresh_conn],
    ) as mock_connect:
        manager = MySQLConnectionPoolManager(_make_mock_config(pool_size=2))

        with manager.database_read_scope():
            pass

        # Simulate server closing the idle connection between requests
        stale_conn.ping.side_effect = RuntimeError("MySQL server has gone away")

        with manager.database_read_scope() as cur:
            cur.execute("SELECT 1")

        assert mock_connect.call_count == 2
        stale_conn.close.assert_called_once()
        fresh_conn.cursor.assert_called_once()
        manager.close_all_connections()


def test_closes_excess_connections_beyond_pool_size():
    conns = [_make_fake_connection(), _make_fake_connection(), _make_fake_connection()]
    with patch(
        "backend_api.database.mysql_connection_pool_manager.pymysql.connect",
        side_effect=conns,
    ):
        manager = MySQLConnectionPoolManager(_make_mock_config(pool_size=2))

        c1 = manager.create_database_connection()
        c2 = manager.create_database_connection()
        c3 = manager.create_database_connection()

        c1.close()
        c2.close()
        # Idempotent double-close should not double-return c2
        c2.close()
        # Third connection exceeds max_pool_size=2, so it must be closed on release
        c3.close()

        assert conns[0].close.call_count == 0
        assert conns[1].close.call_count == 0
        assert conns[2].close.call_count == 1

        manager.close_all_connections()
        assert conns[0].close.call_count == 1
        assert conns[1].close.call_count == 1


def test_transaction_scope_rolls_back_on_exception_and_returns_connection():
    fake_conn = _make_fake_connection()
    with patch(
        "backend_api.database.mysql_connection_pool_manager.pymysql.connect",
        return_value=fake_conn,
    ) as mock_connect:
        manager = MySQLConnectionPoolManager(_make_mock_config(pool_size=2))

        with pytest.raises(ValueError, match="boom"):
            with manager.database_transaction_scope():
                raise ValueError("boom")

        assert fake_conn.commit.call_count == 0
        assert fake_conn.rollback.call_count >= 1
        assert fake_conn.close.call_count == 0

        # Connection is still reusable
        with manager.database_read_scope():
            pass
        assert mock_connect.call_count == 1
        manager.close_all_connections()
