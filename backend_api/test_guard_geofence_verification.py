"""
Unit & Controller Verification Tests for Security Guard Geofencing.
"""

from typing import Any, Dict, List, Optional
import jwt

from backend_api.application_factory import create_smart_nivas_flask_application
from backend_api.environment_configuration import global_application_configuration
from backend_api.services.guard_geofence_service import (
    GuardGeofenceService,
    calculate_haversine_distance_meters,
)


class FakeGeofenceRepository:
    def __init__(self) -> None:
        self.society_config: Dict[str, Any] = {
            "society_id": 10,
            "society_legal_name": "Shilp Serenity",
            "geofence_center_latitude": 23.0225,
            "geofence_center_longitude": 72.5714,
            "geofence_radius_meters": 100,
            "geofence_tracking_enabled": True,
        }
        self.previous_status: Optional[str] = None
        self.logged_events: List[Dict[str, Any]] = []

    def get_society_geofence_config(self, society_id: int) -> Optional[Dict[str, Any]]:
        if society_id != 10:
            return None
        return dict(self.society_config)

    def update_society_geofence_config(
        self,
        society_id: int,
        center_latitude: Optional[float],
        center_longitude: Optional[float],
        radius_meters: int,
        tracking_enabled: bool,
    ) -> bool:
        if society_id != 10:
            return False
        self.society_config["geofence_center_latitude"] = center_latitude
        self.society_config["geofence_center_longitude"] = center_longitude
        self.society_config["geofence_radius_meters"] = radius_meters
        self.society_config["geofence_tracking_enabled"] = tracking_enabled
        return True

    def upsert_guard_live_status_and_log_event(
        self,
        society_id: int,
        guard_user_id: int,
        latitude: float,
        longitude: float,
        accuracy_meters: Optional[float],
        distance_from_center_meters: Optional[float],
        is_inside_geofence: bool,
        geofence_status: str,
    ) -> Optional[str]:
        transition_event: Optional[str] = None
        if geofence_status == "OUTSIDE" and self.previous_status != "OUTSIDE":
            transition_event = "EXITED_GEOFENCE"
        elif geofence_status == "INSIDE" and self.previous_status == "OUTSIDE":
            transition_event = "ENTERED_GEOFENCE"
        self.previous_status = geofence_status
        if transition_event:
            self.logged_events.append(
                {
                    "event_type": transition_event,
                    "guard_user_id": guard_user_id,
                    "distance": distance_from_center_meters,
                }
            )
        return transition_event

    def list_society_guards_geofence_status(
        self, society_id: int
    ) -> List[Dict[str, Any]]:
        return []

    def list_society_geofence_events(
        self, society_id: int, limit_count: int = 50
    ) -> List[Dict[str, Any]]:
        return list(self.logged_events)

    def get_guard_display_name(self, guard_user_id: int) -> Optional[str]:
        return "Ramesh Guard"


class FakeDeviceTokenRepository:
    def get_active_tokens_for_society_role(
        self, society_id: int, user_role: str
    ) -> List[str]:
        if user_role == "SOCIETY_ADMIN":
            return ["admin-fcm-token-1"]
        return []


class FakeFcmService:
    def __init__(self) -> None:
        self.dispatched_notifications: List[Dict[str, Any]] = []

    def send_push_to_tokens(
        self,
        device_tokens: List[str],
        notification_title: str,
        notification_body: str,
        data_payload: Optional[Dict[str, Any]] = None,
    ) -> Dict[str, int]:
        self.dispatched_notifications.append(
            {
                "tokens": device_tokens,
                "title": notification_title,
                "body": notification_body,
                "data": data_payload,
            }
        )
        return {"requested": len(device_tokens), "sent": len(device_tokens), "failed": 0, "pruned": 0}


