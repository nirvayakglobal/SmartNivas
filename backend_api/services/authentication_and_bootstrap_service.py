"""
Authentication and Bootstrap Service for Smart Nivas
Business Logic Layer (Single Responsibility Principle) orchestrating authentication,
password verification/hashing, and atomic zero-knowledge Society Admin bootstrap activation.
Follows SOLID principles (DIP constructor injection), ACID principles, and SKILL.md standards.
"""

import re
from typing import Any, Dict, List, Optional, Tuple
from werkzeug.security import generate_password_hash, check_password_hash

from backend_api.repositories.society_topology_and_user_repository import (
    SocietyTopologyAndUserRepository,
)
from backend_api.repositories.mobile_otp_verification_repository import (
    MobileOtpVerificationRepository,
)
from backend_api.database.mysql_connection_pool_manager import (
    MySQLConnectionPoolManager,
    global_database_connection_manager,
)
from backend_api.middlewares.jwt_authentication_middleware import (
    generate_jwt_access_token,
)
from backend_api.services.committee_rbac_service import CommitteeRbacService


class AuthenticationAndBootstrapService:
    """
    Service responsible for user credential verification and bootstrap onboarding.
    Dependencies are injected via constructor to uphold Dependency Inversion Principle.
    """

    def __init__(
        self,
        society_topology_repository: SocietyTopologyAndUserRepository,
        database_connection_manager: MySQLConnectionPoolManager = global_database_connection_manager,
        committee_rbac_service: Optional[CommitteeRbacService] = None,
        mobile_otp_repository: Optional[MobileOtpVerificationRepository] = None,
    ) -> None:
        self._society_topology_repository: SocietyTopologyAndUserRepository = (
            society_topology_repository
        )
        self._database_connection_manager: MySQLConnectionPoolManager = (
            database_connection_manager
        )
        self._committee_rbac_service: CommitteeRbacService = (
            committee_rbac_service
            or CommitteeRbacService(database_connection_manager=database_connection_manager)
        )
        self._mobile_otp_repository: MobileOtpVerificationRepository = (
            mobile_otp_repository or MobileOtpVerificationRepository()
        )

    def _build_authenticated_response(
        self,
        database_cursor: Any,
        authenticated_user_record: Dict[str, Any],
        society_details: Optional[Dict[str, Any]],
    ) -> Dict[str, Any]:
        committee_access_profile: Dict[str, Any] = (
            self._committee_rbac_service.resolve_user_access_profile_with_cursor(
                database_cursor=database_cursor,
                user_id=authenticated_user_record["user_id"],
                society_id=authenticated_user_record["society_id"],
                user_role=authenticated_user_record["user_role"],
            )
        )
        jwt_access_token: str = generate_jwt_access_token(
            user_id=authenticated_user_record["user_id"],
            society_id=authenticated_user_record["society_id"],
            flat_id=authenticated_user_record["flat_id"],
            user_role=authenticated_user_record["user_role"],
            phone_number=authenticated_user_record["phone_number"],
            full_name=authenticated_user_record["full_name"],
        )
        user_flats: List[Dict[str, Any]] = []
        if authenticated_user_record.get("society_id") is not None:
            user_flats = self._society_topology_repository.get_user_flats_with_wings(
                database_cursor=database_cursor,
                user_id=authenticated_user_record["user_id"],
                society_id=authenticated_user_record["society_id"],
                primary_flat_id=authenticated_user_record.get("flat_id"),
            )

        return {
            "access_token": jwt_access_token,
            "token_type": "Bearer",
            "user": {
                "user_id": authenticated_user_record["user_id"],
                "full_name": authenticated_user_record["full_name"],
                "phone_number": authenticated_user_record["phone_number"],
                "user_role": authenticated_user_record["user_role"],
                "resident_type": authenticated_user_record.get("resident_type"),
                "relationship_type": authenticated_user_record.get("relationship_type"),
                "stays_regularly": bool(authenticated_user_record.get("stays_regularly", True)),
                "receive_security_alerts": bool(authenticated_user_record.get("receive_security_alerts", True)),
                "is_password_set": bool(authenticated_user_record.get("is_password_set", True)),
                "requires_password_setup": not bool(authenticated_user_record.get("is_password_set", True)),
                "society_id": authenticated_user_record["society_id"],
                "flat_id": authenticated_user_record["flat_id"],
                "wing_name": user_flats[0].get("wing_name") if user_flats else None,
                "flat_number": user_flats[0].get("flat_number") if user_flats else None,
                "flats": user_flats,
                "is_committee_member": committee_access_profile["is_committee_member"],
                "is_admin_role": committee_access_profile["is_admin_role"],
                "portfolio_title": committee_access_profile["portfolio_title"],
                "role_id": committee_access_profile["role_id"],
                "role_name": committee_access_profile["role_name"],
                "role_code": committee_access_profile["role_code"],
                "web_permissions": committee_access_profile["web_permissions"],
                "mobile_permissions": committee_access_profile["mobile_permissions"],
            },
            "society": society_details,
        }

    def _build_available_societies_list(
        self,
        database_cursor: Any,
        candidate_user_records: List[Dict[str, Any]],
    ) -> List[Dict[str, Any]]:
        """
        Builds deduplicated society selection metadata for users linked to
        multiple active, approved societies.
        """
        phone_number: str = str(
            candidate_user_records[0].get("phone_number") or ""
        ).strip()
        memberships_by_society_id: Dict[int, Dict[str, Any]] = {}
        if phone_number:
            for membership_row in (
                self._society_topology_repository.find_member_memberships_by_phone(
                    database_cursor=database_cursor,
                    phone_number=phone_number,
                )
            ):
                if (
                    membership_row.get("society_id") is not None
                    and membership_row.get("approval_status") == "APPROVED"
                ):
                    memberships_by_society_id.setdefault(
                        int(membership_row["society_id"]),
                        membership_row,
                    )

        available_societies: List[Dict[str, Any]] = []
        seen_society_ids = set()
        for user_row in candidate_user_records:
            raw_society_id = user_row.get("society_id")
            if raw_society_id is None:
                continue
            sid = int(raw_society_id)
            if sid in seen_society_ids:
                continue

            society_details = self._society_topology_repository.find_society_by_id(
                database_cursor=database_cursor,
                society_id=sid,
            )
            if not society_details or society_details.get("license_status") == "SUSPENDED":
                continue

            seen_society_ids.add(sid)
            membership_meta = memberships_by_society_id.get(sid, {})
            available_societies.append(
                {
                    "user_id": user_row["user_id"],
                    "society_id": sid,
                    "society_unique_code": society_details.get("society_unique_code"),
                    "society_legal_name": society_details.get("society_legal_name"),
                    "city_name": society_details.get("city_name"),
                    "wing_name": membership_meta.get("wing_name"),
                    "flat_number": membership_meta.get("flat_number"),
                    "user_role": user_row.get("user_role"),
                    "resident_type": user_row.get("resident_type"),
                }
            )
        return available_societies

    def authenticate_user_credentials(
        self,
        phone_number: str,
        plaintext_password: str,
        society_unique_code: Optional[str] = None,
        require_society_selection: bool = False,
    ) -> Tuple[bool, str, Optional[Dict[str, Any]]]:
        """
        Validates login credentials.
        Returns:
            Tuple[bool, str, Optional[Dict[str, Any]]]:
            (is_successful, response_message_or_error, response_payload_dictionary)
        """
        normalized_phone_number: str = phone_number.strip()

        with self._database_connection_manager.database_read_scope() as database_cursor:
            target_society_id: Optional[int] = None

            # If a society code was supplied, resolve it first
            if society_unique_code:
                society_record: Optional[Dict[str, Any]] = (
                    self._society_topology_repository.find_society_by_unique_code(
                        database_cursor=database_cursor,
                        society_unique_code=society_unique_code.strip().upper(),
                    )
                )
                if not society_record:
                    return False, "Invalid society unique code specified.", None
                target_society_id = society_record["society_id"]

            matching_user_records = (
                self._society_topology_repository.find_user_by_phone_number_and_optional_society(
                    database_cursor=database_cursor,
                    phone_number=normalized_phone_number,
                    society_id=target_society_id,
                )
            )

            if not matching_user_records:
                return False, "Invalid phone number or password.", None

            # Find matching user records with correct password
            password_matched_records: List[Dict[str, Any]] = [
                candidate_user_record
                for candidate_user_record in matching_user_records
                if check_password_hash(
                    candidate_user_record["password_hash"], plaintext_password
                )
            ]

            if not password_matched_records:
                return False, "Invalid phone number or password.", None

            if require_society_selection and target_society_id is None:
                eligible_multi_society_records = [
                    candidate_row
                    for candidate_row in password_matched_records
                    if candidate_row.get("is_active")
                    and candidate_row.get("approval_status") == "APPROVED"
                    and not candidate_row.get("is_bootstrap_pending")
                    and candidate_row.get("society_id") is not None
                ]
                available_societies = (
                    self._build_available_societies_list(
                        database_cursor=database_cursor,
                        candidate_user_records=eligible_multi_society_records,
                    )
                    if eligible_multi_society_records
                    else []
                )
                if len(available_societies) > 1:
                    return (
                        True,
                        "Multiple societies found. Please select a society to continue.",
                        {
                            "requires_society_selection": True,
                            "available_societies": available_societies,
                        },
                    )

            authenticated_user_record: Dict[str, Any] = password_matched_records[0]

            # Verify account status
            if not authenticated_user_record["is_active"]:
                return False, "This user account has been deactivated.", None

            if authenticated_user_record["approval_status"] != "APPROVED":
                return (
                    False,
                    f"Account access is pending approval (Status: {authenticated_user_record['approval_status']}).",
                    None,
                )

            if authenticated_user_record["is_bootstrap_pending"]:
                return (
                    False,
                    "Account activation is pending. Please complete initial setup using your activation link.",
                    None,
                )

            # Check society licensing status for non-super-admin users
            society_details: Optional[Dict[str, Any]] = None
            if authenticated_user_record["society_id"] is not None:
                society_details = self._society_topology_repository.find_society_by_id(
                    database_cursor=database_cursor,
                    society_id=authenticated_user_record["society_id"],
                )
                if society_details and society_details.get("license_status") == "SUSPENDED":
                    return (
                        False,
                        "Society subscription license is currently suspended. Access denied.",
                        None,
                    )

            response_payload: Dict[str, Any] = self._build_authenticated_response(
                database_cursor=database_cursor,
                authenticated_user_record=authenticated_user_record,
                society_details=society_details,
            )

        return True, "Authentication successful.", response_payload

    def reset_member_password_with_otp(
        self,
        phone_number: str,
        otp_code: str,
        new_plaintext_password: str,
    ) -> Tuple[bool, str]:
        """
        Resets or sets a resident member's password after verifying a 6-digit PASSWORD_RESET OTP.
        """
        from datetime import datetime
        import re

        digits_only: str = re.sub(r"\D+", "", str(phone_number or "").strip())
        normalized_phone: str = (
            digits_only[2:] if len(digits_only) == 12 and digits_only.startswith("91") else digits_only
        )
        cleaned_otp: str = str(otp_code or "").strip()
        cleaned_password: str = str(new_plaintext_password or "").strip()

        if len(normalized_phone) < 10 or len(cleaned_otp) != 6:
            return False, "Valid mobile number and 6-digit OTP are required."
        if len(cleaned_password) < 6:
            return False, "Password must be at least 6 characters long."

        new_password_hash: str = generate_password_hash(
            cleaned_password, method="pbkdf2:sha256"
        )

        with self._database_connection_manager.database_transaction_scope() as database_cursor:
            otp_record: Optional[Dict[str, Any]] = (
                self._mobile_otp_repository.find_latest_pending_otp_for_update(
                    database_cursor=database_cursor,
                    phone_number=normalized_phone,
                    purpose="PASSWORD_RESET",
                )
            )
            if not otp_record:
                return False, "No active password reset OTP found. Please request a new OTP."
            if otp_record["expires_at"] < datetime.now():
                return False, "OTP has expired. Please request a new OTP."
            if int(otp_record["attempt_count"]) >= 5:
                return False, "Maximum OTP attempts exceeded. Please request a new OTP."

            if not check_password_hash(otp_record["otp_code_hash"], cleaned_otp):
                self._mobile_otp_repository.increment_otp_attempt_count(
                    database_cursor=database_cursor,
                    otp_id=otp_record["otp_id"],
                )
                return False, "Incorrect OTP. Please try again."

            resident_candidates = (
                self._society_topology_repository.find_resident_users_by_phone(
                    database_cursor=database_cursor,
                    phone_number=normalized_phone,
                )
            )
            approved_candidates = [
                resident_row
                for resident_row in resident_candidates
                if resident_row.get("is_active")
                and resident_row.get("approval_status") == "APPROVED"
            ]
            if not approved_candidates:
                return False, "No approved member account found for this mobile number."

            updated_count: int = (
                self._society_topology_repository.update_resident_password_by_phone(
                    database_cursor=database_cursor,
                    phone_number=normalized_phone,
                    password_hash=new_password_hash,
                )
            )
            if updated_count <= 0:
                return False, "Unable to update password for this account."

            self._mobile_otp_repository.consume_verification_token(
                database_cursor=database_cursor,
                otp_id=otp_record["otp_id"],
            )

        return True, "Password updated successfully. You can now sign in with your new password."

    def change_authenticated_user_password(
        self,
        user_id: int,
        current_password: Optional[str],
        new_plaintext_password: str,
    ) -> Tuple[bool, str]:
        """
        Changes password for an authenticated user.
        If is_password_set is FALSE (first-time setup), current_password is not required.
        """
        cleaned_new_password: str = str(new_plaintext_password or "").strip()
        if len(cleaned_new_password) < 6:
            return False, "New password must be at least 6 characters long."

        new_password_hash: str = generate_password_hash(
            cleaned_new_password, method="pbkdf2:sha256"
        )

        with self._database_connection_manager.database_transaction_scope() as database_cursor:
            user_record: Optional[Dict[str, Any]] = (
                self._society_topology_repository.find_user_by_id(
                    database_cursor=database_cursor,
                    user_id=user_id,
                )
            )
            if not user_record or not user_record.get("is_active"):
                return False, "User account not found or inactive."

            is_password_already_set: bool = bool(user_record.get("is_password_set", True))
            if is_password_already_set:
                cleaned_current: str = str(current_password or "").strip()
                if not cleaned_current:
                    return False, "Current password is required."
                if not check_password_hash(user_record["password_hash"], cleaned_current):
                    return False, "Current password is incorrect."

            updated: bool = self._society_topology_repository.update_user_password_by_id(
                database_cursor=database_cursor,
                user_id=user_id,
                password_hash=new_password_hash,
            )
            if not updated:
                return False, "Failed to update password."

        return True, "Password saved successfully."

    def authenticate_guard_by_passcode(
        self,
        society_unique_code: str,
        passcode: str,
    ) -> Tuple[bool, str, Optional[Dict[str, Any]]]:
        """
        Authenticates a Security Guard using only their admin-generated 4-digit passcode
        within the configured society.
        """
        cleaned_code: str = str(society_unique_code or "").strip().upper()
        cleaned_passcode: str = str(passcode or "").strip()
        if not cleaned_code or not cleaned_passcode:
            return False, "Society code and passcode are required.", None

        with self._database_connection_manager.database_read_scope() as database_cursor:
            society_record: Optional[Dict[str, Any]] = (
                self._society_topology_repository.find_society_by_unique_code(
                    database_cursor=database_cursor,
                    society_unique_code=cleaned_code,
                )
            )
            if not society_record:
                return False, "Invalid society unique code.", None
            if society_record.get("license_status") == "SUSPENDED":
                return (
                    False,
                    "Society subscription license is currently suspended. Access denied.",
                    None,
                )

            active_guards = (
                self._society_topology_repository.get_active_guards_with_credentials_for_society(
                    database_cursor=database_cursor,
                    society_id=society_record["society_id"],
                )
            )
            matched_guard: Optional[Dict[str, Any]] = None
            for guard_record in active_guards:
                if check_password_hash(guard_record["password_hash"], cleaned_passcode):
                    matched_guard = guard_record
                    break

            if not matched_guard:
                return False, "Invalid guard passcode. Please check with your Society Admin.", None

            society_details = self._society_topology_repository.find_society_by_id(
                database_cursor=database_cursor,
                society_id=society_record["society_id"],
            )
            response_payload = self._build_authenticated_response(
                database_cursor=database_cursor,
                authenticated_user_record=matched_guard,
                society_details=society_details,
            )

        return True, "Security Guard authenticated successfully.", response_payload

    def authenticate_member_by_otp(
        self,
        phone_number: str,
        otp_code: str,
        society_id: Optional[int] = None,
        require_society_selection: bool = False,
    ) -> Tuple[bool, str, Optional[Dict[str, Any]]]:
        """
        Authenticates an approved RESIDENT member using mobile number + 6-digit OTP.
        """
        from datetime import datetime
        import re

        digits_only: str = re.sub(r"\D+", "", str(phone_number or "").strip())
        normalized_phone: str = (
            digits_only[2:] if len(digits_only) == 12 and digits_only.startswith("91") else digits_only
        )
        cleaned_otp: str = str(otp_code or "").strip()

        if len(normalized_phone) < 10 or len(cleaned_otp) != 6:
            return False, "Valid mobile number and 6-digit OTP are required.", None

        with self._database_connection_manager.database_transaction_scope() as database_cursor:
            otp_record: Optional[Dict[str, Any]] = (
                self._mobile_otp_repository.find_latest_pending_otp_for_update(
                    database_cursor=database_cursor,
                    phone_number=normalized_phone,
                    purpose="MEMBER_LOGIN",
                )
            )
            if not otp_record:
                return False, "No active login OTP found. Please request a new OTP.", None
            if otp_record["expires_at"] < datetime.now():
                return False, "OTP has expired. Please request a new OTP.", None
            if int(otp_record["attempt_count"]) >= 5:
                return False, "Maximum OTP attempts exceeded. Please request a new OTP.", None

            if not check_password_hash(otp_record["otp_code_hash"], cleaned_otp):
                self._mobile_otp_repository.increment_otp_attempt_count(
                    database_cursor=database_cursor,
                    otp_id=otp_record["otp_id"],
                )
                return False, "Incorrect OTP. Please try again.", None

            resident_candidates = (
                self._society_topology_repository.find_resident_users_by_phone(
                    database_cursor=database_cursor,
                    phone_number=normalized_phone,
                )
            )
            if society_id is not None:
                resident_candidates = [
                    resident_row
                    for resident_row in resident_candidates
                    if resident_row.get("society_id") is not None
                    and int(resident_row["society_id"]) == int(society_id)
                ]
            approved_candidates = [
                resident_row
                for resident_row in resident_candidates
                if resident_row.get("is_active")
                and resident_row.get("approval_status") == "APPROVED"
            ]
            if require_society_selection and society_id is None and approved_candidates:
                available_societies = self._build_available_societies_list(
                    database_cursor=database_cursor,
                    candidate_user_records=approved_candidates,
                )
                if len(available_societies) > 1:
                    return (
                        True,
                        "Multiple societies found. Please select a society to continue.",
                        {
                            "requires_society_selection": True,
                            "available_societies": available_societies,
                        },
                    )

            approved_resident = approved_candidates[0] if approved_candidates else None
            if not approved_resident:
                if resident_candidates:
                    latest_status = resident_candidates[0].get("approval_status", "PENDING")
                    return (
                        False,
                        f"Account access is pending approval (Status: {latest_status}).",
                        None,
                    )
                return False, "No approved member account found for this mobile number.", None

            society_details = None
            if approved_resident.get("society_id") is not None:
                society_details = self._society_topology_repository.find_society_by_id(
                    database_cursor=database_cursor,
                    society_id=approved_resident["society_id"],
                )
                if society_details and society_details.get("license_status") == "SUSPENDED":
                    return (
                        False,
                        "Society subscription license is currently suspended. Access denied.",
                        None,
                    )

            self._mobile_otp_repository.consume_verification_token(
                database_cursor=database_cursor,
                otp_id=otp_record["otp_id"],
            )
            response_payload = self._build_authenticated_response(
                database_cursor=database_cursor,
                authenticated_user_record=approved_resident,
                society_details=society_details,
            )

        return True, "Authentication successful.", response_payload

    def reset_member_password_with_otp(
        self,
        phone_number: str,
        otp_code: str,
        new_plaintext_password: str,
    ) -> Tuple[bool, str]:
        """
        Resets or sets a resident member's password after verifying a 6-digit PASSWORD_RESET OTP.
        """
        from datetime import datetime
        import re

        digits_only: str = re.sub(r"\D+", "", str(phone_number or "").strip())
        normalized_phone: str = (
            digits_only[2:] if len(digits_only) == 12 and digits_only.startswith("91") else digits_only
        )
        cleaned_otp: str = str(otp_code or "").strip()
        cleaned_password: str = str(new_plaintext_password or "").strip()

        if len(normalized_phone) < 10 or len(cleaned_otp) != 6:
            return False, "Valid mobile number and 6-digit OTP are required."
        if len(cleaned_password) < 6:
            return False, "Password must be at least 6 characters long."

        new_password_hash: str = generate_password_hash(
            cleaned_password, method="pbkdf2:sha256"
        )

        with self._database_connection_manager.database_transaction_scope() as database_cursor:
            otp_record: Optional[Dict[str, Any]] = (
                self._mobile_otp_repository.find_latest_pending_otp_for_update(
                    database_cursor=database_cursor,
                    phone_number=normalized_phone,
                    purpose="PASSWORD_RESET",
                )
            )
            if not otp_record:
                return False, "No active password reset OTP found. Please request a new OTP."
            if otp_record["expires_at"] < datetime.now():
                return False, "OTP has expired. Please request a new OTP."
            if int(otp_record["attempt_count"]) >= 5:
                return False, "Maximum OTP attempts exceeded. Please request a new OTP."

            if not check_password_hash(otp_record["otp_code_hash"], cleaned_otp):
                self._mobile_otp_repository.increment_otp_attempt_count(
                    database_cursor=database_cursor,
                    otp_id=otp_record["otp_id"],
                )
                return False, "Incorrect OTP. Please try again."

            resident_candidates = (
                self._society_topology_repository.find_resident_users_by_phone(
                    database_cursor=database_cursor,
                    phone_number=normalized_phone,
                )
            )
            approved_candidates = [
                resident_row
                for resident_row in resident_candidates
                if resident_row.get("is_active")
                and resident_row.get("approval_status") == "APPROVED"
            ]
            if not approved_candidates:
                return False, "No approved member account found for this mobile number."

            updated_count: int = (
                self._society_topology_repository.update_resident_password_by_phone(
                    database_cursor=database_cursor,
                    phone_number=normalized_phone,
                    password_hash=new_password_hash,
                )
            )
            if updated_count <= 0:
                return False, "Unable to update password for this account."

            self._mobile_otp_repository.consume_verification_token(
                database_cursor=database_cursor,
                otp_id=otp_record["otp_id"],
            )

        return True, "Password updated successfully. You can now sign in with your new password."

    def change_authenticated_user_password(
        self,
        user_id: int,
        current_password: Optional[str],
        new_plaintext_password: str,
    ) -> Tuple[bool, str]:
        """
        Changes password for an authenticated user.
        If is_password_set is FALSE (first-time setup), current_password is not required.
        """
        cleaned_new_password: str = str(new_plaintext_password or "").strip()
        if len(cleaned_new_password) < 6:
            return False, "New password must be at least 6 characters long."

        new_password_hash: str = generate_password_hash(
            cleaned_new_password, method="pbkdf2:sha256"
        )

        with self._database_connection_manager.database_transaction_scope() as database_cursor:
            user_record: Optional[Dict[str, Any]] = (
                self._society_topology_repository.find_user_by_id(
                    database_cursor=database_cursor,
                    user_id=user_id,
                )
            )
            if not user_record or not user_record.get("is_active"):
                return False, "User account not found or inactive."

            is_password_already_set: bool = bool(user_record.get("is_password_set", True))
            if is_password_already_set:
                cleaned_current: str = str(current_password or "").strip()
                if not cleaned_current:
                    return False, "Current password is required."
                if not check_password_hash(user_record["password_hash"], cleaned_current):
                    return False, "Current password is incorrect."

            updated: bool = self._society_topology_repository.update_user_password_by_id(
                database_cursor=database_cursor,
                user_id=user_id,
                password_hash=new_password_hash,
            )
            if not updated:
                return False, "Failed to update password."

        return True, "Password saved successfully."

    @staticmethod
    def _parse_contact_flats(
        default_wing_name: Optional[str],
        raw_flat_string: Optional[str],
    ) -> List[Tuple[str, str]]:
        cleaned_default_wing: str = (
            default_wing_name.strip().upper()
            if default_wing_name and default_wing_name.strip()
            else "A"
        )
        if not raw_flat_string or not raw_flat_string.strip():
            return []

        parsed_pairs: List[Tuple[str, str]] = []
        raw_entries: List[str] = [
            entry.strip().upper()
            for entry in re.split(r"[,;\n]+", raw_flat_string)
            if entry.strip()
        ]
        for flat_entry in raw_entries:
            if "-" in flat_entry:
                wing_part, flat_part = flat_entry.split("-", 1)
                resolved_wing: str = wing_part.strip() or cleaned_default_wing
                resolved_flat: str = flat_part.strip()
            else:
                resolved_wing = cleaned_default_wing
                resolved_flat = flat_entry
            if resolved_flat:
                pair_item: Tuple[str, str] = (resolved_wing, resolved_flat)
                if pair_item not in parsed_pairs:
                    parsed_pairs.append(pair_item)
        return parsed_pairs

    @staticmethod
    def _infer_floor_number(flat_number: str) -> int:
        digit_match = re.match(r"^(\d+)", str(flat_number or "").strip())
        if not digit_match:
            return 1
        numeric_value: int = int(digit_match.group(1))
        if numeric_value >= 100:
            return max(1, numeric_value // 100)
        return 1

    def get_bootstrap_activation_context(
        self,
        bootstrap_activation_token: str,
    ) -> Tuple[bool, str, Optional[Dict[str, Any]]]:
        cleaned_token: str = str(bootstrap_activation_token or "").strip()
        if not cleaned_token:
            return False, "Activation token is required.", None

        with self._database_connection_manager.database_read_scope() as database_cursor:
            pending_user_record: Optional[Dict[str, Any]] = (
                self._society_topology_repository.find_user_by_bootstrap_token_readonly(
                    database_cursor=database_cursor,
                    bootstrap_activation_token=cleaned_token,
                )
            )
            if not pending_user_record:
                return False, "Invalid or already used activation link.", None

            society_details: Optional[Dict[str, Any]] = None
            if pending_user_record.get("society_id"):
                society_details = self._society_topology_repository.find_society_by_id(
                    database_cursor=database_cursor,
                    society_id=pending_user_record["society_id"],
                )

            return (
                True,
                "Activation context retrieved.",
                {
                    "full_name": pending_user_record.get("full_name"),
                    "phone_number": pending_user_record.get("phone_number"),
                    "society": society_details,
                },
            )

    def activate_society_admin_via_bootstrap_token(
        self,
        bootstrap_activation_token: str,
        new_plaintext_password: str,
        full_name: Optional[str] = None,
    ) -> Tuple[bool, str, Optional[Dict[str, Any]]]:
        """
        Activates a bootstrap-pending Society Admin account atomically inside ACID transaction.
        Enforces password strength, verifies token validity, syncs/creates the admin's
        onboarding flat(s) in wings/flats, links flat_id, and returns full portal JWT context.
        """
        if len(new_plaintext_password.strip()) < 8:
            return False, "Password must be at least 8 characters in length.", None

        new_password_hash: str = generate_password_hash(
            new_plaintext_password,
            method="scrypt",
        )
        synced_flats: List[Dict[str, Any]] = []

        with self._database_connection_manager.database_transaction_scope() as database_cursor:
            pending_user_record: Optional[Dict[str, Any]] = (
                self._society_topology_repository.find_user_by_bootstrap_token(
                    database_cursor=database_cursor,
                    bootstrap_activation_token=bootstrap_activation_token.strip(),
                )
            )

            if not pending_user_record:
                return (
                    False,
                    "Invalid or expired bootstrap activation token.",
                    None,
                )

            target_user_id: int = pending_user_record["user_id"]
            updated_full_name: Optional[str] = (
                full_name.strip() if full_name and full_name.strip() else None
            )

            affected_row_count: int = (
                self._society_topology_repository.activate_society_admin_user(
                    database_cursor=database_cursor,
                    user_id=target_user_id,
                    password_hash=new_password_hash,
                    full_name=updated_full_name,
                )
            )

            if affected_row_count == 0:
                return (
                    False,
                    "Account activation failed or token was already consumed.",
                    None,
                )

            society_details: Optional[Dict[str, Any]] = None
            target_society_id: Optional[int] = pending_user_record.get("society_id")
            if target_society_id:
                society_details = self._society_topology_repository.find_society_by_id(
                    database_cursor=database_cursor,
                    society_id=target_society_id,
                )

                # Sync or create the contact person's flat(s) captured during onboarding
                if society_details:
                    contact_flat_pairs = self._parse_contact_flats(
                        default_wing_name=society_details.get("rwa_contact_wing_name"),
                        raw_flat_string=society_details.get("rwa_contact_flat_number"),
                    )
                    for wing_name, flat_number in contact_flat_pairs:
                        existing_wing = self._society_topology_repository.find_wing_by_name(
                            database_cursor=database_cursor,
                            society_id=target_society_id,
                            wing_name=wing_name,
                        )
                        if existing_wing:
                            resolved_wing_id: int = int(existing_wing["wing_id"])
                        else:
                            resolved_wing_id = self._society_topology_repository.insert_wing(
                                database_cursor=database_cursor,
                                society_id=target_society_id,
                                wing_name=wing_name,
                            )

                        existing_flat = (
                            self._society_topology_repository.find_flat_by_wing_and_number(
                                database_cursor=database_cursor,
                                wing_id=resolved_wing_id,
                                flat_number=flat_number,
                            )
                        )
                        if not existing_flat and not flat_number.startswith(f"{wing_name}-"):
                            prefixed_flat_number: str = f"{wing_name}-{flat_number}"
                            existing_flat = (
                                self._society_topology_repository.find_flat_by_wing_and_number(
                                    database_cursor=database_cursor,
                                    wing_id=resolved_wing_id,
                                    flat_number=prefixed_flat_number,
                                )
                            )
                        if existing_flat:
                            resolved_flat_id: int = int(existing_flat["flat_id"])
                            matched_flat_number: str = str(existing_flat["flat_number"])
                            if existing_flat.get("occupancy_status") == "VACANT":
                                self._society_topology_repository.update_flat_details(
                                    database_cursor=database_cursor,
                                    society_id=target_society_id,
                                    flat_id=resolved_flat_id,
                                    flat_number=matched_flat_number,
                                    floor_number=existing_flat.get("floor_number"),
                                    occupancy_status="OWNER_OCCUPIED",
                                )
                        else:
                            inferred_floor: int = self._infer_floor_number(flat_number)
                            matched_flat_number = flat_number
                            resolved_flat_id = self._society_topology_repository.insert_flat(
                                database_cursor=database_cursor,
                                society_id=target_society_id,
                                wing_id=resolved_wing_id,
                                flat_number=flat_number,
                                floor_number=inferred_floor,
                                occupancy_status="OWNER_OCCUPIED",
                            )

                        synced_flats.append(
                            {
                                "wing_id": resolved_wing_id,
                                "wing_name": wing_name,
                                "flat_id": resolved_flat_id,
                                "flat_number": matched_flat_number,
                            }
                        )

                    if synced_flats:
                        primary_flat_id: int = int(synced_flats[0]["flat_id"])
                        self._society_topology_repository.update_user_flat_id(
                            database_cursor=database_cursor,
                            user_id=target_user_id,
                            flat_id=primary_flat_id,
                        )

                        existing_resident_record = (
                            self._society_topology_repository.find_user_by_society_phone_and_role(
                                database_cursor=database_cursor,
                                society_id=target_society_id,
                                phone_number=pending_user_record["phone_number"],
                                user_role="RESIDENT",
                            )
                        )
                        if not existing_resident_record:
                            resolved_name: str = (
                                updated_full_name
                                or pending_user_record.get("full_name")
                                or "Society Admin"
                            )
                            self._society_topology_repository.insert_resident_user(
                                database_cursor=database_cursor,
                                society_id=target_society_id,
                                flat_id=primary_flat_id,
                                full_name=resolved_name,
                                phone_number=pending_user_record["phone_number"],
                                password_hash=new_password_hash,
                                resident_type="OWNER",
                                approval_status="APPROVED",
                            )

            # Retrieve active user record post-update (including linked flat_id)
            activated_user_record: Optional[Dict[str, Any]] = (
                self._society_topology_repository.find_user_by_id(
                    database_cursor=database_cursor,
                    user_id=target_user_id,
                )
            )
            if not activated_user_record:
                return False, "Failed to retrieve activated user record.", None

            response_payload: Dict[str, Any] = self._build_authenticated_response(
                database_cursor=database_cursor,
                authenticated_user_record=activated_user_record,
                society_details=society_details,
            )
            response_payload["synced_flats"] = synced_flats

        return True, "Society Admin account activated successfully.", response_payload
