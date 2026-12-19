"""
Mobile OTP Verification Repository for Smart Nivas
Data Access Layer (Single Responsibility Principle) handling parameterized SQL
for mobile_otp_verifications with InnoDB row-level locking.
"""

from datetime import datetime
from typing import Any, Dict, Optional
from pymysql.cursors import DictCursor


class MobileOtpVerificationRepository:
    """
    Repository for managing mobile OTP verification records.
    All methods accept an active DictCursor from an ACID transaction or read scope.
    """

    def count_recent_otps_for_phone(
        self,
        database_cursor: DictCursor,
        phone_number: str,
        window_minutes: int = 10,
    ) -> int:
        """
        Counts OTP requests sent to a phone number within the recent window.
        """
        count_query: str = (
            "SELECT COUNT(*) AS otp_request_count "
            "FROM mobile_otp_verifications "
            "WHERE phone_number = %s "
            "AND created_at >= DATE_SUB(NOW(), INTERVAL %s MINUTE)"
        )
        database_cursor.execute(count_query, (phone_number, window_minutes))
        count_row: Optional[Dict[str, Any]] = database_cursor.fetchone()
        return int(count_row["otp_request_count"]) if count_row else 0

    def invalidate_pending_otps_for_phone(
        self,
        database_cursor: DictCursor,
        phone_number: str,
        purpose: str = "MEMBER_REGISTRATION",
    ) -> None:
        """
        Marks any unconsumed OTPs for a phone number and purpose as consumed
        before issuing a fresh OTP.
        """
        invalidate_query: str = (
            "UPDATE mobile_otp_verifications "
            "SET is_consumed = TRUE "
            "WHERE phone_number = %s AND purpose = %s AND is_consumed = FALSE"
        )
        database_cursor.execute(invalidate_query, (phone_number, purpose))

    def insert_otp_verification(
        self,
        database_cursor: DictCursor,
        phone_number: str,
        otp_code_hash: str,
        purpose: str,
        expires_at: datetime,
        email: Optional[str] = None,
    ) -> int:
        """
        Inserts a new OTP verification record and returns its primary key.
        """
        insert_query: str = (
            "INSERT INTO mobile_otp_verifications ("
            "phone_number, email, otp_code_hash, purpose, expires_at"
            ") VALUES (%s, %s, %s, %s, %s)"
        )
        database_cursor.execute(
            insert_query,
            (phone_number, email, otp_code_hash, purpose, expires_at),
        )
        return database_cursor.lastrowid

    def find_latest_pending_otp_for_update(
        self,
        database_cursor: DictCursor,
        phone_number: str,
        purpose: str = "MEMBER_REGISTRATION",
    ) -> Optional[Dict[str, Any]]:
        """
        Locks and returns the latest unverified, unconsumed OTP record for a phone number.
        """
        select_query: str = (
            "SELECT otp_id, phone_number, email, otp_code_hash, purpose, "
            "attempt_count, is_verified, is_consumed, verification_token, expires_at "
            "FROM mobile_otp_verifications "
            "WHERE phone_number = %s AND purpose = %s "
            "AND is_verified = FALSE AND is_consumed = FALSE "
            "ORDER BY otp_id DESC LIMIT 1 FOR UPDATE"
        )
        database_cursor.execute(select_query, (phone_number, purpose))
        return database_cursor.fetchone()

    def increment_otp_attempt_count(
        self,
        database_cursor: DictCursor,
        otp_id: int,
    ) -> None:
        """
        Increments failed verification attempt count for an OTP record.
        """
        update_query: str = (
            "UPDATE mobile_otp_verifications "
            "SET attempt_count = attempt_count + 1 "
            "WHERE otp_id = %s"
        )
        database_cursor.execute(update_query, (otp_id,))

    def mark_otp_verified(
        self,
        database_cursor: DictCursor,
        otp_id: int,
        verification_token: str,
    ) -> None:
        """
        Marks an OTP record as verified and attaches a single-use verification token.
        """
        update_query: str = (
            "UPDATE mobile_otp_verifications "
            "SET is_verified = TRUE, verification_token = %s "
            "WHERE otp_id = %s"
        )
        database_cursor.execute(update_query, (verification_token, otp_id))

    def find_verified_otp_by_token_for_update(
        self,
        database_cursor: DictCursor,
        phone_number: str,
        verification_token: str,
        purpose: str = "MEMBER_REGISTRATION",
    ) -> Optional[Dict[str, Any]]:
        """
        Locks and returns a verified, unconsumed OTP record matching the token and phone.
        """
        select_query: str = (
            "SELECT otp_id, phone_number, email, purpose, is_verified, is_consumed, expires_at "
            "FROM mobile_otp_verifications "
            "WHERE phone_number = %s AND verification_token = %s AND purpose = %s "
            "AND is_verified = TRUE AND is_consumed = FALSE "
            "LIMIT 1 FOR UPDATE"
        )
        database_cursor.execute(
            select_query,
            (phone_number, verification_token, purpose),
        )
        return database_cursor.fetchone()

    def consume_verification_token(
        self,
        database_cursor: DictCursor,
        otp_id: int,
    ) -> None:
        """
        Marks a verified OTP token as consumed after registration completes.
        """
        update_query: str = (
            "UPDATE mobile_otp_verifications "
            "SET is_consumed = TRUE "
            "WHERE otp_id = %s"
        )
        database_cursor.execute(update_query, (otp_id,))
