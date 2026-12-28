"""
Database Reset & CRM Super Admin Provisioning Utility for Smart Nivas.
Supports:
  1. Clean-slate reset (preserves subscription_plans and SUPER_ADMIN users)
  2. Full wipe (truncates all tables including subscription_plans and users)
  3. Creating/updating a CRM SUPER_ADMIN user with a securely hashed password
     (never stores or accepts plaintext passwords in files or CLI flags).
"""

import argparse
import os
import sys
from werkzeug.security import generate_password_hash

if "MYSQL_DATABASE_PASSWORD" not in os.environ:
    os.environ["MYSQL_DATABASE_PASSWORD"] = input("MySQL Password: ")

from backend_api.database.mysql_connection_pool_manager import (
    global_database_connection_manager,
)


def reset_database(mode: str) -> None:
    """Truncates database tables according to the selected mode ('clean' or 'full')."""
    if mode not in ("clean", "full"):
        raise ValueError(f"Unsupported reset mode: {mode}")

    preserved_tables = {"subscription_plans", "users"} if mode == "clean" else set()

    print(f"\nStarting database reset (mode={mode})...")
    with global_database_connection_manager.database_transaction_scope() as cursor:
        cursor.execute(
            "SELECT TABLE_NAME FROM INFORMATION_SCHEMA.TABLES "
            "WHERE TABLE_SCHEMA = DATABASE() AND TABLE_TYPE = 'BASE TABLE' "
            "ORDER BY TABLE_NAME"
        )
        all_tables = [row["TABLE_NAME"] for row in cursor.fetchall()]

        cursor.execute("SET FOREIGN_KEY_CHECKS = 0;")
        try:
            for table_name in all_tables:
                if table_name in preserved_tables:
                    continue
                cursor.execute(f"TRUNCATE TABLE `{table_name}`;")
                print(f" -> Truncated `{table_name}`")

            if mode == "clean":
                cursor.execute(
                    "DELETE FROM `users` WHERE `user_role` != 'SUPER_ADMIN';"
                )
                print(" -> Removed all non-SUPER_ADMIN users")
                cursor.execute("ALTER TABLE `users` AUTO_INCREMENT = 2;")
        finally:
            cursor.execute("SET FOREIGN_KEY_CHECKS = 1;")

    print("Database reset completed successfully.")


def create_crm_super_admin() -> None:
    """Interactively creates or updates a CRM SUPER_ADMIN user with a hashed password."""
    print("\n--- Create CRM Super Admin User ---")
    full_name = input("Full Name [Niravayak Global Super Administrator]: ").strip()
    if not full_name:
        full_name = "Niravayak Global Super Administrator"

    phone_number = ""
    while not phone_number:
        phone_number = input("Phone Number / Username (e.g. 9999999999): ").strip()

    while True:
        password = input("Password: ")
        if len(password) < 8:
            print("Password must be at least 8 characters. Please try again.")
            continue
        confirm = input("Confirm Password: ")
        if password != confirm:
            print("Passwords do not match. Please try again.")
            continue
        break

    password_hash = generate_password_hash(password, method="scrypt")
    del password, confirm

    with global_database_connection_manager.database_transaction_scope() as cursor:
        cursor.execute(
            "SELECT user_id FROM users "
            "WHERE phone_number = %s AND user_role = 'SUPER_ADMIN' LIMIT 1",
            (phone_number,),
        )
        existing = cursor.fetchone()

        if existing:
            cursor.execute(
                "UPDATE users "
                "SET full_name = %s, password_hash = %s, is_password_set = TRUE, "
                "approval_status = 'APPROVED', is_bootstrap_pending = FALSE, is_active = TRUE "
                "WHERE user_id = %s",
                (full_name, password_hash, existing["user_id"]),
            )
            print(
                f" -> Updated existing SUPER_ADMIN (user_id={existing['user_id']}, phone={phone_number}) with hashed password."
            )
        else:
            cursor.execute(
                "INSERT INTO users ("
                "society_id, flat_id, full_name, phone_number, password_hash, "
                "is_password_set, user_role, resident_type, approval_status, "
                "bootstrap_activation_token, is_bootstrap_pending, is_active"
                ") VALUES (NULL, NULL, %s, %s, %s, TRUE, 'SUPER_ADMIN', NULL, 'APPROVED', NULL, FALSE, TRUE)",
                (full_name, phone_number, password_hash),
            )
            print(
                f" -> Created SUPER_ADMIN (user_id={cursor.lastrowid}, phone={phone_number}) with hashed password."
            )


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Smart Nivas DB reset and CRM Super Admin setup."
    )
    parser.add_argument(
        "--mode",
        choices=["clean", "full", "none"],
        default="none",
        help="Reset mode: 'clean', 'full', or 'none' (skip reset).",
    )
    parser.add_argument(
        "--create-crm-admin",
        action="store_true",
        help="Interactively create/update a CRM SUPER_ADMIN user (hashed password).",
    )
    args = parser.parse_args()

    if args.mode == "none" and not args.create_crm_admin:
        parser.print_help()
        return 1

    if args.mode in ("clean", "full"):
        reset_database(args.mode)

    if args.create_crm_admin:
        create_crm_super_admin()

    return 0


if __name__ == "__main__":
    sys.exit(main())