def test_haversine_distance_calculation() -> None:
    zero_distance = calculate_haversine_distance_meters(23.0225, 72.5714, 23.0225, 72.5714)
    assert zero_distance == 0.0

    # ~111m per 0.001 degree latitude
    north_shift_distance = calculate_haversine_distance_meters(
        23.0225, 72.5714, 23.0235, 72.5714
    )
    assert 105.0 <= north_shift_distance <= 115.0


def test_geofence_config_validation() -> None:
    fake_repo = FakeGeofenceRepository()
    geofence_service = GuardGeofenceService(
        geofence_repository=fake_repo,  # type: ignore[arg-type]
        device_token_repository=FakeDeviceTokenRepository(),  # type: ignore[arg-type]
        fcm_notification_service=FakeFcmService(),  # type: ignore[arg-type]
    )

    is_ok, message, _ = geofence_service.save_geofence_configuration(
        society_id=10,
        center_latitude=23.0225,
        center_longitude=72.5714,
        radius_meters=5,
        tracking_enabled=True,
    )
    assert not is_ok
    assert "between" in message

    is_ok_missing, message_missing, _ = geofence_service.save_geofence_configuration(
        society_id=10,
        center_latitude=None,
        center_longitude=None,
        radius_meters=100,
        tracking_enabled=True,
    )
    assert not is_ok_missing
    assert "required" in message_missing


def test_guard_location_ping_transitions_and_alert() -> None:
    fake_repo = FakeGeofenceRepository()
    fake_fcm = FakeFcmService()
    geofence_service = GuardGeofenceService(
        geofence_repository=fake_repo,  # type: ignore[arg-type]
        device_token_repository=FakeDeviceTokenRepository(),  # type: ignore[arg-type]
        fcm_notification_service=fake_fcm,  # type: ignore[arg-type]
    )

    # Ping inside society (~22m away)
    inside_ok, _, inside_data = geofence_service.record_guard_location_ping(
        society_id=10,
        guard_user_id=501,
        latitude=23.0227,
        longitude=72.5714,
        accuracy_meters=8.0,
    )
    assert inside_ok
    assert inside_data is not None
    assert inside_data["is_inside_geofence"] is True
    assert inside_data["geofence_status"] == "INSIDE"
    assert inside_data["transition_event"] is None
    assert len(fake_fcm.dispatched_notifications) == 0

    # Ping outside society (~333m away)
    outside_ok, _, outside_data = geofence_service.record_guard_location_ping(
        society_id=10,
        guard_user_id=501,
        latitude=23.0255,
        longitude=72.5714,
        accuracy_meters=10.0,
    )
    assert outside_ok
    assert outside_data is not None
    assert outside_data["is_inside_geofence"] is False
    assert outside_data["geofence_status"] == "OUTSIDE"
    assert outside_data["transition_event"] == "EXITED_GEOFENCE"
    assert len(fake_fcm.dispatched_notifications) == 1

    # Return inside society
    return_ok, _, return_data = geofence_service.record_guard_location_ping(
        society_id=10,
        guard_user_id=501,
        latitude=23.0225,
        longitude=72.5714,
        accuracy_meters=6.0,
    )
    assert return_ok
    assert return_data is not None
    assert return_data["is_inside_geofence"] is True
    assert return_data["transition_event"] == "ENTERED_GEOFENCE"


def test_guard_location_ping_endpoint_validation() -> None:
    flask_app = create_smart_nivas_flask_application()
    test_client = flask_app.test_client()

    guard_jwt = jwt.encode(
        {
            "user_id": 501,
            "society_id": 10,
            "flat_id": None,
            "user_role": "GUARD",
            "phone_number": "9876543210",
            "full_name": "Ramesh Guard",
        },
        global_application_configuration.jwt_secret_signature_key,
        algorithm="HS256",
    )

    missing_coords_resp = test_client.post(
        "/api/guard/location-ping",
        json={},
        headers={"Authorization": f"Bearer {guard_jwt}"},
    )
    assert missing_coords_resp.status_code == 400
    assert missing_coords_resp.get_json()["success"] is False
