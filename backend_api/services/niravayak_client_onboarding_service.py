"""
Niravayak Client Onboarding Service for Smart Nivas
Business Logic Layer (Single Responsibility Principle) handling:
- Lead stage updates and conversions
- Multi-step client onboarding inside ACID transaction scope
  (Society creation + Plan flag inheritance + Bootstrap Admin creation + B2B Invoice generation)
- Entitlement flag updates
- Plan creation and invoice status management

Follows SOLID principles (DIP constructor injection), ACID principles, and SKILL.md standards.
"""

import math
import re
import secrets
import string
from datetime import datetime, timezone, timedelta
from typing import Any, Dict, List, Optional, Tuple

from backend_api.repositories.niravayak_crm_and_licensing_repository import (
    NiravayakCrmAndLicensingRepository,
)
from backend_api.repositories.committee_rbac_repository import (
    CommitteeRbacRepository,
)
from backend_api.database.apply_committee_rbac_migration import (
    seed_default_roles_for_society,
)
from backend_api.database.mysql_connection_pool_manager import (
    MySQLConnectionPoolManager,
    global_database_connection_manager,
)
from backend_api.services.file_storage_service import (
    save_data_url_or_keep_url,
    delete_uploaded_file_if_local,
)

VALID_ONBOARDING_DOCUMENT_TYPES = {
    "SIGNED_CONTRACT",
    "REGISTRATION_CERTIFICATE",
    "PAN_CARD",
    "GST_CERTIFICATE",
    "AUTHORIZATION_LETTER",
    "OTHER",
}

SOCIETY_NAME_STOP_WORDS = {
    "THE",
    "OF",
    "AND",
    "RWA",
    "CHS",
    "CO",
    "OP",
    "COOP",
    "HOUSING",
    "SOCIETY",
    "ASSOCIATION",
    "APARTMENT",
    "APARTMENTS",
    "RESIDENCY",
    "RESIDENCES",
    "OWNERS",
    "WELFARE",
}


