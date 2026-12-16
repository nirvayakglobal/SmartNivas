"""
Security Guard Geofence Data Access Repository for Smart Nivas
Manages society geofence configuration, live guard location status,
and geofence boundary transition events in MySQL InnoDB.
"""

from typing import Any, Dict, List, Optional
from backend_api.database.mysql_connection_pool_manager import (
    database_read_scope,
    database_transaction_scope,
)


class GuardGeofenceRepository:
    """
    Repository for society geofence configuration and guard location tracking.
    """

    def get_society_geofence_config(
        self, society_id: int
    ) -> Optional[Dict[str, Any]]:
        """
        Retrieves the geofence configuration for a society.
        """
        with database_read_scope() as database_cursor:
            query_sql: str = """
                SELECT
                    society_id,
                    society_legal_name,
                    geofence_center_latitude,
                    geofence_center_longitude,
                    geofence_radius_meters,
                    geofence_tracking_enabled
                FROM societies
                WHERE society_id = %s
            """
            database_cursor.execute(query_sql, (society_id,))
            society_row: Optional[Dict[str, Any]] = database_cursor.fetchone()
            if not society_row:
                return None

            return {
                "society_id": int(society_row["society_id"]),
                "society_legal_name": society_row["society_legal_name"],
                "geofence_center_latitude": (
                    float(society_row["geofence_center_latitude"])
                    if society_row["geofence_center_latitude"] is not None
                    else None
                ),
                "geofence_center_longitude": (
                    float(society_row["geofence_center_longitude"])
                    if society_row["geofence_center_longitude"] is not None
                    else None
                ),
                "geofence_radius_meters": int(
                    society_row["geofence_radius_meters"] or 100
                ),
                "geofence_tracking_enabled": bool(
                    society_row["geofence_tracking_enabled"]
                ),
            }

    def update_society_geofence_config(
        self,
        society_id: int,
        center_latitude: Optional[float],
        center_longitude: Optional[float],
        radius_meters: int,
        tracking_enabled: bool,
    ) -> bool:
        """
        Updates the society's geofence center coordinates, radius, and active flag.
        """
        with database_transaction_scope() as database_cursor:
            update_sql: str = """
                UPDATE societies
                SET
                    geofence_center_latitude = %s,
                    geofence_center_longitude = %s,
                    geofence_radius_meters = %s,
                    geofence_tracking_enabled = %s
                WHERE society_id = %s
            """
            database_cursor.execute(
                update_sql,
                (
                    center_latitude,
                    center_longitude,
                    radius_meters,
                    tracking_enabled,
                    society_id,
                ),
            )
            return database_cursor.rowcount > 0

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
        """
        Atomically locks and updates the guard's live geofence status and inserts
        a transition event (EXITED_GEOFENCE or ENTERED_GEOFENCE) when the boundary
        state changes. Returns the transition event_type if a transition occurred.
        """
        with database_transaction_scope() as database_cursor:
            lock_sql: str = """
                SELECT geofence_status
                FROM guard_live_geofence_status
                WHERE guard_user_id = %s
                FOR UPDATE
            """
            database_cursor.execute(lock_sql, (guard_user_id,))
            previous_row: Optional[Dict[str, Any]] = database_cursor.fetchone()
            previous_status: Optional[str] = (
                previous_row["geofence_status"] if previous_row else None
            )

            transition_event_type: Optional[str] = None
            if geofence_status == "OUTSIDE" and previous_status != "OUTSIDE":
                transition_event_type = "EXITED_GEOFENCE"
            elif geofence_status == "INSIDE" and previous_status == "OUTSIDE":
                transition_event_type = "ENTERED_GEOFENCE"

            upsert_sql: str = """
                INSERT INTO guard_live_geofence_status (
                    guard_user_id,
                    society_id,
                    latitude,
                    longitude,
                    accuracy_meters,
                    distance_from_center_meters,
                    is_inside_geofence,
                    geofence_status,
                    last_ping_at,
                    last_breach_at
                ) VALUES (
                    %s, %s, %s, %s, %s, %s, %s, %s, CURRENT_TIMESTAMP,
                    IF(%s = 'EXITED_GEOFENCE', CURRENT_TIMESTAMP, NULL)
                )
                ON DUPLICATE KEY UPDATE
                    society_id = VALUES(society_id),
                    latitude = VALUES(latitude),
                    longitude = VALUES(longitude),
                    accuracy_meters = VALUES(accuracy_meters),
                    distance_from_center_meters = VALUES(distance_from_center_meters),
                    is_inside_geofence = VALUES(is_inside_geofence),
                    geofence_status = VALUES(geofence_status),
                    last_ping_at = CURRENT_TIMESTAMP,
                    last_breach_at = IF(
                        %s = 'EXITED_GEOFENCE',
                        CURRENT_TIMESTAMP,
                        last_breach_at
                    )
            """
            database_cursor.execute(
                upsert_sql,
                (
                    guard_user_id,
                    society_id,
                    latitude,
                    longitude,
                    accuracy_meters,
                    distance_from_center_meters,
                    is_inside_geofence,
                    geofence_status,
                    transition_event_type,
                    transition_event_type,
                ),
            )

            if transition_event_type is not None:
                insert_event_sql: str = """
                    INSERT INTO guard_geofence_events (
                        society_id,
                        guard_user_id,
                        event_type,
                        latitude,
                        longitude,
                        accuracy_meters,
                        distance_from_center_meters,
                        is_inside_geofence
                    ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s)
                """
                database_cursor.execute(
                    insert_event_sql,
                    (
                        society_id,
                        guard_user_id,
                        transition_event_type,
                        latitude,
                        longitude,
                        accuracy_meters,
                        distance_from_center_meters,
                        is_inside_geofence,
                    ),
                )

            return transition_event_type

    def list_society_guards_geofence_status(
        self, society_id: int
    ) -> List[Dict[str, Any]]:
        """
        Lists all active guards in a society along with their latest live geofence status.
        """
        with database_read_scope() as database_cursor:
            query_sql: str = """
                SELECT
                    guard_user.user_id AS guard_user_id,
                    guard_user.full_name AS guard_full_name,
                    guard_user.phone_number AS guard_phone_number,
                    guard_user.is_active AS is_guard_active,
                    live_status.latitude,
                    live_status.longitude,
                    live_status.accuracy_meters,
                    live_status.distance_from_center_meters,
                    live_status.is_inside_geofence,
                    COALESCE(live_status.geofence_status, 'UNKNOWN') AS geofence_status,
                    live_status.last_ping_at,
                    live_status.last_breach_at
                FROM users AS guard_user
                LEFT JOIN guard_live_geofence_status AS live_status
                    ON live_status.guard_user_id = guard_user.user_id
                WHERE guard_user.society_id = %s
                  AND guard_user.user_role = 'GUARD'
                  AND guard_user.is_active = TRUE
                ORDER BY
                    CASE COALESCE(live_status.geofence_status, 'UNKNOWN')
                        WHEN 'OUTSIDE' THEN 1
                        WHEN 'INSIDE' THEN 2
                        ELSE 3
                    END,
                    guard_user.full_name ASC
            """
            database_cursor.execute(query_sql, (society_id,))
            guard_rows = database_cursor.fetchall()
            return [
                {
                    "guard_user_id": int(guard_row["guard_user_id"]),
                    "guard_full_name": guard_row["guard_full_name"],
                    "guard_phone_number": guard_row["guard_phone_number"],
                    "is_guard_active": bool(guard_row["is_guard_active"]),
                    "latitude": (
                        float(guard_row["latitude"])
                        if guard_row["latitude"] is not None
                        else None
                    ),
                    "longitude": (
                        float(guard_row["longitude"])
                        if guard_row["longitude"] is not None
                        else None
                    ),
                    "accuracy_meters": (
                        float(guard_row["accuracy_meters"])
                        if guard_row["accuracy_meters"] is not None
                        else None
                    ),
                    "distance_from_center_meters": (
                        float(guard_row["distance_from_center_meters"])
                        if guard_row["distance_from_center_meters"] is not None
                        else None
                    ),
                    "is_inside_geofence": (
                        bool(guard_row["is_inside_geofence"])
                        if guard_row["is_inside_geofence"] is not None
                        else None
                    ),
                    "geofence_status": guard_row["geofence_status"],
                    "last_ping_at": (
                        guard_row["last_ping_at"].isoformat()
                        if guard_row["last_ping_at"]
                        else None
                    ),
                    "last_breach_at": (
                        guard_row["last_breach_at"].isoformat()
                        if guard_row["last_breach_at"]
                        else None
                    ),
                }
                for guard_row in guard_rows
            ]

    def list_society_geofence_events(
        self, society_id: int, limit_count: int = 50
    ) -> List[Dict[str, Any]]:
        """
        Lists recent geofence boundary transition events for a society.
        """
        with database_read_scope() as database_cursor:
            query_sql: str = """
                SELECT
                    geofence_event.event_id,
                    geofence_event.guard_user_id,
                    guard_user.full_name AS guard_full_name,
                    guard_user.phone_number AS guard_phone_number,
                    geofence_event.event_type,
                    geofence_event.latitude,
                    geofence_event.longitude,
                    geofence_event.accuracy_meters,
                    geofence_event.distance_from_center_meters,
                    geofence_event.is_inside_geofence,
                    geofence_event.recorded_at
                FROM guard_geofence_events AS geofence_event
                INNER JOIN users AS guard_user
                    ON guard_user.user_id = geofence_event.guard_user_id
                WHERE geofence_event.society_id = %s
                ORDER BY geofence_event.recorded_at DESC, geofence_event.event_id DESC
                LIMIT %s
            """
            database_cursor.execute(query_sql, (society_id, limit_count))
            event_rows = database_cursor.fetchall()
            return [
                {
                    "event_id": int(event_row["event_id"]),
                    "guard_user_id": int(event_row["guard_user_id"]),
                    "guard_full_name": event_row["guard_full_name"],
                    "guard_phone_number": event_row["guard_phone_number"],
                    "event_type": event_row["event_type"],
                    "latitude": float(event_row["latitude"]),
                    "longitude": float(event_row["longitude"]),
                    "accuracy_meters": (
                        float(event_row["accuracy_meters"])
                        if event_row["accuracy_meters"] is not None
                        else None
                    ),
                    "distance_from_center_meters": (
                        float(event_row["distance_from_center_meters"])
                        if event_row["distance_from_center_meters"] is not None
                        else None
                    ),
                    "is_inside_geofence": bool(event_row["is_inside_geofence"]),
                    "recorded_at": (
                        event_row["recorded_at"].isoformat()
                        if event_row["recorded_at"]
                        else None
                    ),
                }
                for event_row in event_rows
            ]

    def get_guard_display_name(self, guard_user_id: int) -> Optional[str]:
        """
        Returns the guard's full name for alert notifications.
        """
        with database_read_scope() as database_cursor:
            query_sql: str = "SELECT full_name FROM users WHERE user_id = %s"
            database_cursor.execute(query_sql, (guard_user_id,))
            user_row: Optional[Dict[str, Any]] = database_cursor.fetchone()
            return user_row["full_name"] if user_row else None
