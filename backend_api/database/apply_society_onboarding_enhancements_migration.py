"""
Idempotent migration for Society Onboarding Enhancements:
1. Adds area_name, pin_code, rwa_contact_wing_name, rwa_contact_flat_number to societies.
2. Creates society_onboarding_documents table for signed contracts and onboarding documents.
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


def apply_society_onboarding_enhancements_migration() -> None:
    with global_database_connection_manager.database_transaction_scope() as database_cursor:
        database_cursor.execute(
            "SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS "
            "WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'societies'"
        )
        existing_columns = {
            column_row["COLUMN_NAME"] for column_row in database_cursor.fetchall()
        }

        alter_statements = []
        if "area_name" not in existing_columns:
            alter_statements.append(
                "ADD COLUMN area_name VARCHAR(120) NULL AFTER billing_address"
            )
        if "pin_code" not in existing_columns:
            alter_statements.append(
                "ADD COLUMN pin_code VARCHAR(12) NULL AFTER area_name"
            )
        if "rwa_contact_wing_name" not in existing_columns:
            alter_statements.append(
                "ADD COLUMN rwa_contact_wing_name VARCHAR(50) NULL AFTER rwa_contact_email_address"
            )
        if "rwa_contact_flat_number" not in existing_columns:
            alter_statements.append(
                "ADD COLUMN rwa_contact_flat_number VARCHAR(120) NULL AFTER rwa_contact_wing_name"
            )

        if alter_statements:
            alter_query = f"ALTER TABLE societies {', '.join(alter_statements)}"
            database_cursor.execute(alter_query)
            print(f"[MIGRATION] Altered societies table: {', '.join(alter_statements)}")
        else:
            print("[MIGRATION] societies table already has onboarding enhancement columns.")

        create_documents_table_sql = """
        CREATE TABLE IF NOT EXISTS society_onboarding_documents (
            document_id INT AUTO_INCREMENT PRIMARY KEY,
            society_id INT NOT NULL,
            document_type ENUM(
                'SIGNED_CONTRACT',
                'REGISTRATION_CERTIFICATE',
                'PAN_CARD',
                'GST_CERTIFICATE',
                'AUTHORIZATION_LETTER',
                'OTHER'
            ) NOT NULL DEFAULT 'SIGNED_CONTRACT',
            document_title VARCHAR(150) NOT NULL,
            file_name VARCHAR(255) NOT NULL,
            file_path_or_url LONGTEXT NOT NULL,
            file_size_bytes INT NULL,
            uploaded_by_user_id INT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            INDEX idx_society_onboarding_docs (society_id),
            CONSTRAINT fk_onboarding_doc_society FOREIGN KEY (society_id) REFERENCES societies(society_id) ON DELETE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
        """
        database_cursor.execute(create_documents_table_sql)
        print("[MIGRATION] Table 'society_onboarding_documents' verified/created successfully.")


if __name__ == "__main__":
    apply_society_onboarding_enhancements_migration()
