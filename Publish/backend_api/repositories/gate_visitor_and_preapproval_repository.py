"""
Gate Visitor and Pre-approval Data Access Repository for Smart Nivas
Executes ACID SQL operations for:
- Walk-in visitor creation and status checks
- Pre-approval passcode generation and redemption
- Live inside-campus visitor roster and checkout
- Resident pending visitor approval decision (Allow/Deny/Leave at Gate)
- Flat & resident lookup for guard directory
"""

from typing import Any, Dict, List, Optional
from datetime import datetime
from backend_api.database.mysql_connection_pool_manager import (
    database_transaction_scope,
    database_read_scope,
)


class GateVisitorAndPreapprovalRepository:
    """
    Repository for gate security visitor management and resident pre-approvals.
    Adheres to Single Responsibility Principle.
    """

    def get_flats_with_residents_for_society(self, society_id: int) -> List[Dict[str, Any]]:
        """
        Retrieves all flats for a society joined with primary resident details.
        """
        with database_read_scope() as cursor:
            sql = """
                SELECT f.flat_id, f.flat_number, f.floor_number, f.occupancy_status,
                       w.wing_name,
                       u.user_id AS resident_user_id,
                       u.full_name AS resident_name,
                       u.resident_type
                FROM flats f
                JOIN wings w ON f.wing_id = w.wing_id
                LEFT JOIN users u ON u.user_id = (
                    SELECT primary_user.user_id
                    FROM users primary_user
                    WHERE primary_user.flat_id = f.flat_id
                      AND primary_user.user_role = 'RESIDENT'
                      AND primary_user.is_active = TRUE
                      AND primary_user.approval_status = 'APPROVED'
                    ORDER BY CASE primary_user.resident_type
                        WHEN 'OWNER' THEN 1
                        WHEN 'TENANT' THEN 2
                        WHEN 'OWNER_FAMILY' THEN 3
                        WHEN 'TENANT_FAMILY' THEN 4
                        ELSE 5
                    END, primary_user.user_id ASC
                    LIMIT 1
                )
                WHERE f.society_id = %s
                ORDER BY w.wing_name ASC, CAST(f.flat_number AS UNSIGNED) ASC
            """
            cursor.execute(sql, (society_id,))
            return cursor.fetchall()

    def create_walkin_visit_log(
        self,
        society_id: int,
        flat_id: int,
        entry_guard_user_id: int,
        visitor_full_name: str,
        visitor_phone_number: str,
        visitor_category: str,
        company_brand_name: Optional[str] = None,
        vehicle_registration_number: Optional[str] = None,
        visitor_photo_url: Optional[str] = None,
        entry_gate_id: Optional[int] = None,
    ) -> int:
        """
        Inserts a new walk-in visit log in PENDING status.
        Also updates or inserts into society_visitors cache.
        """
        with database_transaction_scope() as cursor:
            cursor.execute(
                "SELECT flat_id FROM flats WHERE flat_id = %s AND society_id = %s LIMIT 1",
                (flat_id, society_id),
            )
            if not cursor.fetchone():
                raise ValueError("Selected flat does not belong to this society.")

            if entry_gate_id is not None:
                cursor.execute(
                    "SELECT gate_id FROM gates WHERE gate_id = %s AND society_id = %s LIMIT 1",
                    (entry_gate_id, society_id),
                )
                if not cursor.fetchone():
                    raise ValueError("Selected entry gate does not belong to this society.")

            # Cache or update visitor profile
            upsert_visitor_sql = """
                INSERT INTO society_visitors (society_id, visitor_phone_number, visitor_full_name, latest_photo_url)
                VALUES (%s, %s, %s, %s)
                ON DUPLICATE KEY UPDATE
                    visitor_full_name = VALUES(visitor_full_name),
                    latest_photo_url = COALESCE(VALUES(latest_photo_url), latest_photo_url)
            """
            cursor.execute(
                upsert_visitor_sql,
                (society_id, visitor_phone_number, visitor_full_name, visitor_photo_url),
            )

            # Insert visit log
            insert_log_sql = """
                INSERT INTO visit_logs (
                    society_id, flat_id, entry_gate_id, entry_guard_user_id,
                    visitor_full_name, visitor_phone_number, visitor_category,
                    company_brand_name, vehicle_registration_number, visitor_photo_url,
                    approval_status, entry_timestamp
                ) VALUES (
                    %s, %s, %s, %s,
                    %s, %s, %s,
                    %s, %s, %s,
                    'PENDING', NULL
                )
            """
            cursor.execute(
                insert_log_sql,
                (
                    society_id,
                    flat_id,
                    entry_gate_id,
                    entry_guard_user_id,
                    visitor_full_name,
                    visitor_phone_number,
                    visitor_category,
                    company_brand_name,
                    vehicle_registration_number,
                    visitor_photo_url,
                ),
            )
            visit_log_id: int = cursor.lastrowid
            return visit_log_id

    def get_visit_log_by_id(
        self, visit_log_id: int, society_id: Optional[int] = None
    ) -> Optional[Dict[str, Any]]:
        with database_read_scope() as cursor:
            sql = """
                SELECT vl.*, f.flat_number, w.wing_name,
                       u.full_name AS resident_name,
                       decider.full_name AS decided_by_name,
                       decider.relationship_type AS decided_by_relation,
                       decider.resident_type AS decided_by_resident_type
                FROM visit_logs vl
                JOIN flats f ON vl.flat_id = f.flat_id
                JOIN wings w ON f.wing_id = w.wing_id
                LEFT JOIN users u ON u.user_id = (
                    SELECT primary_user.user_id
                    FROM users primary_user
                    WHERE primary_user.flat_id = f.flat_id
                      AND primary_user.user_role = 'RESIDENT'
                      AND primary_user.is_active = TRUE
                    ORDER BY CASE primary_user.resident_type
                        WHEN 'OWNER' THEN 1
                        WHEN 'TENANT' THEN 2
                        ELSE 3
                    END, primary_user.user_id ASC
                    LIMIT 1
                )
                LEFT JOIN users decider ON vl.decided_by_resident_user_id = decider.user_id
                WHERE vl.visit_log_id = %s
            """
            params: List[Any] = [visit_log_id]
            if society_id is not None:
                sql += " AND vl.society_id = %s"
                params.append(society_id)
            cursor.execute(sql, tuple(params))
            return cursor.fetchone()

    def update_visit_approval_status(
        self,
        visit_log_id: int,
        status: str,
        decided_by_resident_user_id: int,
        parcel_otp: Optional[str] = None,
        flat_id: Optional[int] = None,
        society_id: Optional[int] = None,
    ) -> bool:
        """
        Updates the approval status (APPROVED, DENIED, LEAVE_AT_GATE).
        Enforces flat_id & society_id ownership when provided.
        """
        scope_clauses = ["visit_log_id = %s", "approval_status = 'PENDING'"]
        scope_params: List[Any] = [visit_log_id]
        if flat_id is not None:
            scope_clauses.append("flat_id = %s")
            scope_params.append(flat_id)
        if society_id is not None:
            scope_clauses.append("society_id = %s")
            scope_params.append(society_id)
        where_clause = " AND ".join(scope_clauses)

        with database_transaction_scope() as cursor:
            if status == "APPROVED":
                sql = f"""
                    UPDATE visit_logs
                    SET approval_status = %s,
                        decided_by_resident_user_id = %s,
                        entry_timestamp = CURRENT_TIMESTAMP
                    WHERE {where_clause}
                """
                cursor.execute(sql, tuple([status, decided_by_resident_user_id] + scope_params))
            elif status == "LEAVE_AT_GATE":
                sql = f"""
                    UPDATE visit_logs
                    SET approval_status = %s,
                        decided_by_resident_user_id = %s,
                        parcel_pickup_otp = %s
                    WHERE {where_clause}
                """
                cursor.execute(sql, tuple([status, decided_by_resident_user_id, parcel_otp] + scope_params))
            else:
                sql = f"""
                    UPDATE visit_logs
                    SET approval_status = %s,
                        decided_by_resident_user_id = %s
                    WHERE {where_clause}
                """
                cursor.execute(sql, tuple([status, decided_by_resident_user_id] + scope_params))
            return cursor.rowcount > 0

    def verify_and_consume_preapproval_passcode(
        self,
        society_id: int,
        passcode: str,
        guard_user_id: int,
        entry_gate_id: Optional[int] = None,
    ) -> Optional[Dict[str, Any]]:
        """
        Verifies 6-digit passcode, checks validity window, and registers entry.
        """
        with database_transaction_scope() as cursor:
            check_sql = """
                SELECT p.*, f.flat_number, w.wing_name
                FROM pre_approvals p
                JOIN flats f ON p.flat_id = f.flat_id
                JOIN wings w ON f.wing_id = w.wing_id
                WHERE p.society_id = %s
                  AND p.six_digit_passcode = %s
                  AND p.is_passcode_consumed = FALSE
                  AND NOW() BETWEEN p.valid_from_datetime AND p.valid_until_datetime
                FOR UPDATE
            """
            cursor.execute(check_sql, (society_id, passcode))
            preapproval = cursor.fetchone()
            if not preapproval:
                return None

            cursor.execute(
                "UPDATE pre_approvals SET is_passcode_consumed = TRUE WHERE pre_approval_id = %s",
                (preapproval["pre_approval_id"],),
            )

            insert_visit_sql = """
                INSERT INTO visit_logs (
                    society_id, flat_id, entry_gate_id, entry_guard_user_id,
                    visitor_full_name, visitor_phone_number, visitor_category,
                    company_brand_name, approval_status, entry_timestamp
                ) VALUES (
                    %s, %s, %s, %s,
                    %s, '', %s,
                    %s, 'AUTO_PREAPPROVED', CURRENT_TIMESTAMP
                )
            """
            cursor.execute(
                insert_visit_sql,
                (
                    society_id,
                    preapproval["flat_id"],
                    entry_gate_id,
                    guard_user_id,
                    preapproval["expected_visitor_name"],
                    preapproval["visitor_category"],
                    preapproval.get("company_brand_name"),
                ),
            )
            visit_log_id = cursor.lastrowid
            preapproval["visit_log_id"] = visit_log_id
            return preapproval

    def create_pre_approval(
        self,
        society_id: int,
        flat_id: int,
        resident_user_id: int,
        expected_visitor_name: str,
        visitor_category: str,
        six_digit_passcode: str,
        valid_from: datetime,
        valid_until: datetime,
        company_brand_name: Optional[str] = None,
    ) -> int:
        with database_transaction_scope() as cursor:
            sql = """
                INSERT INTO pre_approvals (
                    society_id, flat_id, created_by_resident_user_id,
                    expected_visitor_name, visitor_category, company_brand_name,
                    six_digit_passcode, valid_from_datetime, valid_until_datetime
                ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s)
            """
            cursor.execute(
                sql,
                (
                    society_id,
                    flat_id,
                    resident_user_id,
                    expected_visitor_name,
                    visitor_category,
                    company_brand_name,
                    six_digit_passcode,
                    valid_from,
                    valid_until,
                ),
            )
            return cursor.lastrowid

    def get_pending_approvals_for_flat(self, flat_id: int) -> List[Dict[str, Any]]:
        with database_read_scope() as cursor:
            sql = """
                SELECT vl.*, f.flat_number, w.wing_name
                FROM visit_logs vl
                JOIN flats f ON vl.flat_id = f.flat_id
                JOIN wings w ON f.wing_id = w.wing_id
                WHERE vl.flat_id = %s AND vl.approval_status = 'PENDING'
                ORDER BY vl.created_at DESC
            """
            cursor.execute(sql, (flat_id,))
            return cursor.fetchall()

    def get_active_campus_visitors(self, society_id: int) -> List[Dict[str, Any]]:
        with database_read_scope() as cursor:
            sql = """
                SELECT vl.*, f.flat_number, w.wing_name,
                       u.full_name AS resident_name,
                       decider.full_name AS decided_by_name,
                       decider.relationship_type AS decided_by_relation
                FROM visit_logs vl
                JOIN flats f ON vl.flat_id = f.flat_id
                JOIN wings w ON f.wing_id = w.wing_id
                LEFT JOIN users u ON u.user_id = (
                    SELECT primary_user.user_id
                    FROM users primary_user
                    WHERE primary_user.flat_id = f.flat_id
                      AND primary_user.user_role = 'RESIDENT'
                      AND primary_user.is_active = TRUE
                    ORDER BY CASE primary_user.resident_type
                        WHEN 'OWNER' THEN 1
                        WHEN 'TENANT' THEN 2
                        ELSE 3
                    END, primary_user.user_id ASC
                    LIMIT 1
                )
                LEFT JOIN users decider ON vl.decided_by_resident_user_id = decider.user_id
                WHERE vl.society_id = %s
                  AND vl.entry_timestamp IS NOT NULL
                  AND vl.exit_timestamp IS NULL
                ORDER BY vl.entry_timestamp DESC
            """
            cursor.execute(sql, (society_id,))
            return cursor.fetchall()

    def get_frequent_past_visitors_for_flat(
        self, flat_id: int, society_id: Optional[int] = None, limit: int = 6
    ) -> List[Dict[str, Any]]:
        """
        Retrieves recent distinct past visitors for a flat within the society so guards can 1-tap re-select them.
        """
        with database_read_scope() as cursor:
            sql = """
                SELECT visitor_full_name, visitor_phone_number, visitor_category,
                       company_brand_name, vehicle_registration_number, visitor_photo_url,
                       MAX(created_at) as last_seen
                FROM visit_logs
                WHERE flat_id = %s
            """
            params: List[Any] = [flat_id]
            if society_id is not None:
                sql += " AND society_id = %s"
                params.append(society_id)
            sql += """
                GROUP BY visitor_full_name, visitor_phone_number, visitor_category,
                         company_brand_name, vehicle_registration_number, visitor_photo_url
                ORDER BY last_seen DESC
                LIMIT %s
            """
            params.append(limit)
            cursor.execute(sql, tuple(params))
            return cursor.fetchall()

    def checkout_visitor(
        self, visit_log_id: int, guard_user_id: int, society_id: Optional[int] = None
    ) -> bool:
        with database_transaction_scope() as cursor:
            sql = """
                UPDATE visit_logs
                SET exit_timestamp = CURRENT_TIMESTAMP,
                    exit_guard_user_id = %s
                WHERE visit_log_id = %s AND exit_timestamp IS NULL
            """
            params: List[Any] = [guard_user_id, visit_log_id]
            if society_id is not None:
                sql += " AND society_id = %s"
                params.append(society_id)
            cursor.execute(sql, tuple(params))
            return cursor.rowcount > 0

    def get_flat_visit_history(self, flat_id: int, limit: int = 50) -> List[Dict[str, Any]]:
        with database_read_scope() as cursor:
            sql = """
                SELECT vl.*,
                       decider.full_name AS decided_by_name,
                       decider.relationship_type AS decided_by_relation,
                       decider.resident_type AS decided_by_resident_type
                FROM visit_logs vl
                LEFT JOIN users decider ON vl.decided_by_resident_user_id = decider.user_id
                WHERE vl.flat_id = %s
                ORDER BY vl.created_at DESC
                LIMIT %s
            """
            cursor.execute(sql, (flat_id, limit))
            return cursor.fetchall()

    def get_resident_preapprovals(self, flat_id: int) -> List[Dict[str, Any]]:
        with database_read_scope() as cursor:
            sql = """
                SELECT * FROM pre_approvals
                WHERE flat_id = %s
                ORDER BY created_at DESC
                LIMIT 30
            """
            cursor.execute(sql, (flat_id,))
            return cursor.fetchall()
