"""
Society Administration Service for Smart Nivas
Business Logic Layer (Single Responsibility Principle) handling:
1. ACID transaction for bulk-generating wings and flats (e.g. Floor 1 to 10, Flats 1 to 4).
   Rolls back completely if a duplicate flat conflict occurs.
2. ACID transaction for bulk CSV resident import (wing_name, flat_number, full_name, phone_number, resident_type).
3. Gate creation enforcing max_gates_allowed quota from society entitlements,
   plus Security Guard 4-digit PIN account creation.
4. Digital notice publishing.

Follows SOLID principles (DIP constructor injection), ACID principles, and SKILL.md standards.
"""

import csv
import io
import logging
import math
import threading
from typing import Any, Dict, List, Optional, Tuple
from werkzeug.security import generate_password_hash

from backend_api.repositories.society_topology_and_user_repository import (
    SocietyTopologyAndUserRepository,
)
from backend_api.repositories.device_fcm_token_repository import (
    DeviceFcmTokenRepository,
)
from backend_api.database.mysql_connection_pool_manager import (
    MySQLConnectionPoolManager,
    global_database_connection_manager,
)
from backend_api.services.fcm_push_notification_service import (
    FcmPushNotificationService,
)
from backend_api.services.file_storage_service import save_data_url_or_keep_url

SOCIETY_NOTICES_ANDROID_CHANNEL_ID: str = "society_notices"
logger = logging.getLogger(__name__)


