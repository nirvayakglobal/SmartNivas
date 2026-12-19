"""
Idempotent migration for Email OTP Verification & Member Email Storage:
1. Adds users.email VARCHAR(160) NULL.
2. Adds mobile_otp_verifications.email VARCHAR(160) NULL.
"""

import os
import sys

project_root_directory = os.path.abspath(
    os.path.join(os.path.dirname(__file__), "..", "..")
)
if project_root_directory not in sys.path:
    sys.path.insert(0, project_root_directory)

from backend_api.database.mysql_connection_pool_manager import (
    global_database_connection_manager,
)


def _column_exists(database_cursor, table_name: str, column_name: str) -> bool:
    database_cursor.execute(
        "SELECT COUNT(*) AS col_count FROM INFORMATION_SCHEMA.COLUMNS "
        "WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = %s AND COLUMN_NAME = %s",
        (table_name, column_name),
    )
    row = database_cursor.fetchone()
    return bool(row and int(row["col_count"]) > 0)


def apply_member_email_otp_migration() -> None:
    """Applies email column updates to users and mobile_otp_verifications idempotently."""
    with global_database_connection_manager.database_transaction_scope() as database_cursor:
        if not _column_exists(database_cursor, "users", "email"):
            database_cursor.execute(
                "ALTER TABLE users ADD COLUMN email VARCHAR(160) NULL AFTER phone_number"
            )
            print("[MIGRATION] Added email column to users table.")
        else:
            print("[MIGRATION] users table already has email column.")

        if not _column_exists(database_cursor, "mobile_otp_verifications", "email"):
            database_cursor.execute(
                "ALTER TABLE mobile_otp_verifications "
                "ADD COLUMN email VARCHAR(160) NULL AFTER phone_number"
            )
            print("[MIGRATION] Added email column to mobile_otp_verifications table.")
        else:
            print("[MIGRATION] mobile_otp_verifications table already has email column.")


if __name__ == "__main__":
    apply_member_email_otp_migration()
