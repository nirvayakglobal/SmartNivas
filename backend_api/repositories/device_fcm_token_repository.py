"""
Device FCM Push Token Data Access Repository for Smart Nivas
Manages persistence and lookup of mobile Firebase Cloud Messaging tokens
for Resident Members and Security Guards.
"""

import json
from typing import Any, List, Optional
from backend_api.database.mysql_connection_pool_manager import (
    database_transaction_scope,
    database_read_scope,
)


class DeviceFcmTokenRepository:
    """
    Repository for registering, querying, and pruning device FCM registration tokens.
    """

    def upsert_device_token(
        self,
        user_id: int,
        society_id: Optional[int],
        flat_id: Optional[int],
        user_role: str,
        device_token: str,
        platform: str = "ANDROID",
    ) -> None:
        """
        Inserts or reassigns an FCM device token to the currently authenticated user.
        For non-guard accounts (e.g. RESIDENT), deactivates any previously active
        tokens for the same user_id so push notifications go to the last logged-in device.
        """
        with database_transaction_scope() as database_cursor:
            if str(user_role or "").upper() != "GUARD":
                deactivate_previous_tokens_sql: str = """
                    UPDATE device_fcm_tokens
                    SET is_active = FALSE
                    WHERE user_id = %s
                      AND device_token != %s
                      AND is_active = TRUE
                """
                database_cursor.execute(
                    deactivate_previous_tokens_sql,
                    (user_id, device_token),
                )

            upsert_token_sql: str = """
                INSERT INTO device_fcm_tokens (
                    user_id, society_id, flat_id, user_role, device_token, platform, is_active
                ) VALUES (%s, %s, %s, %s, %s, %s, TRUE)
                ON DUPLICATE KEY UPDATE
                    user_id = VALUES(user_id),
                    society_id = VALUES(society_id),
                    flat_id = VALUES(flat_id),
                    user_role = VALUES(user_role),
                    platform = VALUES(platform),
                    is_active = TRUE,
                    updated_at = CURRENT_TIMESTAMP
            """
            database_cursor.execute(
                upsert_token_sql,
                (
                    user_id,
                    society_id,
                    flat_id,
                    user_role,
                    device_token,
                    platform,
                ),
            )

    def deactivate_device_token(
        self,
        device_token: str,
        user_id: Optional[int] = None,
    ) -> bool:
        """
        Marks an FCM device token inactive (for example, on user logout).
        """
        with database_transaction_scope() as database_cursor:
            if user_id is not None:
                deactivate_sql: str = """
                    UPDATE device_fcm_tokens
                    SET is_active = FALSE
                    WHERE device_token = %s AND user_id = %s
                """
                database_cursor.execute(deactivate_sql, (device_token, user_id))
            else:
                deactivate_sql = """
                    UPDATE device_fcm_tokens
                    SET is_active = FALSE
                    WHERE device_token = %s
                """
                database_cursor.execute(deactivate_sql, (device_token,))
            return database_cursor.rowcount > 0

    def delete_stale_device_token(self, device_token: str) -> bool:
        """
        Deletes a permanently unregistered or invalid FCM token.
        """
        with database_transaction_scope() as database_cursor:
            delete_sql: str = """
                DELETE FROM device_fcm_tokens
                WHERE device_token = %s
            """
            database_cursor.execute(delete_sql, (device_token,))
            return database_cursor.rowcount > 0

    def get_active_tokens_for_flat(self, flat_id: int) -> List[str]:
        """
        Returns all active FCM tokens belonging to approved resident devices in a flat
        whose security gate alert preference is enabled.
        """
        with database_read_scope() as database_cursor:
            query_sql: str = """
                SELECT dft.device_token
                FROM device_fcm_tokens dft
                JOIN users u ON dft.user_id = u.user_id
                WHERE dft.flat_id = %s
                  AND dft.user_role = 'RESIDENT'
                  AND dft.is_active = TRUE
                  AND u.is_active = TRUE
                  AND u.approval_status = 'APPROVED'
                  AND u.receive_security_alerts = TRUE
                ORDER BY dft.updated_at DESC
            """
            database_cursor.execute(query_sql, (flat_id,))
            token_rows = database_cursor.fetchall()
            return [token_row["device_token"] for token_row in token_rows]

    def get_active_tokens_for_user(self, user_id: int) -> List[str]:
        """
        Returns all active FCM tokens registered for a specific user ID.
        """
        with database_read_scope() as database_cursor:
            query_sql: str = """
                SELECT device_token
                FROM device_fcm_tokens
                WHERE user_id = %s
                  AND is_active = TRUE
                ORDER BY updated_at DESC
            """
            database_cursor.execute(query_sql, (user_id,))
            token_rows = database_cursor.fetchall()
            return [token_row["device_token"] for token_row in token_rows]

    def get_active_guard_tokens_for_society(self, society_id: int) -> List[str]:
        """
        Returns all active FCM tokens registered for guards in a society.
        """
        return self.get_active_tokens_for_society_role(society_id, "GUARD")

    def get_active_tokens_for_society_role(
        self, society_id: int, user_role: str
    ) -> List[str]:
        """
        Returns all active FCM tokens registered for a specific role in a society.
        """
        with database_read_scope() as database_cursor:
            query_sql: str = """
                SELECT DISTINCT device_token
                FROM device_fcm_tokens
                WHERE society_id = %s
                  AND user_role = %s
                  AND is_active = TRUE
            """
            database_cursor.execute(query_sql, (society_id, user_role))
            token_rows = database_cursor.fetchall()
            return [token_row["device_token"] for token_row in token_rows]

    def get_active_tokens_for_society_users(
        self,
        society_id: int,
        exclude_user_id: Optional[int] = None,
    ) -> List[str]:
        """
        Returns the single latest active mobile FCM device token per approved user
        (primary residents, family members, and society admins) registered
        for the given society.

        Enforces strict society isolation (both dft.society_id and u.society_id
        must match), excludes GUARD and WEB tokens, ignores the gate alert mute
        preference, and guarantees only the last logged-in device per user
        receives published notice push notifications.
        """
        with database_read_scope() as database_cursor:
            query_params: List[Any] = [society_id, society_id]
            exclude_clause: str = ""
            if exclude_user_id is not None:
                exclude_clause = "AND dft.user_id != %s"
                query_params.append(exclude_user_id)

            query_sql: str = f"""
                SELECT dft.user_id, dft.device_token
                FROM device_fcm_tokens dft
                JOIN users u ON dft.user_id = u.user_id
                WHERE dft.society_id = %s
                  AND u.society_id = %s
                  AND dft.user_role IN ('RESIDENT', 'SOCIETY_ADMIN')
                  AND dft.platform IN ('ANDROID', 'IOS')
                  AND dft.is_active = TRUE
                  AND u.is_active = TRUE
                  AND u.approval_status = 'APPROVED'
                  {exclude_clause}
                ORDER BY dft.updated_at DESC, dft.token_id DESC
            """
            database_cursor.execute(query_sql, tuple(query_params))
            token_rows = database_cursor.fetchall()

        seen_user_ids = set()
        seen_tokens = set()
        collected_tokens: List[str] = []
        for token_row in token_rows:
            row_user_id = token_row.get("user_id")
            row_token = token_row.get("device_token")
            if not row_token or row_user_id in seen_user_ids:
                continue
            seen_user_ids.add(row_user_id)
            if row_token not in seen_tokens:
                seen_tokens.add(row_token)
                collected_tokens.append(row_token)
        return collected_tokens

    def get_active_resident_approver_tokens_for_society(
        self, society_id: int
    ) -> List[str]:
        """
        Returns active FCM tokens for Society Admins and active Committee Members
        who have admin privileges or 'residents' approval permission in the society.
        """
        with database_read_scope() as database_cursor:
            admin_tokens_sql: str = """
                SELECT DISTINCT dft.device_token
                FROM device_fcm_tokens dft
                JOIN users u ON dft.user_id = u.user_id
                WHERE dft.society_id = %s
                  AND dft.user_role = 'SOCIETY_ADMIN'
                  AND dft.is_active = TRUE
                  AND u.approval_status = 'APPROVED'
            """
            database_cursor.execute(admin_tokens_sql, (society_id,))
            admin_rows = database_cursor.fetchall()

            committee_tokens_sql: str = """
                SELECT DISTINCT
                    dft.device_token,
                    sr.is_admin_role,
                    sr.web_permissions,
                    sr.mobile_permissions
                FROM society_committee_assignments sca
                JOIN society_roles sr ON sca.role_id = sr.role_id
                JOIN users u ON sca.user_id = u.user_id
                JOIN device_fcm_tokens dft ON dft.user_id = sca.user_id
                WHERE sca.society_id = %s
                  AND sca.is_active = TRUE
                  AND u.approval_status = 'APPROVED'
                  AND dft.is_active = TRUE
            """
            database_cursor.execute(committee_tokens_sql, (society_id,))
            committee_rows = database_cursor.fetchall()

        collected_tokens: List[str] = []
        seen_tokens = set()

        for row in admin_rows:
            token = row.get("device_token")
            if token and token not in seen_tokens:
                seen_tokens.add(token)
                collected_tokens.append(token)

        for row in committee_rows:
            token = row.get("device_token")
            if not token or token in seen_tokens:
                continue

            is_admin_role = bool(row.get("is_admin_role", False))
            if is_admin_role:
                seen_tokens.add(token)
                collected_tokens.append(token)
                continue

            has_residents_permission = False
            for perm_col in ("web_permissions", "mobile_permissions"):
                raw_perms: Any = row.get(perm_col)
                if isinstance(raw_perms, str):
                    try:
                        parsed_perms = json.loads(raw_perms)
                    except (ValueError, TypeError):
                        parsed_perms = []
                elif isinstance(raw_perms, list):
                    parsed_perms = raw_perms
                else:
                    parsed_perms = []

                if "residents" in parsed_perms:
                    has_residents_permission = True
                    break

            if has_residents_permission:
                seen_tokens.add(token)
                collected_tokens.append(token)

        return collected_tokens