class NiravayakClientOnboardingService:
    """
    Service orchestrating B2B CRM sales workflows, plan management,
    and atomic multi-step client onboarding.
    """

    def __init__(
        self,
        crm_repository: NiravayakCrmAndLicensingRepository,
        database_connection_manager: MySQLConnectionPoolManager = global_database_connection_manager,
        committee_rbac_repository: Optional[CommitteeRbacRepository] = None,
    ) -> None:
        self._crm_repository: NiravayakCrmAndLicensingRepository = crm_repository
        self._database_connection_manager: MySQLConnectionPoolManager = (
            database_connection_manager
        )
        self._committee_rbac_repository: CommitteeRbacRepository = (
            committee_rbac_repository or CommitteeRbacRepository()
        )

    # -------------------------------------------------------------------------
    # LEAD MANAGEMENT
    # -------------------------------------------------------------------------

    def retrieve_all_pipeline_leads(self) -> List[Dict[str, Any]]:
        with self._database_connection_manager.database_read_scope() as database_cursor:
            crm_leads_list: List[Dict[str, Any]] = (
                self._crm_repository.get_all_crm_leads(database_cursor)
            )
            return crm_leads_list

    def capture_new_crm_lead(
        self,
        prospective_society_name: str,
        city_name: str,
        contact_person_name: str,
        contact_phone_number: str,
        contact_email_address: Optional[str] = None,
        follow_up_notes: Optional[str] = None,
    ) -> Tuple[bool, str, Optional[int]]:
        if not prospective_society_name.strip() or not contact_phone_number.strip():
            return False, "Prospective society name and phone number are required.", None

        with self._database_connection_manager.database_transaction_scope() as database_cursor:
            new_lead_id: int = self._crm_repository.create_crm_lead(
                database_cursor=database_cursor,
                prospective_society_name=prospective_society_name.strip(),
                city_name=city_name.strip(),
                contact_person_name=contact_person_name.strip(),
                contact_phone_number=contact_phone_number.strip(),
                contact_email_address=(
                    contact_email_address.strip() if contact_email_address else None
                ),
                pipeline_stage="NEW_LEAD",
                follow_up_notes=follow_up_notes.strip() if follow_up_notes else None,
            )
            return True, "Prospective lead captured successfully.", new_lead_id

    def update_lead_pipeline_stage(
        self,
        lead_id: int,
        pipeline_stage: str,
        follow_up_notes: Optional[str] = None,
    ) -> Tuple[bool, str]:
        valid_pipeline_stages = {
            "NEW_LEAD",
            "DEMO_SCHEDULED",
            "PROPOSAL_SENT",
            "WON",
            "LOST",
        }
        if pipeline_stage not in valid_pipeline_stages:
            return False, f"Invalid pipeline stage. Allowed: {valid_pipeline_stages}"

        with self._database_connection_manager.database_transaction_scope() as database_cursor:
            affected_row_count: int = (
                self._crm_repository.update_crm_lead_stage_and_notes(
                    database_cursor=database_cursor,
                    lead_id=lead_id,
                    pipeline_stage=pipeline_stage,
                    follow_up_notes=follow_up_notes,
                )
            )
            if affected_row_count == 0:
                return False, "Lead record not found."
            return True, "Lead stage updated successfully."

    def update_crm_lead_details(
        self,
        lead_id: int,
        prospective_society_name: str,
        city_name: str,
        contact_person_name: str,
        contact_phone_number: str,
        contact_email_address: Optional[str] = None,
        follow_up_notes: Optional[str] = None,
    ) -> Tuple[bool, str]:
        cleaned_phone = "".join(ch for ch in str(contact_phone_number or "") if ch.isdigit())
        if len(cleaned_phone) != 10:
            return False, "Phone number must be exactly 10 digits."
        if not prospective_society_name.strip() or not contact_person_name.strip():
            return False, "Society name and contact person name are required."

        with self._database_connection_manager.database_transaction_scope() as database_cursor:
            affected = self._crm_repository.update_crm_lead_details(
                database_cursor=database_cursor,
                lead_id=lead_id,
                prospective_society_name=prospective_society_name.strip(),
                city_name=(city_name or "Ahmedabad").strip(),
                contact_person_name=contact_person_name.strip(),
                contact_phone_number=cleaned_phone,
                contact_email_address=contact_email_address.strip() if contact_email_address else None,
                follow_up_notes=follow_up_notes.strip() if follow_up_notes else None,
            )
            if affected == 0:
                return False, "Lead record not found."
            return True, "Lead updated successfully."

    # -------------------------------------------------------------------------
    # AUTOMATIC SOCIETY CODE GENERATION
    # -------------------------------------------------------------------------

    @staticmethod
    def _build_base_society_code(
        society_legal_name: str,
        area_name: Optional[str] = None,
        pin_code: Optional[str] = None,
        city_name: Optional[str] = None,
    ) -> str:
        raw_tokens: List[str] = [
            token.upper()
            for token in re.findall(r"[A-Za-z0-9]+", society_legal_name or "")
        ]
        meaningful_tokens: List[str] = [
            token for token in raw_tokens if token not in SOCIETY_NAME_STOP_WORDS
        ] or raw_tokens

        if len(meaningful_tokens) >= 2:
            society_segment: str = (
                meaningful_tokens[0][:4] + meaningful_tokens[1][:2]
            )
        elif meaningful_tokens:
            society_segment = meaningful_tokens[0][:6]
        else:
            society_segment = "SOC"

        area_source: str = (area_name or "").strip() or (city_name or "").strip() or "LOC"
        area_alphanumeric: str = re.sub(r"[^A-Za-z0-9]+", "", area_source).upper()
        area_segment: str = area_alphanumeric[:3] if area_alphanumeric else "LOC"

        pin_digits: str = re.sub(r"[^0-9]+", "", pin_code or "")
        if len(pin_digits) >= 3:
            pin_segment: str = pin_digits[-3:]
        elif pin_digits:
            pin_segment = pin_digits
        else:
            city_alphanumeric: str = re.sub(
                r"[^A-Za-z0-9]+", "", city_name or ""
            ).upper()
            pin_segment = city_alphanumeric[:3] if city_alphanumeric else "001"

        return f"{society_segment}-{area_segment}-{pin_segment}"[:17]

    def _resolve_unique_society_code(
        self,
        database_cursor: Any,
        society_legal_name: str,
        area_name: Optional[str] = None,
        pin_code: Optional[str] = None,
        city_name: Optional[str] = None,
    ) -> str:
        base_code: str = self._build_base_society_code(
            society_legal_name=society_legal_name,
            area_name=area_name,
            pin_code=pin_code,
            city_name=city_name,
        )
        candidate_code: str = base_code
        collision_counter: int = 2
        while self._crm_repository.check_society_unique_code_exists(
            database_cursor=database_cursor,
            society_unique_code=candidate_code,
        ):
            suffix_text: str = f"-{collision_counter}"
            candidate_code = f"{base_code[: 20 - len(suffix_text)]}{suffix_text}"
            collision_counter += 1
        return candidate_code

    def preview_unique_society_code(
        self,
        society_legal_name: str,
        area_name: Optional[str] = None,
        pin_code: Optional[str] = None,
        city_name: Optional[str] = None,
    ) -> str:
        with self._database_connection_manager.database_read_scope() as database_cursor:
            return self._resolve_unique_society_code(
                database_cursor=database_cursor,
                society_legal_name=society_legal_name,
                area_name=area_name,
                pin_code=pin_code,
                city_name=city_name,
            )

    # -------------------------------------------------------------------------
    # PER-WING TOPOLOGY & FLAT NUMBERING GENERATOR
    # -------------------------------------------------------------------------

    @staticmethod
    def _generate_flat_specs_for_wing(
        wing_name: str,
        start_floor_number: int = 1,
        end_floor_number: Optional[int] = None,
        flats_per_floor_count: int = 4,
        numbering_format: str = "FLOOR_PREFIX_3DIGIT",
        include_wing_prefix: bool = False,
        total_flats_override: Optional[int] = None,
        starting_sequence_number: int = 1,
        floor_flats_map: Optional[Dict[int, int]] = None,
    ) -> List[Dict[str, Any]]:
        cleaned_wing_name: str = wing_name.strip().upper()
        if not cleaned_wing_name:
            raise ValueError("Wing name cannot be empty.")

        resolved_flats_per_floor: int = max(0, int(flats_per_floor_count if flats_per_floor_count is not None else 4))
        resolved_start_floor: int = int(start_floor_number if start_floor_number is not None else 1)
        normalized_floor_map: Dict[int, int] = {}
        if floor_flats_map:
            for floor_key, flat_count_val in floor_flats_map.items():
                parsed_floor_key: int = int(floor_key)
                parsed_flat_count: int = int(flat_count_val)
                if parsed_flat_count < 0 or parsed_flat_count > 50:
                    raise ValueError(
                        f"Flats count for Floor {parsed_floor_key} in Wing '{cleaned_wing_name}' must be between 0 and 50."
                    )
                normalized_floor_map[parsed_floor_key] = parsed_flat_count

        if total_flats_override is not None and int(total_flats_override) > 0:
            target_total_flats: Optional[int] = int(total_flats_override)
            divisor_count: int = max(1, resolved_flats_per_floor)
            minimum_floors_needed: int = math.ceil(target_total_flats / divisor_count)
            resolved_end_floor: int = max(
                int(end_floor_number) if end_floor_number is not None else resolved_start_floor,
                resolved_start_floor + minimum_floors_needed - 1,
            )
        else:
            target_total_flats = None
            resolved_end_floor = int(
                end_floor_number if end_floor_number is not None else resolved_start_floor
            )

        if resolved_start_floor > resolved_end_floor:
            raise ValueError(
                f"Start floor cannot exceed end floor for Wing '{cleaned_wing_name}'."
            )
        if resolved_flats_per_floor > 50:
            raise ValueError("Flats per floor cannot exceed 50.")

        normalized_format: str = str(numbering_format or "FLOOR_PREFIX_3DIGIT").strip().upper()
        generated_flat_specs: List[Dict[str, Any]] = []
        sequence_counter: int = int(starting_sequence_number or 1)

        for floor_index in range(resolved_start_floor, resolved_end_floor + 1):
            units_on_current_floor: int = normalized_floor_map.get(
                floor_index, resolved_flats_per_floor
            )
            for unit_index in range(1, units_on_current_floor + 1):
                if target_total_flats is not None and len(generated_flat_specs) >= target_total_flats:
                    break

                if normalized_format in ("FLOOR_PREFIX", "FLOOR_PREFIX_3DIGIT"):
                    base_flat_number: str = f"{floor_index}{unit_index:02d}"
                elif normalized_format == "FLOOR_PREFIX_4DIGIT":
                    base_flat_number = f"{floor_index}{unit_index:03d}"
                elif normalized_format == "SEQUENTIAL":
                    base_flat_number = str(sequence_counter)
                    sequence_counter += 1
                else:
                    base_flat_number = f"{floor_index}-{unit_index}"

                final_flat_number: str = (
                    f"{cleaned_wing_name}-{base_flat_number}"
                    if include_wing_prefix
                    else base_flat_number
                )
                generated_flat_specs.append(
                    {
                        "wing_name": cleaned_wing_name,
                        "floor_number": floor_index,
                        "flat_number": final_flat_number,
                    }
                )

            if target_total_flats is not None and len(generated_flat_specs) >= target_total_flats:
                break

        return generated_flat_specs

    def _provision_wings_from_topology_config(
        self,
        database_cursor: Any,
        society_id: int,
        topology_config: Dict[str, Any],
    ) -> Tuple[int, int]:
        wings_config_list: List[Dict[str, Any]] = topology_config.get("wings_config") or []
        if not wings_config_list:
            return 0, 0

        numbering_format: str = str(
            topology_config.get("numbering_format", "FLOOR_PREFIX_3DIGIT")
        )
        include_wing_prefix: bool = bool(
            topology_config.get("include_wing_prefix", False)
        )
        starting_sequence_number: int = int(
            topology_config.get("starting_sequence_number", 1) or 1
        )
        default_flat_type: str = str(topology_config.get("flat_type", "REGULAR"))
        default_area_sqft: float = float(
            topology_config.get("super_builtup_area_sqft", 1000.0) or 1000.0
        )

        wings_created_count: int = 0
        flats_created_count: int = 0

        for wing_item in wings_config_list:
            raw_wing_name: str = str(wing_item.get("wing_name") or "").strip().upper()
            if not raw_wing_name:
                continue

            existing_wing = self._crm_repository.find_society_wing_by_name(
                database_cursor=database_cursor,
                society_id=society_id,
                wing_name=raw_wing_name,
            )
            if existing_wing:
                active_wing_id: int = int(existing_wing["wing_id"])
            else:
                active_wing_id = self._crm_repository.insert_society_wing(
                    database_cursor=database_cursor,
                    society_id=society_id,
                    wing_name=raw_wing_name,
                )
                wings_created_count += 1

            total_flats_value = wing_item.get("total_flats")
            parsed_total_flats: Optional[int] = (
                int(total_flats_value)
                if total_flats_value not in (None, "", 0, "0")
                else None
            )
            end_floor_value = wing_item.get("end_floor_number")
            parsed_end_floor: Optional[int] = (
                int(end_floor_value)
                if end_floor_value not in (None, "")
                else None
            )

            raw_floor_map = wing_item.get("floor_flats_map") or {}
            parsed_floor_map: Dict[int, int] = {}
            if isinstance(raw_floor_map, dict):
                for floor_key, count_val in raw_floor_map.items():
                    if count_val not in (None, ""):
                        parsed_floor_map[int(floor_key)] = int(count_val)

            raw_start_floor = wing_item.get("start_floor_number")
            parsed_start_floor: int = (
                int(raw_start_floor) if raw_start_floor not in (None, "") else 1
            )
            raw_flats_per_floor = wing_item.get("flats_per_floor_count")
            parsed_flats_per_floor: int = (
                int(raw_flats_per_floor) if raw_flats_per_floor not in (None, "") else 4
            )
            raw_start_seq = wing_item.get("starting_sequence_number")
            parsed_start_seq: int = (
                int(raw_start_seq)
                if raw_start_seq not in (None, "")
                else starting_sequence_number
            )

            flat_specs = self._generate_flat_specs_for_wing(
                wing_name=raw_wing_name,
                start_floor_number=parsed_start_floor,
                end_floor_number=parsed_end_floor,
                flats_per_floor_count=parsed_flats_per_floor,
                numbering_format=str(
                    wing_item.get("numbering_format") or numbering_format
                ),
                include_wing_prefix=bool(
                    wing_item.get("include_wing_prefix", include_wing_prefix)
                ),
                total_flats_override=parsed_total_flats,
                starting_sequence_number=parsed_start_seq,
                floor_flats_map=parsed_floor_map,
            )

            for flat_spec in flat_specs:
                conflicting_flat = (
                    self._crm_repository.find_society_flat_by_wing_and_number(
                        database_cursor=database_cursor,
                        wing_id=active_wing_id,
                        flat_number=flat_spec["flat_number"],
                    )
                )
                if conflicting_flat:
                    raise ValueError(
                        f"Duplicate flat '{flat_spec['flat_number']}' in Wing '{raw_wing_name}'."
                    )

                self._crm_repository.insert_society_flat(
                    database_cursor=database_cursor,
                    society_id=society_id,
                    wing_id=active_wing_id,
                    flat_number=flat_spec["flat_number"],
                    floor_number=flat_spec["floor_number"],
                    flat_type=default_flat_type,
                    super_builtup_area_sqft=default_area_sqft,
                    occupancy_status="VACANT",
                )
                flats_created_count += 1

        return wings_created_count, flats_created_count

    # -------------------------------------------------------------------------
    # ATOMIC SOCIETY ONBOARDING WORKFLOW (ACID TRANSACTION)
    # -------------------------------------------------------------------------

    def onboard_new_society_client(
        self,
        society_legal_name: str,
        city_name: str,
        rwa_contact_person_name: str,
        rwa_contact_phone_number: str,
        subscribed_plan_id: int,
        society_unique_code: Optional[str] = None,
        area_name: Optional[str] = None,
        pin_code: Optional[str] = None,
        state_name: str = "Gujarat",
        registration_number: Optional[str] = None,
        billing_address: Optional[str] = None,
        gstin_number: Optional[str] = None,
        rwa_contact_email_address: Optional[str] = None,
        rwa_contact_wing_name: Optional[str] = None,
        rwa_contact_flat_number: Optional[str] = None,
        associated_lead_id: Optional[int] = None,
        onboarding_documents: Optional[List[Dict[str, Any]]] = None,
        uploaded_by_user_id: Optional[int] = None,
        topology_config: Optional[Dict[str, Any]] = None,
        billable_flats_count: Optional[int] = None,
    ) -> Tuple[bool, str, Optional[Dict[str, Any]]]:
        """
        ATOMIC ACID WORKFLOW:
        1. Auto-generates (or validates) society_unique_code based on name, area, pin code & city.
        2. Retrieves subscription plan to copy plan entitlement flags and calculate pricing.
        3. Inserts new society record (including area, pin code, and contact person's wing/flat).
        4. Saves any signed contracts / onboarding documents to disk and database.
        5. Generates cryptographically secure bootstrap activation token.
        6. Inserts root SOCIETY_ADMIN user with is_bootstrap_pending = TRUE.
        7. Generates initial B2B GST invoice.
        8. If associated_lead_id is present, marks lead as WON.
        All statements commit together, or completely roll back if any error occurs.
        """
        cleaned_area_name: Optional[str] = (
            area_name.strip() if area_name and area_name.strip() else None
        )
        cleaned_pin_code: Optional[str] = (
            pin_code.strip() if pin_code and pin_code.strip() else None
        )
        cleaned_wing_name: Optional[str] = (
            rwa_contact_wing_name.strip().upper()
            if rwa_contact_wing_name and rwa_contact_wing_name.strip()
            else None
        )
        cleaned_flat_number: Optional[str] = (
            rwa_contact_flat_number.strip().upper()
            if rwa_contact_flat_number and rwa_contact_flat_number.strip()
            else None
        )
        requested_code: str = (
            society_unique_code.strip().upper()
            if society_unique_code and society_unique_code.strip()
            else ""
        )

        with self._database_connection_manager.database_transaction_scope() as database_cursor:
            # 1. Resolve or validate unique society code
            if not requested_code or requested_code == "AUTO":
                cleaned_society_code: str = self._resolve_unique_society_code(
                    database_cursor=database_cursor,
                    society_legal_name=society_legal_name,
                    area_name=cleaned_area_name,
                    pin_code=cleaned_pin_code,
                    city_name=city_name,
                )
            else:
                cleaned_society_code = requested_code[:20]
                is_code_taken: bool = (
                    self._crm_repository.check_society_unique_code_exists(
                        database_cursor=database_cursor,
                        society_unique_code=cleaned_society_code,
                    )
                )
                if is_code_taken:
                    return (
                        False,
                        f"Society unique code '{cleaned_society_code}' is already registered.",
                        None,
                    )

            # 2. Retrieve plan record
            plan_record: Optional[Dict[str, Any]] = (
                self._crm_repository.get_subscription_plan_by_id(
                    database_cursor=database_cursor,
                    plan_id=subscribed_plan_id,
                )
            )
            if not plan_record:
                return (
                    False,
                    f"Subscription plan with ID {subscribed_plan_id} does not exist.",
                    None,
                )

            # Calculate billing and subscription validity dates
            current_date: datetime = datetime.now(timezone.utc)
            subscription_start_date_string: str = current_date.strftime("%Y-%m-%d")

            # Default 1-year validity for yearly plan
            billing_cycle: str = plan_record.get("billing_cycle", "YEARLY")
            if billing_cycle == "MONTHLY":
                expiry_date = current_date + timedelta(days=30)
            elif billing_cycle == "QUARTERLY":
                expiry_date = current_date + timedelta(days=90)
            else:
                expiry_date = current_date + timedelta(days=365)
            subscription_expiry_date_string: str = expiry_date.strftime("%Y-%m-%d")

            # 3. Insert society record inheriting plan entitlements
            requested_billable_flats: int = (
                max(0, int(billable_flats_count))
                if billable_flats_count is not None
                else 0
            )
            new_society_id: int = self._crm_repository.insert_society_client(
                database_cursor=database_cursor,
                society_legal_name=society_legal_name.strip(),
                society_unique_code=cleaned_society_code,
                registration_number=(
                    registration_number.strip() if registration_number else None
                ),
                billing_address=billing_address.strip() if billing_address else None,
                area_name=cleaned_area_name,
                pin_code=cleaned_pin_code,
                city_name=city_name.strip(),
                state_name=state_name.strip(),
                gstin_number=gstin_number.strip() if gstin_number else None,
                rwa_contact_person_name=rwa_contact_person_name.strip(),
                rwa_contact_phone_number=rwa_contact_phone_number.strip(),
                rwa_contact_email_address=(
                    rwa_contact_email_address.strip()
                    if rwa_contact_email_address
                    else None
                ),
                rwa_contact_wing_name=cleaned_wing_name,
                rwa_contact_flat_number=cleaned_flat_number,
                subscribed_plan_id=subscribed_plan_id,
                billable_flats_count=requested_billable_flats,
                max_gates_allowed=int(plan_record["max_gates_allowed"]),
                photo_retention_days=int(plan_record["photo_retention_days"]),
                enable_walkin_approval=bool(plan_record["enable_walkin_approval"]),
                enable_preapproval_passcode=bool(
                    plan_record["enable_preapproval_passcode"]
                ),
                enable_visitor_photo=bool(plan_record["enable_visitor_photo"]),
                enable_leave_at_gate=bool(plan_record["enable_leave_at_gate"]),
                enable_notice_board=bool(plan_record["enable_notice_board"]),
                license_status="ACTIVE",
                subscription_start_date=subscription_start_date_string,
                subscription_expiry_date=subscription_expiry_date_string,
            )

            # 4. Save signed contracts / onboarding documents if provided
            uploaded_documents_count: int = 0
            for document_item in onboarding_documents or []:
                raw_file_payload: Optional[str] = (
                    document_item.get("file_data_url")
                    or document_item.get("file_path_or_url")
                )
                if not raw_file_payload:
                    continue
                document_type: str = str(
                    document_item.get("document_type", "SIGNED_CONTRACT")
                ).strip().upper()
                if document_type not in VALID_ONBOARDING_DOCUMENT_TYPES:
                    document_type = "OTHER"
                file_name: str = str(
                    document_item.get("file_name") or "onboarding_document.pdf"
                ).strip()
                document_title: str = str(
                    document_item.get("document_title") or file_name
                ).strip()[:150]
                file_size_bytes: Optional[int] = (
                    int(document_item["file_size_bytes"])
                    if document_item.get("file_size_bytes") is not None
                    else None
                )
                stored_file_url: Optional[str] = save_data_url_or_keep_url(
                    value=raw_file_payload,
                    society_id=new_society_id,
                    category="onboarding_contracts",
                    filename_prefix=document_type.lower(),
                    original_filename=file_name,
                )
                if stored_file_url:
                    self._crm_repository.insert_society_onboarding_document(
                        database_cursor=database_cursor,
                        society_id=new_society_id,
                        document_type=document_type,
                        document_title=document_title,
                        file_name=file_name,
                        file_path_or_url=stored_file_url,
                        file_size_bytes=file_size_bytes,
                        uploaded_by_user_id=uploaded_by_user_id,
                    )
                    uploaded_documents_count += 1

            # 4b. Pre-provision society wings and base VACANT flats if topology_config is provided
            wings_created_count: int = 0
            flats_created_count: int = 0
            if topology_config and topology_config.get("wings_config"):
                wings_created_count, flats_created_count = (
                    self._provision_wings_from_topology_config(
                        database_cursor=database_cursor,
                        society_id=new_society_id,
                        topology_config=topology_config,
                    )
                )

            # 5. Generate secure random bootstrap activation token (32 chars)
            bootstrap_activation_token: str = secrets.token_urlsafe(24)

            # 6. Insert root SOCIETY_ADMIN user record
            new_admin_user_id: int = (
                self._crm_repository.insert_initial_society_admin_user(
                    database_cursor=database_cursor,
                    society_id=new_society_id,
                    full_name=rwa_contact_person_name.strip(),
                    phone_number=rwa_contact_phone_number.strip(),
                    bootstrap_activation_token=bootstrap_activation_token,
                )
            )

            # 6b. Seed default RBAC roles for the society and assign Admin role to the onboarded admin user
            seed_default_roles_for_society(database_cursor, new_society_id)
            default_admin_role = self._committee_rbac_repository.find_role_by_code(
                database_cursor=database_cursor,
                society_id=new_society_id,
                role_code="ADMIN",
            )
            if default_admin_role:
                self._committee_rbac_repository.upsert_committee_assignment(
                    database_cursor=database_cursor,
                    society_id=new_society_id,
                    user_id=new_admin_user_id,
                    role_id=int(default_admin_role["role_id"]),
                    portfolio_title="Society Admin",
                    assigned_by_user_id=new_admin_user_id,
                )

            # 7. Calculate GST & Generate Initial B2B Invoice
            plan_pricing_model: str = str(
                plan_record.get("pricing_model") or "FIXED"
            ).upper()
            default_plan_max_flats: int = max(0, int(plan_record.get("max_flats_allowed") or 0))
            effective_billable_flats: int = (
                requested_billable_flats
                if requested_billable_flats > 0
                else (
                    flats_created_count
                    if flats_created_count > 0
                    else (default_plan_max_flats if plan_pricing_model == "FIXED" else 0)
                )
            )
            if effective_billable_flats > 0 and requested_billable_flats == 0:
                database_cursor.execute(
                    "UPDATE societies SET billable_flats_count = %s WHERE society_id = %s",
                    (effective_billable_flats, new_society_id),
                )
            cycle_months_count: int = (
                1 if billing_cycle == "MONTHLY" else (3 if billing_cycle == "QUARTERLY" else 12)
            )
            billed_flats_for_invoice: Optional[int] = None
            per_flat_rate_for_invoice: Optional[float] = None

            if plan_pricing_model == "PER_FLAT":
                if effective_billable_flats <= 0:
                    raise ValueError(
                        "Billable flats count (or pre-provisioned wings/flats) is required for a per-flat subscription plan."
                    )
                per_flat_rate_for_invoice = float(
                    plan_record.get("per_flat_monthly_price_inr") or 0.0
                )
                billed_flats_for_invoice = effective_billable_flats
                base_price_inr: float = round(
                    per_flat_rate_for_invoice
                    * effective_billable_flats
                    * cycle_months_count,
                    2,
                )
            else:
                base_price_inr = float(plan_record["base_price_inr"])

            # 18% GST calculation
            gst_amount_inr: float = round(base_price_inr * 0.18, 2)
            total_amount_inr: float = round(base_price_inr + gst_amount_inr, 2)

            # Generate standard invoice number: INV-YEAR-SOCID-RANDOM
            random_invoice_suffix: str = "".join(
                secrets.choice(string.digits) for _ in range(4)
            )
            invoice_number: str = (
                f"INV-{current_date.year}-{cleaned_society_code}-{random_invoice_suffix}"
            )

            new_invoice_id: int = self._crm_repository.insert_b2b_invoice(
                database_cursor=database_cursor,
                society_id=new_society_id,
                invoice_number=invoice_number,
                base_amount_inr=base_price_inr,
                gst_amount_inr=gst_amount_inr,
                total_amount_inr=total_amount_inr,
                payment_status="PAID",
                billing_period_start=subscription_start_date_string,
                billing_period_end=subscription_expiry_date_string,
                billed_flats_count=billed_flats_for_invoice,
                per_flat_rate_inr=per_flat_rate_for_invoice,
            )

            # 8. If lead exists, update stage to WON
            if associated_lead_id is not None:
                self._crm_repository.update_crm_lead_stage_and_notes(
                    database_cursor=database_cursor,
                    lead_id=associated_lead_id,
                    pipeline_stage="WON",
                    follow_up_notes=f"Converted to Society Client #{new_society_id} ({cleaned_society_code}).",
                )

        onboarding_summary_payload: Dict[str, Any] = {
            "society_id": new_society_id,
            "society_legal_name": society_legal_name,
            "society_unique_code": cleaned_society_code,
            "area_name": cleaned_area_name,
            "pin_code": cleaned_pin_code,
            "rwa_contact_wing_name": cleaned_wing_name,
            "rwa_contact_flat_number": cleaned_flat_number,
            "uploaded_documents_count": uploaded_documents_count,
            "wings_created_count": wings_created_count,
            "flats_created_count": flats_created_count,
            "subscribed_plan_name": plan_record["plan_name"],
            "bootstrap_admin_user_id": new_admin_user_id,
            "bootstrap_activation_token": bootstrap_activation_token,
            "activation_link": f"/Society/Admin/activate?token={bootstrap_activation_token}",
            "invoice": {
                "invoice_id": new_invoice_id,
                "invoice_number": invoice_number,
                "total_amount_inr": total_amount_inr,
            },
        }

        return True, "Society client onboarded successfully.", onboarding_summary_payload

    # -------------------------------------------------------------------------
    # SOCIETY ONBOARDING DOCUMENTS & CONTRACTS
    # -------------------------------------------------------------------------

    def retrieve_society_onboarding_documents(
        self, society_id: int
    ) -> List[Dict[str, Any]]:
        with self._database_connection_manager.database_read_scope() as database_cursor:
            return self._crm_repository.get_society_onboarding_documents(
                database_cursor=database_cursor,
                society_id=society_id,
            )

    def upload_society_onboarding_document(
        self,
        society_id: int,
        document_type: str,
        document_title: str,
        file_name: str,
        file_data_url: str,
        file_size_bytes: Optional[int] = None,
        uploaded_by_user_id: Optional[int] = None,
    ) -> Tuple[bool, str, Optional[Dict[str, Any]]]:
        normalized_type: str = str(document_type or "SIGNED_CONTRACT").strip().upper()
        if normalized_type not in VALID_ONBOARDING_DOCUMENT_TYPES:
            normalized_type = "OTHER"

        if not file_data_url or not str(file_data_url).strip():
            return False, "Document file data is required.", None

        with self._database_connection_manager.database_transaction_scope() as database_cursor:
            society_record = self._crm_repository.get_society_by_id(
                database_cursor=database_cursor,
                society_id=society_id,
            )
            if not society_record:
                return False, "Society record not found.", None

            stored_file_url: Optional[str] = save_data_url_or_keep_url(
                value=file_data_url,
                society_id=society_id,
                category="onboarding_contracts",
                filename_prefix=normalized_type.lower(),
                original_filename=file_name,
            )
            if not stored_file_url:
                return False, "Failed to persist uploaded document.", None

            new_document_id: int = (
                self._crm_repository.insert_society_onboarding_document(
                    database_cursor=database_cursor,
                    society_id=society_id,
                    document_type=normalized_type,
                    document_title=(document_title or file_name).strip()[:150],
                    file_name=(file_name or "document.pdf").strip()[:255],
                    file_path_or_url=stored_file_url,
                    file_size_bytes=file_size_bytes,
                    uploaded_by_user_id=uploaded_by_user_id,
                )
            )
            document_record = (
                self._crm_repository.get_society_onboarding_document_by_id(
                    database_cursor=database_cursor,
                    society_id=society_id,
                    document_id=new_document_id,
                )
            )
            return True, "Onboarding document uploaded successfully.", document_record

    def remove_society_onboarding_document(
        self,
        society_id: int,
        document_id: int,
    ) -> Tuple[bool, str]:
        with self._database_connection_manager.database_transaction_scope() as database_cursor:
            existing_document = (
                self._crm_repository.get_society_onboarding_document_by_id(
                    database_cursor=database_cursor,
                    society_id=society_id,
                    document_id=document_id,
                )
            )
            if not existing_document:
                return False, "Document not found."

            deleted_rows: int = self._crm_repository.delete_society_onboarding_document(
                database_cursor=database_cursor,
                society_id=society_id,
                document_id=document_id,
            )
            if deleted_rows == 0:
                return False, "Document not found."

            delete_uploaded_file_if_local(existing_document.get("file_path_or_url"))
            return True, "Onboarding document deleted successfully."

    # -------------------------------------------------------------------------
    # SOCIETY ENTITLEMENTS & LICENSE MANAGEMENT
    # -------------------------------------------------------------------------

    def retrieve_all_onboarded_societies(self) -> List[Dict[str, Any]]:
        with self._database_connection_manager.database_read_scope() as database_cursor:
            return self._crm_repository.get_all_onboarded_societies(database_cursor)

    def update_society_entitlements_and_licensing(
        self,
        society_id: int,
        max_gates_allowed: int,
        photo_retention_days: int,
        enable_walkin_approval: bool,
        enable_preapproval_passcode: bool,
        enable_visitor_photo: bool,
        enable_leave_at_gate: bool,
        enable_notice_board: bool,
        license_status: str,
        subscription_expiry_date: str,
        billable_flats_count: Optional[int] = None,
    ) -> Tuple[bool, str]:
        valid_license_statuses = {"TRIAL", "ACTIVE", "GRACE_PERIOD", "SUSPENDED"}
        if license_status not in valid_license_statuses:
            return False, f"Invalid license status. Allowed: {valid_license_statuses}"

        if subscription_expiry_date:
            try:
                parsed_expiry = datetime.strptime(str(subscription_expiry_date).strip()[:10], "%Y-%m-%d").date()
                if parsed_expiry < date.today():
                    return False, "Subscription expiry date cannot be in the past."
            except ValueError:
                return False, "Invalid expiry date format. Expected YYYY-MM-DD."

        with self._database_connection_manager.database_transaction_scope() as database_cursor:
            affected_row_count: int = (
                self._crm_repository.update_society_entitlements_and_license(
                    database_cursor=database_cursor,
                    society_id=society_id,
                    max_gates_allowed=max_gates_allowed,
                    photo_retention_days=photo_retention_days,
                    enable_walkin_approval=enable_walkin_approval,
                    enable_preapproval_passcode=enable_preapproval_passcode,
                    enable_visitor_photo=enable_visitor_photo,
                    enable_leave_at_gate=enable_leave_at_gate,
                    enable_notice_board=enable_notice_board,
                    license_status=license_status,
                    subscription_expiry_date=subscription_expiry_date,
                    billable_flats_count=billable_flats_count,
                )
            )
            if affected_row_count == 0:
                return False, "Society record not found."
            return True, "Society entitlements and license updated successfully."

    # -------------------------------------------------------------------------
    # SUBSCRIPTION PLANS & INVOICES
    # -------------------------------------------------------------------------

    def retrieve_all_plans(self) -> List[Dict[str, Any]]:
        with self._database_connection_manager.database_read_scope() as database_cursor:
            return self._crm_repository.get_all_subscription_plans(database_cursor)

    def create_new_subscription_plan(
        self,
        plan_name: str,
        billing_cycle: str,
        base_price_inr: float,
        max_gates_allowed: int,
        photo_retention_days: int,
        enable_walkin_approval: bool,
        enable_preapproval_passcode: bool,
        enable_visitor_photo: bool,
        enable_leave_at_gate: bool,
        enable_notice_board: bool,
        pricing_model: str = "FIXED",
        per_flat_monthly_price_inr: float = 0.0,
        max_flats_allowed: int = 100,
    ) -> Tuple[bool, str, Optional[int]]:
        normalized_pricing_model: str = str(pricing_model or "FIXED").strip().upper()
        normalized_billing_cycle: str = str(billing_cycle or "YEARLY").strip().upper()
        if normalized_pricing_model not in {"FIXED", "PER_FLAT"}:
            return False, "Invalid pricing model. Allowed: FIXED, PER_FLAT.", None
        if normalized_billing_cycle not in {"MONTHLY", "QUARTERLY", "YEARLY"}:
            return False, "Invalid billing cycle. Allowed: MONTHLY, QUARTERLY, YEARLY.", None
        if not plan_name.strip():
            return False, "Plan name cannot be empty.", None
        if len(plan_name.strip()) > 80:
            return False, "Plan name cannot exceed 80 characters.", None
        if max_flats_allowed <= 0:
            return False, "Default max flats allowed must be at least 1.", None
        if normalized_pricing_model == "PER_FLAT":
            if per_flat_monthly_price_inr <= 0:
                return False, "Per-flat monthly price must be greater than zero.", None
            if per_flat_monthly_price_inr > 99999999.99:
                return False, "Per-flat monthly price exceeds maximum allowed limit.", None
            effective_base_price: float = 0.0
            effective_per_flat_price: float = round(float(per_flat_monthly_price_inr), 2)
        else:
            if base_price_inr < 0:
                return False, "Base price cannot be negative.", None
            if base_price_inr > 99999999.99:
                return False, "Base price exceeds maximum allowed limit.", None
            effective_base_price = round(float(base_price_inr), 2)
            effective_per_flat_price = 0.0

        with self._database_connection_manager.database_transaction_scope() as database_cursor:
            new_plan_id: int = self._crm_repository.create_subscription_plan(
                database_cursor=database_cursor,
                plan_name=plan_name.strip(),
                billing_cycle=normalized_billing_cycle,
                pricing_model=normalized_pricing_model,
                base_price_inr=effective_base_price,
                per_flat_monthly_price_inr=effective_per_flat_price,
                max_flats_allowed=int(max_flats_allowed),
                max_gates_allowed=max_gates_allowed,
                photo_retention_days=photo_retention_days,
                enable_walkin_approval=enable_walkin_approval,
                enable_preapproval_passcode=enable_preapproval_passcode,
                enable_visitor_photo=enable_visitor_photo,
                enable_leave_at_gate=enable_leave_at_gate,
                enable_notice_board=enable_notice_board,
            )
            return True, "Subscription plan created successfully.", new_plan_id

    def update_existing_subscription_plan(
        self,
        plan_id: int,
        plan_name: str,
        billing_cycle: str,
        base_price_inr: float,
        max_gates_allowed: int,
        photo_retention_days: int,
        enable_walkin_approval: bool,
        enable_preapproval_passcode: bool,
        enable_visitor_photo: bool,
        enable_leave_at_gate: bool,
        enable_notice_board: bool,
        pricing_model: str = "FIXED",
        per_flat_monthly_price_inr: float = 0.0,
        max_flats_allowed: int = 100,
    ) -> Tuple[bool, str]:
        normalized_pricing_model: str = str(pricing_model or "FIXED").strip().upper()
        normalized_billing_cycle: str = str(billing_cycle or "YEARLY").strip().upper()
        if normalized_pricing_model not in {"FIXED", "PER_FLAT"}:
            return False, "Invalid pricing model. Allowed: FIXED, PER_FLAT."
        if normalized_billing_cycle not in {"MONTHLY", "QUARTERLY", "YEARLY"}:
            return False, "Invalid billing cycle. Allowed: MONTHLY, QUARTERLY, YEARLY."
        if not plan_name.strip():
            return False, "Plan name cannot be empty."
        if max_flats_allowed <= 0:
            return False, "Default max flats allowed must be at least 1."
        if normalized_pricing_model == "PER_FLAT":
            if per_flat_monthly_price_inr <= 0:
                return False, "Per-flat monthly price must be greater than zero."
            effective_base_price: float = 0.0
            effective_per_flat_price: float = round(float(per_flat_monthly_price_inr), 2)
        else:
            if base_price_inr < 0:
                return False, "Base price cannot be negative."
            effective_base_price = round(float(base_price_inr), 2)
            effective_per_flat_price = 0.0

        with self._database_connection_manager.database_transaction_scope() as database_cursor:
            affected_rows: int = self._crm_repository.update_subscription_plan(
                database_cursor=database_cursor,
                plan_id=plan_id,
                plan_name=plan_name.strip(),
                billing_cycle=normalized_billing_cycle,
                pricing_model=normalized_pricing_model,
                base_price_inr=effective_base_price,
                per_flat_monthly_price_inr=effective_per_flat_price,
                max_flats_allowed=int(max_flats_allowed),
                max_gates_allowed=max_gates_allowed,
                photo_retention_days=photo_retention_days,
                enable_walkin_approval=enable_walkin_approval,
                enable_preapproval_passcode=enable_preapproval_passcode,
                enable_visitor_photo=enable_visitor_photo,
                enable_leave_at_gate=enable_leave_at_gate,
                enable_notice_board=enable_notice_board,
            )
            if affected_rows == 0:
                existing_plan = self._crm_repository.get_subscription_plan_by_id(
                    database_cursor=database_cursor, plan_id=plan_id
                )
                if not existing_plan:
                    return False, "Subscription plan not found."
            return True, "Subscription plan updated successfully."

    def retrieve_all_invoices(self) -> List[Dict[str, Any]]:
        with self._database_connection_manager.database_read_scope() as database_cursor:
            return self._crm_repository.get_all_b2b_invoices(database_cursor)

    def generate_manual_b2b_invoice(
        self,
        society_id: int,
        base_amount_inr: float,
        billing_period_start: str,
        billing_period_end: str,
        billed_flats_count: Optional[int] = None,
        per_flat_rate_inr: Optional[float] = None,
    ) -> Tuple[bool, str, Optional[Dict[str, Any]]]:
        if base_amount_inr <= 0:
            return False, "Base amount must be greater than zero.", None
        gst_amount_inr = round(base_amount_inr * 0.18, 2)
        total_amount_inr = round(base_amount_inr + gst_amount_inr, 2)
        with self._database_connection_manager.database_transaction_scope() as database_cursor:
            society_record = self._crm_repository.get_society_by_id(
                database_cursor=database_cursor, society_id=society_id
            )
            if not society_record:
                return False, "Society client not found.", None
            code_slug = re.sub(r"[^A-Z0-9]+", "", str(society_record["society_unique_code"]).upper())[:12]
            invoice_number = f"INV-{datetime.now().strftime('%Y%m')}-{code_slug}-{secrets.randbelow(9000) + 1000}"
            invoice_id = self._crm_repository.insert_b2b_invoice(
                database_cursor=database_cursor,
                society_id=society_id,
                invoice_number=invoice_number,
                base_amount_inr=base_amount_inr,
                gst_amount_inr=gst_amount_inr,
                total_amount_inr=total_amount_inr,
                billing_period_start=billing_period_start,
                billing_period_end=billing_period_end,
                payment_status="UNPAID",
                billed_flats_count=billed_flats_count,
                per_flat_rate_inr=per_flat_rate_inr,
            )
            return (
                True,
                "B2B GST invoice generated successfully.",
                {
                    "invoice_id": invoice_id,
                    "invoice_number": invoice_number,
                    "base_amount_inr": base_amount_inr,
                    "gst_amount_inr": gst_amount_inr,
                    "total_amount_inr": total_amount_inr,
                },
            )

    def update_invoice_status(
        self,
        invoice_id: int,
        payment_status: str,
    ) -> Tuple[bool, str]:
        valid_statuses = {"UNPAID", "PAID", "CANCELLED"}
        if payment_status not in valid_statuses:
            return False, f"Invalid payment status. Allowed: {valid_statuses}"

        with self._database_connection_manager.database_transaction_scope() as database_cursor:
            affected_rows: int = self._crm_repository.update_invoice_payment_status(
                database_cursor=database_cursor,
                invoice_id=invoice_id,
                payment_status=payment_status,
            )
            if affected_rows == 0:
                return False, "Invoice record not found."
            return True, "Invoice payment status updated successfully."

    # -------------------------------------------------------------------------
    # WING & FLAT TOPOLOGY PROVISIONING (COMMERCIAL SIZING)
    # -------------------------------------------------------------------------

    def _validate_society_flat_quota(
        self,
        database_cursor: Any,
        society_id: int,
        flats_to_add_count: int,
    ) -> None:
        """
        Enforces billable_flats_count when a society is on a PER_FLAT plan (or has a flat quota set).
        Uses SELECT ... FOR UPDATE on the society row to prevent concurrent over-provisioning.
        """
        quota_record: Optional[Dict[str, Any]] = (
            self._crm_repository.get_society_flat_quota_for_update(
                database_cursor=database_cursor,
                society_id=society_id,
            )
        )
        if not quota_record:
            raise ValueError("Target society does not exist.")

        pricing_model: str = str(quota_record.get("pricing_model") or "FIXED").upper()
        billable_flats_limit: int = int(quota_record.get("billable_flats_count") or 0)
        if pricing_model != "PER_FLAT" and billable_flats_limit <= 0:
            return

        current_flats_count: int = self._crm_repository.count_flats_for_society(
            database_cursor=database_cursor,
            society_id=society_id,
        )
        if current_flats_count + flats_to_add_count > billable_flats_limit:
            raise ValueError(
                f"Flat limit exceeded: society subscription allows {billable_flats_limit} flats "
                f"({current_flats_count} currently provisioned, cannot add {flats_to_add_count} more). "
                "Update Billable Flats quota in Clients & Entitlements first."
            )

    def retrieve_society_wings_and_flats(
        self,
        society_id: int,
    ) -> Dict[str, Any]:
        """
        Retrieves wings and flats for the selected society in Central CRM.
        """
        with self._database_connection_manager.database_read_scope() as database_cursor:
            society_record = self._crm_repository.get_society_by_id(
                database_cursor=database_cursor,
                society_id=society_id,
            )
            wings_list = self._crm_repository.get_society_wings(
                database_cursor=database_cursor,
                society_id=society_id,
            )
            flats_list = self._crm_repository.get_society_flats(
                database_cursor=database_cursor,
                society_id=society_id,
            )
            return {
                "society_id": society_id,
                "wings": wings_list,
                "flats": flats_list,
                "total_flats_count": len(flats_list),
                "total_wings_count": len(wings_list),
                "billable_flats_count": int(society_record.get("billable_flats_count") or 0) if society_record else 0,
                "pricing_model": str(society_record.get("pricing_model") or "FIXED") if society_record else "FIXED",
            }

    def bulk_provision_wings_and_flats(
        self,
        society_id: int,
        wing_names_list: List[str],
        start_floor_number: int,
        end_floor_number: int,
        flats_per_floor_count: int,
        numbering_pattern: str = "FLOOR_PREFIX",
        flat_type: str = "REGULAR",
        super_builtup_area_sqft: float = 1000.0,
        topology_config: Optional[Dict[str, Any]] = None,
    ) -> Tuple[bool, str, Dict[str, Any]]:
        """
        Atomic ACID bulk provisioning of wings and flats for a society from Central CRM.
        Supports either per-wing topology_config (with per-floor overrides) or uniform wing_names_list.
        """
        if topology_config and topology_config.get("wings_config"):
            with self._database_connection_manager.database_transaction_scope() as database_cursor:
                society_record = self._crm_repository.get_society_by_id(
                    database_cursor=database_cursor,
                    society_id=society_id,
                )
                if not society_record:
                    raise ValueError("Target society does not exist.")
                total_wings_created_count, total_flats_created_count = (
                    self._provision_wings_from_topology_config(
                        database_cursor=database_cursor,
                        society_id=society_id,
                        topology_config=topology_config,
                    )
                )
                self._validate_society_flat_quota(
                    database_cursor=database_cursor,
                    society_id=society_id,
                    flats_to_add_count=0,
                )
            summary_payload = {
                "society_id": society_id,
                "wings_created_count": total_wings_created_count,
                "flats_created_count": total_flats_created_count,
            }
            return (
                True,
                f"Successfully provisioned {total_flats_created_count} flats across {len(topology_config['wings_config'])} wings.",
                summary_payload,
            )

        if not wing_names_list:
            raise ValueError("At least one wing name must be provided.")
        if start_floor_number > end_floor_number:
            raise ValueError("Start floor cannot exceed end floor.")
        if flats_per_floor_count < 1 or flats_per_floor_count > 20:
            raise ValueError("Flats per floor must be between 1 and 20.")

        total_wings_created_count = 0
        total_flats_created_count = 0

        with self._database_connection_manager.database_transaction_scope() as database_cursor:
            # Ensure society exists and check flat quota before inserting batch
            cleaned_wing_names = [
                raw_wing_name.strip().upper()
                for raw_wing_name in wing_names_list
                if raw_wing_name.strip()
            ]
            planned_batch_flats_count = (
                len(cleaned_wing_names)
                * (end_floor_number - start_floor_number + 1)
                * flats_per_floor_count
            )
            self._validate_society_flat_quota(
                database_cursor=database_cursor,
                society_id=society_id,
                flats_to_add_count=planned_batch_flats_count,
            )

            for raw_wing_name in wing_names_list:
                cleaned_wing_name = raw_wing_name.strip().upper()
                if not cleaned_wing_name:
                    continue

                existing_wing = self._crm_repository.find_society_wing_by_name(
                    database_cursor=database_cursor,
                    society_id=society_id,
                    wing_name=cleaned_wing_name,
                )
                if existing_wing:
                    active_wing_id = existing_wing["wing_id"]
                else:
                    active_wing_id = self._crm_repository.insert_society_wing(
                        database_cursor=database_cursor,
                        society_id=society_id,
                        wing_name=cleaned_wing_name,
                    )
                    total_wings_created_count += 1

                for floor_index in range(start_floor_number, end_floor_number + 1):
                    for unit_index in range(1, flats_per_floor_count + 1):
                        if numbering_pattern == "FLOOR_PREFIX":
                            flat_number_string = f"{floor_index}{unit_index:02d}"
                        else:
                            flat_number_string = f"{floor_index}-{unit_index}"

                        conflicting_flat = (
                            self._crm_repository.find_society_flat_by_wing_and_number(
                                database_cursor=database_cursor,
                                wing_id=active_wing_id,
                                flat_number=flat_number_string,
                            )
                        )
                        if conflicting_flat:
                            raise ValueError(
                                f"Flat '{flat_number_string}' already exists in Wing '{cleaned_wing_name}'. "
                                f"Batch rolled back to prevent duplication."
                            )

                        self._crm_repository.insert_society_flat(
                            database_cursor=database_cursor,
                            society_id=society_id,
                            wing_id=active_wing_id,
                            flat_number=flat_number_string,
                            floor_number=floor_index,
                            flat_type=flat_type,
                            super_builtup_area_sqft=super_builtup_area_sqft,
                            occupancy_status="OWNER_OCCUPIED",
                        )
                        total_flats_created_count += 1

        summary_payload = {
            "society_id": society_id,
            "wings_created_count": total_wings_created_count,
            "flats_created_count": total_flats_created_count,
        }
        return (
            True,
            f"Successfully provisioned {total_flats_created_count} flats across {len(wing_names_list)} wings.",
            summary_payload,
        )

    def provision_single_flat(
        self,
        society_id: int,
        wing_name: str,
        floor_number: int,
        flat_number: str,
        flat_type: str = "REGULAR",
        super_builtup_area_sqft: float = 1000.0,
    ) -> Tuple[bool, str, Dict[str, Any]]:
        """
        Creates a single flat under a society from Central CRM.
        """
        cleaned_wing_name = wing_name.strip().upper()
        cleaned_flat_number = flat_number.strip().upper()
        if not cleaned_wing_name or not cleaned_flat_number:
            raise ValueError("Wing name and flat number are required.")

        with self._database_connection_manager.database_transaction_scope() as database_cursor:
            self._validate_society_flat_quota(
                database_cursor=database_cursor,
                society_id=society_id,
                flats_to_add_count=1,
            )
            existing_wing = self._crm_repository.find_society_wing_by_name(
                database_cursor=database_cursor,
                society_id=society_id,
                wing_name=cleaned_wing_name,
            )
            if existing_wing:
                active_wing_id = existing_wing["wing_id"]
            else:
                active_wing_id = self._crm_repository.insert_society_wing(
                    database_cursor=database_cursor,
                    society_id=society_id,
                    wing_name=cleaned_wing_name,
                )

            conflicting_flat = (
                self._crm_repository.find_society_flat_by_wing_and_number(
                    database_cursor=database_cursor,
                    wing_id=active_wing_id,
                    flat_number=cleaned_flat_number,
                )
            )
            if conflicting_flat:
                raise ValueError(
                    f"Flat '{cleaned_flat_number}' already exists in Wing '{cleaned_wing_name}'."
                )

            created_flat_id = self._crm_repository.insert_society_flat(
                database_cursor=database_cursor,
                society_id=society_id,
                wing_id=active_wing_id,
                flat_number=cleaned_flat_number,
                floor_number=floor_number,
                flat_type=flat_type,
                super_builtup_area_sqft=super_builtup_area_sqft,
                occupancy_status="OWNER_OCCUPIED",
            )

        return (
            True,
            f"Flat '{cleaned_flat_number}' provisioned in Wing '{cleaned_wing_name}'.",
            {"flat_id": created_flat_id},
        )

    def modify_provisioned_flat(
        self,
        society_id: int,
        flat_id: int,
        flat_number: str,
        floor_number: int,
        flat_type: str = "REGULAR",
        super_builtup_area_sqft: float = 1000.0,
    ) -> Tuple[bool, str]:
        """
        Updates flat specifications from Central CRM.
        """
        cleaned_flat_number = flat_number.strip().upper()
        if not cleaned_flat_number:
            raise ValueError("Flat number cannot be empty.")

        with self._database_connection_manager.database_transaction_scope() as database_cursor:
            existing_flat = self._crm_repository.find_society_flat_by_id(
                database_cursor=database_cursor,
                society_id=society_id,
                flat_id=flat_id,
            )
            if not existing_flat:
                raise ValueError("Flat record not found.")

            wing_id = existing_flat["wing_id"]
            conflicting_flat = (
                self._crm_repository.find_society_flat_by_wing_and_number(
                    database_cursor=database_cursor,
                    wing_id=wing_id,
                    flat_number=cleaned_flat_number,
                )
            )
            if conflicting_flat and conflicting_flat["flat_id"] != flat_id:
                raise ValueError(
                    f"Flat '{cleaned_flat_number}' already exists in this wing."
                )

            self._crm_repository.update_society_flat(
                database_cursor=database_cursor,
                society_id=society_id,
                flat_id=flat_id,
                flat_number=cleaned_flat_number,
                floor_number=floor_number,
                flat_type=flat_type,
                super_builtup_area_sqft=super_builtup_area_sqft,
            )

        return True, f"Flat '{cleaned_flat_number}' updated successfully."

    def remove_provisioned_flat(
        self,
        society_id: int,
        flat_id: int,
    ) -> Tuple[bool, str]:
        """
        Removes a flat from society topology in Central CRM.
        """
        with self._database_connection_manager.database_transaction_scope() as database_cursor:
            existing_flat = self._crm_repository.find_society_flat_by_id(
                database_cursor=database_cursor,
                society_id=society_id,
                flat_id=flat_id,
            )
            if not existing_flat:
                raise ValueError("Flat record not found.")

            self._crm_repository.delete_society_flat(
                database_cursor=database_cursor,
                society_id=society_id,
                flat_id=flat_id,
            )

        return True, "Flat removed successfully."
