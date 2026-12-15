"""
Smart Nivas - Security Guard Geofence Database Migration Runner
Safely adds geofence configuration columns to societies and creates
guard_live_geofence_status and guard_geofence_events tables.
"""

import os
import sys
from typing import Dict, List, Tuple

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "../..")))

from backend_api.database.mysql_connection_pool_manager import (
    global_database_connection_manager,
)


SOCIETY_GEOFENCE_COLUMNS: List[Tuple[str, str]] = [
    ("geofence_center_latitude", "DECIMAL(10, 7) NULL"),
    ("geofence_center_longitude", "DECIMAL(10, 7) NULL"),
    ("geofence_radius_meters", "INT NOT NULL DEFAULT 100"),
    ("geofence_tracking_enabled", "BOOLEAN NOT NULL DEFAULT FALSE"),
]


def apply_guard_geofence_migration() -> None:
    """
    Applies society geofence columns and guard geofence tables inside an ACID transaction.
    """
    schema_file_path: str = os.path.join(
        os.path.dirname(__file__), "guard_geofence_schema.sql"
    )
    with open(schema_file_path, "r", encoding="utf-8") as schema_file_handle:
        raw_schema_script: str = schema_file_handle.read()

    print("[MIGRATION] Applying Security Guard Geofence Schema...")

    with global_database_connection_manager.database_transaction_scope() as database_cursor:
        database_cursor.execute(
            """
            SELECT COLUMN_NAME
            FROM INFORMATION_SCHEMA.COLUMNS
            WHERE TABLE_SCHEMA = DATABASE()
              AND TABLE_NAME = 'societies'
            """
        )
        existing_columns = {
            column_row["COLUMN_NAME"] for column_row in database_cursor.fetchall()
        }

        for column_name, column_definition in SOCIETY_GEOFENCE_COLUMNS:
            if column_name not in existing_columns:
                alter_sql: str = (
                    f"ALTER TABLE societies ADD COLUMN {column_name} {column_definition}"
                )
                print(f" -> Executing: {alter_sql}")
                database_cursor.execute(alter_sql)
            else:
                print(f" -> Column societies.{column_name} already exists, skipping.")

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

    print("[MIGRATION SUCCESS] Guard geofence schema is ready.")


if __name__ == "__main__":
    apply_guard_geofence_migration()
