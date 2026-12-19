"""
Committee & Role-Based Access Control (RBAC) Service for Smart Nivas
Business Logic Layer orchestrating committee portfolios, society roles,
and web/mobile permission resolution inside ACID transactions.
"""

import json
import re
from typing import Any, Dict, List, Optional, Tuple

from backend_api.database.apply_committee_rbac_migration import (
    ALL_MOBILE_PERMISSION_KEYS,
    ALL_WEB_PERMISSION_KEYS,
    seed_default_roles_for_society,
)
from backend_api.database.mysql_connection_pool_manager import (
    MySQLConnectionPoolManager,
    global_database_connection_manager,
)
from backend_api.repositories.committee_rbac_repository import (
    CommitteeRbacRepository,
)


WEB_PERMISSION_CATALOG: List[Dict[str, str]] = [
    {
        "key": "dashboard",
        "label": "Dashboard Overview",
        "description": "Society overview metrics and KPI telemetry",
    },
    {
        "key": "residents",
        "label": "Wings, Flats & Residents",
        "description": "Flat directory, resident profiles, CSV import, approvals",
    },
    {
        "key": "gates",
        "label": "Gates & Guards Setup",
        "description": "Manage society gates and security guard accounts",
    },
    {
        "key": "visitor_logs",
        "label": "Visitor Entry Register",
        "description": "View society-wide gate visitor entries and exits",
    },
    {
        "key": "billing",
        "label": "Maintenance & Income",
        "description": "Society maintenance billing, invoices, and collections",
    },
    {
        "key": "accounts_payable",
        "label": "Expense & Accounting",
        "description": "Vendors, expense vouchers, and AMC tracking",
    },
    {
        "key": "reports",
        "label": "Financial Reports",
        "description": "Income, expense, and balance summary reports",
    },
    {
        "key": "helpdesk",
        "label": "Helpdesk & Complaints",
        "description": "Manage resident tickets, SLAs, and assignments",
    },
    {
        "key": "staff",
        "label": "Daily Staff & Helpers",
        "description": "Domestic help, staff attendance, and gate passes",
    },
    {
        "key": "notices",
        "label": "Digital Notice Board",
        "description": "Publish and manage official society circulars",
    },
    {
        "key": "advertisements",
        "label": "Advertisements & Revenue",
        "description": "Manage society sponsor ads and track ad earnings",
    },
    {
        "key": "committee_roles",
        "label": "Committee & Role Access",
        "description": "Manage committee portfolios, roles, and user permissions",
    },
]

MOBILE_PERMISSION_CATALOG: List[Dict[str, str]] = [
    {
        "key": "society_overview",
        "label": "Committee Overview",
        "description": "View society-wide summary stats on the mobile app",
    },
    {
        "key": "society_visitors",
        "label": "Society Visitor Log",
        "description": "View all society gate visitor logs on the mobile app",
    },
    {
        "key": "society_notices",
        "label": "Society Notice Board",
        "description": "View and publish society notices from the mobile app",
    },
    {
        "key": "helpdesk_manage",
        "label": "Helpdesk Summary",
        "description": "View society-wide helpdesk tickets on the mobile app",
    },
    {
        "key": "maintenance_approvals",
        "label": "Maintenance Payment Approvals",
        "description": "Review, approve, or reject resident maintenance payment proofs from the mobile app",
    },
]

STANDARD_PORTFOLIO_SUGGESTIONS: List[str] = [
    "President",
    "Vice President",
    "Secretary",
    "Joint Secretary",
    "Treasurer",
    "Joint Treasurer",
    "Security Convener",
    "Maintenance Convener",
    "Committee Member",
]


def parse_permission_list(raw_permission_value: Any) -> List[str]:
    """
    Safely parses a JSON column (which MySQL may return as str or list) into a list of strings.
    """
    if raw_permission_value is None:
        return []
    if isinstance(raw_permission_value, list):
        return [str(permission_item) for permission_item in raw_permission_value]
    if isinstance(raw_permission_value, str):
        try:
            decoded_value = json.loads(raw_permission_value)
            if isinstance(decoded_value, list):
                return [str(permission_item) for permission_item in decoded_value]
        except (ValueError, TypeError):
            return []
    return []


