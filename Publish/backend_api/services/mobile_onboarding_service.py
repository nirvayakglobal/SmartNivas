"""
Mobile Onboarding & OTP Registration Service for Smart Nivas
Business Logic Layer (Single Responsibility Principle) handling:
1. Security Guard society unique code verification
2. Member mobile number OTP generation & verification
3. Active society & topology discovery for member registration
4. ACID member self-registration with conditional Owner/Tenant KYC document uploads
"""

import os
import re
import secrets
from datetime import datetime, timedelta
from typing import Any, Dict, List, Optional, Tuple
from werkzeug.security import generate_password_hash, check_password_hash

from backend_api.database.mysql_connection_pool_manager import (
    MySQLConnectionPoolManager,
    global_database_connection_manager,
)
from backend_api.repositories.mobile_otp_verification_repository import (
    MobileOtpVerificationRepository,
)
from backend_api.repositories.society_topology_and_user_repository import (
    SocietyTopologyAndUserRepository,
)
from backend_api.repositories.device_fcm_token_repository import (
    DeviceFcmTokenRepository,
)
from backend_api.services.fcm_push_notification_service import (
    FcmPushNotificationService,
)
from backend_api.services.email_delivery_service import EmailDeliveryService
from backend_api.services.file_storage_service import save_data_url_or_keep_url


OWNER_REQUIRED_DOCUMENT_TYPES = ("AADHAAR_CARD", "FLAT_INDEX_COPY", "OWNER_PHOTO")
TENANT_REQUIRED_DOCUMENT_TYPES = (
    "AADHAAR_CARD",
    "OWNER_PHOTO",
    "RENT_AGREEMENT",
    "POLICE_VERIFICATION",
)

DOCUMENT_TYPE_TITLES = {
    "AADHAAR_CARD": "Aadhaar Card",
    "FLAT_INDEX_COPY": "Registered Flat Index Copy",
    "OWNER_PHOTO": "Member Passport Photo",
    "RENT_AGREEMENT": "Notarized Rent Agreement",
    "POLICE_VERIFICATION": "Police Verification Certificate",
}


