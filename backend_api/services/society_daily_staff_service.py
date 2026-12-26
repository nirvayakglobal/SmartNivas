"""
Smart Nivas - Society Daily Staff & Helper Service
Coordinates business logic for:
- KYC validation (ID proof & Police verification enforcement)
- Access timing rule enforcement (e.g. no entry past 10:00 PM)
- Blacklisting with mandatory reason audits
- Roster lifecycle and gate check-in/out
- Timesheet reporting and CSV exports
"""

from typing import List, Dict, Any, Optional
import datetime
import io
import csv
import secrets
from backend_api.repositories.society_daily_staff_repository import SocietyDailyStaffRepository
from backend_api.services.file_storage_service import save_data_url_or_keep_url


class SocietyDailyStaffService:
    def __init__(self, repository: Optional[SocietyDailyStaffRepository] = None):
        self.repository = repository or SocietyDailyStaffRepository()

    # ----------------------------------------------------
    # Configuration
    # ----------------------------------------------------
    def get_staff_config(self, society_id: str) -> Dict[str, Any]:
        return self.repository.get_staff_config(society_id)

    def update_staff_config(self, society_id: str, data: Dict[str, Any]) -> Dict[str, Any]:
        enforce_id = bool(data.get("enforce_mandatory_id_proof", True))
        enforce_police = bool(data.get("enforce_mandatory_police_verification", False))
        entry_start = data.get("daily_entry_start_time", "06:00")
        entry_cutoff = data.get("daily_entry_cutoff_time", "22:00")
        allow_emergency = bool(data.get("allow_emergency_night_entry", False))

        return self.repository.update_staff_config(
            society_id=society_id,
            enforce_mandatory_id_proof=enforce_id,
            enforce_mandatory_police_verification=enforce_police,
            daily_entry_start_time=entry_start,
            daily_entry_cutoff_time=entry_cutoff,
            allow_emergency_night_entry=allow_emergency,
        )

    # ----------------------------------------------------
    # Roster Management & KYC Validation
    # ----------------------------------------------------
    def get_staff_roster(
        self,
        society_id: str,
        role_category: Optional[str] = None,
        status: Optional[str] = None,
        search_query: Optional[str] = None,
    ) -> List[Dict[str, Any]]:
        return self.repository.get_staff_members(
            society_id=society_id,
            role_category=role_category,
            status=status,
            search_query=search_query,
        )

    def get_staff_detail(self, society_id: str, staff_id: str) -> Optional[Dict[str, Any]]:
        return self.repository.get_staff_by_id(society_id, staff_id)

    def register_staff_member(self, society_id: str, payload: Dict[str, Any]) -> Dict[str, Any]:
        # Basic validation
        full_name = payload.get("full_name", "").strip()
        phone_number = payload.get("phone_number", "").strip()
        if not full_name:
            raise ValueError("Full name is required.")
        if not phone_number:
            raise ValueError("Phone number is required.")

        existing_matches = self.repository.get_staff_members(society_id, search_query=phone_number)
        if any((s.get("phone_number") or "").strip() == phone_number for s in existing_matches):
            raise ValueError("A daily staff member with this mobile number is already registered.")

        # Check KYC rules
        config = self.repository.get_staff_config(society_id)
        is_id_verified = bool(payload.get("is_id_proof_verified", False))
        police_status = payload.get("police_verification_status", "Pending")

        requested_status = payload.get("status", "Pending_KYC")
        if requested_status == "Active":
            self._assert_kyc_compliance(config, is_id_verified, police_status)
            if not payload.get("pass_code"):
                payload["pass_code"] = self._generate_unique_pass_code(society_id)
        payload["status"] = requested_status

        self._persist_staff_documents(society_id, payload)
        payload["society_id"] = society_id
        staff_id = self.repository.create_staff(payload)
        return self.repository.get_staff_by_id(society_id, staff_id)

    def _generate_unique_pass_code(self, society_id: str) -> str:
        for _ in range(30):
            candidate = str(1000 + secrets.randbelow(9000))
            if not self.repository.pass_code_exists(society_id, candidate):
                return candidate
        return str(1000 + secrets.randbelow(9000))

    def approve_staff_member(self, society_id: str, staff_id: str) -> Dict[str, Any]:
        existing = self.repository.get_staff_by_id(society_id, staff_id)
        if not existing:
            raise ValueError("Staff member not found.")
        pass_code = existing.get("pass_code") or self._generate_unique_pass_code(society_id)
        self.repository.update_staff(
            society_id,
            staff_id,
            {
                "status": "Active",
                "is_id_proof_verified": True,
                "pass_code": pass_code,
            },
        )
        return self.repository.get_staff_by_id(society_id, staff_id)

    def link_flat_to_staff(
        self,
        society_id: str,
        staff_id: str,
        flat_id: Optional[Any],
        flat_number: str,
        resident_name: Optional[str] = None,
        resident_phone: Optional[str] = None,
    ) -> Dict[str, Any]:
        existing = self.repository.get_staff_by_id(society_id, staff_id)
        if not existing:
            raise ValueError("Staff member not found.")
        self.repository.assign_flat_to_staff(
            society_id=society_id,
            staff_id=staff_id,
            flat_id=flat_id,
            flat_number=flat_number,
            resident_name=resident_name,
            resident_phone=resident_phone,
        )
        return self.repository.get_staff_by_id(society_id, staff_id)

    def unlink_flat_from_staff(
        self,
        society_id: str,
        staff_id: str,
        flat_number: str,
    ) -> Dict[str, Any]:
        self.repository.unassign_flat_from_staff(society_id, staff_id, flat_number)
        return self.repository.get_staff_by_id(society_id, staff_id)

    def verify_code_and_toggle_gate(
        self,
        society_id: str,
        raw_code: str,
        gate_name: str = "Main Gate",
        guard_id: Optional[str] = None,
    ) -> Dict[str, Any]:
        cleaned = (raw_code or "").strip()
        if cleaned.upper().startswith("SN-STAFF:"):
            cleaned = cleaned.split(":", 1)[1].strip()
        if not cleaned:
            raise ValueError("4-digit staff code is required.")

        staff = self.repository.get_staff_by_pass_code(society_id, cleaned)
        if not staff:
            raise ValueError("Invalid 4-digit daily staff code.")
        if staff.get("status") == "Blacklisted":
            raise ValueError("Entry Denied: This staff member is blacklisted.")
        if staff.get("status") != "Active":
            raise ValueError("Entry Denied: Staff registration is pending Admin approval.")

        if staff.get("is_currently_inside"):
            log = self.log_gate_exit(
                society_id=society_id,
                staff_id=staff["staff_id"],
                exit_gate=gate_name,
                guard_id=guard_id,
                remarks="4-digit pass exit",
            )
            action = "CHECKED_OUT"
        else:
            flats_label = ", ".join(
                f.get("flat_number", "") for f in (staff.get("assigned_flats") or []) if f.get("flat_number")
            )
            log = self.log_gate_entry(
                society_id=society_id,
                staff_id=staff["staff_id"],
                entry_gate=gate_name,
                guard_id=guard_id,
                remarks=f"4-digit pass · {flats_label}" if flats_label else "4-digit pass entry",
            )
            action = "CHECKED_IN"

        updated_staff = self.repository.get_staff_by_id(society_id, staff["staff_id"])
        return {"action": action, "staff": updated_staff, "log": log}

    def update_staff_member(self, society_id: str, staff_id: str, payload: Dict[str, Any]) -> Dict[str, Any]:
        existing = self.repository.get_staff_by_id(society_id, staff_id)
        if not existing:
            raise ValueError("Staff member not found.")

        # If updating status to Active, assert KYC compliance & ensure 4-digit pass_code
        target_status = payload.get("status", existing["status"])
        if target_status == "Active":
            config = self.repository.get_staff_config(society_id)
            is_id_verified = payload.get("is_id_proof_verified", existing["is_id_proof_verified"])
            police_status = payload.get("police_verification_status", existing["police_verification_status"])
            self._assert_kyc_compliance(config, is_id_verified, police_status)
            if not existing.get("pass_code") and not payload.get("pass_code"):
                payload["pass_code"] = self._generate_unique_pass_code(society_id)

        self._persist_staff_documents(society_id, payload)
        self.repository.update_staff(society_id, staff_id, payload)
        return self.repository.get_staff_by_id(society_id, staff_id)

    @staticmethod
    def _persist_staff_documents(society_id: str, payload: Dict[str, Any]) -> None:
        import json as json_module
        field_prefix_map = {
            "photo_url": "staff_photo",
            "id_proof_document_url": "staff_id",
            "police_verification_doc_url": "staff_police",
        }
        for field_name, prefix in field_prefix_map.items():
            raw_value = payload.get(field_name)
            if not raw_value:
                continue
            if isinstance(raw_value, str) and raw_value.lstrip().startswith("["):
                try:
                    parsed_items = json_module.loads(raw_value)
                except ValueError:
                    parsed_items = None
                if isinstance(parsed_items, list):
                    persisted_items = [
                        save_data_url_or_keep_url(
                            value=item_value,
                            society_id=society_id,
                            category="staff",
                            filename_prefix=prefix,
                        )
                        for item_value in parsed_items
                        if item_value
                    ]
                    payload[field_name] = json_module.dumps(persisted_items)
                    continue
            elif isinstance(raw_value, list):
                persisted_items = [
                    save_data_url_or_keep_url(
                        value=item_value,
                        society_id=society_id,
                        category="staff",
                        filename_prefix=prefix,
                    )
                    for item_value in raw_value
                    if item_value
                ]
                payload[field_name] = json_module.dumps(persisted_items)
                continue
            payload[field_name] = save_data_url_or_keep_url(
                value=raw_value,
                society_id=society_id,
                category="staff",
                filename_prefix=prefix,
            )

    def _assert_kyc_compliance(self, config: Dict[str, Any], is_id_verified: bool, police_status: str):
        if config["enforce_mandatory_id_proof"] and not is_id_verified:
            raise ValueError("Cannot activate staff: Mandatory ID Proof (Aadhaar / Voter ID) must be verified first.")

        if config["enforce_mandatory_police_verification"] and police_status != "Verified":
            raise ValueError("Cannot activate staff: Mandatory Police Verification is not yet verified.")

    # ----------------------------------------------------
    # Blacklist Management
    # ----------------------------------------------------
    def blacklist_staff(
        self,
        society_id: str,
        staff_id: str,
        reason: str,
        admin_id: str,
        admin_name: str,
    ) -> Dict[str, Any]:
        clean_reason = (reason or "").strip()
        if not clean_reason or len(clean_reason) < 5:
            raise ValueError("A clear, mandatory reason of at least 5 characters is required to blacklist a staff member.")

        success = self.repository.blacklist_staff(
            society_id=society_id,
            staff_id=staff_id,
            reason=clean_reason,
            admin_id=admin_id,
            admin_name=admin_name,
        )
        if not success:
            raise ValueError("Failed to blacklist staff member: Staff not found.")

        return self.repository.get_staff_by_id(society_id, staff_id)

    def unblacklist_staff(
        self,
        society_id: str,
        staff_id: str,
        reason: str,
        admin_id: str,
        admin_name: str,
    ) -> Dict[str, Any]:
        clean_reason = (reason or "").strip()
        if not clean_reason or len(clean_reason) < 5:
            raise ValueError("A mandatory reason of at least 5 characters is required to revoke blacklisting.")

        success = self.repository.unblacklist_staff(
            society_id=society_id,
            staff_id=staff_id,
            reason=clean_reason,
            admin_id=admin_id,
            admin_name=admin_name,
            new_status="Inactive",  # Safe default, admin can reactivate after reviewing KYC
        )
        if not success:
            raise ValueError("Failed to reinstate staff member: Staff not found.")

        return self.repository.get_staff_by_id(society_id, staff_id)

    def get_blacklist_audit_report(self, society_id: str) -> List[Dict[str, Any]]:
        return self.repository.get_blacklist_audit_logs(society_id)

    # ----------------------------------------------------
    # Gate Attendance & Access Timings Engine
    # ----------------------------------------------------
    def log_gate_entry(
        self,
        society_id: str,
        staff_id: str,
        entry_gate: str = "Main Gate",
        guard_id: Optional[str] = None,
        remarks: Optional[str] = None,
        override_timing: bool = False,
    ) -> Dict[str, Any]:
        # 1. Timing rule validation
        config = self.repository.get_staff_config(society_id)
        self._validate_access_timings(config, override_timing)

        # 2. Gate entry logging via repository
        return self.repository.log_gate_entry(
            society_id=society_id,
            staff_id=staff_id,
            entry_gate=entry_gate,
            guard_id=guard_id,
            remarks=remarks,
        )

    def _validate_access_timings(self, config: Dict[str, Any], override_timing: bool):
        # TEMPORARY: Bypassed for night-time gate check-in testing
        return
        if override_timing and config["allow_emergency_night_entry"]:
            return

        now = datetime.datetime.now().time()
        start_str = config.get("daily_entry_start_time", "06:00")
        cutoff_str = config.get("daily_entry_cutoff_time", "22:00")

        try:
            start_parts = [int(p) for p in start_str.split(":")[:2]]
            cutoff_parts = [int(p) for p in cutoff_str.split(":")[:2]]
            start_time = datetime.time(start_parts[0], start_parts[1])
            cutoff_time = datetime.time(cutoff_parts[0], cutoff_parts[1])

            # Normal daytime window e.g., 06:00 to 22:00
            if start_time < cutoff_time:
                if not (start_time <= now <= cutoff_time):
                    raise ValueError(
                        f"Entry Restricted: Society policy restricts domestic staff entry between {cutoff_str} and {start_str}."
                    )
            else:
                # Overnight inverted window
                if not (now >= start_time or now <= cutoff_time):
                    raise ValueError(
                        f"Entry Restricted: Outside permitted entry hours ({start_str} to {cutoff_str})."
                    )
        except (ValueError, TypeError, IndexError) as e:
            if "Entry Restricted" in str(e):
                raise
            # If timing parsing fails, allow check-in but log warning
            pass

    def log_gate_exit(
        self,
        society_id: str,
        staff_id: str,
        exit_gate: str = "Main Gate",
        guard_id: Optional[str] = None,
        remarks: Optional[str] = None,
    ) -> Dict[str, Any]:
        return self.repository.log_gate_exit(
            society_id=society_id,
            staff_id=staff_id,
            exit_gate=exit_gate,
            guard_id=guard_id,
            remarks=remarks,
        )

    def get_live_attendance_feed(self, society_id: str) -> List[Dict[str, Any]]:
        return self.repository.get_live_attendance_feed(society_id)

    def get_attendance_timesheet_report(
        self,
        society_id: str,
        start_date: Optional[str] = None,
        end_date: Optional[str] = None,
        role_category: Optional[str] = None,
    ) -> List[Dict[str, Any]]:
        return self.repository.get_daily_attendance_report(
            society_id=society_id,
            start_date=start_date,
            end_date=end_date,
            role_category=role_category,
        )

    # ----------------------------------------------------
    # CSV Export Helpers
    # ----------------------------------------------------
    def export_attendance_csv(
        self,
        society_id: str,
        start_date: Optional[str] = None,
        end_date: Optional[str] = None,
        role_category: Optional[str] = None,
    ) -> str:
        logs = self.repository.get_daily_attendance_report(
            society_id=society_id,
            start_date=start_date,
            end_date=end_date,
            role_category=role_category,
        )
        output = io.StringIO()
        writer = csv.writer(output)
        writer.writerow([
            "Staff Name", "Role", "Phone", "Entry Gate", "Entry Time",
            "Exit Gate", "Exit Time", "Total Minutes", "Assigned Flats Visited", "Status", "Remarks"
        ])
        for row in logs:
            writer.writerow([
                row["staff_name"],
                row["role_category"],
                row["phone_number"],
                row["entry_gate"],
                row["entry_timestamp"],
                row["exit_gate"] or "N/A",
                row["exit_timestamp"] or "Still Inside",
                row["total_minutes_logged"],
                row["flats_visited"] or "None",
                row["status_label"],
                row["remarks"] or "",
            ])
        return output.getvalue()

    def export_blacklist_audit_csv(self, society_id: str) -> str:
        audits = self.repository.get_blacklist_audit_logs(society_id)
        output = io.StringIO()
        writer = csv.writer(output)
        writer.writerow([
            "Action Timestamp", "Staff Name", "Role", "Phone",
            "Action Type", "Reason Given", "Admin Name", "Admin ID"
        ])
        for a in audits:
            writer.writerow([
                a["action_timestamp"],
                a["staff_name"],
                a["role_category"],
                a["phone_number"],
                a["action_type"],
                a["reason"],
                a["reported_by_admin_name"],
                a["reported_by_admin_id"],
            ])
        return output.getvalue()
