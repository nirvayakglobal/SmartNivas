"""
Gate Security and Resident Visitor Operations Service for Smart Nivas
Business logic layer for:
- Walk-in visitor creation and status checks
- Passcode validation
- Instant Resident Approval / Denial / Leave at Gate
- Active campus visitor listing and check-out
- Flat & resident directory lookup
"""

from typing import Any, Dict, List, Optional, Tuple
from datetime import datetime, timedelta, timezone
import logging
import secrets

from backend_api.repositories.device_fcm_token_repository import (
    DeviceFcmTokenRepository,
)
from backend_api.repositories.gate_visitor_and_preapproval_repository import (
    GateVisitorAndPreapprovalRepository,
)
from backend_api.repositories.society_topology_and_user_repository import (
    SocietyTopologyAndUserRepository,
)
from backend_api.services.file_storage_service import save_data_url_or_keep_url
from backend_api.services.fcm_push_notification_service import (
    FcmPushNotificationService,
)

logger = logging.getLogger(__name__)


class GateSecurityOperationsService:
    """
    Orchestrates business operations for security guards and resident visitors.
    """

    def __init__(
        self,
        gate_repository: Optional[GateVisitorAndPreapprovalRepository] = None,
        topology_repository: Optional[SocietyTopologyAndUserRepository] = None,
        device_token_repository: Optional[DeviceFcmTokenRepository] = None,
        fcm_notification_service: Optional[FcmPushNotificationService] = None,
    ) -> None:
        self.gate_repository = gate_repository or GateVisitorAndPreapprovalRepository()
        self.topology_repository = (
            topology_repository or SocietyTopologyAndUserRepository()
        )
        self.device_token_repository = (
            device_token_repository or DeviceFcmTokenRepository()
        )
        self.fcm_notification_service = (
            fcm_notification_service
            or FcmPushNotificationService(
                device_token_repository=self.device_token_repository
            )
        )

    def get_flats_directory(self, society_id: int) -> List[Dict[str, Any]]:
        return self.gate_repository.get_flats_with_residents_for_society(society_id)

    def get_past_visitors_for_flat(
        self, flat_id: int, society_id: Optional[int] = None
    ) -> List[Dict[str, Any]]:
        return self.gate_repository.get_frequent_past_visitors_for_flat(
            flat_id, society_id=society_id
        )

    def register_walkin_visitor(
        self,
        society_id: int,
        guard_user_id: int,
        flat_id: int,
        visitor_full_name: str,
        visitor_phone_number: str,
        visitor_category: str,
        company_brand_name: Optional[str] = None,
        vehicle_registration_number: Optional[str] = None,
        visitor_photo_url: Optional[str] = None,
        entry_gate_id: Optional[int] = None,
    ) -> Tuple[bool, str, Optional[Dict[str, Any]]]:
        if not flat_id or not visitor_full_name or not visitor_category:
            return False, "Flat ID, visitor full name, and category are required.", None

        valid_categories = {"GUEST", "DELIVERY", "CAB", "SERVICE"}
        category_clean = visitor_category.upper().strip()
        if category_clean not in valid_categories:
            return False, f"Category must be one of: {', '.join(valid_categories)}", None

        try:
            stored_photo_url = save_data_url_or_keep_url(
                value=visitor_photo_url,
                society_id=society_id,
                category="visitors",
                filename_prefix="visitor",
            )
            visit_log_id = self.gate_repository.create_walkin_visit_log(
                society_id=society_id,
                flat_id=flat_id,
                entry_guard_user_id=guard_user_id,
                visitor_full_name=visitor_full_name.strip(),
                visitor_phone_number=visitor_phone_number.strip(),
                visitor_category=category_clean,
                company_brand_name=company_brand_name,
                vehicle_registration_number=vehicle_registration_number,
                visitor_photo_url=stored_photo_url,
                entry_gate_id=entry_gate_id,
            )
        except ValueError as validation_error:
            return False, str(validation_error), None

        log = self.gate_repository.get_visit_log_by_id(visit_log_id)
        self._notify_residents_of_walkin(
            flat_id=int(flat_id),
            visit_log_id=visit_log_id,
            visitor_full_name=visitor_full_name.strip(),
            visitor_category=category_clean,
            visit_log_record=log,
        )
        return True, "Walk-in visitor recorded; waiting for resident approval.", log

    def check_visit_status(
        self, visit_log_id: int, society_id: Optional[int] = None
    ) -> Tuple[bool, str, Optional[Dict[str, Any]]]:
        log = self.gate_repository.get_visit_log_by_id(
            visit_log_id, society_id=society_id
        )
        if not log:
            return False, "Visit record not found.", None
        return True, "Visit status retrieved.", log

    def verify_preapproval_passcode(
        self,
        society_id: int,
        guard_user_id: int,
        passcode: str,
        entry_gate_id: Optional[int] = None,
    ) -> Tuple[bool, str, Optional[Dict[str, Any]]]:
        clean_code = str(passcode).strip()
        if len(clean_code) != 6 or not clean_code.isdigit():
            return False, "Passcode must be a 6-digit number.", None

        result = self.gate_repository.verify_and_consume_preapproval_passcode(
            society_id=society_id,
            guard_user_id=guard_user_id,
            passcode=clean_code,
            entry_gate_id=entry_gate_id,
        )
        if not result:
            return False, "Invalid or expired passcode. Please register as walk-in.", None

        return True, f"Passcode verified! Entry granted for Flat {result.get('flat_number')}.", result

    def get_live_campus_visitors(self, society_id: int) -> List[Dict[str, Any]]:
        return self.gate_repository.get_active_campus_visitors(society_id)

    def checkout_visitor(
        self, visit_log_id: int, guard_user_id: int, society_id: Optional[int] = None
    ) -> Tuple[bool, str]:
        success = self.gate_repository.checkout_visitor(
            visit_log_id, guard_user_id, society_id=society_id
        )
        if not success:
            return False, "Unable to check out visitor or already checked out."
        return True, "Visitor exit recorded successfully."

    # --- Resident Operations ---

    def get_pending_visitor_approvals(self, flat_id: int) -> List[Dict[str, Any]]:
        return self.gate_repository.get_pending_approvals_for_flat(flat_id)

    def decide_visitor_approval(
        self,
        visit_log_id: int,
        resident_user_id: int,
        decision: str,
        flat_id: Optional[int] = None,
        society_id: Optional[int] = None,
    ) -> Tuple[bool, str]:
        decision_clean = decision.upper().strip()
        if decision_clean not in {"APPROVED", "DENIED", "LEAVE_AT_GATE"}:
            return False, "Decision must be APPROVED, DENIED, or LEAVE_AT_GATE."

        parcel_otp = None
        if decision_clean == "LEAVE_AT_GATE":
            parcel_otp = f"{1000 + secrets.randbelow(9000)}"

        success = self.gate_repository.update_visit_approval_status(
            visit_log_id=visit_log_id,
            status=decision_clean,
            decided_by_resident_user_id=resident_user_id,
            parcel_otp=parcel_otp,
            flat_id=flat_id,
            society_id=society_id,
        )
        if not success:
            return False, "Visitor request not pending or already resolved."

        updated_visit_log = self.gate_repository.get_visit_log_by_id(visit_log_id)
        self._notify_guard_of_decision(
            visit_log_id=visit_log_id,
            decision_status=decision_clean,
            parcel_otp=parcel_otp,
            visit_log_record=updated_visit_log,
        )
        return True, f"Visitor request marked as {decision_clean}."

    def _notify_residents_of_walkin(
        self,
        flat_id: int,
        visit_log_id: int,
        visitor_full_name: str,
        visitor_category: str,
        visit_log_record: Optional[Dict[str, Any]],
    ) -> None:
        try:
            resident_device_tokens: List[str] = (
                self.device_token_repository.get_active_tokens_for_flat(flat_id)
            )
            if not resident_device_tokens:
                return

            wing_name: str = (visit_log_record or {}).get("wing_name") or ""
            flat_number: str = (visit_log_record or {}).get("flat_number") or str(flat_id)
            flat_label: str = (
                f"{wing_name}-{flat_number}" if wing_name else str(flat_number)
            )
            visitor_phone_number: str = (
                (visit_log_record or {}).get("visitor_phone_number") or ""
            )
            visitor_photo_url: str = (
                (visit_log_record or {}).get("visitor_photo_url") or ""
            )
            company_brand_name: str = (
                (visit_log_record or {}).get("company_brand_name") or ""
            )
            vehicle_registration_number: str = (
                (visit_log_record or {}).get("vehicle_registration_number") or ""
            )

            self.fcm_notification_service.send_push_to_tokens(
                device_tokens=resident_device_tokens,
                notification_title=f"Visitor at Gate: {visitor_full_name}",
                notification_body=(
                    f"{visitor_category.title()} arrival for Flat {flat_label}. "
                    "Tap to Approve or Deny."
                ),
                data_payload={
                    "event_type": "WALKIN_APPROVAL_REQUEST",
                    "visit_log_id": str(visit_log_id),
                    "flat_id": str(flat_id),
                    "flat_label": flat_label,
                    "visitor_full_name": visitor_full_name,
                    "visitor_category": visitor_category,
                    "visitor_phone_number": visitor_phone_number,
                    "visitor_photo_url": visitor_photo_url,
                    "company_brand_name": company_brand_name,
                    "vehicle_registration_number": vehicle_registration_number,
                },
                android_channel_id="visitor_gate_ring",
                data_only=True,
                ttl_seconds=60,
            )
        except Exception as notification_error:
            logger.warning(
                "Non-blocking walk-in FCM push error for visit_log_id=%s: %s",
                visit_log_id,
                notification_error,
            )

    def _notify_guard_of_decision(
        self,
        visit_log_id: int,
        decision_status: str,
        parcel_otp: Optional[str],
        visit_log_record: Optional[Dict[str, Any]],
    ) -> None:
        try:
            if not visit_log_record:
                return

            guard_device_tokens: List[str] = []
            entry_guard_user_id = visit_log_record.get("entry_guard_user_id")
            if entry_guard_user_id:
                guard_device_tokens = (
                    self.device_token_repository.get_active_tokens_for_user(
                        int(entry_guard_user_id)
                    )
                )

            society_id = visit_log_record.get("society_id")
            if not guard_device_tokens and society_id:
                guard_device_tokens = (
                    self.device_token_repository.get_active_guard_tokens_for_society(
                        int(society_id)
                    )
                )

            if not guard_device_tokens:
                return

            visitor_name: str = (
                visit_log_record.get("visitor_full_name") or "Visitor"
            )
            wing_name: str = visit_log_record.get("wing_name") or ""
            flat_number: str = visit_log_record.get("flat_number") or ""
            flat_label: str = (
                f"{wing_name}-{flat_number}" if wing_name else str(flat_number)
            )
            decision_label: str = decision_status.replace("_", " ").title()

            self.fcm_notification_service.send_push_to_tokens(
                device_tokens=guard_device_tokens,
                notification_title=f"Gate Decision: {decision_label}",
                notification_body=(
                    f"{visitor_name} (Flat {flat_label}) marked as {decision_label}."
                ),
                data_payload={
                    "event_type": "VISITOR_DECISION_UPDATE",
                    "visit_log_id": str(visit_log_id),
                    "approval_status": decision_status,
                    "visitor_full_name": visitor_name,
                    "parcel_pickup_otp": parcel_otp or "",
                },
            )
        except Exception as notification_error:
            logger.warning(
                "Non-blocking guard decision FCM push error for visit_log_id=%s: %s",
                visit_log_id,
                notification_error,
            )

    def create_guest_preapproval(
        self,
        society_id: int,
        flat_id: int,
        resident_user_id: int,
        expected_visitor_name: str,
        visitor_category: str,
        valid_hours: int = 12,
        company_brand_name: Optional[str] = None,
    ) -> Tuple[bool, str, Optional[Dict[str, Any]]]:
        if not expected_visitor_name:
            return False, "Visitor name is required.", None

        six_digit = f"{100000 + secrets.randbelow(900000)}"
        # Use UTC timestamp to align with MySQL server UTC timestamp
        valid_from = datetime.now(timezone.utc).replace(tzinfo=None)
        valid_until = valid_from + timedelta(hours=max(1, min(valid_hours, 72)))

        pre_id = self.gate_repository.create_pre_approval(
            society_id=society_id,
            flat_id=flat_id,
            resident_user_id=resident_user_id,
            expected_visitor_name=expected_visitor_name.strip(),
            visitor_category=visitor_category.upper().strip(),
            six_digit_passcode=six_digit,
            valid_from=valid_from,
            valid_until=valid_until,
            company_brand_name=company_brand_name,
        )

        return True, "Pre-approval pass created successfully.", {
            "pre_approval_id": pre_id,
            "passcode": six_digit,
            "valid_from": valid_from.isoformat(),
            "valid_until": valid_until.isoformat(),
            "visitor_name": expected_visitor_name,
        }

    def get_resident_activity_history(self, flat_id: int) -> Dict[str, Any]:
        visits = self.gate_repository.get_flat_visit_history(flat_id)
        preapprovals = self.gate_repository.get_resident_preapprovals(flat_id)
        return {
            "visits": visits,
            "pre_approvals": preapprovals,
        }