class MobileOnboardingService:
    """
    Service orchestrating Guard society-code setup and Member OTP + KYC registration.
    """

    def __init__(
        self,
        society_topology_repository: Optional[SocietyTopologyAndUserRepository] = None,
        mobile_otp_repository: Optional[MobileOtpVerificationRepository] = None,
        database_connection_manager: MySQLConnectionPoolManager = global_database_connection_manager,
        device_token_repository: Optional[DeviceFcmTokenRepository] = None,
        fcm_push_service: Optional[FcmPushNotificationService] = None,
        email_delivery_service: Optional[EmailDeliveryService] = None,
    ) -> None:
        self._society_topology_repository: SocietyTopologyAndUserRepository = (
            society_topology_repository or SocietyTopologyAndUserRepository()
        )
        self._mobile_otp_repository: MobileOtpVerificationRepository = (
            mobile_otp_repository or MobileOtpVerificationRepository()
        )
        self._database_connection_manager: MySQLConnectionPoolManager = (
            database_connection_manager
        )
        self._device_token_repository: DeviceFcmTokenRepository = (
            device_token_repository or DeviceFcmTokenRepository()
        )
        self._fcm_push_service: FcmPushNotificationService = (
            fcm_push_service
            or FcmPushNotificationService(
                device_token_repository=self._device_token_repository
            )
        )
        self._email_delivery_service: EmailDeliveryService = (
            email_delivery_service or EmailDeliveryService()
        )

    @staticmethod
    def _normalize_phone_number(raw_phone_number: str) -> str:
        digits_only: str = re.sub(r"\D+", "", str(raw_phone_number or "").strip())
        if len(digits_only) == 12 and digits_only.startswith("91"):
            return digits_only[2:]
        return digits_only

    @staticmethod
    def _normalize_and_validate_email(raw_email: Optional[str]) -> Optional[str]:
        cleaned_email: str = str(raw_email or "").strip().lower()
        if not cleaned_email or len(cleaned_email) > 160:
            return None
        if not re.match(r"^[^@\s]+@[^@\s]+\.[^@\s]+$", cleaned_email):
            return None
        return cleaned_email

    def verify_guard_society_code(
        self,
        society_code: str,
    ) -> Tuple[bool, str, Optional[Dict[str, Any]]]:
        """
        Validates a Society Code entered during Security Guard mobile portal setup.
        """
        cleaned_code: str = str(society_code or "").strip().upper()
        if not cleaned_code:
            return False, "Society code is required.", None

        with self._database_connection_manager.database_read_scope() as database_cursor:
            society_record: Optional[Dict[str, Any]] = (
                self._society_topology_repository.find_society_by_unique_code(
                    database_cursor=database_cursor,
                    society_unique_code=cleaned_code,
                )
            )

        if not society_record:
            return (
                False,
                "Invalid Society Code. Please verify the code with your Society Admin.",
                None,
            )

        if society_record.get("license_status") == "SUSPENDED":
            return (
                False,
                "This society's subscription is currently suspended.",
                None,
            )

        return (
            True,
            "Society verified successfully.",
            {
                "society_id": society_record["society_id"],
                "society_legal_name": society_record["society_legal_name"],
                "society_unique_code": society_record["society_unique_code"],
                "city_name": society_record.get("city_name", ""),
                "state_name": society_record.get("state_name", ""),
            },
        )

    def send_member_registration_otp(
        self,
        phone_number: str,
        purpose: str = "MEMBER_REGISTRATION",
        email: Optional[str] = None,
    ) -> Tuple[bool, str, Optional[Dict[str, Any]]]:
        """
        Generates and stores a 6-digit OTP for member registration or password reset,
        delivering registration and password-reset OTPs to the user's email address.
        """
        normalized_phone: str = self._normalize_phone_number(phone_number)
        if len(normalized_phone) < 10 or len(normalized_phone) > 15:
            return False, "Please enter a valid 10-digit mobile number.", None

        normalized_purpose: str = str(purpose or "MEMBER_REGISTRATION").strip().upper()
        if normalized_purpose not in ("MEMBER_REGISTRATION", "MEMBER_LOGIN", "PASSWORD_RESET"):
            return False, "Invalid OTP purpose specified.", None

        target_email: Optional[str] = None
        if normalized_purpose == "MEMBER_REGISTRATION":
            target_email = self._normalize_and_validate_email(email)
            if not target_email:
                return False, "Please enter a valid email address for OTP verification.", None

        generated_otp_code: str = str(secrets.randbelow(900000) + 100000)
        otp_code_hash: str = generate_password_hash(generated_otp_code)
        expires_at: datetime = datetime.now() + timedelta(minutes=10)

        approved_resident_user_id: Optional[int] = None
        with self._database_connection_manager.database_transaction_scope() as database_cursor:
            if normalized_purpose in ("MEMBER_LOGIN", "PASSWORD_RESET"):
                resident_candidates = (
                    self._society_topology_repository.find_resident_users_by_phone(
                        database_cursor=database_cursor,
                        phone_number=normalized_phone,
                    )
                )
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
                        latest_status = resident_candidates[0].get(
                            "approval_status", "PENDING"
                        )
                        return (
                            False,
                            f"Account access is pending approval (Status: {latest_status}).",
                            None,
                        )
                    return (
                        False,
                        "No approved member account found for this mobile number.",
                        None,
                    )
                approved_resident_user_id = approved_resident["user_id"]
                target_email = self._normalize_and_validate_email(
                    approved_resident.get("email")
                )
                if normalized_purpose == "PASSWORD_RESET" and not target_email:
                    return (
                        False,
                        "No email address is registered for this account. Please contact your Society Admin.",
                        None,
                    )

            recent_otp_count: int = (
                self._mobile_otp_repository.count_recent_otps_for_phone(
                    database_cursor=database_cursor,
                    phone_number=normalized_phone,
                    window_minutes=10,
                )
            )
            if recent_otp_count >= 5:
                return (
                    False,
                    "Too many OTP requests. Please wait 10 minutes before trying again.",
                    None,
                )

            self._mobile_otp_repository.invalidate_pending_otps_for_phone(
                database_cursor=database_cursor,
                phone_number=normalized_phone,
                purpose=normalized_purpose,
            )
            self._mobile_otp_repository.insert_otp_verification(
                database_cursor=database_cursor,
                phone_number=normalized_phone,
                email=target_email,
                otp_code_hash=otp_code_hash,
                purpose=normalized_purpose,
                expires_at=expires_at,
            )

        otp_delivery_channel: str = "DEBUG_FALLBACK"
        push_sent_count: int = 0

        if normalized_purpose in ("MEMBER_REGISTRATION", "PASSWORD_RESET") and target_email:
            email_sent, _ = self._email_delivery_service.send_otp_email(
                recipient_email=target_email,
                otp_code=generated_otp_code,
                purpose=normalized_purpose,
            )
            if email_sent:
                otp_delivery_channel = "EMAIL"
        elif normalized_purpose == "MEMBER_LOGIN" and approved_resident_user_id is not None:
            registered_device_tokens: List[str] = (
                self._device_token_repository.get_active_tokens_for_user(
                    user_id=approved_resident_user_id
                )
            )
            if registered_device_tokens:
                delivery_summary: Dict[str, int] = (
                    self._fcm_push_service.send_push_to_tokens(
                        device_tokens=registered_device_tokens,
                        notification_title="Smart Nivas Login OTP",
                        notification_body=(
                            f"Your Smart Nivas login OTP is {generated_otp_code}. "
                            "Valid for 10 minutes."
                        ),
                        data_payload={
                            "type": "MEMBER_LOGIN_OTP",
                            "otp_code": generated_otp_code,
                            "phone_number": normalized_phone,
                        },
                    )
                )
                push_sent_count = int(delivery_summary.get("sent", 0))
                if push_sent_count > 0:
                    otp_delivery_channel = "PUSH_NOTIFICATION"

            if otp_delivery_channel != "PUSH_NOTIFICATION" and target_email:
                email_sent, _ = self._email_delivery_service.send_otp_email(
                    recipient_email=target_email,
                    otp_code=generated_otp_code,
                    purpose=normalized_purpose,
                )
                if email_sent:
                    otp_delivery_channel = "EMAIL"

        response_data: Dict[str, Any] = {
            "phone_number": normalized_phone,
            "email": target_email,
            "expires_in_seconds": 600,
            "otp_delivery_channel": otp_delivery_channel,
            "push_sent_count": push_sent_count,
        }
        # Never expose debug_otp in production; only allow in non-production dev/E2E environments
        is_production_runtime: bool = (
            os.environ.get("FLASK_ENV", "production").strip().lower() == "production"
        )
        if (
            not is_production_runtime
            and otp_delivery_channel not in ("EMAIL", "PUSH_NOTIFICATION")
        ):
            response_data["debug_otp"] = generated_otp_code

        if otp_delivery_channel == "EMAIL":
            delivery_message = f"A 6-digit OTP has been sent to {target_email}."
        elif otp_delivery_channel == "PUSH_NOTIFICATION":
            delivery_message = "Login OTP sent via push notification to your registered device."
        elif target_email:
            delivery_message = f"A 6-digit OTP has been generated for {target_email}."
        else:
            delivery_message = "OTP sent successfully to your mobile number."
        return True, delivery_message, response_data

    def verify_member_registration_otp(
        self,
        phone_number: str,
        otp_code: str,
        email: Optional[str] = None,
    ) -> Tuple[bool, str, Optional[Dict[str, Any]]]:
        """
        Verifies a 6-digit OTP and issues a single-use verification_token.
        """
        normalized_phone: str = self._normalize_phone_number(phone_number)
        cleaned_otp: str = str(otp_code or "").strip()
        normalized_email: Optional[str] = (
            self._normalize_and_validate_email(email) if email else None
        )

        if len(normalized_phone) < 10 or len(cleaned_otp) != 6:
            return False, "Valid mobile number and 6-digit OTP are required.", None

        with self._database_connection_manager.database_transaction_scope() as database_cursor:
            otp_record: Optional[Dict[str, Any]] = (
                self._mobile_otp_repository.find_latest_pending_otp_for_update(
                    database_cursor=database_cursor,
                    phone_number=normalized_phone,
                    purpose="MEMBER_REGISTRATION",
                )
            )

            if not otp_record:
                return (
                    False,
                    "No active OTP found for this registration. Please request a new OTP.",
                    None,
                )

            stored_email: Optional[str] = otp_record.get("email")
            if normalized_email and stored_email and normalized_email != stored_email.lower():
                return (
                    False,
                    "Email address does not match the email that requested the OTP.",
                    None,
                )

            if otp_record["expires_at"] < datetime.now():
                return False, "OTP has expired. Please request a new OTP.", None

            if int(otp_record["attempt_count"]) >= 5:
                return (
                    False,
                    "Maximum OTP verification attempts exceeded. Please request a new OTP.",
                    None,
                )

            if not check_password_hash(otp_record["otp_code_hash"], cleaned_otp):
                self._mobile_otp_repository.increment_otp_attempt_count(
                    database_cursor=database_cursor,
                    otp_id=otp_record["otp_id"],
                )
                return False, "Incorrect OTP. Please try again.", None

            verification_token: str = secrets.token_urlsafe(32)
            self._mobile_otp_repository.mark_otp_verified(
                database_cursor=database_cursor,
                otp_id=otp_record["otp_id"],
                verification_token=verification_token,
            )
            existing_memberships = (
                self._society_topology_repository.find_member_memberships_by_phone(
                    database_cursor=database_cursor,
                    phone_number=normalized_phone,
                )
            )

        return (
            True,
            "Email OTP verified successfully.",
            {
                "phone_number": normalized_phone,
                "email": stored_email or normalized_email,
                "verification_token": verification_token,
                "existing_memberships": existing_memberships,
            },
        )

    def list_active_societies(self) -> List[Dict[str, Any]]:
        """
        Returns all active/trial societies served by Smart Nivas for member onboarding.
        """
        with self._database_connection_manager.database_read_scope() as database_cursor:
            return self._society_topology_repository.list_active_societies_for_onboarding(
                database_cursor=database_cursor
            )

    def get_society_topology_for_onboarding(
        self,
        society_id: int,
    ) -> Tuple[bool, str, Optional[Dict[str, Any]]]:
        """
        Returns wings and flats for a chosen society during member registration.
        """
        with self._database_connection_manager.database_read_scope() as database_cursor:
            society_record: Optional[Dict[str, Any]] = (
                self._society_topology_repository.find_society_by_id(
                    database_cursor=database_cursor,
                    society_id=society_id,
                )
            )
            if not society_record or society_record.get("license_status") == "SUSPENDED":
                return False, "Selected society is unavailable.", None

            wings_list = self._society_topology_repository.get_all_wings_for_society(
                database_cursor=database_cursor,
                society_id=society_id,
            )
            flats_list = self._society_topology_repository.get_all_flats_for_society(
                database_cursor=database_cursor,
                society_id=society_id,
            )

        return (
            True,
            "Society topology fetched.",
            {
                "society": {
                    "society_id": society_record["society_id"],
                    "society_legal_name": society_record["society_legal_name"],
                    "society_unique_code": society_record["society_unique_code"],
                    "city_name": society_record.get("city_name", ""),
                    "state_name": society_record.get("state_name", ""),
                },
                "wings": wings_list,
                "flats": flats_list,
            },
        )

    def register_member_with_documents(
        self,
        phone_number: str,
        verification_token: str,
        society_id: int,
        flat_id: int,
        full_name: str,
        resident_type: str,
        plaintext_password: str,
        uploaded_documents: List[Dict[str, Any]],
        email: Optional[str] = None,
    ) -> Tuple[bool, str, Optional[Dict[str, Any]]]:
        """
        Atomically registers a new RESIDENT user in PENDING approval status
        and persists all required KYC documents to disk and database.
        """
        normalized_phone: str = self._normalize_phone_number(phone_number)
        cleaned_full_name: str = str(full_name or "").strip()
        normalized_resident_type: str = str(resident_type or "").strip().upper()
        cleaned_password: str = str(plaintext_password or "").strip()
        cleaned_token: str = str(verification_token or "").strip()
        normalized_email: Optional[str] = (
            self._normalize_and_validate_email(email) if email else None
        )

        if not cleaned_token:
            return False, "OTP verification token is required.", None
        if not cleaned_full_name:
            return False, "Full name is required.", None
        if normalized_resident_type not in ("OWNER", "TENANT"):
            return False, "Resident type must be OWNER or TENANT.", None
        if len(cleaned_password) < 4:
            return False, "Password / PIN must be at least 4 characters.", None

        required_doc_types = (
            OWNER_REQUIRED_DOCUMENT_TYPES
            if normalized_resident_type == "OWNER"
            else TENANT_REQUIRED_DOCUMENT_TYPES
        )

        documents_by_type: Dict[str, Dict[str, Any]] = {}
        for document_payload in uploaded_documents or []:
            doc_type: str = str(document_payload.get("document_type", "")).strip().upper()
            file_content: str = str(document_payload.get("file_data_url", "")).strip()
            if doc_type and file_content:
                documents_by_type[doc_type] = document_payload

        missing_document_types: List[str] = [
            DOCUMENT_TYPE_TITLES.get(doc_type, doc_type)
            for doc_type in required_doc_types
            if doc_type not in documents_by_type
        ]
        if missing_document_types:
            return (
                False,
                f"Missing required documents for {normalized_resident_type}: {', '.join(missing_document_types)}.",
                None,
            )

        password_hash: str = generate_password_hash(cleaned_password)

        with self._database_connection_manager.database_transaction_scope() as database_cursor:
            otp_record: Optional[Dict[str, Any]] = (
                self._mobile_otp_repository.find_verified_otp_by_token_for_update(
                    database_cursor=database_cursor,
                    phone_number=normalized_phone,
                    verification_token=cleaned_token,
                    purpose="MEMBER_REGISTRATION",
                )
            )
            if not otp_record or otp_record["expires_at"] < datetime.now():
                return (
                    False,
                    "Email verification session expired. Please verify your OTP again.",
                    None,
                )

            resolved_email: Optional[str] = (
                normalized_email
                or self._normalize_and_validate_email(otp_record.get("email"))
            )
            if not resolved_email:
                return False, "A valid verified email address is required.", None
            if (
                otp_record.get("email")
                and resolved_email != str(otp_record.get("email")).strip().lower()
            ):
                return (
                    False,
                    "Email address does not match the verified OTP email.",
                    None,
                )

            society_record: Optional[Dict[str, Any]] = (
                self._society_topology_repository.find_society_by_id(
                    database_cursor=database_cursor,
                    society_id=society_id,
                )
            )
            if not society_record or society_record.get("license_status") == "SUSPENDED":
                return False, "Selected society is unavailable.", None

            society_flats = self._society_topology_repository.get_all_flats_for_society(
                database_cursor=database_cursor,
                society_id=society_id,
            )
            matching_flat = next(
                (flat_row for flat_row in society_flats if int(flat_row["flat_id"]) == int(flat_id)),
                None,
            )
            if not matching_flat:
                return False, "Selected flat does not belong to this society.", None

            existing_user = (
                self._society_topology_repository.find_user_by_society_phone_and_role(
                    database_cursor=database_cursor,
                    society_id=society_id,
                    phone_number=normalized_phone,
                    user_role="RESIDENT",
                )
            )
            if existing_user:
                existing_status: str = existing_user.get("approval_status", "PENDING")
                if existing_status == "APPROVED":
                    return (
                        False,
                        "This mobile number is already registered and approved for this society. Please sign in.",
                        None,
                    )
                if existing_status == "PENDING":
                    return (
                        False,
                        "Your registration request is already pending approval from the Society Admin.",
                        None,
                    )
                # If REJECTED, allow resubmission by updating the existing record back to PENDING
                self._society_topology_repository.update_resident_user(
                    database_cursor=database_cursor,
                    society_id=society_id,
                    user_id=existing_user["user_id"],
                    full_name=cleaned_full_name,
                    phone_number=normalized_phone,
                    email=resolved_email,
                    flat_id=flat_id,
                    resident_type=normalized_resident_type,
                    approval_status="PENDING",
                )
                target_user_id: int = existing_user["user_id"]
            else:
                target_user_id = self._society_topology_repository.insert_resident_user(
                    database_cursor=database_cursor,
                    society_id=society_id,
                    flat_id=flat_id,
                    full_name=cleaned_full_name,
                    phone_number=normalized_phone,
                    email=resolved_email,
                    password_hash=password_hash,
                    resident_type=normalized_resident_type,
                    approval_status="PENDING",
                )

            for doc_type in required_doc_types:
                doc_payload = documents_by_type[doc_type]
                original_filename: str = str(
                    doc_payload.get("file_name") or f"{doc_type.lower()}.jpg"
                ).strip()
                saved_file_url: Optional[str] = save_data_url_or_keep_url(
                    value=doc_payload.get("file_data_url"),
                    society_id=society_id,
                    category="kyc",
                    filename_prefix=f"resident_{target_user_id}_{doc_type.lower()}",
                    original_filename=original_filename,
                )
                if not saved_file_url:
                    raise ValueError(f"Failed to save uploaded document: {doc_type}")

                document_title: str = str(
                    doc_payload.get("document_title")
                    or DOCUMENT_TYPE_TITLES.get(doc_type, doc_type)
                ).strip()
                file_size_bytes: Optional[int] = doc_payload.get("file_size_bytes")

                self._society_topology_repository.insert_resident_document(
                    database_cursor=database_cursor,
                    society_id=society_id,
                    user_id=target_user_id,
                    document_type=doc_type,
                    document_title=document_title,
                    file_name=original_filename,
                    file_path_or_url=saved_file_url,
                    file_size_bytes=file_size_bytes,
                    uploaded_by_user_id=target_user_id,
                )

            self._mobile_otp_repository.consume_verification_token(
                database_cursor=database_cursor,
                otp_id=otp_record["otp_id"],
            )

        wing_name: str = str(matching_flat.get("wing_name") or "").strip()
        flat_number: str = str(matching_flat.get("flat_number") or "").strip()
        unit_label: str = (
            f"{wing_name}-{flat_number}"
            if wing_name and flat_number
            else flat_number or wing_name or f"Flat #{flat_id}"
        )

        try:
            approver_device_tokens: List[str] = (
                self._device_token_repository.get_active_resident_approver_tokens_for_society(
                    society_id=society_id
                )
            )
            if approver_device_tokens:
                self._fcm_push_service.send_push_to_tokens(
                    device_tokens=approver_device_tokens,
                    notification_title="New Member Approval Request",
                    notification_body=(
                        f"{cleaned_full_name} ({normalized_resident_type.title()}) "
                        f"requested access for {unit_label} in "
                        f"{society_record['society_legal_name']}."
                    ),
                    data_payload={
                        "notification_type": "MEMBER_APPROVAL_REQUEST",
                        "society_id": str(society_id),
                        "user_id": str(target_user_id),
                        "flat_id": str(flat_id),
                        "resident_type": normalized_resident_type,
                    },
                )
        except Exception:
            pass

        return (
            True,
            "Registration submitted successfully! Your account is pending approval from the Society Admin.",
            {
                "user_id": target_user_id,
                "username": normalized_phone,
                "email": resolved_email,
                "approval_status": "PENDING",
                "society_legal_name": society_record["society_legal_name"],
                "wing_name": matching_flat.get("wing_name", ""),
                "flat_number": matching_flat.get("flat_number", ""),
            },
        )
