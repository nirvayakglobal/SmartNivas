"""
Smart Nivas - Mobile Device FCM Push Tokens Database Migration Runner
Applies fcm_push_tokens_schema.sql to create the device_fcm_tokens table.
"""

import os
import sys

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "../..")))

from backend_api.database.mysql_connection_pool_manager import (
    global_database_connection_manager,
)


def apply_fcm_tokens_migration() -> None:
    """
    Executes DDL statements in fcm_push_tokens_schema.sql inside an ACID transaction.
    """
    schema_file_path: str = os.path.join(
        os.path.dirname(__file__), "fcm_push_tokens_schema.sql"
    )

    with open(schema_file_path, "r", encoding="utf-8") as schema_file_handle:
        raw_schema_script: str = schema_file_handle.read()

    print("[MIGRATION] Applying Mobile Device FCM Push Tokens Schema...")

    with global_database_connection_manager.database_transaction_scope() as database_cursor:
        for raw_statement in raw_schema_script.split(";"):
            clean_statement: str = raw_statement.strip()
            statement_lines = [
                statement_line
                for statement_line in clean_statement.split("\n")
                if statement_line.strip() and not statement_line.strip().startswith("--")
            ]
            executable_statement: str = "\n".join(statement_lines).strip()

            if executable_statement:
                first_line: str = executable_statement.split("\n")[0]
                print(f" -> Executing: {first_line[:80]}...")
                database_cursor.execute(executable_statement)

    print("[MIGRATION SUCCESS] device_fcm_tokens table is ready.")


if __name__ == "__main__":
    apply_fcm_tokens_migration()
