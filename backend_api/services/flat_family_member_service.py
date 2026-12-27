"""
Flat Family Member Management Service for Smart Nivas
Business Logic Layer (Single Responsibility Principle) handling:
- Listing all active members assigned to a flat
- Adding family members (with optional mobile number, relationship, regular stay, and alert opt-in)
- Updating member details and security alert preferences
- Removing family members (restricted strictly to approved primary OWNER or TENANT)
"""

import re
import secrets
from typing import Any, Dict, List, Optional, Tuple
from werkzeug.security import generate_password_hash

from backend_api.database.mysql_connection_pool_manager import (
    MySQLConnectionPoolManager,
    global_database_connection_manager,
)
from backend_api.repositories.society_topology_and_user_repository import (
    SocietyTopologyAndUserRepository,
)

ALLOWED_RELATIONSHIP_TYPES = {
    "SPOUSE",
    "SON",
    "DAUGHTER",
    "FATHER",
    "MOTHER",
    "BROTHER",
    "SISTER",
    "FATHER_IN_LAW",
    "MOTHER_IN_LAW",
    "SON_IN_LAW",
    "DAUGHTER_IN_LAW",
    "GRANDPARENT",
    "GRANDCHILD",
    "OTHER",
}

PRIMARY_RESIDENT_TYPES = {"OWNER", "TENANT"}
FAMILY_RESIDENT_TYPES = {"OWNER_FAMILY", "TENANT_FAMILY", "FAMILY_MEMBER"}


