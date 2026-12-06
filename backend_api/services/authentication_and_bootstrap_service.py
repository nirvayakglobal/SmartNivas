"""
Authentication and Bootstrap Service for Smart Nivas
Business Logic Layer (Single Responsibility Principle) orchestrating authentication,
password verification/hashing, and atomic zero-knowledge Society Admin bootstrap activation.
Follows SOLID principles (DIP constructor injection), ACID principles, and SKILL.md standards.
"""

from typing import Any, Dict, Optional, Tuple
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
        return {
            "access_token": jwt_access_token,
            "token_type": "Bearer",
            "user": {
                "user_id": authenticated_user_record["user_id"],
                "full_name": authenticated_user_record["full_name"],
                "phone_number": authenticated_user_record["phone_number"],
                "user_role": authenticated_user_record["user_role"],
                "society_id": authenticated_user_record["society_id"],
                "flat_id": authenticated_user_record["flat_id"],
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

    def authenticate_user_credentials(
        self,
        phone_number: str,
        plaintext_password: str,
        society_unique_code: Optional[str] = None,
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

            # Find matching active user record with correct password
            authenticated_user_record: Optional[Dict[str, Any]] = None
            for candidate_user_record in matching_user_records:
                stored_password_hash: str = candidate_user_record["password_hash"]
                if check_password_hash(stored_password_hash, plaintext_password):
                    authenticated_user_record = candidate_user_record
                    break

            if not authenticated_user_record:
                return False, "Invalid phone number or password.", None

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
            approved_resident = next(
                (
                    resident_row
                    for resident_row in resident_candidates
                    if resident_row.get("is_active")
                    and resident_row.get("approval_status") == "APPROVED"
                ),
                None,
            )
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

    def activate_society_admin_via_bootstrap_token(
        self,
        bootstrap_activation_token: str,
        new_plaintext_password: str,
        full_name: Optional[str] = None,
    ) -> Tuple[bool, str, Optional[Dict[str, Any]]]:
        """
        Activates a bootstrap-pending Society Admin account atomically inside ACID transaction.
        Enforces password strength and verifies token validity.
        """
        if len(new_plaintext_password.strip()) < 8:
            return False, "Password must be at least 8 characters in length.", None

        new_password_hash: str = generate_password_hash(
            new_plaintext_password,
            method="scrypt",
        )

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

            # Retrieve active user record post-update
            activated_user_record: Optional[Dict[str, Any]] = (
                self._society_topology_repository.find_user_by_id(
                    database_cursor=database_cursor,
                    user_id=target_user_id,
                )
            )

            society_details: Optional[Dict[str, Any]] = None
            if activated_user_record and activated_user_record["society_id"]:
                society_details = self._society_topology_repository.find_society_by_id(
                    database_cursor=database_cursor,
                    society_id=activated_user_record["society_id"],
                )

        if not activated_user_record:
            return False, "Failed to retrieve activated user record.", None

        # Generate fresh JWT token for immediate access
        jwt_access_token: str = generate_jwt_access_token(
            user_id=activated_user_record["user_id"],
            society_id=activated_user_record["society_id"],
            flat_id=activated_user_record["flat_id"],
            user_role=activated_user_record["user_role"],
            phone_number=activated_user_record["phone_number"],
            full_name=activated_user_record["full_name"],
        )

        response_payload: Dict[str, Any] = {
            "access_token": jwt_access_token,
            "token_type": "Bearer",
            "user": {
                "user_id": activated_user_record["user_id"],
                "full_name": activated_user_record["full_name"],
                "phone_number": activated_user_record["phone_number"],
                "user_role": activated_user_record["user_role"],
                "society_id": activated_user_record["society_id"],
                "flat_id": activated_user_record["flat_id"],
            },
            "society": society_details,
        }

        return True, "Society Admin account activated successfully.", response_payload
