"""
Committee & Role-Based Access Control (RBAC) Repository for Smart Nivas
Data Access Layer (Single Responsibility Principle) executing parameterized SQL queries.
"""

from typing import Any, Dict, List, Optional
from pymysql.cursors import DictCursor


class CommitteeRbacRepository:
    """
    Repository for society_roles and society_committee_assignments tables.
    """

    def get_roles_for_society(
        self,
        database_cursor: DictCursor,
        society_id: int,
    ) -> List[Dict[str, Any]]:
        select_roles_query: str = (
            "SELECT role_id, society_id, role_name, role_code, description, "
            "is_admin_role, is_system_default, web_permissions, mobile_permissions, "
            "created_at, updated_at "
            "FROM society_roles "
            "WHERE society_id = %s "
            "ORDER BY is_admin_role DESC, is_system_default DESC, role_name ASC"
        )
        database_cursor.execute(select_roles_query, (society_id,))
        return database_cursor.fetchall()

    def find_role_by_id(
        self,
        database_cursor: DictCursor,
        society_id: int,
        role_id: int,
    ) -> Optional[Dict[str, Any]]:
        select_role_query: str = (
            "SELECT role_id, society_id, role_name, role_code, description, "
            "is_admin_role, is_system_default, web_permissions, mobile_permissions "
            "FROM society_roles "
            "WHERE society_id = %s AND role_id = %s"
        )
        database_cursor.execute(select_role_query, (society_id, role_id))
        return database_cursor.fetchone()

    def find_role_by_code(
        self,
        database_cursor: DictCursor,
        society_id: int,
        role_code: str,
    ) -> Optional[Dict[str, Any]]:
        select_role_query: str = (
            "SELECT role_id, society_id, role_name, role_code "
            "FROM society_roles "
            "WHERE society_id = %s AND role_code = %s"
        )
        database_cursor.execute(select_role_query, (society_id, role_code))
        return database_cursor.fetchone()

    def insert_role(
        self,
        database_cursor: DictCursor,
        society_id: int,
        role_name: str,
        role_code: str,
        description: Optional[str],
        is_admin_role: bool,
        is_system_default: bool,
        web_permissions_json: str,
        mobile_permissions_json: str,
    ) -> int:
        insert_role_query: str = (
            "INSERT INTO society_roles ("
            "society_id, role_name, role_code, description, "
            "is_admin_role, is_system_default, web_permissions, mobile_permissions"
            ") VALUES (%s, %s, %s, %s, %s, %s, %s, %s)"
        )
        database_cursor.execute(
            insert_role_query,
            (
                society_id,
                role_name,
                role_code,
                description,
                is_admin_role,
                is_system_default,
                web_permissions_json,
                mobile_permissions_json,
            ),
        )
        return database_cursor.lastrowid

    def update_role(
        self,
        database_cursor: DictCursor,
        society_id: int,
        role_id: int,
        role_name: str,
        description: Optional[str],
        is_admin_role: bool,
        web_permissions_json: str,
        mobile_permissions_json: str,
    ) -> int:
        update_role_query: str = (
            "UPDATE society_roles "
            "SET role_name = %s, description = %s, is_admin_role = %s, "
            "web_permissions = %s, mobile_permissions = %s "
            "WHERE society_id = %s AND role_id = %s"
        )
        database_cursor.execute(
            update_role_query,
            (
                role_name,
                description,
                is_admin_role,
                web_permissions_json,
                mobile_permissions_json,
                society_id,
                role_id,
            ),
        )
        return database_cursor.rowcount

    def count_active_assignments_for_role(
        self,
        database_cursor: DictCursor,
        society_id: int,
        role_id: int,
    ) -> int:
        count_query: str = (
            "SELECT COUNT(*) AS assignment_count "
            "FROM society_committee_assignments "
            "WHERE society_id = %s AND role_id = %s AND is_active = TRUE"
        )
        database_cursor.execute(count_query, (society_id, role_id))
        count_row: Optional[Dict[str, Any]] = database_cursor.fetchone()
        return int(count_row["assignment_count"]) if count_row else 0

    def delete_role(
        self,
        database_cursor: DictCursor,
        society_id: int,
        role_id: int,
    ) -> int:
        delete_query: str = (
            "DELETE FROM society_roles "
            "WHERE society_id = %s AND role_id = %s AND is_system_default = FALSE"
        )
        database_cursor.execute(delete_query, (society_id, role_id))
        return database_cursor.rowcount

    def get_user_committee_access_profile(
        self,
        database_cursor: DictCursor,
        society_id: int,
        user_id: int,
    ) -> Optional[Dict[str, Any]]:
        select_profile_query: str = (
            "SELECT sca.assignment_id, sca.society_id, sca.user_id, sca.role_id, "
            "sca.portfolio_title, sr.role_name, sr.role_code, sr.is_admin_role, "
            "sr.web_permissions, sr.mobile_permissions "
            "FROM society_committee_assignments sca "
            "JOIN society_roles sr ON sca.role_id = sr.role_id "
            "WHERE sca.society_id = %s AND sca.user_id = %s AND sca.is_active = TRUE"
        )
        database_cursor.execute(select_profile_query, (society_id, user_id))
        return database_cursor.fetchone()

    def has_any_committee_assignment_record(
        self,
        database_cursor: DictCursor,
        society_id: int,
        user_id: int,
    ) -> bool:
        check_query: str = (
            "SELECT 1 FROM society_committee_assignments "
            "WHERE society_id = %s AND user_id = %s LIMIT 1"
        )
        database_cursor.execute(check_query, (society_id, user_id))
        return database_cursor.fetchone() is not None

    def count_active_admin_assignments(
        self,
        database_cursor: DictCursor,
        society_id: int,
    ) -> int:
        count_query: str = (
            "SELECT COUNT(*) AS active_admin_count "
            "FROM society_committee_assignments sca "
            "JOIN society_roles sr ON sca.role_id = sr.role_id "
            "WHERE sca.society_id = %s AND sca.is_active = TRUE AND sr.is_admin_role = TRUE"
        )
        database_cursor.execute(count_query, (society_id,))
        count_row = database_cursor.fetchone()
        return int(count_row["active_admin_count"]) if count_row else 0

    def get_society_members_with_committee_status(
        self,
        database_cursor: DictCursor,
        society_id: int,
    ) -> List[Dict[str, Any]]:
        select_members_query: str = (
            "SELECT u.user_id, u.society_id, u.flat_id, u.full_name, u.phone_number, "
            "u.user_role, u.resident_type, u.approval_status, u.is_active, "
            "f.flat_number, w.wing_name, "
            "sca.assignment_id, sca.portfolio_title, sca.role_id, sca.is_active AS is_committee_active, "
            "sr.role_name, sr.role_code, sr.is_admin_role, sr.web_permissions, sr.mobile_permissions "
            "FROM users u "
            "LEFT JOIN flats f ON u.flat_id = f.flat_id "
            "LEFT JOIN wings w ON f.wing_id = w.wing_id "
            "LEFT JOIN society_committee_assignments sca "
            "  ON u.user_id = sca.user_id AND sca.society_id = u.society_id AND sca.is_active = TRUE "
            "LEFT JOIN society_roles sr ON sca.role_id = sr.role_id "
            "WHERE u.society_id = %s "
            "  AND u.user_role IN ('SOCIETY_ADMIN', 'RESIDENT') "
            "  AND u.is_active = TRUE "
            "  AND u.approval_status = 'APPROVED' "
            "  AND NOT ("
            "    u.user_role = 'RESIDENT' AND EXISTS ("
            "      SELECT 1 FROM users admin_user "
            "      WHERE admin_user.society_id = u.society_id "
            "        AND admin_user.phone_number = u.phone_number "
            "        AND admin_user.user_role = 'SOCIETY_ADMIN' "
            "        AND admin_user.is_active = TRUE"
            "    )"
            "  ) "
            "ORDER BY (sca.assignment_id IS NOT NULL) DESC, w.wing_name ASC, f.flat_number ASC, u.full_name ASC"
        )
        database_cursor.execute(select_members_query, (society_id,))
        return database_cursor.fetchall()

    def find_society_resident_by_id(
        self,
        database_cursor: DictCursor,
        society_id: int,
        user_id: int,
    ) -> Optional[Dict[str, Any]]:
        select_resident_query: str = (
            "SELECT user_id, society_id, flat_id, full_name, phone_number, "
            "user_role, resident_type, approval_status, is_active "
            "FROM users "
            "WHERE society_id = %s AND user_id = %s "
            "  AND user_role IN ('RESIDENT', 'SOCIETY_ADMIN') AND is_active = TRUE"
        )
        database_cursor.execute(select_resident_query, (society_id, user_id))
        return database_cursor.fetchone()

    def upsert_committee_assignment(
        self,
        database_cursor: DictCursor,
        society_id: int,
        user_id: int,
        role_id: int,
        portfolio_title: str,
        assigned_by_user_id: int,
    ) -> int:
        upsert_query: str = (
            "INSERT INTO society_committee_assignments ("
            "society_id, user_id, role_id, portfolio_title, is_active, assigned_by_user_id"
            ") VALUES (%s, %s, %s, %s, TRUE, %s) "
            "ON DUPLICATE KEY UPDATE "
            "role_id = VALUES(role_id), "
            "portfolio_title = VALUES(portfolio_title), "
            "is_active = TRUE, "
            "assigned_by_user_id = VALUES(assigned_by_user_id)"
        )
        database_cursor.execute(
            upsert_query,
            (society_id, user_id, role_id, portfolio_title, assigned_by_user_id),
        )
        return database_cursor.rowcount

    def deactivate_committee_assignment(
        self,
        database_cursor: DictCursor,
        society_id: int,
        user_id: int,
    ) -> int:
        deactivate_query: str = (
            "UPDATE society_committee_assignments "
            "SET is_active = FALSE "
            "WHERE society_id = %s AND user_id = %s AND is_active = TRUE"
        )
        database_cursor.execute(deactivate_query, (society_id, user_id))
        return database_cursor.rowcount
