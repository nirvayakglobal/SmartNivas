"""
Security Guard Geofence Service for Smart Nivas
Calculates Haversine distance from society perimeter center, evaluates
geofence boundaries, records transitions, and dispatches breach alerts.
"""

import logging
import math
from typing import Any, Dict, List, Optional, Tuple

from backend_api.repositories.device_fcm_token_repository import (
    DeviceFcmTokenRepository,
)
from backend_api.repositories.guard_geofence_repository import (
    GuardGeofenceRepository,
)
from backend_api.services.fcm_push_notification_service import (
    FcmPushNotificationService,
)

EARTH_RADIUS_METERS: float = 6371000.0
MIN_GEOFENCE_RADIUS_METERS: int = 20
MAX_GEOFENCE_RADIUS_METERS: int = 5000

logger = logging.getLogger(__name__)


def calculate_haversine_distance_meters(
    first_latitude: float,
    first_longitude: float,
    second_latitude: float,
    second_longitude: float,
) -> float:
    """
    Computes the great-circle distance in meters between two WGS84 coordinates.
    """
    first_lat_radians: float = math.radians(first_latitude)
    second_lat_radians: float = math.radians(second_latitude)
    delta_lat_radians: float = math.radians(second_latitude - first_latitude)
    delta_lon_radians: float = math.radians(second_longitude - first_longitude)

    haversine_term: float = (
        math.sin(delta_lat_radians / 2.0) ** 2
        + math.cos(first_lat_radians)
        * math.cos(second_lat_radians)
        * (math.sin(delta_lon_radians / 2.0) ** 2)
    )
    central_angle: float = 2.0 * math.atan2(
        math.sqrt(haversine_term), math.sqrt(max(0.0, 1.0 - haversine_term))
    )
    return round(EARTH_RADIUS_METERS * central_angle, 2)


