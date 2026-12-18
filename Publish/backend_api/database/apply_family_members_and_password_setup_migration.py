"""
Idempotent migration for Flat Family Members, Alert Preferences, and Password Setup:
1. Allows users.phone_number to be NULL for family members without a mobile number.
2. Adds relationship_type, stays_regularly, receive_security_alerts, is_password_set, and added_by_user_id to users.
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


def apply_family_members_and_password_setup_migration() -> None:
    """Applies schema updates to the users table idempotently."""
    with global_database_connection_manager.database_transaction_scope() as database_cursor:
        database_cursor.execute(
            "SELECT COLUMN_NAME, IS_NULLABLE FROM INFORMATION_SCHEMA.COLUMNS "
            "WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'users'"
        )
        column_metadata_rows = database_cursor.fetchall()
        existing_columns = {
            column_row["COLUMN_NAME"]: column_row["IS_NULLABLE"]
            for column_row in column_metadata_rows
        }

        alter_statements = []
        if existing_columns.get("phone_number") == "NO":
            alter_statements.append(
                "MODIFY COLUMN phone_number VARCHAR(20) NULL"
            )
        if "is_password_set" not in existing_columns:
            alter_statements.append(
                "ADD COLUMN is_password_set BOOLEAN NOT NULL DEFAULT TRUE AFTER password_hash"
            )
        if "relationship_type" not in existing_columns:
            alter_statements.append(
                "ADD COLUMN relationship_type VARCHAR(40) NULL AFTER resident_type"
            )
        if "stays_regularly" not in existing_columns:
            alter_statements.append(
                "ADD COLUMN stays_regularly BOOLEAN NOT NULL DEFAULT TRUE AFTER relationship_type"
            )
        if "receive_security_alerts" not in existing_columns:
            alter_statements.append(
                "ADD COLUMN receive_security_alerts BOOLEAN NOT NULL DEFAULT TRUE AFTER stays_regularly"
            )
        if "added_by_user_id" not in existing_columns:
            alter_statements.append(
                "ADD COLUMN added_by_user_id INT NULL AFTER approval_status"
            )

        if alter_statements:
            alter_query = f"ALTER TABLE users {', '.join(alter_statements)}"
            database_cursor.execute(alter_query)
            print(f"[MIGRATION] Altered users table: {', '.join(alter_statements)}")
        else:
            print("[MIGRATION] users table already has family member and password setup columns.")

        database_cursor.execute(
            "UPDATE users SET phone_number = NULL WHERE phone_number = ''"
        )

        database_cursor.execute(
            "ALTER TABLE mobile_otp_verifications "
            "MODIFY COLUMN purpose ENUM('MEMBER_REGISTRATION', 'MEMBER_LOGIN', 'PASSWORD_RESET') "
            "NOT NULL DEFAULT 'MEMBER_REGISTRATION'"
        )
        print("[MIGRATION] Updated mobile_otp_verifications.purpose ENUM with PASSWORD_RESET.")


if __name__ == "__main__":
    apply_family_members_and_password_setup_migration()
