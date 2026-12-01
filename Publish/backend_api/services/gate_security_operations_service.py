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
import random

from backend_api.repositories.gate_visitor_and_preapproval_repository import (
    GateVisitorAndPreapprovalRepository,
)
from backend_api.repositories.society_topology_and_user_repository import (
    SocietyTopologyAndUserRepository,
)


class GateSecurityOperationsService:
    """
    Orchestrates business operations for security guards and resident visitors.
    """

    def __init__(
        self,
        gate_repository: Optional[GateVisitorAndPreapprovalRepository] = None,
        topology_repository: Optional[SocietyTopologyAndUserRepository] = None,
    ) -> None:
        self.gate_repository = gate_repository or GateVisitorAndPreapprovalRepository()
        self.topology_repository = (
            topology_repository or SocietyTopologyAndUserRepository()
        )

    def get_flats_directory(self, society_id: int) -> List[Dict[str, Any]]:
        return self.gate_repository.get_flats_with_residents_for_society(society_id)

    def get_past_visitors_for_flat(self, flat_id: int) -> List[Dict[str, Any]]:
        return self.gate_repository.get_frequent_past_visitors_for_flat(flat_id)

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

        visit_log_id = self.gate_repository.create_walkin_visit_log(
            society_id=society_id,
            flat_id=flat_id,
            entry_guard_user_id=guard_user_id,
            visitor_full_name=visitor_full_name.strip(),
            visitor_phone_number=visitor_phone_number.strip(),
            visitor_category=category_clean,
            company_brand_name=company_brand_name,
            vehicle_registration_number=vehicle_registration_number,
            visitor_photo_url=visitor_photo_url,
            entry_gate_id=entry_gate_id,
        )

        log = self.gate_repository.get_visit_log_by_id(visit_log_id)
        return True, "Walk-in visitor recorded; waiting for resident approval.", log

    def check_visit_status(self, visit_log_id: int) -> Tuple[bool, str, Optional[Dict[str, Any]]]:
        log = self.gate_repository.get_visit_log_by_id(visit_log_id)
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

    def checkout_visitor(self, visit_log_id: int, guard_user_id: int) -> Tuple[bool, str]:
        success = self.gate_repository.checkout_visitor(visit_log_id, guard_user_id)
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
    ) -> Tuple[bool, str]:
        decision_clean = decision.upper().strip()
        if decision_clean not in {"APPROVED", "DENIED", "LEAVE_AT_GATE"}:
            return False, "Decision must be APPROVED, DENIED, or LEAVE_AT_GATE."

        parcel_otp = None
        if decision_clean == "LEAVE_AT_GATE":
            parcel_otp = f"{random.randint(1000, 9999)}"

        success = self.gate_repository.update_visit_approval_status(
            visit_log_id=visit_log_id,
            status=decision_clean,
            decided_by_resident_user_id=resident_user_id,
            parcel_otp=parcel_otp,
        )
        if not success:
            return False, "Visitor request not pending or already resolved."
        return True, f"Visitor request marked as {decision_clean}."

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

        six_digit = f"{random.randint(100000, 999999)}"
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