class FlatFamilyMemberService:
    """
    Service orchestrating flat-level family member accounts and alert preferences.
    """

    def __init__(
        self,
        society_topology_repository: Optional[SocietyTopologyAndUserRepository] = None,
        database_connection_manager: MySQLConnectionPoolManager = global_database_connection_manager,
    ) -> None:
        self._society_topology_repository: SocietyTopologyAndUserRepository = (
            society_topology_repository or SocietyTopologyAndUserRepository()
        )
        self._database_connection_manager: MySQLConnectionPoolManager = (
            database_connection_manager
        )

    @staticmethod
    def _normalize_optional_phone_number(
        raw_phone_number: Optional[str],
    ) -> Tuple[bool, Optional[str], str]:
        """Normalizes an optional 10-digit mobile number; returns (is_valid, normalized_or_none, error_message)."""
        cleaned_input: str = str(raw_phone_number or "").strip()
        if not cleaned_input:
            return True, None, ""
        digits_only: str = re.sub(r"\D+", "", cleaned_input)
        if len(digits_only) == 12 and digits_only.startswith("91"):
            digits_only = digits_only[2:]
        if len(digits_only) < 10 or len(digits_only) > 15:
            return False, None, "Please enter a valid 10-digit mobile number or leave it blank."
        return True, digits_only, ""

    @staticmethod
    def _normalize_optional_email(
        raw_email: Optional[str],
    ) -> Tuple[bool, Optional[str], str]:
        """Normalizes an optional email address; returns (is_valid, normalized_or_none, error_message)."""
        cleaned_email: str = str(raw_email or "").strip().lower()
        if not cleaned_email:
            return True, None, ""
        if len(cleaned_email) > 160 or not re.match(r"^[^@\s]+@[^@\s]+\.[^@\s]+$", cleaned_email):
            return False, None, "Please enter a valid email address or leave it blank."
        return True, cleaned_email, ""

    @staticmethod
    def _normalize_relationship_type(raw_relationship: Optional[str]) -> str:
        cleaned_relation: str = str(raw_relationship or "OTHER").strip().upper().replace(" ", "_")
        if cleaned_relation in ALLOWED_RELATIONSHIP_TYPES:
            return cleaned_relation
        return "OTHER"

    @staticmethod
    def _serialize_flat_member(member_record: Dict[str, Any]) -> Dict[str, Any]:
        return {
            "user_id": member_record["user_id"],
            "society_id": member_record["society_id"],
            "flat_id": member_record["flat_id"],
            "full_name": member_record["full_name"],
            "phone_number": member_record.get("phone_number"),
            "email": member_record.get("email"),
            "has_mobile_number": bool(member_record.get("phone_number")),
            "resident_type": member_record.get("resident_type"),
            "relationship_type": member_record.get("relationship_type") or (
                "SELF"
                if member_record.get("resident_type") in PRIMARY_RESIDENT_TYPES
                else "OTHER"
            ),
            "stays_regularly": bool(member_record.get("stays_regularly", True)),
            "receive_security_alerts": bool(
                member_record.get("receive_security_alerts", True)
            )
            if member_record.get("phone_number")
            else False,
            "is_password_set": bool(member_record.get("is_password_set", True)),
            "approval_status": member_record.get("approval_status", "APPROVED"),
            "is_primary_member": member_record.get("resident_type") in PRIMARY_RESIDENT_TYPES,
        }

    def list_flat_members(
        self,
        actor_user_id: int,
        society_id: int,
        flat_id: int,
    ) -> Tuple[bool, str, Optional[Dict[str, Any]]]:
        """Lists all active members of the actor's flat and indicates management permission."""
        with self._database_connection_manager.database_read_scope() as database_cursor:
            actor_record: Optional[Dict[str, Any]] = (
                self._society_topology_repository.find_user_by_id(
                    database_cursor=database_cursor,
                    user_id=actor_user_id,
                )
            )
            if (
                not actor_record
                or not actor_record.get("is_active")
                or actor_record.get("society_id") != society_id
                or actor_record.get("flat_id") != flat_id
            ):
                return False, "You do not have access to this flat's members.", None

            raw_members: List[Dict[str, Any]] = (
                self._society_topology_repository.get_family_members_for_flat(
                    database_cursor=database_cursor,
                    society_id=society_id,
                    flat_id=flat_id,
                )
            )

        can_manage_members: bool = (
            actor_record.get("approval_status") == "APPROVED"
            and actor_record.get("resident_type") in PRIMARY_RESIDENT_TYPES
        )

        serialized_members: List[Dict[str, Any]] = [
            self._serialize_flat_member(member_row) for member_row in raw_members
        ]
        return (
            True,
            "Flat members retrieved successfully.",
            {
                "can_manage_members": can_manage_members,
                "members": serialized_members,
            },
        )

    def add_flat_family_member(
        self,
        actor_user_id: int,
        society_id: int,
        flat_id: int,
        full_name: str,
        phone_number: Optional[str],
        relationship_type: str,
        stays_regularly: bool,
        receive_security_alerts: bool,
        email: Optional[str] = None,
    ) -> Tuple[bool, str, Optional[Dict[str, Any]]]:
        """
        Adds an auto-approved family member to the primary Owner/Tenant's flat.
        """
        cleaned_full_name: str = str(full_name or "").strip()
        if len(cleaned_full_name) < 2:
            return False, "Member full name must be at least 2 characters.", None

        phone_valid, normalized_phone, phone_error = (
            self._normalize_optional_phone_number(phone_number)
        )
        if not phone_valid:
            return False, phone_error, None

        email_valid, normalized_email, email_error = (
            self._normalize_optional_email(email)
        )
        if not email_valid:
            return False, email_error, None

        normalized_relation: str = self._normalize_relationship_type(relationship_type)
        effective_receive_alerts: bool = (
            bool(receive_security_alerts) if normalized_phone else False
        )
        effective_stays_regularly: bool = bool(stays_regularly)

        # Unusable random password hash until the new member sets their own password via OTP/first login
        placeholder_password_hash: str = generate_password_hash(
            secrets.token_urlsafe(24), method="pbkdf2:sha256"
        )
        is_password_set_flag: bool = False if normalized_phone else True

        with self._database_connection_manager.database_transaction_scope() as database_cursor:
            actor_record: Optional[Dict[str, Any]] = (
                self._society_topology_repository.find_user_by_id(
                    database_cursor=database_cursor,
                    user_id=actor_user_id,
                )
            )
            if (
                not actor_record
                or not actor_record.get("is_active")
                or actor_record.get("approval_status") != "APPROVED"
                or actor_record.get("society_id") != society_id
                or actor_record.get("flat_id") != flat_id
            ):
                return False, "Only approved residents of this flat can manage members.", None

            if actor_record.get("resident_type") not in PRIMARY_RESIDENT_TYPES:
                return (
                    False,
                    "Only the primary Owner or Tenant can add family members.",
                    None,
                )

            if normalized_phone:
                existing_user: Optional[Dict[str, Any]] = (
                    self._society_topology_repository.find_user_by_society_phone_and_role(
                        database_cursor=database_cursor,
                        society_id=society_id,
                        phone_number=normalized_phone,
                        user_role="RESIDENT",
                    )
                )
                if existing_user:
                    return (
                        False,
                        "This mobile number is already registered in this society.",
                        None,
                    )

            family_resident_type: str = (
                "OWNER_FAMILY"
                if actor_record.get("resident_type") == "OWNER"
                else "TENANT_FAMILY"
            )

            created_user_id: int = (
                self._society_topology_repository.insert_family_member_user(
                    database_cursor=database_cursor,
                    society_id=society_id,
                    flat_id=flat_id,
                    full_name=cleaned_full_name,
                    phone_number=normalized_phone,
                    email=normalized_email,
                    password_hash=placeholder_password_hash,
                    is_password_set=is_password_set_flag,
                    resident_type=family_resident_type,
                    relationship_type=normalized_relation,
                    stays_regularly=effective_stays_regularly,
                    receive_security_alerts=effective_receive_alerts,
                    added_by_user_id=actor_user_id,
                )
            )
            created_member = self._society_topology_repository.find_user_by_id(
                database_cursor=database_cursor,
                user_id=created_user_id,
            )

        return (
            True,
            f"{cleaned_full_name} added to your flat.",
            {
                "member": self._serialize_flat_member(created_member)
                if created_member
                else {"user_id": created_user_id}
            },
        )

    def update_flat_family_member(
        self,
        actor_user_id: int,
        society_id: int,
        flat_id: int,
        member_user_id: int,
        full_name: str,
        phone_number: Optional[str],
        relationship_type: str,
        stays_regularly: bool,
        receive_security_alerts: bool,
        email: Optional[str] = None,
    ) -> Tuple[bool, str, Optional[Dict[str, Any]]]:
        """Updates a family member's details and security alert opt-in."""
        cleaned_full_name: str = str(full_name or "").strip()
        if len(cleaned_full_name) < 2:
            return False, "Member full name must be at least 2 characters.", None

        phone_valid, normalized_phone, phone_error = (
            self._normalize_optional_phone_number(phone_number)
        )
        if not phone_valid:
            return False, phone_error, None

        email_valid, normalized_email, email_error = (
            self._normalize_optional_email(email)
        )
        if not email_valid:
            return False, email_error, None

        normalized_relation: str = self._normalize_relationship_type(relationship_type)
        effective_receive_alerts: bool = (
            bool(receive_security_alerts) if normalized_phone else False
        )
        effective_stays_regularly: bool = bool(stays_regularly)

        with self._database_connection_manager.database_transaction_scope() as database_cursor:
            actor_record: Optional[Dict[str, Any]] = (
                self._society_topology_repository.find_user_by_id(
                    database_cursor=database_cursor,
                    user_id=actor_user_id,
                )
            )
            if (
                not actor_record
                or not actor_record.get("is_active")
                or actor_record.get("approval_status") != "APPROVED"
                or actor_record.get("society_id") != society_id
                or actor_record.get("flat_id") != flat_id
                or actor_record.get("resident_type") not in PRIMARY_RESIDENT_TYPES
            ):
                return (
                    False,
                    "Only the primary Owner or Tenant can update family members.",
                    None,
                )

            target_member: Optional[Dict[str, Any]] = (
                self._society_topology_repository.find_user_by_id(
                    database_cursor=database_cursor,
                    user_id=member_user_id,
                )
            )
            if (
                not target_member
                or not target_member.get("is_active")
                or target_member.get("society_id") != society_id
                or target_member.get("flat_id") != flat_id
            ):
                return False, "Family member not found in this flat.", None

            if normalized_phone and normalized_phone != target_member.get("phone_number"):
                existing_user: Optional[Dict[str, Any]] = (
                    self._society_topology_repository.find_user_by_society_phone_and_role(
                        database_cursor=database_cursor,
                        society_id=society_id,
                        phone_number=normalized_phone,
                        user_role="RESIDENT",
                    )
                )
                if existing_user and existing_user["user_id"] != member_user_id:
                    return (
                        False,
                        "This mobile number is already registered in this society.",
                        None,
                    )

            # Primary Owner/Tenant keeps their own phone & relation as SELF if editing self
            final_relation: str = (
                target_member.get("relationship_type") or "SELF"
                if target_member.get("resident_type") in PRIMARY_RESIDENT_TYPES
                else normalized_relation
            )
            final_phone: Optional[str] = (
                target_member.get("phone_number")
                if target_member.get("resident_type") in PRIMARY_RESIDENT_TYPES
                else normalized_phone
            )

            self._society_topology_repository.update_family_member_user(
                database_cursor=database_cursor,
                society_id=society_id,
                flat_id=flat_id,
                member_user_id=member_user_id,
                full_name=cleaned_full_name,
                phone_number=final_phone,
                email=normalized_email,
                relationship_type=final_relation,
                stays_regularly=effective_stays_regularly,
                receive_security_alerts=effective_receive_alerts if final_phone else False,
            )
            updated_member = self._society_topology_repository.find_user_by_id(
                database_cursor=database_cursor,
                user_id=member_user_id,
            )

        return (
            True,
            "Family member updated successfully.",
            {
                "member": self._serialize_flat_member(updated_member)
                if updated_member
                else None
            },
        )

    def remove_flat_family_member(
        self,
        actor_user_id: int,
        society_id: int,
        flat_id: int,
        member_user_id: int,
    ) -> Tuple[bool, str]:
        """Deactivates a family member from the flat."""
        if actor_user_id == member_user_id:
            return False, "You cannot remove your own primary account."

        with self._database_connection_manager.database_transaction_scope() as database_cursor:
            actor_record: Optional[Dict[str, Any]] = (
                self._society_topology_repository.find_user_by_id(
                    database_cursor=database_cursor,
                    user_id=actor_user_id,
                )
            )
            if (
                not actor_record
                or not actor_record.get("is_active")
                or actor_record.get("approval_status") != "APPROVED"
                or actor_record.get("society_id") != society_id
                or actor_record.get("flat_id") != flat_id
                or actor_record.get("resident_type") not in PRIMARY_RESIDENT_TYPES
            ):
                return (
                    False,
                    "Only the primary Owner or Tenant can remove family members.",
                )

            target_member: Optional[Dict[str, Any]] = (
                self._society_topology_repository.find_user_by_id(
                    database_cursor=database_cursor,
                    user_id=member_user_id,
                )
            )
            if (
                not target_member
                or not target_member.get("is_active")
                or target_member.get("society_id") != society_id
                or target_member.get("flat_id") != flat_id
            ):
                return False, "Family member not found in this flat."

            if target_member.get("resident_type") not in FAMILY_RESIDENT_TYPES:
                return False, "Primary Owner/Tenant accounts cannot be removed here."

            removed: bool = (
                self._society_topology_repository.deactivate_family_member_user(
                    database_cursor=database_cursor,
                    society_id=society_id,
                    flat_id=flat_id,
                    member_user_id=member_user_id,
                )
            )
            if not removed:
                return False, "Unable to remove family member."

        return True, "Family member removed from flat."