class SocietyAdministrationService:
    """
    Service orchestrating administrative workflows for Society Managing Committees.
    """

    def __init__(
        self,
        topology_repository: SocietyTopologyAndUserRepository,
        database_connection_manager: MySQLConnectionPoolManager = global_database_connection_manager,
        device_token_repository: Optional[DeviceFcmTokenRepository] = None,
        fcm_push_service: Optional[FcmPushNotificationService] = None,
    ) -> None:
        self._topology_repository: SocietyTopologyAndUserRepository = (
            topology_repository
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

    # -------------------------------------------------------------------------
    # WINGS & FLATS BULK GENERATOR (ACID TRANSACTION)
    # -------------------------------------------------------------------------

    def retrieve_society_topology(
        self, society_id: int
    ) -> Dict[str, Any]:
        with self._database_connection_manager.database_read_scope() as database_cursor:
            wings_list: List[Dict[str, Any]] = (
                self._topology_repository.get_all_wings_for_society(
                    database_cursor=database_cursor,
                    society_id=society_id,
                )
            )
            flats_list: List[Dict[str, Any]] = (
                self._topology_repository.get_all_flats_for_society(
                    database_cursor=database_cursor,
                    society_id=society_id,
                )
            )
            members_list: List[Dict[str, Any]] = (
                self._topology_repository.get_active_flat_members_for_society(
                    database_cursor=database_cursor,
                    society_id=society_id,
                )
            )
            all_documents = self._topology_repository.get_all_documents_for_society_residents(
                database_cursor=database_cursor,
                society_id=society_id,
            )

            # Map documents by user_id
            documents_by_user_id: Dict[int, List[Dict[str, Any]]] = {}
            for doc_item in all_documents:
                target_user_id = doc_item["user_id"]
                if target_user_id not in documents_by_user_id:
                    documents_by_user_id[target_user_id] = []
                documents_by_user_id[target_user_id].append(doc_item)

            for member in members_list:
                user_id_key = member.get("user_id")
                member["documents"] = documents_by_user_id.get(user_id_key, [])

            # Group members by flat_id
            members_by_flat_id: Dict[int, List[Dict[str, Any]]] = {}
            for member in members_list:
                flat_id_key = member.get("flat_id")
                if flat_id_key is not None:
                    members_by_flat_id.setdefault(flat_id_key, []).append(member)

            # Attach members directly to flat object
            for flat_item in flats_list:
                flat_item["members"] = members_by_flat_id.get(flat_item["flat_id"], [])

            quota_info = self._topology_repository.get_society_flat_quota_readonly(
                database_cursor=database_cursor,
                society_id=society_id,
            )
            billable_flats_count = (
                int(quota_info.get("billable_flats_count") or 0) if quota_info else 0
            )
            plan_max_flats_allowed = (
                int(quota_info.get("plan_max_flats_allowed") or 0) if quota_info else 0
            )
            effective_max_flats_allowed = (
                billable_flats_count
                if billable_flats_count > 0
                else plan_max_flats_allowed
            )
            return {
                "wings": wings_list,
                "flats": flats_list,
                "billable_flats_count": billable_flats_count,
                "max_flats_allowed": effective_max_flats_allowed,
                "pricing_model": str(quota_info.get("pricing_model") or "FIXED") if quota_info else "FIXED",
            }

    def _validate_society_flat_quota(
        self,
        database_cursor: Any,
        society_id: int,
        flats_to_add_count: int,
    ) -> None:
        """
        Enforces the society's subscribed flat limit (billable_flats_count, or plan default max_flats_allowed)
        across BOTH FIXED and PER_FLAT plans.
        Uses SELECT ... FOR UPDATE on the society row to prevent concurrent over-provisioning.
        """
        quota_record: Optional[Dict[str, Any]] = (
            self._topology_repository.get_society_flat_quota_for_update(
                database_cursor=database_cursor,
                society_id=society_id,
            )
        )
        if not quota_record:
            raise ValueError("Society record not found.")

        billable_flats_limit: int = int(quota_record.get("billable_flats_count") or 0)
        plan_max_flats_limit: int = int(quota_record.get("plan_max_flats_allowed") or 0)
        effective_flats_limit: int = (
            billable_flats_limit if billable_flats_limit > 0 else plan_max_flats_limit
        )
        if effective_flats_limit <= 0:
            raise ValueError(
                "Flat limit is not configured for your subscription. "
                "Please contact Niravayak Global to set your allowed flat count."
            )

        current_flats_count: int = self._topology_repository.count_flats_for_society(
            database_cursor=database_cursor,
            society_id=society_id,
        )
        if current_flats_count + flats_to_add_count > effective_flats_limit:
            raise ValueError(
                f"You are not permitted to add more flats. Your subscription allows {effective_flats_limit} flats "
                f"({current_flats_count} already exist, cannot add {flats_to_add_count} more)."
            )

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
        custom_pattern: Optional[str] = None,
    ) -> List[Dict[str, Any]]:
        cleaned_wing_name: str = wing_name.strip().upper()
        if not cleaned_wing_name:
            raise ValueError("Wing name cannot be empty.")

        resolved_flats_per_floor: int = max(
            0, int(flats_per_floor_count if flats_per_floor_count is not None else 4)
        )
        resolved_start_floor: int = int(
            start_floor_number if start_floor_number is not None else 1
        )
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

                if normalized_format == "CUSTOM":
                    active_pattern: str = str(
                        custom_pattern or "{floor}{unit2}"
                    ).strip() or "{floor}{unit2}"
                    rendered_flat: str = (
                        active_pattern.replace("{wing}", cleaned_wing_name)
                        .replace("{floor}", str(floor_index))
                        .replace("{unit2}", f"{unit_index:02d}")
                        .replace("{unit}", str(unit_index))
                        .replace("{seq3}", f"{sequence_counter:03d}")
                        .replace("{seq}", str(sequence_counter))
                    ).upper()
                    sequence_counter += 1
                    final_flat_number: str = (
                        f"{cleaned_wing_name}-{rendered_flat}"
                        if (include_wing_prefix and "{wing}" not in active_pattern)
                        else rendered_flat
                    )
                else:
                    if normalized_format in ("FLOOR_PREFIX", "FLOOR_PREFIX_3DIGIT"):
                        base_flat_number: str = f"{floor_index}{unit_index:02d}"
                    elif normalized_format == "FLOOR_PREFIX_4DIGIT":
                        base_flat_number = f"{floor_index}{unit_index:03d}"
                    elif normalized_format == "SEQUENTIAL":
                        base_flat_number = str(sequence_counter)
                        sequence_counter += 1
                    else:
                        base_flat_number = f"{floor_index}-{unit_index}"

                    final_flat_number = (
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

    def bulk_generate_wings_and_flats(
        self,
        society_id: int,
        wing_names_list: List[str],
        start_floor_number: int = 1,
        end_floor_number: int = 5,
        flats_per_floor_count: int = 4,
        numbering_pattern: str = "FLOOR_PREFIX",
        topology_config: Optional[Dict[str, Any]] = None,
    ) -> Tuple[bool, str, Optional[Dict[str, Any]]]:
        """
        ATOMIC ACID WORKFLOW:
        Generates wings and flats (supporting per-wing topology_config or uniform wing_names_list).
        Enforces the society's subscribed flat limit before inserting any rows.
        """
        if topology_config and topology_config.get("wings_config"):
            wings_config_list: List[Dict[str, Any]] = topology_config.get("wings_config") or []
            numbering_format: str = str(
                topology_config.get("numbering_format", "FLOOR_PREFIX_3DIGIT")
            )
            include_wing_prefix: bool = bool(
                topology_config.get("include_wing_prefix", False)
            )
            starting_sequence_number: int = int(
                topology_config.get("starting_sequence_number", 1) or 1
            )
            custom_pattern: Optional[str] = topology_config.get("custom_pattern")

            all_wing_batches: List[Tuple[str, List[Dict[str, Any]]]] = []
            planned_flats_count: int = 0
            for wing_item in wings_config_list:
                raw_wing_name: str = str(wing_item.get("wing_name") or "").strip().upper()
                if not raw_wing_name:
                    continue

                custom_flats_payload = wing_item.get("custom_flats")
                if isinstance(custom_flats_payload, list) and len(custom_flats_payload) > 0:
                    seen_numbers_in_wing = set()
                    wing_specs: List[Dict[str, Any]] = []
                    for custom_flat_entry in custom_flats_payload:
                        cleaned_flat_num = str(
                            custom_flat_entry.get("flat_number") or ""
                        ).strip().upper()
                        if not cleaned_flat_num:
                            raise ValueError(
                                f"Flat number cannot be empty in Wing '{raw_wing_name}'."
                            )
                        if cleaned_flat_num in seen_numbers_in_wing:
                            raise ValueError(
                                f"Duplicate flat number '{cleaned_flat_num}' in Wing '{raw_wing_name}'."
                            )
                        seen_numbers_in_wing.add(cleaned_flat_num)
                        wing_specs.append(
                            {
                                "wing_name": raw_wing_name,
                                "floor_number": int(
                                    custom_flat_entry.get("floor_number")
                                    if custom_flat_entry.get("floor_number") is not None
                                    else 1
                                ),
                                "flat_number": cleaned_flat_num,
                            }
                        )
                else:
                    raw_floor_map = wing_item.get("floor_flats_map") or {}
                    parsed_floor_map: Dict[int, int] = {}
                    if isinstance(raw_floor_map, dict):
                        for floor_key, count_val in raw_floor_map.items():
                            if count_val not in (None, ""):
                                parsed_floor_map[int(floor_key)] = int(count_val)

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

                    wing_specs = self._generate_flat_specs_for_wing(
                        wing_name=raw_wing_name,
                        start_floor_number=parsed_start_floor,
                        end_floor_number=parsed_end_floor,
                        flats_per_floor_count=parsed_flats_per_floor,
                        numbering_format=str(wing_item.get("numbering_format") or numbering_format),
                        include_wing_prefix=bool(
                            wing_item.get("include_wing_prefix", include_wing_prefix)
                        ),
                        total_flats_override=parsed_total_flats,
                        starting_sequence_number=parsed_start_seq,
                        floor_flats_map=parsed_floor_map,
                        custom_pattern=wing_item.get("custom_pattern") or custom_pattern,
                    )
                if wing_specs:
                    all_wing_batches.append((raw_wing_name, wing_specs))
                    planned_flats_count += len(wing_specs)

            if not all_wing_batches or planned_flats_count == 0:
                raise ValueError("At least one wing with at least one flat must be configured.")

            total_wings_created_count = 0
            total_flats_created_count = 0
            with self._database_connection_manager.database_transaction_scope() as database_cursor:
                self._validate_society_flat_quota(
                    database_cursor=database_cursor,
                    society_id=society_id,
                    flats_to_add_count=planned_flats_count,
                )
                for cleaned_wing_name, wing_specs in all_wing_batches:
                    existing_wing = self._topology_repository.find_wing_by_name(
                        database_cursor=database_cursor,
                        society_id=society_id,
                        wing_name=cleaned_wing_name,
                    )
                    if existing_wing:
                        active_wing_id: int = int(existing_wing["wing_id"])
                    else:
                        active_wing_id = self._topology_repository.insert_wing(
                            database_cursor=database_cursor,
                            society_id=society_id,
                            wing_name=cleaned_wing_name,
                        )
                        total_wings_created_count += 1

                    for flat_spec in wing_specs:
                        conflicting_flat = (
                            self._topology_repository.find_flat_by_wing_and_number(
                                database_cursor=database_cursor,
                                wing_id=active_wing_id,
                                flat_number=flat_spec["flat_number"],
                            )
                        )
                        if conflicting_flat:
                            raise ValueError(
                                f"Flat '{flat_spec['flat_number']}' already exists in Wing '{cleaned_wing_name}'. "
                                "Entire batch has been rolled back to maintain schema consistency."
                            )

                        self._topology_repository.insert_flat(
                            database_cursor=database_cursor,
                            society_id=society_id,
                            wing_id=active_wing_id,
                            flat_number=flat_spec["flat_number"],
                            floor_number=flat_spec["floor_number"],
                            occupancy_status="VACANT",
                        )
                        total_flats_created_count += 1

            return (
                True,
                f"Bulk generation completed: {total_flats_created_count} flats created across {len(all_wing_batches)} wings.",
                {
                    "wings_created_count": total_wings_created_count,
                    "flats_created_count": total_flats_created_count,
                },
            )

        if not wing_names_list:
            return False, "At least one wing name must be specified.", None

        if start_floor_number > end_floor_number or flats_per_floor_count <= 0:
            return False, "Invalid floor range or flats per floor count.", None

        total_flats_created_count = 0
        total_wings_created_count = 0

        with self._database_connection_manager.database_transaction_scope() as database_cursor:
            non_empty_wings = [
                raw_wing.strip().upper() for raw_wing in wing_names_list if raw_wing.strip()
            ]
            planned_flats_count = (
                len(non_empty_wings)
                * (end_floor_number - start_floor_number + 1)
                * flats_per_floor_count
            )
            self._validate_society_flat_quota(
                database_cursor=database_cursor,
                society_id=society_id,
                flats_to_add_count=planned_flats_count,
            )
            for raw_wing_name in wing_names_list:
                cleaned_wing_name: str = raw_wing_name.strip().upper()
                if not cleaned_wing_name:
                    continue

                existing_wing: Optional[Dict[str, Any]] = (
                    self._topology_repository.find_wing_by_name(
                        database_cursor=database_cursor,
                        society_id=society_id,
                        wing_name=cleaned_wing_name,
                    )
                )

                if existing_wing:
                    active_wing_id: int = existing_wing["wing_id"]
                else:
                    active_wing_id = self._topology_repository.insert_wing(
                        database_cursor=database_cursor,
                        society_id=society_id,
                        wing_name=cleaned_wing_name,
                    )
                    total_wings_created_count += 1

                for floor_index in range(start_floor_number, end_floor_number + 1):
                    for unit_index in range(1, flats_per_floor_count + 1):
                        # Construct flat number (e.g. 101, 102 or A-101)
                        if numbering_pattern == "FLOOR_PREFIX":
                            flat_number_string: str = (
                                f"{floor_index}{unit_index:02d}"
                            )
                        else:
                            flat_number_string = f"{floor_index}-{unit_index}"

                        # Check collision (Unique constraint on (wing_id, flat_number))
                        conflicting_flat: Optional[Dict[str, Any]] = (
                            self._topology_repository.find_flat_by_wing_and_number(
                                database_cursor=database_cursor,
                                wing_id=active_wing_id,
                                flat_number=flat_number_string,
                            )
                        )

                        if conflicting_flat:
                            raise ValueError(
                                f"Flat '{flat_number_string}' already exists in Wing '{cleaned_wing_name}'. "
                                f"Entire batch has been rolled back to maintain schema consistency."
                            )

                        self._topology_repository.insert_flat(
                            database_cursor=database_cursor,
                            society_id=society_id,
                            wing_id=active_wing_id,
                            flat_number=flat_number_string,
                            floor_number=floor_index,
                            occupancy_status="OWNER_OCCUPIED",
                        )
                        total_flats_created_count += 1

        summary_payload: Dict[str, Any] = {
            "wings_created_count": total_wings_created_count,
            "flats_created_count": total_flats_created_count,
        }
        return (
            True,
            f"Bulk generation completed: {total_flats_created_count} flats created across {len(wing_names_list)} wings.",
            summary_payload,
        )

    def create_single_flat(
        self,
        society_id: int,
        wing_name: str,
        floor_number: int,
        flat_number: str,
        occupancy_status: str = "OWNER_OCCUPIED",
    ) -> Tuple[bool, str, Dict[str, Any]]:
        """
        Creates an individual flat in a wing. If the wing does not exist, it creates it.
        Validates flat_number uniqueness within the wing.
        """
        cleaned_wing_name: str = wing_name.strip().upper()
        cleaned_flat_number: str = flat_number.strip().upper()

        if not cleaned_wing_name or not cleaned_flat_number:
            raise ValueError("Wing name and flat number cannot be empty.")

        with self._database_connection_manager.database_transaction_scope() as database_cursor:
            self._validate_society_flat_quota(
                database_cursor=database_cursor,
                society_id=society_id,
                flats_to_add_count=1,
            )
            existing_wing: Optional[Dict[str, Any]] = (
                self._topology_repository.find_wing_by_name(
                    database_cursor=database_cursor,
                    society_id=society_id,
                    wing_name=cleaned_wing_name,
                )
            )

            if existing_wing:
                active_wing_id: int = existing_wing["wing_id"]
            else:
                active_wing_id = self._topology_repository.insert_wing(
                    database_cursor=database_cursor,
                    society_id=society_id,
                    wing_name=cleaned_wing_name,
                )

            conflicting_flat: Optional[Dict[str, Any]] = (
                self._topology_repository.find_flat_by_wing_and_number(
                    database_cursor=database_cursor,
                    wing_id=active_wing_id,
                    flat_number=cleaned_flat_number,
                )
            )

            if conflicting_flat:
                raise ValueError(
                    f"Flat '{cleaned_flat_number}' already exists in Wing '{cleaned_wing_name}'."
                )

            created_flat_id: int = self._topology_repository.insert_flat(
                database_cursor=database_cursor,
                society_id=society_id,
                wing_id=active_wing_id,
                flat_number=cleaned_flat_number,
                floor_number=floor_number,
                occupancy_status=occupancy_status,
            )

        return (
            True,
            f"Flat '{cleaned_flat_number}' created successfully in Wing '{cleaned_wing_name}'.",
            {"flat_id": created_flat_id},
        )

    def update_flat(
        self,
        society_id: int,
        flat_id: int,
        flat_number: str,
        floor_number: int,
        occupancy_status: str,
    ) -> Tuple[bool, str]:
        """
        Updates flat number, floor number, or occupancy status.
        Ensures flat exists and does not collide with another flat in the same wing.
        """
        cleaned_flat_number: str = flat_number.strip().upper()
        if not cleaned_flat_number:
            raise ValueError("Flat number cannot be empty.")

        with self._database_connection_manager.database_transaction_scope() as database_cursor:
            existing_flat: Optional[Dict[str, Any]] = (
                self._topology_repository.find_flat_by_id(
                    database_cursor=database_cursor,
                    society_id=society_id,
                    flat_id=flat_id,
                )
            )
            if not existing_flat:
                raise ValueError("Target flat not found.")

            wing_id: int = existing_flat["wing_id"]
            conflicting_flat: Optional[Dict[str, Any]] = (
                self._topology_repository.find_flat_by_wing_and_number(
                    database_cursor=database_cursor,
                    wing_id=wing_id,
                    flat_number=cleaned_flat_number,
                )
            )
            if conflicting_flat and conflicting_flat["flat_id"] != flat_id:
                raise ValueError(
                    f"Flat '{cleaned_flat_number}' already exists in this wing."
                )

            self._topology_repository.update_flat_details(
                database_cursor=database_cursor,
                society_id=society_id,
                flat_id=flat_id,
                flat_number=cleaned_flat_number,
                floor_number=floor_number,
                occupancy_status=occupancy_status,
            )

        return True, f"Flat '{cleaned_flat_number}' updated successfully."

    def delete_flat(
        self,
        society_id: int,
        flat_id: int,
    ) -> Tuple[bool, str]:
        """
        Safely deletes a flat from the society.
        """
        with self._database_connection_manager.database_transaction_scope() as database_cursor:
            existing_flat: Optional[Dict[str, Any]] = (
                self._topology_repository.find_flat_by_id(
                    database_cursor=database_cursor,
                    society_id=society_id,
                    flat_id=flat_id,
                )
            )
            if not existing_flat:
                raise ValueError("Flat not found.")

            self._topology_repository.delete_flat_by_id(
                database_cursor=database_cursor,
                society_id=society_id,
                flat_id=flat_id,
            )

        return True, "Flat deleted successfully."

    # -------------------------------------------------------------------------
    # RESIDENTS DIRECTORY & CSV BULK IMPORT (ACID TRANSACTION)
    # -------------------------------------------------------------------------

    def retrieve_society_residents(
        self, society_id: int
    ) -> List[Dict[str, Any]]:
        with self._database_connection_manager.database_read_scope() as database_cursor:
            residents_list = self._topology_repository.get_all_residents_for_society(
                database_cursor=database_cursor,
                society_id=society_id,
            )
            all_documents = self._topology_repository.get_all_documents_for_society_residents(
                database_cursor=database_cursor,
                society_id=society_id,
            )

            # Map documents by user_id
            documents_by_user_id: Dict[int, List[Dict[str, Any]]] = {}
            for doc_item in all_documents:
                target_user_id = doc_item["user_id"]
                if target_user_id not in documents_by_user_id:
                    documents_by_user_id[target_user_id] = []
                documents_by_user_id[target_user_id].append(doc_item)

            for resident_record in residents_list:
                user_id = resident_record["user_id"]
                resident_record["documents"] = documents_by_user_id.get(user_id, [])

            return residents_list

    def import_residents_from_csv(
        self,
        society_id: int,
        csv_file_content_string: str,
        default_temporary_password: str = "Resident@SmartNivas2026!",
    ) -> Tuple[bool, str, Optional[Dict[str, Any]]]:
        """
        ATOMIC ACID WORKFLOW:
        Parses CSV with header: wing_name, flat_number, full_name, phone_number, resident_type
        Resolves flat_id for each row. Inserts resident user records.
        If any phone number collides within the society or flat does not exist,
        rolls back entire transaction.
        """
        csv_text_stream = io.StringIO(csv_file_content_string.strip())
        csv_dictionary_reader = csv.DictReader(csv_text_stream)

        # Normalize header keys
        imported_resident_records_count = 0
        default_resident_password_hash: str = generate_password_hash(
            default_temporary_password, method="scrypt"
        )

        seen_phone_numbers = set()
        with self._database_connection_manager.database_transaction_scope() as database_cursor:
            for row_line_number, resident_row in enumerate(
                csv_dictionary_reader, start=2
            ):
                wing_name: Optional[str] = resident_row.get("wing_name")
                flat_number: Optional[str] = resident_row.get("flat_number")
                full_name: Optional[str] = resident_row.get("full_name")
                phone_number: Optional[str] = resident_row.get("phone_number")
                resident_type: str = resident_row.get("resident_type", "OWNER")

                if not wing_name or not flat_number or not full_name or not phone_number:
                    raise ValueError(
                        f"CSV Row {row_line_number}: Missing required fields. All rows must contain wing_name, flat_number, full_name, and phone_number."
                    )

                cleaned_wing_name: str = wing_name.strip().upper()
                cleaned_flat_number: str = flat_number.strip()
                cleaned_full_name: str = full_name.strip()
                cleaned_phone_number: str = phone_number.strip()
                if cleaned_phone_number in seen_phone_numbers:
                    raise ValueError(
                        f"CSV Row {row_line_number}: Duplicate phone number '{cleaned_phone_number}' in CSV."
                    )
                seen_phone_numbers.add(cleaned_phone_number)
                existing_users = (
                    self._topology_repository.find_user_by_phone_number_and_optional_society(
                        database_cursor=database_cursor,
                        phone_number=cleaned_phone_number,
                        society_id=society_id,
                    )
                )
                if existing_users:
                    raise ValueError(
                        f"CSV Row {row_line_number}: Phone number '{cleaned_phone_number}' already exists in this society."
                    )
                normalized_resident_type: str = (
                    resident_type.strip().upper()
                    if resident_type.strip().upper()
                    in {"OWNER", "TENANT", "OWNER_FAMILY", "TENANT_FAMILY", "FAMILY_MEMBER"}
                    else "OWNER"
                )

                # Locate wing
                wing_record: Optional[Dict[str, Any]] = (
                    self._topology_repository.find_wing_by_name(
                        database_cursor=database_cursor,
                        society_id=society_id,
                        wing_name=cleaned_wing_name,
                    )
                )
                if not wing_record:
                    raise ValueError(
                        f"CSV Row {row_line_number}: Wing '{cleaned_wing_name}' does not exist in this society."
                    )

                # Locate flat
                flat_record: Optional[Dict[str, Any]] = (
                    self._topology_repository.find_flat_by_wing_and_number(
                        database_cursor=database_cursor,
                        wing_id=wing_record["wing_id"],
                        flat_number=cleaned_flat_number,
                    )
                )
                if not flat_record:
                    raise ValueError(
                        f"CSV Row {row_line_number}: Flat '{cleaned_flat_number}' does not exist in Wing '{cleaned_wing_name}'."
                    )

                # Insert resident user
                self._topology_repository.insert_resident_user(
                    database_cursor=database_cursor,
                    society_id=society_id,
                    flat_id=flat_record["flat_id"],
                    full_name=cleaned_full_name,
                    phone_number=cleaned_phone_number,
                    password_hash=default_resident_password_hash,
                    resident_type=normalized_resident_type,
                    approval_status="APPROVED",
                )
                self._topology_repository.refresh_flat_occupancy_status(
                    database_cursor=database_cursor,
                    flat_id=flat_record["flat_id"],
                )
                imported_resident_records_count += 1

        summary_payload = {
            "imported_resident_records_count": imported_resident_records_count,
        }
        return (
            True,
            f"Successfully imported {imported_resident_records_count} residents atomically.",
            summary_payload,
        )

    def update_resident(
        self,
        society_id: int,
        user_id: int,
        full_name: str,
        phone_number: str,
        wing_name: str,
        flat_number: str,
        resident_type: str,
        approval_status: str,
    ) -> Tuple[bool, str]:
        """
        Updates resident details and links them to their wing/flat.
        """
        cleaned_full_name: str = full_name.strip()
        cleaned_phone_number: str = phone_number.strip()
        cleaned_wing_name: str = wing_name.strip().upper()
        cleaned_flat_number: str = flat_number.strip().upper()

        if not cleaned_full_name or not cleaned_phone_number:
            raise ValueError("Full name and phone number cannot be empty.")

        with self._database_connection_manager.database_transaction_scope() as database_cursor:
            existing_user: Optional[Dict[str, Any]] = (
                self._topology_repository.find_user_by_id(
                    database_cursor=database_cursor,
                    user_id=user_id,
                )
            )
            if not existing_user or existing_user["society_id"] != society_id:
                raise ValueError("Target resident not found in this society.")

            # Validate target flat exists
            target_flat: Optional[Dict[str, Any]] = (
                self._topology_repository.find_flat_by_wing_name_and_flat_number(
                    database_cursor=database_cursor,
                    society_id=society_id,
                    wing_name=cleaned_wing_name,
                    flat_number=cleaned_flat_number,
                )
            )
            if not target_flat:
                raise ValueError(
                    f"Flat '{cleaned_flat_number}' does not exist in Wing '{cleaned_wing_name}'."
                )

            old_flat_id: Optional[int] = existing_user.get("flat_id")
            self._topology_repository.update_resident_user(
                database_cursor=database_cursor,
                society_id=society_id,
                user_id=user_id,
                full_name=cleaned_full_name,
                phone_number=cleaned_phone_number,
                flat_id=target_flat["flat_id"],
                resident_type=resident_type,
                approval_status=approval_status,
            )
            # Refresh occupancy status for both old and new flats
            if old_flat_id:
                self._topology_repository.refresh_flat_occupancy_status(
                    database_cursor=database_cursor,
                    flat_id=old_flat_id,
                )
            self._topology_repository.refresh_flat_occupancy_status(
                database_cursor=database_cursor,
                flat_id=target_flat["flat_id"],
            )

        return True, f"Resident '{cleaned_full_name}' updated successfully."

    def update_resident_approval_status(
        self,
        society_id: int,
        user_id: int,
        approval_status: str,
    ) -> Tuple[bool, str]:
        """
        Updates a resident's approval status (PENDING, APPROVED, REJECTED).
        When status changes to/from APPROVED, re-evaluates flat occupancy.
        """
        normalized_status = approval_status.strip().upper()
        if normalized_status not in {"PENDING", "APPROVED", "REJECTED"}:
            raise ValueError("Status must be PENDING, APPROVED, or REJECTED.")

        with self._database_connection_manager.database_transaction_scope() as database_cursor:
            existing_user: Optional[Dict[str, Any]] = (
                self._topology_repository.find_user_by_id(
                    database_cursor=database_cursor,
                    user_id=user_id,
                )
            )
            if not existing_user or existing_user["society_id"] != society_id:
                raise ValueError("Target resident not found in this society.")

            self._topology_repository.update_resident_approval_status(
                database_cursor=database_cursor,
                society_id=society_id,
                user_id=user_id,
                approval_status=normalized_status,
            )

            target_flat_id: Optional[int] = existing_user.get("flat_id")
            if target_flat_id:
                self._topology_repository.refresh_flat_occupancy_status(
                    database_cursor=database_cursor,
                    flat_id=target_flat_id,
                )

        return True, f"Resident status updated to {normalized_status}."

    def delete_resident(
        self,
        society_id: int,
        user_id: int,
    ) -> Tuple[bool, str]:
        """
        Deletes a resident user from the society directory.
        """
        with self._database_connection_manager.database_transaction_scope() as database_cursor:
            existing_user: Optional[Dict[str, Any]] = (
                self._topology_repository.find_user_by_id(
                    database_cursor=database_cursor,
                    user_id=user_id,
                )
            )
            if not existing_user or existing_user["society_id"] != society_id:
                raise ValueError("Target resident not found in this society.")

            target_flat_id: Optional[int] = existing_user.get("flat_id")
            self._topology_repository.delete_resident_user(
                database_cursor=database_cursor,
                society_id=society_id,
                user_id=user_id,
            )
            if target_flat_id:
                self._topology_repository.refresh_flat_occupancy_status(
                    database_cursor=database_cursor,
                    flat_id=target_flat_id,
                )

        return True, "Resident deleted successfully."

    # -------------------------------------------------------------------------
    # RESIDENT VERIFICATION DOCUMENTS WORKFLOW
    # -------------------------------------------------------------------------

    def retrieve_resident_documents(
        self,
        society_id: int,
        user_id: int,
    ) -> List[Dict[str, Any]]:
        with self._database_connection_manager.database_read_scope() as database_cursor:
            existing_user = self._topology_repository.find_user_by_id(
                database_cursor=database_cursor,
                user_id=user_id,
            )
            if not existing_user or existing_user["society_id"] != society_id:
                raise ValueError("Target resident not found in this society.")

            return self._topology_repository.get_documents_for_resident(
                database_cursor=database_cursor,
                society_id=society_id,
                user_id=user_id,
            )

    def attach_document_to_resident(
        self,
        society_id: int,
        user_id: int,
        document_type: str,
        document_title: str,
        file_name: str,
        file_path_or_url: str,
        file_size_bytes: Optional[int] = None,
        uploaded_by_user_id: Optional[int] = None,
    ) -> Tuple[bool, str, Optional[int]]:
        allowed_types = {
            "AADHAAR_CARD",
            "FLAT_INDEX_COPY",
            "OWNER_PHOTO",
            "RENT_AGREEMENT",
            "POLICE_VERIFICATION",
            "OTHER",
        }
        normalized_doc_type = document_type.strip().upper()
        if normalized_doc_type not in allowed_types:
            raise ValueError(f"Invalid document type '{document_type}'.")

        cleaned_title = document_title.strip() or normalized_doc_type.replace("_", " ").title()
        cleaned_file_name = file_name.strip() or "document.pdf"

        with self._database_connection_manager.database_transaction_scope() as database_cursor:
            existing_user = self._topology_repository.find_user_by_id(
                database_cursor=database_cursor,
                user_id=user_id,
            )
            if not existing_user or existing_user["society_id"] != society_id:
                raise ValueError("Target resident not found in this society.")

            stored_file_url = save_data_url_or_keep_url(
                value=file_path_or_url,
                society_id=society_id,
                category="residents",
                filename_prefix=f"res_{user_id}_{normalized_doc_type.lower()}",
                original_filename=cleaned_file_name,
            ) or file_path_or_url

            new_doc_id = self._topology_repository.insert_resident_document(
                database_cursor=database_cursor,
                society_id=society_id,
                user_id=user_id,
                document_type=normalized_doc_type,
                document_title=cleaned_title,
                file_name=cleaned_file_name,
                file_path_or_url=stored_file_url,
                file_size_bytes=file_size_bytes,
                uploaded_by_user_id=uploaded_by_user_id,
            )

        return True, "Document uploaded successfully.", new_doc_id

    def remove_resident_document(
        self,
        society_id: int,
        document_id: int,
    ) -> Tuple[bool, str]:
        with self._database_connection_manager.database_transaction_scope() as database_cursor:
            self._topology_repository.delete_resident_document(
                database_cursor=database_cursor,
                society_id=society_id,
                document_id=document_id,
            )
        return True, "Document deleted successfully."

    # -------------------------------------------------------------------------
    # GATES & SECURITY GUARDS SETUP
    # -------------------------------------------------------------------------

    def retrieve_society_gates_and_guards(
        self, society_id: int
    ) -> Dict[str, Any]:
        with self._database_connection_manager.database_read_scope() as database_cursor:
            society_record: Optional[Dict[str, Any]] = (
                self._topology_repository.find_society_by_id(
                    database_cursor=database_cursor,
                    society_id=society_id,
                )
            )
            gates_list: List[Dict[str, Any]] = (
                self._topology_repository.get_all_gates_for_society(
                    database_cursor=database_cursor,
                    society_id=society_id,
                )
            )
            guards_list: List[Dict[str, Any]] = (
                self._topology_repository.get_all_guards_for_society(
                    database_cursor=database_cursor,
                    society_id=society_id,
                )
            )
            return {
                "gates": gates_list,
                "guards": guards_list,
                "society_unique_code": (
                    society_record.get("society_unique_code", "")
                    if society_record
                    else ""
                ),
                "society_legal_name": (
                    society_record.get("society_legal_name", "")
                    if society_record
                    else ""
                ),
            }

    def regenerate_society_unique_code(
        self,
        society_id: int,
    ) -> Tuple[bool, str, Optional[str]]:
        """
        Generates a fresh unique uppercase society code for Security Guard portal setup.
        """
        import re
        import secrets

        with self._database_connection_manager.database_transaction_scope() as database_cursor:
            society_record: Optional[Dict[str, Any]] = (
                self._topology_repository.find_society_by_id(
                    database_cursor=database_cursor,
                    society_id=society_id,
                )
            )
            if not society_record:
                return False, "Society not found.", None

            alpha_prefix: str = re.sub(
                r"[^A-Z0-9]", "", society_record["society_legal_name"].upper()
            )[:6] or "SOC"

            new_unique_code: str = ""
            for attempt_number in range(5):
                random_suffix: str = secrets.token_hex(2).upper()
                candidate_code: str = f"{alpha_prefix}-{random_suffix}"
                existing_society = (
                    self._topology_repository.find_society_by_unique_code(
                        database_cursor=database_cursor,
                        society_unique_code=candidate_code,
                    )
                )
                if not existing_society:
                    new_unique_code = candidate_code
                    break

            if not new_unique_code:
                return False, "Unable to generate a unique society code. Please try again.", None

            self._topology_repository.update_society_unique_code(
                database_cursor=database_cursor,
                society_id=society_id,
                society_unique_code=new_unique_code,
            )

        return True, "Society gate code regenerated successfully.", new_unique_code

    def setup_new_society_gate(
        self,
        society_id: int,
        gate_name: str,
    ) -> Tuple[bool, str, Optional[int]]:
        """
        Enforces max_gates_allowed entitlement check before creating a new gate.
        """
        cleaned_gate_name: str = gate_name.strip()
        if not cleaned_gate_name:
            return False, "Gate name cannot be blank.", None

        with self._database_connection_manager.database_transaction_scope() as database_cursor:
            society_record: Optional[Dict[str, Any]] = (
                self._topology_repository.find_society_by_id(
                    database_cursor=database_cursor,
                    society_id=society_id,
                )
            )
            if not society_record:
                return False, "Society not found.", None

            max_gates_allowed: int = int(society_record["max_gates_allowed"])
            current_gate_count: int = (
                self._topology_repository.count_gates_for_society(
                    database_cursor=database_cursor,
                    society_id=society_id,
                )
            )

            if current_gate_count >= max_gates_allowed:
                return (
                    False,
                    f"Gate creation limit reached. Your society subscription plan allows a maximum of {max_gates_allowed} gates. Please upgrade plan to add more gates.",
                    None,
                )

            new_gate_id: int = self._topology_repository.insert_gate(
                database_cursor=database_cursor,
                society_id=society_id,
                gate_name=cleaned_gate_name,
            )
            return True, "Gate setup successfully.", new_gate_id

    def _is_guard_pin_in_use(
        self,
        database_cursor: Any,
        society_id: int,
        plaintext_pin: str,
        exclude_guard_user_id: Optional[int] = None,
    ) -> bool:
        from werkzeug.security import check_password_hash

        active_guards = (
            self._topology_repository.get_active_guards_with_credentials_for_society(
                database_cursor=database_cursor,
                society_id=society_id,
            )
        )
        for guard_record in active_guards:
            if (
                exclude_guard_user_id is not None
                and int(guard_record["user_id"]) == int(exclude_guard_user_id)
            ):
                continue
            if check_password_hash(guard_record["password_hash"], plaintext_pin):
                return True
        return False

    def setup_new_security_guard(
        self,
        society_id: int,
        full_name: str,
        phone_number: str,
        four_digit_pin: str,
    ) -> Tuple[bool, str, Optional[int]]:
        """
        Creates Security Guard account with 4-digit PIN hashed using scrypt.
        """
        cleaned_pin: str = four_digit_pin.strip()
        if len(cleaned_pin) != 4 or not cleaned_pin.isdigit():
            return False, "Security guard passcode must be an exact 4-digit numeric PIN.", None

        guard_pin_password_hash: str = generate_password_hash(
            cleaned_pin, method="scrypt"
        )

        with self._database_connection_manager.database_transaction_scope() as database_cursor:
            existing_users = (
                self._topology_repository.find_user_by_phone_number_and_optional_society(
                    database_cursor=database_cursor,
                    phone_number=phone_number.strip(),
                    society_id=society_id,
                )
            )
            if existing_users:
                return (
                    False,
                    f"A user with phone number '{phone_number.strip()}' already exists in this society.",
                    None,
                )
            if self._is_guard_pin_in_use(
                database_cursor=database_cursor,
                society_id=society_id,
                plaintext_pin=cleaned_pin,
            ):
                return (
                    False,
                    "This 4-digit passcode is already assigned to another active guard. Please choose or generate a unique passcode.",
                    None,
                )
            new_guard_user_id: int = self._topology_repository.insert_guard_user(
                database_cursor=database_cursor,
                society_id=society_id,
                full_name=full_name.strip(),
                phone_number=phone_number.strip(),
                password_hash=guard_pin_password_hash,
            )
            return True, "Security Guard account created successfully.", new_guard_user_id

    def toggle_guard_active_status(
        self,
        society_id: int,
        guard_user_id: int,
        is_active: bool,
    ) -> Tuple[bool, str]:
        with self._database_connection_manager.database_transaction_scope() as database_cursor:
            self._topology_repository.update_guard_status(
                database_cursor=database_cursor,
                society_id=society_id,
                guard_user_id=guard_user_id,
                is_active=is_active,
            )
            action = "activated" if is_active else "inactivated"
            return True, f"Security Guard has been {action} successfully."

    def update_security_guard(
        self,
        society_id: int,
        guard_user_id: int,
        full_name: str,
        phone_number: str,
        four_digit_pin: Optional[str] = None,
    ) -> Tuple[bool, str]:
        cleaned_pin = four_digit_pin.strip() if four_digit_pin else None
        password_hash = None
        if cleaned_pin:
            if len(cleaned_pin) != 4 or not cleaned_pin.isdigit():
                return False, "Security guard passcode must be an exact 4-digit numeric PIN."
            password_hash = generate_password_hash(cleaned_pin, method="scrypt")

        with self._database_connection_manager.database_transaction_scope() as database_cursor:
            if cleaned_pin and self._is_guard_pin_in_use(
                database_cursor=database_cursor,
                society_id=society_id,
                plaintext_pin=cleaned_pin,
                exclude_guard_user_id=guard_user_id,
            ):
                return (
                    False,
                    "This 4-digit passcode is already assigned to another active guard. Please choose a unique passcode.",
                )
            self._topology_repository.update_guard_details(
                database_cursor=database_cursor,
                society_id=society_id,
                guard_user_id=guard_user_id,
                full_name=full_name.strip(),
                phone_number=phone_number.strip(),
                password_hash=password_hash,
            )
            return True, "Security Guard updated successfully."

    # -------------------------------------------------------------------------
    # VISITOR LOGS REGISTER & DIGITAL NOTICE BOARD
    # -------------------------------------------------------------------------

    def retrieve_society_visitor_logs(
        self, society_id: int, limit_record_count: int = 100
    ) -> List[Dict[str, Any]]:
        with self._database_connection_manager.database_read_scope() as database_cursor:
            return self._topology_repository.get_visitor_logs_for_society(
                database_cursor=database_cursor,
                society_id=society_id,
                limit_record_count=limit_record_count,
            )

    def retrieve_society_notices(
        self, society_id: int
    ) -> List[Dict[str, Any]]:
        with self._database_connection_manager.database_read_scope() as database_cursor:
            return self._topology_repository.get_all_notices_for_society(
                database_cursor=database_cursor,
                society_id=society_id,
            )

    def publish_society_notice(
        self,
        society_id: int,
        admin_user_id: int,
        notice_title: str,
        notice_body_content: str,
        attachments: Optional[List[Dict[str, Any]]] = None,
    ) -> Tuple[bool, str, Optional[int]]:
        if not notice_title.strip() or not notice_body_content.strip():
            return False, "Notice title and content cannot be blank.", None

        allowed_extensions = (".pdf", ".jpg", ".jpeg", ".png")
        allowed_mime_types = {"application/pdf", "image/jpeg", "image/jpg", "image/png"}
        validated_attachments: List[Dict[str, Any]] = []

        for attachment in attachments or []:
            if not isinstance(attachment, dict):
                return False, "Invalid attachment format.", None
            file_name = str(attachment.get("file_name") or "").strip()
            file_path_or_url = str(attachment.get("file_path_or_url") or "").strip()
            file_mime_type = str(attachment.get("file_mime_type") or "").strip().lower() or None
            file_size_bytes = attachment.get("file_size_bytes")

            if not file_name or not file_path_or_url:
                return False, "Each attachment must include 'file_name' and 'file_path_or_url'.", None

            has_valid_extension = file_name.lower().endswith(allowed_extensions)
            has_valid_mime = file_mime_type in allowed_mime_types if file_mime_type else False
            if not (has_valid_extension or has_valid_mime):
                return (
                    False,
                    f"Unsupported attachment '{file_name}'. Only PDF, JPEG, and PNG files are allowed.",
                    None,
                )

            validated_attachments.append(
                {
                    "file_name": file_name[:255],
                    "file_mime_type": file_mime_type,
                    "file_path_or_url": file_path_or_url,
                    "file_size_bytes": int(file_size_bytes) if file_size_bytes is not None else None,
                }
            )

        with self._database_connection_manager.database_transaction_scope() as database_cursor:
            new_notice_id: int = self._topology_repository.insert_notice(
                database_cursor=database_cursor,
                society_id=society_id,
                notice_title=notice_title.strip(),
                notice_body_content=notice_body_content.strip(),
                published_by_admin_user_id=admin_user_id,
            )
            for attachment_item in validated_attachments:
                stored_attachment_url = save_data_url_or_keep_url(
                    value=attachment_item["file_path_or_url"],
                    society_id=society_id,
                    category="notices",
                    filename_prefix="notice",
                    original_filename=attachment_item["file_name"],
                ) or attachment_item["file_path_or_url"]
                self._topology_repository.insert_notice_attachment(
                    database_cursor=database_cursor,
                    society_id=society_id,
                    notice_id=new_notice_id,
                    file_name=attachment_item["file_name"],
                    file_mime_type=attachment_item["file_mime_type"],
                    file_path_or_url=stored_attachment_url,
                    file_size_bytes=attachment_item["file_size_bytes"],
                )

        # Dispatch push notification asynchronously after DB commit so a push
        # failure or large recipient list never blocks or rolls back publishing.
        cleaned_title = notice_title.strip()
        cleaned_body = notice_body_content.strip()
        push_thread = threading.Thread(
            target=self._send_notice_push_notifications,
            kwargs={
                "society_id": society_id,
                "notice_id": new_notice_id,
                "notice_title": cleaned_title,
                "notice_body_content": cleaned_body,
            },
            daemon=True,
        )
        push_thread.start()

        return True, "Digital notice published successfully.", new_notice_id

    def _send_notice_push_notifications(
        self,
        society_id: int,
        notice_id: int,
        notice_title: str,
        notice_body_content: str,
    ) -> Dict[str, int]:
        """
        Sends an FCM/APNs push notification for a newly published notice to the
        latest active mobile device of every approved user (primary residents,
        family members, and society admins) registered for the target society.
        """
        try:
            recipient_tokens: List[str] = (
                self._device_token_repository.get_active_tokens_for_society_users(
                    society_id=society_id
                )
            )
            if not recipient_tokens:
                return {"requested": 0, "sent": 0, "failed": 0, "pruned": 0}

            short_title = notice_title[:80]
            if len(notice_title) > 80:
                short_title = f"{short_title}..."

            short_body = " ".join(notice_body_content.split())
            if len(short_body) > 140:
                short_body = f"{short_body[:137]}..."

            delivery_summary = self._fcm_push_service.send_push_to_tokens(
                device_tokens=recipient_tokens,
                notification_title=f"New Notice: {short_title}",
                notification_body=short_body,
                data_payload={
                    "event_type": "SOCIETY_NOTICE_PUBLISHED",
                    "notice_id": str(notice_id),
                    "society_id": str(society_id),
                },
                android_channel_id=SOCIETY_NOTICES_ANDROID_CHANNEL_ID,
            )
            logger.info(
                "Notice #%s push broadcast for society #%s completed: %s",
                notice_id,
                society_id,
                delivery_summary,
            )
            return delivery_summary
        except Exception as push_error:
            logger.warning(
                "Failed to dispatch push notifications for notice #%s (society #%s): %s",
                notice_id,
                society_id,
                push_error,
            )
            return {"requested": 0, "sent": 0, "failed": 0, "pruned": 0}

    def retrieve_society_dashboard_metrics(
        self, society_id: int
    ) -> Dict[str, Any]:
        """
        Retrieves live operational metrics for the Society Command Center.
        """
        with self._database_connection_manager.database_read_scope() as database_cursor:
            return self._topology_repository.get_society_dashboard_summary_metrics(
                database_cursor=database_cursor,
                society_id=society_id,
            )

    def checkout_visitor(
        self, society_id: int, visit_log_id: int
    ) -> Tuple[bool, str]:
        """
        Records the checkout exit timestamp for an on-campus visitor.
        """
        with self._database_connection_manager.database_transaction_scope() as database_cursor:
            self._topology_repository.update_visitor_exit_timestamp(
                database_cursor=database_cursor,
                society_id=society_id,
                visit_log_id=visit_log_id,
            )
        return True, "Visitor exit recorded successfully."

    def create_single_resident(
        self,
        society_id: int,
        wing_name: str,
        flat_number: str,
        full_name: str,
        phone_number: str,
        resident_type: str = "OWNER",
        approval_status: str = "APPROVED",
        documents: Optional[List[Dict[str, Any]]] = None,
    ) -> Tuple[bool, str, Optional[int]]:
        """
        Creates an individual resident record linked to an existing flat.
        Supports admin registration with optional verification documents and initial approval status.
        """
        cleaned_wing_name: str = wing_name.strip().upper()
        cleaned_flat_number: str = flat_number.strip().upper()
        cleaned_full_name: str = full_name.strip()
        cleaned_phone_number: str = phone_number.strip()
        normalized_approval_status: str = approval_status.strip().upper()
        if normalized_approval_status not in {"PENDING", "APPROVED", "REJECTED"}:
            normalized_approval_status = "APPROVED"

        if not cleaned_full_name or not cleaned_phone_number:
            return False, "Full name and phone number are required.", None

        with self._database_connection_manager.database_transaction_scope() as database_cursor:
            target_flat: Optional[Dict[str, Any]] = (
                self._topology_repository.find_flat_by_wing_name_and_flat_number(
                    database_cursor=database_cursor,
                    society_id=society_id,
                    wing_name=cleaned_wing_name,
                    flat_number=cleaned_flat_number,
                )
            )
            if not target_flat:
                return (
                    False,
                    f"Flat '{cleaned_flat_number}' in Wing '{cleaned_wing_name}' does not exist.",
                    None,
                )

            # Check if phone number is already registered in this society
            existing_residents: List[Dict[str, Any]] = (
                self._topology_repository.find_user_by_phone_number_and_optional_society(
                    database_cursor=database_cursor,
                    phone_number=cleaned_phone_number,
                    society_id=society_id,
                )
            )
            if existing_residents:
                return (
                    False,
                    f"A user with phone number '{cleaned_phone_number}' already exists in this society.",
                    None,
                )

            default_password_hash: str = generate_password_hash(
                "Resident@SmartNivas2026!", method="scrypt"
            )
            new_resident_id: int = self._topology_repository.insert_resident_user(
                database_cursor=database_cursor,
                society_id=society_id,
                flat_id=target_flat["flat_id"],
                full_name=cleaned_full_name,
                phone_number=cleaned_phone_number,
                password_hash=default_password_hash,
                resident_type=resident_type.upper(),
                approval_status=normalized_approval_status,
            )

            # Attach optional verification documents provided at registration time
            if documents and isinstance(documents, list):
                for doc_item in documents:
                    doc_type = str(doc_item.get("document_type", "OTHER")).upper()
                    doc_title = str(doc_item.get("document_title", "")).strip() or doc_type.replace("_", " ").title()
                    file_name = str(doc_item.get("file_name", "document.pdf")).strip()
                    file_path_or_url = str(doc_item.get("file_path_or_url", "")).strip()
                    file_size = doc_item.get("file_size_bytes")
                    if file_path_or_url:
                        stored_doc_url = save_data_url_or_keep_url(
                            value=file_path_or_url,
                            society_id=society_id,
                            category="residents",
                            filename_prefix=f"resident_{new_resident_id}_{doc_type.lower()}",
                            original_filename=file_name,
                        )
                        if stored_doc_url:
                            self._topology_repository.insert_resident_document(
                                database_cursor=database_cursor,
                                society_id=society_id,
                                user_id=new_resident_id,
                                document_type=doc_type,
                                document_title=doc_title,
                                file_name=file_name,
                                file_path_or_url=stored_doc_url,
                                file_size_bytes=int(file_size) if file_size else None,
                            )

            self._topology_repository.refresh_flat_occupancy_status(
                database_cursor=database_cursor,
                flat_id=target_flat["flat_id"],
            )
            return True, f"Resident '{cleaned_full_name}' added successfully.", new_resident_id

    def transfer_flat_ownership(
        self,
        society_id: int,
        flat_id: int,
        admin_user_id: int,
        new_owner_name: str,
        new_owner_phone: str,
        transfer_sale_date: str,
        sale_deed_document_url: Optional[str] = None,
        sale_deed_document_filename: Optional[str] = None,
        transfer_remarks: Optional[str] = None,
        transfer_fee_inr: float = 0.0,
        fee_category: str = "SOCIETY_TRANSFER_FEE",
        society_development_fund_inr: float = 0.0,
        payment_mode: str = "NEFT_RTGS",
        payment_reference_number: Optional[str] = None,
        deactivate_previous_owner: bool = True,
    ) -> Tuple[bool, str, Optional[int]]:
        """
        Executes an ownership sale/transfer workflow:
        1. Records historical ownership transfer audit entry.
        2. Deactivates previous owner & family accounts (resident_type -> PAST_OWNER, is_active -> FALSE).
        3. Creates and activates the new owner record.
        4. Attaches the Sale Deed / Index-II document to the new owner's profile.
        5. Updates flat occupancy status atomically.
        """
        cleaned_owner_name: str = new_owner_name.strip()
        cleaned_owner_phone: str = new_owner_phone.strip()
        if not cleaned_owner_name or not cleaned_owner_phone:
            return False, "New owner name and phone number are required.", None

        with self._database_connection_manager.database_transaction_scope() as database_cursor:
            # 1. Look up flat
            database_cursor.execute(
                "SELECT flat_id, society_id, wing_id, flat_number, occupancy_status FROM flats WHERE flat_id = %s AND society_id = %s",
                (flat_id, society_id),
            )
            target_flat: Optional[Dict[str, Any]] = database_cursor.fetchone()
            if not target_flat:
                return False, "Target apartment flat not found.", None

            # 2. Find current active owner (if any)
            database_cursor.execute(
                "SELECT user_id, full_name, phone_number, resident_type "
                "FROM users WHERE flat_id = %s AND society_id = %s AND resident_type = 'OWNER' AND is_active = TRUE "
                "LIMIT 1",
                (flat_id, society_id),
            )
            current_owner: Optional[Dict[str, Any]] = database_cursor.fetchone()

            previous_owner_id: Optional[int] = current_owner["user_id"] if current_owner else None
            previous_owner_name_val: str = current_owner["full_name"] if current_owner else "Builder / Initial Developer"
            previous_owner_phone_val: Optional[str] = current_owner["phone_number"] if current_owner else None

            # 3. Check if new owner phone number already exists
            database_cursor.execute(
                "SELECT user_id, full_name, flat_id FROM users WHERE phone_number = %s AND society_id = %s",
                (cleaned_owner_phone, society_id),
            )
            conflicting_user: Optional[Dict[str, Any]] = database_cursor.fetchone()

            default_password_hash: str = generate_password_hash(
                "Resident@SmartNivas2026!", method="scrypt"
            )

            new_owner_id: int
            if conflicting_user:
                # Update existing user to new owner of this flat
                new_owner_id = conflicting_user["user_id"]
                database_cursor.execute(
                    "UPDATE users SET "
                    "full_name = %s, flat_id = %s, user_role = 'RESIDENT', resident_type = 'OWNER', "
                    "approval_status = 'APPROVED', is_active = TRUE "
                    "WHERE user_id = %s",
                    (cleaned_owner_name, flat_id, new_owner_id),
                )
            else:
                # Insert fresh owner user
                new_owner_id = self._topology_repository.insert_resident_user(
                    database_cursor=database_cursor,
                    society_id=society_id,
                    flat_id=flat_id,
                    full_name=cleaned_owner_name,
                    phone_number=cleaned_owner_phone,
                    password_hash=default_password_hash,
                    resident_type="OWNER",
                    approval_status="APPROVED",
                )

            # 4. Attach Sale Deed / Registered Index-II Document
            stored_sale_deed_url = (
                save_data_url_or_keep_url(
                    value=sale_deed_document_url,
                    society_id=society_id,
                    category="residents",
                    filename_prefix=f"sale_deed_flat_{flat_id}",
                    original_filename=sale_deed_document_filename,
                )
                if sale_deed_document_url
                else None
            )
            if stored_sale_deed_url:
                self._topology_repository.insert_resident_document(
                    database_cursor=database_cursor,
                    society_id=society_id,
                    user_id=new_owner_id,
                    document_type="SALE_DEED",
                    document_title="Registered Sale Deed / Transfer Agreement",
                    file_name=sale_deed_document_filename or "sale_deed_transfer.pdf",
                    file_path_or_url=stored_sale_deed_url,
                    file_size_bytes=None,
                )

            # 5. Insert Flat Ownership Transfer History Entry
            self._topology_repository.insert_flat_ownership_history(
                database_cursor=database_cursor,
                society_id=society_id,
                flat_id=flat_id,
                previous_owner_user_id=previous_owner_id,
                previous_owner_name=previous_owner_name_val,
                previous_owner_phone=previous_owner_phone_val,
                new_owner_user_id=new_owner_id,
                new_owner_name=cleaned_owner_name,
                new_owner_phone=cleaned_owner_phone,
                transfer_sale_date=transfer_sale_date,
                sale_deed_document_url=stored_sale_deed_url,
                sale_deed_document_filename=sale_deed_document_filename,
                transfer_remarks=transfer_remarks,
                transfer_fee_inr=float(transfer_fee_inr or 0.0),
                fee_category=fee_category,
                society_development_fund_inr=float(society_development_fund_inr or 0.0),
                payment_mode=payment_mode,
                payment_reference_number=payment_reference_number,
                recorded_by_admin_user_id=admin_user_id,
            )

            # 6. Deactivate all prior owners and their family members if requested
            if deactivate_previous_owner:
                self._topology_repository.deactivate_owner_and_family_members(
                    database_cursor=database_cursor,
                    society_id=society_id,
                    flat_id=flat_id,
                    new_owner_user_id=new_owner_id,
                )

            # 7. Update flat status
            self._topology_repository.refresh_flat_occupancy_status(
                database_cursor=database_cursor,
                flat_id=flat_id,
            )

            return True, f"Ownership of Flat {target_flat['flat_number']} successfully transferred to {cleaned_owner_name}.", new_owner_id

    def retrieve_flat_ownership_history(
        self, society_id: int, flat_id: int
    ) -> List[Dict[str, Any]]:
        """
        Retrieves complete ownership audit trail for a flat.
        """
        with self._database_connection_manager.database_read_scope() as database_cursor:
            return self._topology_repository.get_ownership_history_for_flat(
                database_cursor=database_cursor,
                society_id=society_id,
                flat_id=flat_id,
            )
