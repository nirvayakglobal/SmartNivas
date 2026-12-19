"""
Smart Nivas - Society Advertisements & Revenue Tracking Migration Runner
Applies society_ads_schema.sql to MySQL InnoDB.
"""

import os
import sys

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "../..")))

from backend_api.database.mysql_connection_pool_manager import (
    global_database_connection_manager,
)


def apply_society_ads_migration() -> None:
    schema_file_path: str = os.path.join(
        os.path.dirname(__file__), "society_ads_schema.sql"
    )

    with open(schema_file_path, "r", encoding="utf-8") as schema_file_handle:
        raw_schema_script: str = schema_file_handle.read()

    print("[MIGRATION] Applying Society Advertisements Schema...")

    with global_database_connection_manager.database_transaction_scope() as database_cursor:
        for raw_statement in raw_schema_script.split(";"):
            clean_statement: str = raw_statement.strip()
            statement_lines = [
                line_text
                for line_text in clean_statement.split("\n")
                if not line_text.strip().startswith("--")
            ]
            executable_statement: str = "\n".join(statement_lines).strip()
            if executable_statement:
                database_cursor.execute(executable_statement)
                if "CREATE TABLE" in executable_statement.upper():
                    table_header: str = executable_statement.split("(")[0].strip()
                    print(f" -> Executed: {table_header}")

        database_cursor.execute(
            """
            SELECT COLUMN_NAME
            FROM INFORMATION_SCHEMA.COLUMNS
            WHERE TABLE_SCHEMA = DATABASE()
              AND TABLE_NAME = 'society_advertisements'
              AND COLUMN_NAME = 'received_amount_inr'
            """
        )
        if not database_cursor.fetchone():
            database_cursor.execute(
                """
                ALTER TABLE society_advertisements
                ADD COLUMN received_amount_inr DECIMAL(12,2) NOT NULL DEFAULT 0.00
                AFTER earning_amount_inr
                """
            )
            database_cursor.execute(
                """
                UPDATE society_advertisements
                SET received_amount_inr = earning_amount_inr
                WHERE payment_status = 'RECEIVED' AND received_amount_inr = 0.00
                """
            )
            print(" -> Added column: received_amount_inr")

    print("[MIGRATION] Society Advertisements Schema applied successfully.")


if __name__ == "__main__":
    apply_society_ads_migration()
