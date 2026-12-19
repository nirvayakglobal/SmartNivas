"""
Database migration script for mobile_otp_verifications table.
Follows Smart Nivas InnoDB ACID standards.
"""

import os
import sys
import pymysql

project_root_directory = os.path.abspath(
    os.path.join(os.path.dirname(__file__), "..", "..")
)
if project_root_directory not in sys.path:
    sys.path.insert(0, project_root_directory)

from backend_api.environment_configuration import global_application_configuration


def create_mobile_otp_verifications_table() -> None:
    """
    Creates the mobile_otp_verifications InnoDB table if it does not already exist.
    """
    database_connection = pymysql.connect(
        host=global_application_configuration.mysql_database_host,
        port=global_application_configuration.mysql_database_port,
        user=global_application_configuration.mysql_database_user,
        password=global_application_configuration.mysql_database_password,
        database=global_application_configuration.mysql_database_name,
        charset="utf8mb4",
        autocommit=True,
    )
    database_cursor = database_connection.cursor()
    create_table_sql = """
    CREATE TABLE IF NOT EXISTS mobile_otp_verifications (
        otp_id INT AUTO_INCREMENT PRIMARY KEY,
        phone_number VARCHAR(20) NOT NULL,
        email VARCHAR(160) NULL,
        otp_code_hash VARCHAR(255) NOT NULL,
        purpose ENUM('MEMBER_REGISTRATION', 'MEMBER_LOGIN', 'PASSWORD_RESET') NOT NULL DEFAULT 'MEMBER_REGISTRATION',
        attempt_count INT NOT NULL DEFAULT 0,
        is_verified BOOLEAN NOT NULL DEFAULT FALSE,
        is_consumed BOOLEAN NOT NULL DEFAULT FALSE,
        verification_token VARCHAR(120) NULL,
        expires_at DATETIME NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_mobile_otp_phone_created (phone_number, created_at),
        INDEX idx_mobile_otp_token (verification_token)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    """
    database_cursor.execute(create_table_sql)
    database_cursor.execute(
        """
        ALTER TABLE mobile_otp_verifications
        MODIFY COLUMN purpose ENUM('MEMBER_REGISTRATION', 'MEMBER_LOGIN', 'PASSWORD_RESET')
        NOT NULL DEFAULT 'MEMBER_REGISTRATION'
        """
    )
    print("Table 'mobile_otp_verifications' created or updated.")
    database_cursor.close()
    database_connection.close()


if __name__ == "__main__":
    create_mobile_otp_verifications_table()