class CommitteeRbacService:
    """
    Service responsible for committee portfolio assignments, society roles,
    and resolving effective web/mobile permissions for any user.
    """

    def __init__(
        self,
        committee_rbac_repository: Optional[CommitteeRbacRepository] = None,
        database_connection_manager: MySQLConnectionPoolManager = global_database_connection_manager,
    ) -> None:
        self._committee_rbac_repository: CommitteeRbacRepository = (
            committee_rbac_repository or CommitteeRbacRepository()
        )
        self._database_connection_manager: MySQLConnectionPoolManager = (
            database_connection_manager
        )

    def resolve_user_access_profile_with_cursor(
        self,
        database_cursor: Any,
        user_id: int,
        society_id: Optional[int],
        user_role: str,
    ) -> Dict[str, Any]:
        """
        Resolves the effective committee & permission profile for a user using an existing cursor.
        """
        if user_role in ("SOCIETY_ADMIN", "RESIDENT") and society_id is not None:
            assignment_record = (
                self._committee_rbac_repository.get_user_committee_access_profile(
                    database_cursor=database_cursor,
                    society_id=society_id,
                    user_id=user_id,
                )
            )
            if assignment_record:
                is_admin_role: bool = bool(assignment_record.get("is_admin_role", False))
                web_permissions: List[str] = (
                    list(ALL_WEB_PERMISSION_KEYS)
                    if is_admin_role
                    else parse_permission_list(assignment_record.get("web_permissions"))
                )
                mobile_permissions: List[str] = (
                    list(ALL_MOBILE_PERMISSION_KEYS)
                    if is_admin_role
                    else parse_permission_list(
                        assignment_record.get("mobile_permissions")
                    )
                )
                return {
                    "is_committee_member": True,
                    "is_admin_role": is_admin_role,
                    "portfolio_title": assignment_record["portfolio_title"],
                    "role_id": assignment_record["role_id"],
                    "role_name": assignment_record["role_name"],
                    "role_code": assignment_record["role_code"],
                    "web_permissions": web_permissions,
                    "mobile_permissions": mobile_permissions,
                }

            if user_role == "SOCIETY_ADMIN":
                has_assignment_history: bool = (
                    self._committee_rbac_repository.has_any_committee_assignment_record(
                        database_cursor=database_cursor,
                        society_id=society_id,
                        user_id=user_id,
                    )
                )
                if not has_assignment_history:
                    return {
                        "is_committee_member": True,
                        "is_admin_role": True,
                        "portfolio_title": "Society Admin",
                        "role_id": None,
                        "role_name": "Admin",
                        "role_code": "ADMIN",
                        "web_permissions": list(ALL_WEB_PERMISSION_KEYS),
                        "mobile_permissions": list(ALL_MOBILE_PERMISSION_KEYS),
                    }

        return {
            "is_committee_member": False,
            "is_admin_role": False,
            "portfolio_title": None,
            "role_id": None,
            "role_name": None,
            "role_code": None,
            "web_permissions": [],
            "mobile_permissions": [],
        }

    def list_society_roles_and_catalog(self, society_id: int) -> Dict[str, Any]:
        """
        Lists all roles configured for a society along with the permission catalog.
        """
        with self._database_connection_manager.database_read_scope() as database_cursor:
            existing_roles = self._committee_rbac_repository.get_roles_for_society(
                database_cursor=database_cursor,
                society_id=society_id,
            )

        formatted_roles: List[Dict[str, Any]] = []
        for role_record in existing_roles:
            is_admin_role = bool(role_record.get("is_admin_role", False))
            formatted_roles.append(
                {
                    "role_id": role_record["role_id"],
                    "society_id": role_record["society_id"],
                    "role_name": role_record["role_name"],
                    "role_code": role_record["role_code"],
                    "description": role_record.get("description") or "",
                    "is_admin_role": is_admin_role,
                    "is_system_default": bool(role_record.get("is_system_default", False)),
                    "web_permissions": (
                        list(ALL_WEB_PERMISSION_KEYS)
                        if is_admin_role
                        else parse_permission_list(role_record.get("web_permissions"))
                    ),
                    "mobile_permissions": (
                        list(ALL_MOBILE_PERMISSION_KEYS)
                        if is_admin_role
                        else parse_permission_list(role_record.get("mobile_permissions"))
                    ),
                }
            )

        return {
            "roles": formatted_roles,
            "web_permission_catalog": WEB_PERMISSION_CATALOG,
            "mobile_permission_catalog": MOBILE_PERMISSION_CATALOG,
            "portfolio_suggestions": STANDARD_PORTFOLIO_SUGGESTIONS,
        }

    def create_society_role(
        self,
        society_id: int,
        role_name: str,
        description: Optional[str],
        is_admin_role: bool,
        web_permissions: List[str],
        mobile_permissions: List[str],
    ) -> Tuple[bool, str, Optional[Dict[str, Any]]]:
        cleaned_role_name: str = role_name.strip()
        if len(cleaned_role_name) < 2:
            return False, "Role name must be at least 2 characters.", None

        generated_code_base: str = re.sub(
            r"[^A-Z0-9]+", "_", cleaned_role_name.upper()
        ).strip("_")
        if not generated_code_base:
            generated_code_base = "CUSTOM_ROLE"
        generated_code_base = generated_code_base[:35]

        valid_web_permissions: List[str] = (
            list(ALL_WEB_PERMISSION_KEYS)
            if is_admin_role
            else [
                permission_key
                for permission_key in web_permissions
                if permission_key in ALL_WEB_PERMISSION_KEYS
            ]
        )
        valid_mobile_permissions: List[str] = (
            list(ALL_MOBILE_PERMISSION_KEYS)
            if is_admin_role
            else [
                permission_key
                for permission_key in mobile_permissions
                if permission_key in ALL_MOBILE_PERMISSION_KEYS
            ]
        )

        with self._database_connection_manager.database_transaction_scope() as database_cursor:
            candidate_code: str = generated_code_base
            suffix_counter: int = 1
            while self._committee_rbac_repository.find_role_by_code(
                database_cursor=database_cursor,
                society_id=society_id,
                role_code=candidate_code,
            ):
                suffix_counter += 1
                candidate_code = f"{generated_code_base[:30]}_{suffix_counter}"

            created_role_id: int = self._committee_rbac_repository.insert_role(
                database_cursor=database_cursor,
                society_id=society_id,
                role_name=cleaned_role_name,
                role_code=candidate_code,
                description=description.strip() if description else None,
                is_admin_role=is_admin_role,
                is_system_default=False,
                web_permissions_json=json.dumps(valid_web_permissions),
                mobile_permissions_json=json.dumps(valid_mobile_permissions),
            )

        return (
            True,
            f"Role '{cleaned_role_name}' created successfully.",
            {
                "role_id": created_role_id,
                "role_name": cleaned_role_name,
                "role_code": candidate_code,
                "is_admin_role": is_admin_role,
                "web_permissions": valid_web_permissions,
                "mobile_permissions": valid_mobile_permissions,
            },
        )

    def update_society_role(
        self,
        society_id: int,
        role_id: int,
        role_name: str,
        description: Optional[str],
        is_admin_role: bool,
        web_permissions: List[str],
        mobile_permissions: List[str],
    ) -> Tuple[bool, str]:
        cleaned_role_name: str = role_name.strip()
        if len(cleaned_role_name) < 2:
            return False, "Role name must be at least 2 characters."

        with self._database_connection_manager.database_transaction_scope() as database_cursor:
            existing_role = self._committee_rbac_repository.find_role_by_id(
                database_cursor=database_cursor,
                society_id=society_id,
                role_id=role_id,
            )
            if not existing_role:
                return False, "Role not found for this society."

            effective_is_admin: bool = (
                True
                if existing_role["role_code"] == "ADMIN"
                else bool(is_admin_role)
            )
            valid_web_permissions: List[str] = (
                list(ALL_WEB_PERMISSION_KEYS)
                if effective_is_admin
                else [
                    permission_key
                    for permission_key in web_permissions
                    if permission_key in ALL_WEB_PERMISSION_KEYS
                ]
            )
            valid_mobile_permissions: List[str] = (
                list(ALL_MOBILE_PERMISSION_KEYS)
                if effective_is_admin
                else [
                    permission_key
                    for permission_key in mobile_permissions
                    if permission_key in ALL_MOBILE_PERMISSION_KEYS
                ]
            )

            self._committee_rbac_repository.update_role(
                database_cursor=database_cursor,
                society_id=society_id,
                role_id=role_id,
                role_name=cleaned_role_name,
                description=description.strip() if description else None,
                is_admin_role=effective_is_admin,
                web_permissions_json=json.dumps(valid_web_permissions),
                mobile_permissions_json=json.dumps(valid_mobile_permissions),
            )

        return True, f"Role '{cleaned_role_name}' updated successfully."

    def delete_society_role(self, society_id: int, role_id: int) -> Tuple[bool, str]:
        with self._database_connection_manager.database_transaction_scope() as database_cursor:
            existing_role = self._committee_rbac_repository.find_role_by_id(
                database_cursor=database_cursor,
                society_id=society_id,
                role_id=role_id,
            )
            if not existing_role:
                return False, "Role not found."
            if existing_role.get("is_system_default"):
                return False, "System default roles cannot be deleted."

            active_assignments = (
                self._committee_rbac_repository.count_active_assignments_for_role(
                    database_cursor=database_cursor,
                    society_id=society_id,
                    role_id=role_id,
                )
            )
            if active_assignments > 0:
                return (
                    False,
                    f"Cannot delete role while {active_assignments} committee member(s) are assigned to it.",
                )

            self._committee_rbac_repository.delete_role(
                database_cursor=database_cursor,
                society_id=society_id,
                role_id=role_id,
            )

        return True, "Role deleted successfully."

    def list_society_members_bifurcated(self, society_id: int) -> Dict[str, Any]:
        """
        Returns society members strictly bifurcated into:
        - committee_members: Users with an active committee portfolio & role assignment.
        - non_committee_members: All other approved flat residents (default basic mobile access only).
        """
        with self._database_connection_manager.database_read_scope() as database_cursor:
            member_rows = (
                self._committee_rbac_repository.get_society_members_with_committee_status(
                    database_cursor=database_cursor,
                    society_id=society_id,
                )
            )

        committee_members: List[Dict[str, Any]] = []
        non_committee_members: List[Dict[str, Any]] = []
        admin_committee_count: int = 0

        for member_row in member_rows:
            is_committee: bool = member_row.get("assignment_id") is not None
            is_admin_role: bool = bool(member_row.get("is_admin_role", False))
            if is_committee and is_admin_role:
                admin_committee_count += 1

            serialized_member: Dict[str, Any] = {
                "user_id": member_row["user_id"],
                "user_role": member_row.get("user_role") or "RESIDENT",
                "full_name": member_row["full_name"],
                "phone_number": member_row["phone_number"],
                "flat_id": member_row["flat_id"],
                "wing_name": member_row.get("wing_name") or "",
                "flat_number": member_row.get("flat_number") or "",
                "resident_type": member_row.get("resident_type") or "OWNER",
                "is_committee_member": is_committee,
                "portfolio_title": member_row.get("portfolio_title"),
                "role_id": member_row.get("role_id"),
                "role_name": member_row.get("role_name"),
                "role_code": member_row.get("role_code"),
                "is_admin_role": is_admin_role,
                "web_permissions": (
                    list(ALL_WEB_PERMISSION_KEYS)
                    if is_admin_role
                    else parse_permission_list(member_row.get("web_permissions"))
                ),
                "mobile_permissions": (
                    list(ALL_MOBILE_PERMISSION_KEYS)
                    if is_admin_role
                    else parse_permission_list(member_row.get("mobile_permissions"))
                ),
            }

            if is_committee:
                committee_members.append(serialized_member)
            else:
                non_committee_members.append(serialized_member)

        return {
            "committee_members": committee_members,
            "non_committee_members": non_committee_members,
            "summary": {
                "committee_count": len(committee_members),
                "non_committee_count": len(non_committee_members),
                "admin_count": admin_committee_count,
                "total_members": len(member_rows),
            },
        }

    def assign_committee_member(
        self,
        society_id: int,
        target_user_id: int,
        role_id: int,
        portfolio_title: str,
        assigned_by_user_id: int,
    ) -> Tuple[bool, str]:
        cleaned_portfolio: str = portfolio_title.strip()
        if len(cleaned_portfolio) < 2:
            return False, "Portfolio title is required (e.g., President, Secretary)."

        with self._database_connection_manager.database_transaction_scope() as database_cursor:
            resident_record = (
                self._committee_rbac_repository.find_society_resident_by_id(
                    database_cursor=database_cursor,
                    society_id=society_id,
                    user_id=target_user_id,
                )
            )
            if not resident_record:
                return (
                    False,
                    "Resident member not found or is inactive in this society.",
                )

            role_record = self._committee_rbac_repository.find_role_by_id(
                database_cursor=database_cursor,
                society_id=society_id,
                role_id=role_id,
            )
            if not role_record:
                return False, "Selected role does not exist for this society."

            current_assignment = (
                self._committee_rbac_repository.get_user_committee_access_profile(
                    database_cursor=database_cursor,
                    society_id=society_id,
                    user_id=target_user_id,
                )
            )
            if (
                current_assignment
                and bool(current_assignment.get("is_admin_role", False))
                and not bool(role_record.get("is_admin_role", False))
            ):
                active_admin_count: int = (
                    self._committee_rbac_repository.count_active_admin_assignments(
                        database_cursor=database_cursor,
                        society_id=society_id,
                    )
                )
                if active_admin_count <= 1:
                    return (
                        False,
                        "Assign another member as Admin before changing the last Admin's role.",
                    )

            self._committee_rbac_repository.upsert_committee_assignment(
                database_cursor=database_cursor,
                society_id=society_id,
                user_id=target_user_id,
                role_id=role_id,
                portfolio_title=cleaned_portfolio,
                assigned_by_user_id=assigned_by_user_id,
            )

        return (
            True,
            f"{resident_record['full_name']} assigned as {cleaned_portfolio} ({role_record['role_name']}).",
        )

    def remove_committee_member(
        self,
        society_id: int,
        target_user_id: int,
    ) -> Tuple[bool, str]:
        with self._database_connection_manager.database_transaction_scope() as database_cursor:
            current_assignment = (
                self._committee_rbac_repository.get_user_committee_access_profile(
                    database_cursor=database_cursor,
                    society_id=society_id,
                    user_id=target_user_id,
                )
            )
            if current_assignment and bool(
                current_assignment.get("is_admin_role", False)
            ):
                active_admin_count: int = (
                    self._committee_rbac_repository.count_active_admin_assignments(
                        database_cursor=database_cursor,
                        society_id=society_id,
                    )
                )
                if active_admin_count <= 1:
                    return (
                        False,
                        "Assign another member as Admin before removing the last Admin.",
                    )

            affected_rows = (
                self._committee_rbac_repository.deactivate_committee_assignment(
                    database_cursor=database_cursor,
                    society_id=society_id,
                    user_id=target_user_id,
                )
            )
            if affected_rows == 0:
                return False, "User is not currently an active committee member."

        return True, "Member removed from committee and reverted to basic member access."
