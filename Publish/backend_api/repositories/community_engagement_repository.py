"""
Community Engagement Repository for Smart Nivas
Handles SQL persistence for:
- Society Amenities Catalog & Booking Status Updates
- Society Polls, Options & Flat-Scoped Votes
- Society Document Vault
- Society Emergency Contacts
"""

from typing import Any, Dict, List, Optional
from backend_api.database.mysql_connection_pool_manager import (
    database_read_scope,
    database_transaction_scope,
)


class CommunityEngagementRepository:
    """Data access layer for community engagement modules."""

    # -------------------------------------------------------------------------
    # Amenities Catalog & Booking Status
    # -------------------------------------------------------------------------

    def list_society_amenities(self, society_id: int) -> List[Dict[str, Any]]:
        with database_read_scope() as database_cursor:
            database_cursor.execute(
                """
                SELECT amenity_record_id, society_id, amenity_id, amenity_name,
                       capacity_label, rental_fee_inr, deposit_inr, weekly_quota,
                       description, is_active, created_at
                FROM society_amenities
                WHERE society_id = %s
                ORDER BY amenity_name ASC
                """,
                (society_id,),
            )
            return database_cursor.fetchall()

    def get_society_amenity_by_key(
        self, society_id: int, amenity_id: str
    ) -> Optional[Dict[str, Any]]:
        with database_read_scope() as database_cursor:
            database_cursor.execute(
                """
                SELECT amenity_record_id, society_id, amenity_id, amenity_name,
                       capacity_label, rental_fee_inr, deposit_inr, weekly_quota,
                       description, is_active
                FROM society_amenities
                WHERE society_id = %s AND amenity_id = %s AND is_active = TRUE
                LIMIT 1
                """,
                (society_id, amenity_id),
            )
            return database_cursor.fetchone()

    def upsert_society_amenity(
        self,
        society_id: int,
        amenity_id: str,
        amenity_name: str,
        capacity_label: str,
        rental_fee_inr: float,
        deposit_inr: float,
        weekly_quota: int,
        description: Optional[str],
        is_active: bool = True,
    ) -> Dict[str, Any]:
        with database_transaction_scope() as database_cursor:
            database_cursor.execute(
                """
                INSERT INTO society_amenities (
                    society_id, amenity_id, amenity_name, capacity_label,
                    rental_fee_inr, deposit_inr, weekly_quota, description, is_active
                ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s)
                ON DUPLICATE KEY UPDATE
                    amenity_name = VALUES(amenity_name),
                    capacity_label = VALUES(capacity_label),
                    rental_fee_inr = VALUES(rental_fee_inr),
                    deposit_inr = VALUES(deposit_inr),
                    weekly_quota = VALUES(weekly_quota),
                    description = VALUES(description),
                    is_active = VALUES(is_active)
                """,
                (
                    society_id,
                    amenity_id,
                    amenity_name,
                    capacity_label,
                    rental_fee_inr,
                    deposit_inr,
                    weekly_quota,
                    description,
                    is_active,
                ),
            )
        return self.get_society_amenity_by_key(society_id, amenity_id) or {}

    def update_amenity_booking_status(
        self, society_id: int, booking_id: int, booking_status: str
    ) -> bool:
        with database_transaction_scope() as database_cursor:
            database_cursor.execute(
                """
                UPDATE amenity_bookings
                SET booking_status = %s
                WHERE booking_id = %s AND society_id = %s
                """,
                (booking_status, booking_id, society_id),
            )
            return database_cursor.rowcount > 0

    # -------------------------------------------------------------------------
    # Polls & Voting
    # -------------------------------------------------------------------------

    def list_polls_with_results(
        self, society_id: int, flat_id: Optional[int] = None
    ) -> List[Dict[str, Any]]:
        with database_read_scope() as database_cursor:
            database_cursor.execute(
                """
                SELECT poll_id, society_id, title, description, poll_type,
                       is_public_results, closes_at, poll_status, created_at
                FROM society_polls
                WHERE society_id = %s
                ORDER BY created_at DESC
                """,
                (society_id,),
            )
            polls = database_cursor.fetchall()
            if not polls:
                return []

            poll_ids = [int(poll_row["poll_id"]) for poll_row in polls]
            placeholders = ",".join(["%s"] * len(poll_ids))

            database_cursor.execute(
                f"""
                SELECT o.option_id, o.poll_id, o.option_label, o.sort_order,
                       COUNT(v.vote_id) AS vote_count
                FROM society_poll_options o
                LEFT JOIN society_poll_votes v ON v.option_id = o.option_id
                WHERE o.poll_id IN ({placeholders})
                GROUP BY o.option_id, o.poll_id, o.option_label, o.sort_order
                ORDER BY o.sort_order ASC, o.option_id ASC
                """,
                tuple(poll_ids),
            )
            option_rows = database_cursor.fetchall()

            flat_votes_by_poll: Dict[int, List[int]] = {}
            if flat_id:
                database_cursor.execute(
                    f"""
                    SELECT poll_id, option_id
                    FROM society_poll_votes
                    WHERE poll_id IN ({placeholders}) AND flat_id = %s
                    """,
                    tuple(poll_ids + [flat_id]),
                )
                for vote_row in database_cursor.fetchall():
                    flat_votes_by_poll.setdefault(int(vote_row["poll_id"]), []).append(
                        int(vote_row["option_id"])
                    )

            options_by_poll: Dict[int, List[Dict[str, Any]]] = {}
            for option_row in option_rows:
                pid = int(option_row["poll_id"])
                options_by_poll.setdefault(pid, []).append(
                    {
                        "id": str(option_row["option_id"]),
                        "option_id": int(option_row["option_id"]),
                        "label": option_row["option_label"],
                        "votes": int(option_row["vote_count"]),
                    }
                )

            enriched_polls = []
            for poll_row in polls:
                pid = int(poll_row["poll_id"])
                my_votes = [str(opt_id) for opt_id in flat_votes_by_poll.get(pid, [])]
                enriched_polls.append(
                    {
                        "id": str(pid),
                        "poll_id": pid,
                        "title": poll_row["title"],
                        "description": poll_row["description"] or "",
                        "type": poll_row["poll_type"],
                        "isPublicResults": bool(poll_row["is_public_results"]),
                        "closesAt": str(poll_row["closes_at"]) if poll_row["closes_at"] else "Open",
                        "poll_status": poll_row["poll_status"],
                        "options": options_by_poll.get(pid, []),
                        "my_flat_votes": my_votes,
                    }
                )
            return enriched_polls

    def create_poll(
        self,
        society_id: int,
        created_by_user_id: int,
        title: str,
        description: str,
        poll_type: str,
        is_public_results: bool,
        closes_at: Optional[str],
        option_labels: List[str],
    ) -> int:
        with database_transaction_scope() as database_cursor:
            database_cursor.execute(
                """
                INSERT INTO society_polls (
                    society_id, title, description, poll_type,
                    is_public_results, closes_at, poll_status, created_by_user_id
                ) VALUES (%s, %s, %s, %s, %s, %s, 'OPEN', %s)
                """,
                (
                    society_id,
                    title,
                    description,
                    poll_type,
                    is_public_results,
                    closes_at,
                    created_by_user_id,
                ),
            )
            poll_id = int(database_cursor.lastrowid)
            for idx, label in enumerate(option_labels):
                database_cursor.execute(
                    """
                    INSERT INTO society_poll_options (poll_id, option_label, sort_order)
                    VALUES (%s, %s, %s)
                    """,
                    (poll_id, label, idx),
                )
            return poll_id

    def update_poll_status(self, society_id: int, poll_id: int, poll_status: str) -> bool:
        with database_transaction_scope() as database_cursor:
            database_cursor.execute(
                """
                UPDATE society_polls
                SET poll_status = %s
                WHERE poll_id = %s AND society_id = %s
                """,
                (poll_status, poll_id, society_id),
            )
            return database_cursor.rowcount > 0

    def cast_flat_vote(
        self,
        society_id: int,
        poll_id: int,
        flat_id: int,
        user_id: int,
        option_ids: List[int],
    ) -> str:
        with database_transaction_scope() as database_cursor:
            database_cursor.execute(
                """
                SELECT poll_id, poll_type, poll_status, closes_at,
                       (closes_at IS NOT NULL AND closes_at < NOW()) AS is_expired
                FROM society_polls
                WHERE poll_id = %s AND society_id = %s
                FOR UPDATE
                """,
                (poll_id, society_id),
            )
            poll_record = database_cursor.fetchone()
            if not poll_record:
                return "POLL_NOT_FOUND"
            if poll_record["poll_status"] != "OPEN" or poll_record.get("is_expired"):
                return "POLL_CLOSED"

            database_cursor.execute(
                """
                SELECT COUNT(*) AS existing_count
                FROM society_poll_votes
                WHERE poll_id = %s AND flat_id = %s
                """,
                (poll_id, flat_id),
            )
            existing = database_cursor.fetchone()
            if existing and int(existing["existing_count"]) > 0:
                return "ALREADY_VOTED"

            if poll_record["poll_type"] == "SINGLE" and len(option_ids) != 1:
                return "SINGLE_CHOICE_REQUIRED"

            database_cursor.execute(
                "SELECT option_id FROM society_poll_options WHERE poll_id = %s",
                (poll_id,),
            )
            valid_option_ids = {int(row["option_id"]) for row in database_cursor.fetchall()}
            if not set(option_ids).issubset(valid_option_ids):
                return "INVALID_OPTION"

            for opt_id in option_ids:
                database_cursor.execute(
                    """
                    INSERT INTO society_poll_votes (
                        poll_id, society_id, flat_id, option_id, voted_by_user_id
                    ) VALUES (%s, %s, %s, %s, %s)
                    """,
                    (poll_id, society_id, flat_id, opt_id, user_id),
                )
            return "OK"

    # -------------------------------------------------------------------------
    # Society Document Vault
    # -------------------------------------------------------------------------

    def list_society_documents(
        self, society_id: int, include_owner_only: bool = True
    ) -> List[Dict[str, Any]]:
        with database_read_scope() as database_cursor:
            query = """
                SELECT document_id, society_id, folder_name, document_title,
                       file_name, file_url, file_size_label, access_scope, created_at
                FROM society_documents
                WHERE society_id = %s
            """
            if not include_owner_only:
                query += " AND access_scope = 'RESIDENT_TENANT'"
            query += " ORDER BY created_at DESC"
            database_cursor.execute(query, (society_id,))
            return database_cursor.fetchall()

    def create_society_document(
        self,
        society_id: int,
        folder_name: str,
        document_title: str,
        file_name: str,
        file_url: str,
        file_size_label: str,
        access_scope: str,
        uploaded_by_user_id: int,
    ) -> int:
        with database_transaction_scope() as database_cursor:
            database_cursor.execute(
                """
                INSERT INTO society_documents (
                    society_id, folder_name, document_title, file_name,
                    file_url, file_size_label, access_scope, uploaded_by_user_id
                ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s)
                """,
                (
                    society_id,
                    folder_name,
                    document_title,
                    file_name,
                    file_url,
                    file_size_label,
                    access_scope,
                    uploaded_by_user_id,
                ),
            )
            return int(database_cursor.lastrowid)

    def delete_society_document(self, society_id: int, document_id: int) -> Optional[str]:
        with database_transaction_scope() as database_cursor:
            database_cursor.execute(
                "SELECT file_url FROM society_documents WHERE document_id = %s AND society_id = %s",
                (document_id, society_id),
            )
            existing = database_cursor.fetchone()
            if not existing:
                return None
            database_cursor.execute(
                "DELETE FROM society_documents WHERE document_id = %s AND society_id = %s",
                (document_id, society_id),
            )
            return existing.get("file_url")

    # -------------------------------------------------------------------------
    # Emergency Contacts
    # -------------------------------------------------------------------------

    def list_emergency_contacts(self, society_id: int) -> List[Dict[str, Any]]:
        with database_read_scope() as database_cursor:
            database_cursor.execute(
                """
                SELECT contact_id, society_id, title, subtitle, phone_number, icon_name, sort_order
                FROM society_emergency_contacts
                WHERE society_id = %s
                ORDER BY sort_order ASC, contact_id ASC
                """,
                (society_id,),
            )
            return database_cursor.fetchall()

    def create_emergency_contact(
        self,
        society_id: int,
        title: str,
        subtitle: str,
        phone_number: str,
        icon_name: str,
        sort_order: int = 0,
    ) -> int:
        with database_transaction_scope() as database_cursor:
            database_cursor.execute(
                """
                INSERT INTO society_emergency_contacts (
                    society_id, title, subtitle, phone_number, icon_name, sort_order
                ) VALUES (%s, %s, %s, %s, %s, %s)
                """,
                (society_id, title, subtitle, phone_number, icon_name, sort_order),
            )
            return int(database_cursor.lastrowid)

    def delete_emergency_contact(self, society_id: int, contact_id: int) -> bool:
        with database_transaction_scope() as database_cursor:
            database_cursor.execute(
                "DELETE FROM society_emergency_contacts WHERE contact_id = %s AND society_id = %s",
                (contact_id, society_id),
            )
            return database_cursor.rowcount > 0
