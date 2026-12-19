"""Service layer for amenity bookings, flat vehicles, and visitor parking passes."""

import secrets
from datetime import date, datetime
from typing import Any, Dict, List, Optional, Tuple

from backend_api.repositories.amenity_and_vehicle_repository import (
    AmenityAndVehicleRepository,
)
from backend_api.repositories.community_engagement_repository import (
    CommunityEngagementRepository,
)
from backend_api.services.file_storage_service import save_data_url_or_keep_url

ALLOWED_VEHICLE_TYPES = {"2-Wheeler", "4-Wheeler", "EV", "OTHER"}
ALLOWED_RFID_STATUSES = {"PENDING_VERIFICATION", "ISSUED", "REJECTED"}


class AmenityAndVehicleService:
    """Business logic for resident amenity bookings and vehicle registry."""

    def __init__(
        self,
        repository: Optional[AmenityAndVehicleRepository] = None,
        community_repository: Optional[CommunityEngagementRepository] = None,
    ) -> None:
        self._repo = repository or AmenityAndVehicleRepository()
        self._community_repo = community_repository or CommunityEngagementRepository()

    def get_flat_amenity_bookings(
        self, society_id: int, flat_id: int
    ) -> List[Dict[str, Any]]:
        return self._repo.list_amenity_bookings_for_flat(society_id, flat_id)

    def get_society_amenity_bookings(self, society_id: int) -> List[Dict[str, Any]]:
        return self._repo.list_amenity_bookings_for_society(society_id)

    def book_amenity(
        self,
        society_id: int,
        flat_id: int,
        user_id: int,
        payload: Dict[str, Any],
    ) -> Tuple[bool, str, Optional[Dict[str, Any]]]:
        amenity_id = str(payload.get("amenity_id") or "").strip()
        amenity_name = str(payload.get("amenity_name") or "").strip()
        booking_date = str(payload.get("date_iso") or "").strip()
        time_slot = str(payload.get("slot") or "").strip()

        if not amenity_id or not amenity_name or not booking_date or not time_slot:
            return False, "amenity_id, amenity_name, date_iso, and slot are required.", None

        try:
            parsed_booking_date = datetime.strptime(booking_date, "%Y-%m-%d").date()
        except ValueError:
            return False, "Invalid booking date format (expected YYYY-MM-DD).", None

        if parsed_booking_date < date.today():
            return False, "Cannot book an amenity for a past date.", None

        if self._repo.has_conflicting_amenity_booking(
            society_id, amenity_id, booking_date, time_slot
        ):
            return False, "This amenity slot is already booked.", None

        configured_amenity = self._community_repo.get_society_amenity_by_key(
            society_id, amenity_id
        )
        if configured_amenity:
            amenity_name = configured_amenity["amenity_name"]
            rental_fee = float(configured_amenity.get("rental_fee_inr") or 0)
            deposit = float(configured_amenity.get("deposit_inr") or 0)
        else:
            rental_fee = max(0.0, float(payload.get("rental_fee") or 0))
            deposit = max(0.0, float(payload.get("deposit") or 0))
        booking = self._repo.create_amenity_booking(
            society_id=society_id,
            flat_id=flat_id,
            user_id=user_id,
            amenity_id=amenity_id,
            amenity_name=amenity_name,
            booking_date=booking_date,
            time_slot=time_slot,
            rental_fee_inr=rental_fee,
            deposit_inr=deposit,
        )
        return True, "Amenity booked successfully.", booking

    def get_flat_vehicles(self, society_id: int, flat_id: int) -> List[Dict[str, Any]]:
        return self._repo.list_vehicles_for_flat(society_id, flat_id)

    def get_society_vehicles(self, society_id: int) -> List[Dict[str, Any]]:
        return self._repo.list_vehicles_for_society(society_id)

    def register_vehicle(
        self,
        society_id: int,
        flat_id: int,
        user_id: int,
        payload: Dict[str, Any],
    ) -> Tuple[bool, str, Optional[Dict[str, Any]]]:
        vehicle_type = str(payload.get("vehicle_type") or "4-Wheeler").strip()
        if vehicle_type not in ALLOWED_VEHICLE_TYPES:
            vehicle_type = "OTHER"

        make_model = str(payload.get("make_model") or "").strip()
        plate_number = str(payload.get("plate_number") or "").strip().upper()
        assigned_bay = str(payload.get("assigned_bay") or "PENDING").strip().upper()
        rc_photo = payload.get("rc_photo")

        if not make_model or not plate_number:
            return False, "make_model and plate_number are required.", None

        persisted_rc_url = None
        if rc_photo:
            persisted_rc_url = save_data_url_or_keep_url(
                value=str(rc_photo),
                society_id=society_id,
                category="vehicles",
                filename_prefix=f"rc_{plate_number}",
            )

        try:
            vehicle = self._repo.create_flat_vehicle(
                society_id=society_id,
                flat_id=flat_id,
                user_id=user_id,
                vehicle_type=vehicle_type,
                make_model=make_model,
                plate_number=plate_number,
                assigned_bay=assigned_bay or "PENDING",
                rc_photo_url=persisted_rc_url,
            )
            return True, "Vehicle registered for RFID verification.", vehicle
        except Exception as err:
            if "Duplicate" in str(err):
                return False, f"Vehicle {plate_number} is already registered.", None
            raise

    def update_vehicle_rfid(
        self,
        society_id: int,
        vehicle_id: int,
        rfid_status: str,
        assigned_bay: Optional[str] = None,
    ) -> Tuple[bool, str]:
        normalized = rfid_status.strip().upper()
        if normalized not in ALLOWED_RFID_STATUSES:
            return False, "Invalid RFID status."
        updated = self._repo.update_vehicle_rfid_status(
            society_id, vehicle_id, normalized, assigned_bay
        )
        if not updated:
            return False, "Vehicle not found."
        return True, "Vehicle RFID status updated."

    def get_visitor_parking_passes(
        self, society_id: int, flat_id: int
    ) -> List[Dict[str, Any]]:
        return self._repo.list_visitor_parking_passes(society_id, flat_id)

    def reserve_visitor_parking(
        self,
        society_id: int,
        flat_id: int,
        user_id: int,
        payload: Dict[str, Any],
    ) -> Tuple[bool, str, Optional[Dict[str, Any]]]:
        guest_name = str(payload.get("guest_name") or "").strip()
        slot_window = str(payload.get("slot_window") or "Today").strip()
        bay_code = str(
            payload.get("bay_code") or f"VP-{10 + secrets.randbelow(90)}"
        ).strip().upper()

        if not guest_name:
            return False, "guest_name is required.", None

        created = self._repo.create_visitor_parking_pass(
            society_id=society_id,
            flat_id=flat_id,
            user_id=user_id,
            guest_name=guest_name,
            slot_window=slot_window,
            bay_code=bay_code,
        )
        return True, "Visitor parking reserved.", created