class GuardGeofenceService:
    """
    Business logic service for society geofence configuration and guard tracking.
    """

    def __init__(
        self,
        geofence_repository: Optional[GuardGeofenceRepository] = None,
        device_token_repository: Optional[DeviceFcmTokenRepository] = None,
        fcm_notification_service: Optional[FcmPushNotificationService] = None,
    ) -> None:
        self._geofence_repository: GuardGeofenceRepository = (
            geofence_repository or GuardGeofenceRepository()
        )
        self._device_token_repository: DeviceFcmTokenRepository = (
            device_token_repository or DeviceFcmTokenRepository()
        )
        self._fcm_notification_service: FcmPushNotificationService = (
            fcm_notification_service or FcmPushNotificationService()
        )

    def get_geofence_configuration(
        self, society_id: int
    ) -> Tuple[bool, str, Optional[Dict[str, Any]]]:
        """
        Fetches society geofence configuration.
        """
        config = self._geofence_repository.get_society_geofence_config(society_id)
        if not config:
            return False, "Society not found.", None
        return True, "Geofence configuration retrieved.", config

    def save_geofence_configuration(
        self,
        society_id: int,
        center_latitude: Optional[float],
        center_longitude: Optional[float],
        radius_meters: int,
        tracking_enabled: bool,
    ) -> Tuple[bool, str, Optional[Dict[str, Any]]]:
        """
        Validates and saves society geofence configuration.
        """
        if radius_meters < MIN_GEOFENCE_RADIUS_METERS or radius_meters > MAX_GEOFENCE_RADIUS_METERS:
            return (
                False,
                f"Geofence radius must be between {MIN_GEOFENCE_RADIUS_METERS} and {MAX_GEOFENCE_RADIUS_METERS} meters.",
                None,
            )

        if tracking_enabled and (center_latitude is None or center_longitude is None):
            return (
                False,
                "Center latitude and longitude are required when geofence tracking is enabled.",
                None,
            )

        if center_latitude is not None and not (-90.0 <= center_latitude <= 90.0):
            return False, "Latitude must be between -90 and 90.", None

        if center_longitude is not None and not (-180.0 <= center_longitude <= 180.0):
            return False, "Longitude must be between -180 and 180.", None

        updated = self._geofence_repository.update_society_geofence_config(
            society_id=society_id,
            center_latitude=center_latitude,
            center_longitude=center_longitude,
            radius_meters=radius_meters,
            tracking_enabled=tracking_enabled,
        )
        if not updated:
            return False, "Society not found or configuration unchanged.", None

        updated_config = self._geofence_repository.get_society_geofence_config(
            society_id
        )
        return True, "Society geofence configuration saved.", updated_config

    def record_guard_location_ping(
        self,
        society_id: int,
        guard_user_id: int,
        latitude: float,
        longitude: float,
        accuracy_meters: Optional[float] = None,
    ) -> Tuple[bool, str, Optional[Dict[str, Any]]]:
        """
        Evaluates a guard's GPS ping against the society geofence, persists live
        status, logs boundary transitions, and alerts society admins on exit.
        """
        if not (-90.0 <= latitude <= 90.0) or not (-180.0 <= longitude <= 180.0):
            return False, "Invalid GPS coordinates.", None

        geofence_config = self._geofence_repository.get_society_geofence_config(
            society_id
        )
        if not geofence_config:
            return False, "Society not found.", None

        center_lat: Optional[float] = geofence_config.get("geofence_center_latitude")
        center_lon: Optional[float] = geofence_config.get("geofence_center_longitude")
        radius_meters: int = int(geofence_config.get("geofence_radius_meters") or 100)
        tracking_enabled: bool = bool(geofence_config.get("geofence_tracking_enabled"))

        distance_meters: Optional[float] = None
        is_inside_geofence: bool = True
        geofence_status: str = "UNCONFIGURED"

        if tracking_enabled and center_lat is not None and center_lon is not None:
            distance_meters = calculate_haversine_distance_meters(
                center_lat, center_lon, latitude, longitude
            )
            is_inside_geofence = distance_meters <= float(radius_meters)
            geofence_status = "INSIDE" if is_inside_geofence else "OUTSIDE"

        transition_event = self._geofence_repository.upsert_guard_live_status_and_log_event(
            society_id=society_id,
            guard_user_id=guard_user_id,
            latitude=latitude,
            longitude=longitude,
            accuracy_meters=accuracy_meters,
            distance_from_center_meters=distance_meters,
            is_inside_geofence=is_inside_geofence,
            geofence_status=geofence_status,
        )

        if transition_event == "EXITED_GEOFENCE":
            self._notify_admins_on_guard_exit(
                society_id=society_id,
                guard_user_id=guard_user_id,
                distance_meters=distance_meters,
                radius_meters=radius_meters,
            )

        return (
            True,
            "Guard location recorded.",
            {
                "tracking_enabled": tracking_enabled,
                "geofence_status": geofence_status,
                "is_inside_geofence": is_inside_geofence,
                "distance_from_center_meters": distance_meters,
                "geofence_radius_meters": radius_meters,
                "transition_event": transition_event,
            },
        )

    def get_guard_geofence_dashboard_data(
        self, society_id: int, events_limit: int = 50
    ) -> Tuple[bool, str, Optional[Dict[str, Any]]]:
        """
        Returns society geofence configuration, live guard statuses, and recent events.
        """
        geofence_config = self._geofence_repository.get_society_geofence_config(
            society_id
        )
        if not geofence_config:
            return False, "Society not found.", None

        guards_status: List[Dict[str, Any]] = (
            self._geofence_repository.list_society_guards_geofence_status(society_id)
        )
        recent_events: List[Dict[str, Any]] = (
            self._geofence_repository.list_society_geofence_events(
                society_id=society_id, limit_count=events_limit
            )
        )

        return (
            True,
            "Guard geofence dashboard loaded.",
            {
                "config": geofence_config,
                "guards": guards_status,
                "events": recent_events,
            },
        )

    def _notify_admins_on_guard_exit(
        self,
        society_id: int,
        guard_user_id: int,
        distance_meters: Optional[float],
        radius_meters: int,
    ) -> None:
        """
        Best-effort FCM push notification to society admins when a guard exits the geofence.
        """
        try:
            admin_tokens = self._device_token_repository.get_active_tokens_for_society_role(
                society_id=society_id, user_role="SOCIETY_ADMIN"
            )
            if not admin_tokens:
                return

            guard_name = (
                self._geofence_repository.get_guard_display_name(guard_user_id)
                or f"Guard #{guard_user_id}"
            )
            distance_label = (
                f"{int(round(distance_meters))}m"
                if distance_meters is not None
                else "outside perimeter"
            )
            self._fcm_notification_service.send_push_to_tokens(
                device_tokens=admin_tokens,
                notification_title="Security Guard Outside Society",
                notification_body=(
                    f"{guard_name} moved {distance_label} from the society center "
                    f"(limit {radius_meters}m)."
                ),
                data_payload={
                    "type": "GUARD_GEOFENCE_EXIT",
                    "guard_user_id": guard_user_id,
                    "distance_meters": distance_meters,
                },
            )
        except Exception as notification_error:
            logger.warning(
                "Failed to send guard geofence exit notification: %s",
                notification_error,
            )
