"""Repository for amenity bookings, flat vehicles, and visitor parking passes."""

from typing import Any, Dict, List, Optional

from backend_api.database.mysql_connection_pool_manager import (
    database_read_scope,
    database_transaction_scope,
)


class AmenityAndVehicleRepository:
    """Data-access layer for society amenity bookings and flat vehicle registry."""

    def list_amenity_bookings_for_flat(
        self, society_id: int, flat_id: int
    ) -> List[Dict[str, Any]]:
        with database_read_scope() as cursor:
            cursor.execute(
                """
                SELECT booking_id AS id, amenity_id, amenity_name,
                       DATE_FORMAT(booking_date, '%%Y-%%m-%%d') AS date_iso,
                       time_slot AS slot,
                       CAST(rental_fee_inr AS DOUBLE) AS rental_fee,
                       CAST(deposit_inr AS DOUBLE) AS deposit,
                       booking_status AS status,
                       DATE_FORMAT(created_at, '%%h:%%i %%p') AS created_at
                FROM amenity_bookings
                WHERE society_id = %s AND flat_id = %s
                ORDER BY booking_id DESC
                LIMIT 50
                """,
                (society_id, flat_id),
            )
            return list(cursor.fetchall())

    def list_amenity_bookings_for_society(
        self, society_id: int
    ) -> List[Dict[str, Any]]:
        with database_read_scope() as cursor:
            cursor.execute(
                """
                SELECT ab.booking_id AS id, ab.flat_id, f.flat_number,
                       ab.amenity_id, ab.amenity_name,
                       DATE_FORMAT(ab.booking_date, '%%Y-%%m-%%d') AS date_iso,
                       ab.time_slot AS slot,
                       CAST(ab.rental_fee_inr AS DOUBLE) AS rental_fee,
                       ab.booking_status AS status,
                       u.full_name AS booked_by_name
                FROM amenity_bookings ab
                JOIN flats f ON f.flat_id = ab.flat_id
                JOIN users u ON u.user_id = ab.user_id
                WHERE ab.society_id = %s
                ORDER BY ab.booking_id DESC
                LIMIT 200
                """,
                (society_id,),
            )
            return list(cursor.fetchall())

    def has_conflicting_amenity_booking(
        self, society_id: int, amenity_id: str, booking_date: str, time_slot: str
    ) -> bool:
        with database_read_scope() as cursor:
            cursor.execute(
                """
                SELECT 1 FROM amenity_bookings
                WHERE society_id = %s AND amenity_id = %s
                  AND booking_date = %s AND time_slot = %s
                  AND booking_status != 'CANCELLED'
                LIMIT 1
                """,
                (society_id, amenity_id, booking_date, time_slot),
            )
            return cursor.fetchone() is not None

    def create_amenity_booking(
        self,
        society_id: int,
        flat_id: int,
        user_id: int,
        amenity_id: str,
        amenity_name: str,
        booking_date: str,
        time_slot: str,
        rental_fee_inr: float,
        deposit_inr: float,
    ) -> Dict[str, Any]:
        with database_transaction_scope() as cursor:
            cursor.execute(
                """
                INSERT INTO amenity_bookings (
                    society_id, flat_id, user_id, amenity_id, amenity_name,
                    booking_date, time_slot, rental_fee_inr, deposit_inr, booking_status
                ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, 'CONFIRMED')
                """,
                (
                    society_id,
                    flat_id,
                    user_id,
                    amenity_id,
                    amenity_name,
                    booking_date,
                    time_slot,
                    rental_fee_inr,
                    deposit_inr,
                ),
            )
            booking_id = cursor.lastrowid
        return {
            "id": booking_id,
            "amenity_id": amenity_id,
            "amenity_name": amenity_name,
            "date_iso": booking_date,
            "slot": time_slot,
            "rental_fee": rental_fee_inr,
            "deposit": deposit_inr,
            "status": "CONFIRMED",
        }

    def list_vehicles_for_flat(
        self, society_id: int, flat_id: int
    ) -> List[Dict[str, Any]]:
        with database_read_scope() as cursor:
            cursor.execute(
                """
                SELECT vehicle_id AS id, vehicle_type, make_model, plate_number,
                       assigned_bay, rfid_status, rc_photo_url AS rc_photo, created_at
                FROM flat_vehicles
                WHERE society_id = %s AND flat_id = %s
                ORDER BY vehicle_id DESC
                """,
                (society_id, flat_id),
            )
            return list(cursor.fetchall())

    def list_vehicles_for_society(self, society_id: int) -> List[Dict[str, Any]]:
        with database_read_scope() as cursor:
            cursor.execute(
                """
                SELECT fv.vehicle_id AS id, fv.flat_id, f.flat_number,
                       fv.vehicle_type, fv.make_model, fv.plate_number,
                       fv.assigned_bay, fv.rfid_status, u.full_name AS owner_name
                FROM flat_vehicles fv
                JOIN flats f ON f.flat_id = fv.flat_id
                JOIN users u ON u.user_id = fv.user_id
                WHERE fv.society_id = %s
                ORDER BY fv.vehicle_id DESC
                """,
                (society_id,),
            )
            return list(cursor.fetchall())

    def create_flat_vehicle(
        self,
        society_id: int,
        flat_id: int,
        user_id: int,
        vehicle_type: str,
        make_model: str,
        plate_number: str,
        assigned_bay: str,
        rc_photo_url: Optional[str] = None,
    ) -> Dict[str, Any]:
        with database_transaction_scope() as cursor:
            cursor.execute(
                """
                INSERT INTO flat_vehicles (
                    society_id, flat_id, user_id, vehicle_type, make_model,
                    plate_number, assigned_bay, rfid_status, rc_photo_url
                ) VALUES (%s, %s, %s, %s, %s, %s, %s, 'PENDING_VERIFICATION', %s)
                """,
                (
                    society_id,
                    flat_id,
                    user_id,
                    vehicle_type,
                    make_model,
                    plate_number,
                    assigned_bay,
                    rc_photo_url,
                ),
            )
            vehicle_id = cursor.lastrowid
        return {
            "id": vehicle_id,
            "vehicle_type": vehicle_type,
            "make_model": make_model,
            "plate_number": plate_number,
            "assigned_bay": assigned_bay,
            "rfid_status": "PENDING_VERIFICATION",
            "rc_photo": rc_photo_url,
        }

    def update_vehicle_rfid_status(
        self, society_id: int, vehicle_id: int, rfid_status: str, assigned_bay: Optional[str]
    ) -> bool:
        with database_transaction_scope() as cursor:
            if assigned_bay:
                cursor.execute(
                    """
                    UPDATE flat_vehicles
                    SET rfid_status = %s, assigned_bay = %s
                    WHERE society_id = %s AND vehicle_id = %s
                    """,
                    (rfid_status, assigned_bay, society_id, vehicle_id),
                )
            else:
                cursor.execute(
                    """
                    UPDATE flat_vehicles
                    SET rfid_status = %s
                    WHERE society_id = %s AND vehicle_id = %s
                    """,
                    (rfid_status, society_id, vehicle_id),
                )
            return cursor.rowcount > 0

    def list_visitor_parking_passes(
        self, society_id: int, flat_id: int
    ) -> List[Dict[str, Any]]:
        with database_read_scope() as cursor:
            cursor.execute(
                """
                SELECT pass_id AS id, guest_name, slot_window, bay_code,
                       pass_status, created_at
                FROM visitor_parking_passes
                WHERE society_id = %s AND flat_id = %s
                ORDER BY pass_id DESC
                LIMIT 30
                """,
                (society_id, flat_id),
            )
            return list(cursor.fetchall())

    def create_visitor_parking_pass(
        self,
        society_id: int,
        flat_id: int,
        user_id: int,
        guest_name: str,
        slot_window: str,
        bay_code: str,
    ) -> Dict[str, Any]:
        with database_transaction_scope() as cursor:
            cursor.execute(
                """
                INSERT INTO visitor_parking_passes (
                    society_id, flat_id, user_id, guest_name, slot_window, bay_code, pass_status
                ) VALUES (%s, %s, %s, %s, %s, %s, 'ACTIVE')
                """,
                (society_id, flat_id, user_id, guest_name, slot_window, bay_code),
            )
            pass_id = cursor.lastrowid
        return {
            "id": pass_id,
            "guest_name": guest_name,
            "slot_window": slot_window,
            "bay_code": bay_code,
            "pass_status": "ACTIVE",
        }
