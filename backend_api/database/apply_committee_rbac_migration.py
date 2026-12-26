"""
Smart Nivas - Committee Portfolios & RBAC Database Migration Runner
Applies committee_rbac_schema.sql to MySQL and seeds standard society roles
(Admin, Visitor Manager, Finance & Billing, Helpdesk & Operations) for each society.
"""

import json
import os
import sys
from typing import Any, Dict, List, Tuple

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "../..")))

from backend_api.database.mysql_connection_pool_manager import (
    global_database_connection_manager,
)


ALL_WEB_PERMISSION_KEYS: List[str] = [
    "dashboard",
    "residents",
    "gates",
    "visitor_logs",
    "billing",
    "accounts_payable",
    "reports",
    "helpdesk",
    "staff",
    "notices",
    "advertisements",
    "committee_roles",
]

ALL_MOBILE_PERMISSION_KEYS: List[str] = [
    "society_overview",
    "society_visitors",
    "society_notices",
    "helpdesk_manage",
    "maintenance_approvals",
]

DEFAULT_SOCIETY_ROLES: List[Tuple[str, str, str, bool, bool, List[str], List[str]]] = [
    (
        "Admin",
        "ADMIN",
        "Full administrative access across all Society Admin portal modules and mobile committee features.",
        True,
        True,
        ALL_WEB_PERMISSION_KEYS,
        ALL_MOBILE_PERMISSION_KEYS,
    ),
    (
        "Visitor Manager",
        "VISITOR_MANAGER",
        "Restricted access to Visitor Entry Register on web portal and Society Visitor Log on mobile app.",
        False,
        True,
        ["visitor_logs"],
        ["society_visitors"],
    ),
    (
        "Finance & Billing",
        "FINANCE_TREASURER",
        "Access to Maintenance & Income, Expense & Accounting, and Financial Reports.",
        False,
        True,
        ["dashboard", "billing", "accounts_payable", "reports"],
        ["society_overview", "maintenance_approvals"],
    ),
    (
        "Helpdesk & Operations",
        "HELPDESK_OPERATIONS",
        "Access to Helpdesk & Complaints, Daily Staff & Helpers, and Digital Notice Board.",
        False,
        True,
        ["dashboard", "helpdesk", "staff", "notices"],
        ["society_overview", "society_notices", "helpdesk_manage"],
    ),
]


def seed_default_roles_for_society(database_cursor: Any, society_id: int) -> None:
    """
    Idempotently seeds default RBAC roles for a single society.
    """
    for (
        role_name,
        role_code,
        description,
        is_admin_role,
        is_system_default,
        web_permissions,
        mobile_permissions,
    ) in DEFAULT_SOCIETY_ROLES:
        database_cursor.execute(
            """
            SELECT role_id FROM society_roles
            WHERE society_id = %s AND role_code = %s
            """,
            (society_id, role_code),
        )
        existing_role: Dict[str, Any] = database_cursor.fetchone()
        if not existing_role:
            database_cursor.execute(
                """
                INSERT INTO society_roles (
                    society_id, role_name, role_code, description,
                    is_admin_role, is_system_default, web_permissions, mobile_permissions
                ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s)
                """,
                (
                    society_id,
                    role_name,
                    role_code,
                    description,
                    is_admin_role,
                    is_system_default,
                    json.dumps(web_permissions),
                    json.dumps(mobile_permissions),
                ),
            )


def apply_committee_rbac_migration() -> None:
    schema_file_path: str = os.path.join(
        os.path.dirname(__file__), "committee_rbac_schema.sql"
    )
    with open(schema_file_path, "r", encoding="utf-8") as schema_file_handle:
        raw_schema_script: str = schema_file_handle.read()

    print("[MIGRATION] Applying Committee & RBAC Schema...")

    with global_database_connection_manager.database_transaction_scope() as database_cursor:
        for raw_statement in raw_schema_script.split(";"):
            clean_statement: str = raw_statement.strip()
            statement_lines: List[str] = [
                statement_line
                for statement_line in clean_statement.split("\n")
                if not statement_line.strip().startswith("--")
            ]
            executable_statement: str = "\n".join(statement_lines).strip()
            if executable_statement:
                database_cursor.execute(executable_statement)
                if "CREATE TABLE" in executable_statement.upper():
                    table_header: str = executable_statement.split("(")[0].strip()
                    print(f" -> Executed: {table_header}")

        database_cursor.execute("SELECT society_id, society_legal_name FROM societies")
        existing_societies: List[Dict[str, Any]] = database_cursor.fetchall()
        for society_record in existing_societies:
            seed_default_roles_for_society(
                database_cursor=database_cursor,
                society_id=society_record["society_id"],
            )
            print(
                f" -> Seeded default roles for society #{society_record['society_id']} ({society_record['society_legal_name']})"
            )

    print("[MIGRATION] Committee & RBAC Schema migration completed successfully.")


if __name__ == "__main__":
    apply_committee_rbac_migration()
