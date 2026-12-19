"""
Service for Society Advertisements & Revenue Tracking.
Handles validation, image upload persistence, ACID transactions, and serialization.
"""

import re
from datetime import date, datetime
from decimal import Decimal
from typing import Any, Dict, List, Optional

from backend_api.database.mysql_connection_pool_manager import (
    database_read_scope,
    database_transaction_scope,
)
from backend_api.repositories.society_advertisement_repository import (
    SocietyAdvertisementRepository,
)
from backend_api.services.file_storage_service import save_data_url_or_keep_url

VALID_PAYMENT_STATUSES = {"PENDING", "RECEIVED", "PARTIAL"}
VALID_FEEDBACK_TYPES = {"USEFUL", "NOT_USEFUL"}
VALID_TRACK_EVENT_TYPES = {"IMPRESSION", "CLICK"}
EMAIL_VALIDATION_PATTERN = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


def _serialize_date_value(raw_value: Any) -> Optional[str]:
    if raw_value is None:
        return None
    if isinstance(raw_value, (date, datetime)):
        return raw_value.isoformat()
    return str(raw_value)


def _serialize_decimal_value(raw_value: Any) -> float:
    if raw_value is None:
        return 0.0
    if isinstance(raw_value, Decimal):
        return float(raw_value)
    return float(raw_value)


def _serialize_admin_ad_record(ad_record: Dict[str, Any]) -> Dict[str, Any]:
    today_date: date = date.today()
    start_date_value = ad_record.get("start_date")
    end_date_value = ad_record.get("end_date")
    is_active_flag: bool = bool(ad_record.get("is_active"))

    computed_status: str = "PAUSED"
    if is_active_flag and isinstance(start_date_value, date) and isinstance(end_date_value, date):
        if today_date < start_date_value:
            computed_status = "SCHEDULED"
        elif today_date > end_date_value:
            computed_status = "EXPIRED"
        else:
            computed_status = "ACTIVE"
    elif is_active_flag:
        computed_status = "ACTIVE"

    return {
        "ad_id": int(ad_record["ad_id"]),
        "society_id": int(ad_record["society_id"]),
        "advertiser_name": ad_record["advertiser_name"],
        "ad_title": ad_record["ad_title"],
        "ad_description": ad_record.get("ad_description") or "",
        "banner_image_url": ad_record.get("banner_image_url") or "",
        "cta_label": ad_record.get("cta_label") or "Learn More",
        "target_url": ad_record.get("target_url") or "",
        "contact_phone": ad_record.get("contact_phone") or "",
        "contact_email": ad_record.get("contact_email") or "",
        "earning_amount_inr": _serialize_decimal_value(ad_record.get("earning_amount_inr")),
        "received_amount_inr": _serialize_decimal_value(ad_record.get("received_amount_inr")),
        "payment_status": ad_record.get("payment_status") or "PENDING",
        "payment_reference": ad_record.get("payment_reference") or "",
        "payment_received_date": _serialize_date_value(ad_record.get("payment_received_date")),
        "start_date": _serialize_date_value(start_date_value),
        "end_date": _serialize_date_value(end_date_value),
        "is_active": is_active_flag,
        "campaign_status": computed_status,
        "impression_count": int(ad_record.get("impression_count") or 0),
        "click_count": int(ad_record.get("click_count") or 0),
        "useful_count": int(ad_record.get("useful_count") or 0),
        "not_useful_count": int(ad_record.get("not_useful_count") or 0),
        "created_at": _serialize_date_value(ad_record.get("created_at")),
        "updated_at": _serialize_date_value(ad_record.get("updated_at")),
    }


def _serialize_member_ad_record(ad_record: Dict[str, Any]) -> Dict[str, Any]:
    return {
        "ad_id": int(ad_record["ad_id"]),
        "society_id": int(ad_record["society_id"]),
        "advertiser_name": ad_record["advertiser_name"],
        "ad_title": ad_record["ad_title"],
        "ad_description": ad_record.get("ad_description") or "",
        "banner_image_url": ad_record.get("banner_image_url") or "",
        "cta_label": ad_record.get("cta_label") or "Learn More",
        "target_url": ad_record.get("target_url") or "",
        "contact_phone": ad_record.get("contact_phone") or "",
        "contact_email": ad_record.get("contact_email") or "",
        "start_date": _serialize_date_value(ad_record.get("start_date")),
        "end_date": _serialize_date_value(ad_record.get("end_date")),
        "useful_count": int(ad_record.get("useful_count") or 0),
        "not_useful_count": int(ad_record.get("not_useful_count") or 0),
        "my_feedback": ad_record.get("my_feedback"),
    }


def _serialize_summary_record(summary_record: Dict[str, Any]) -> Dict[str, Any]:
    return {
        "total_ads_count": int(summary_record.get("total_ads_count") or 0),
        "active_ads_count": int(summary_record.get("active_ads_count") or 0),
        "total_earning_inr": _serialize_decimal_value(summary_record.get("total_earning_inr")),
        "received_earning_inr": _serialize_decimal_value(summary_record.get("received_earning_inr")),
        "pending_earning_inr": _serialize_decimal_value(summary_record.get("pending_earning_inr")),
        "total_impressions": int(summary_record.get("total_impressions") or 0),
        "total_clicks": int(summary_record.get("total_clicks") or 0),
        "total_useful_votes": int(summary_record.get("total_useful_votes") or 0),
        "total_not_useful_votes": int(summary_record.get("total_not_useful_votes") or 0),
    }


class SocietyAdvertisementService:
    def __init__(
        self,
        advertisement_repository: Optional[SocietyAdvertisementRepository] = None,
    ) -> None:
        self.advertisement_repository = (
            advertisement_repository or SocietyAdvertisementRepository()
        )

    def _validate_and_normalize_payload(
        self,
        payload: Dict[str, Any],
        society_id: int,
    ) -> Dict[str, Any]:
        advertiser_name: str = str(payload.get("advertiser_name") or "").strip()
        ad_title: str = str(payload.get("ad_title") or "").strip()
        if not advertiser_name:
            raise ValueError("Advertiser name is required.")
        if not ad_title:
            raise ValueError("Advertisement title is required.")

        start_date_str: str = str(payload.get("start_date") or "").strip()
        end_date_str: str = str(payload.get("end_date") or "").strip()
        if not start_date_str or not end_date_str:
            raise ValueError("Start date and end date are required.")

        try:
            parsed_start_date: date = date.fromisoformat(start_date_str)
            parsed_end_date: date = date.fromisoformat(end_date_str)
        except ValueError as date_error:
            raise ValueError("Invalid date format. Use YYYY-MM-DD.") from date_error

        if parsed_end_date < parsed_start_date:
            raise ValueError("End date must be on or after the start date.")

        try:
            earning_amount_inr: float = float(payload.get("earning_amount_inr", 0))
        except (TypeError, ValueError) as amount_error:
            raise ValueError("Earning amount must be a valid number.") from amount_error

        if earning_amount_inr < 0:
            raise ValueError("Earning amount cannot be negative.")

        payment_status: str = str(payload.get("payment_status") or "PENDING").strip().upper()
        if payment_status not in VALID_PAYMENT_STATUSES:
            raise ValueError("Payment status must be PENDING, RECEIVED, or PARTIAL.")

        if payment_status == "PENDING":
            received_amount_inr: float = 0.0
            payment_received_date: Optional[str] = None
            payment_reference: Optional[str] = None
        elif payment_status == "RECEIVED":
            received_amount_inr = round(earning_amount_inr, 2)
            payment_received_date = (
                str(payload.get("payment_received_date") or "").strip() or None
            )
            payment_reference = (
                str(payload.get("payment_reference") or "").strip() or None
            )
        else:
            try:
                received_amount_inr = float(payload.get("received_amount_inr", 0))
            except (TypeError, ValueError) as received_error:
                raise ValueError("Received amount must be a valid number.") from received_error
            if received_amount_inr < 0:
                raise ValueError("Received amount cannot be negative.")
            if received_amount_inr > earning_amount_inr:
                raise ValueError("Received amount cannot exceed total earning amount.")
            received_amount_inr = round(received_amount_inr, 2)
            payment_received_date = (
                str(payload.get("payment_received_date") or "").strip() or None
            )
            payment_reference = (
                str(payload.get("payment_reference") or "").strip() or None
            )

        contact_email: Optional[str] = str(payload.get("contact_email") or "").strip() or None
        if contact_email and not EMAIL_VALIDATION_PATTERN.match(contact_email):
            raise ValueError("Please provide a valid contact email address.")

        if payment_received_date:
            try:
                date.fromisoformat(payment_received_date)
            except ValueError as payment_date_error:
                raise ValueError("Invalid payment received date format.") from payment_date_error

        raw_banner_image: Optional[str] = payload.get("banner_image_url")
        persisted_banner_url: Optional[str] = save_data_url_or_keep_url(
            value=raw_banner_image,
            society_id=society_id,
            category="advertisements",
            filename_prefix="ad_banner",
        )

        return {
            "advertiser_name": advertiser_name,
            "ad_title": ad_title,
            "ad_description": str(payload.get("ad_description") or "").strip() or None,
            "banner_image_url": persisted_banner_url,
            "cta_label": str(payload.get("cta_label") or "Learn More").strip() or "Learn More",
            "target_url": str(payload.get("target_url") or "").strip() or None,
            "contact_phone": str(payload.get("contact_phone") or "").strip() or None,
            "contact_email": contact_email,
            "earning_amount_inr": round(earning_amount_inr, 2),
            "received_amount_inr": received_amount_inr,
            "payment_status": payment_status,
            "payment_reference": payment_reference,
            "payment_received_date": payment_received_date,
            "start_date": start_date_str,
            "end_date": end_date_str,
            "is_active": bool(payload.get("is_active", True)),
        }

    def list_admin_advertisements(
        self,
        society_id: int,
        status_filter: Optional[str] = None,
        search_query: Optional[str] = None,
    ) -> Dict[str, Any]:
        with database_read_scope() as database_cursor:
            raw_ads = self.advertisement_repository.list_ads_for_society(
                database_cursor=database_cursor,
                society_id=society_id,
                search_query=search_query,
            )
            raw_summary = self.advertisement_repository.get_ad_revenue_summary(
                database_cursor=database_cursor,
                society_id=society_id,
            )

        serialized_ads: List[Dict[str, Any]] = [
            _serialize_admin_ad_record(ad_row) for ad_row in raw_ads
        ]
        if status_filter and status_filter.upper() != "ALL":
            normalized_status: str = status_filter.upper()
            serialized_ads = [
                ad_item
                for ad_item in serialized_ads
                if ad_item["campaign_status"] == normalized_status
            ]

        return {
            "advertisements": serialized_ads,
            "summary": _serialize_summary_record(raw_summary),
        }

    def create_advertisement(
        self,
        society_id: int,
        created_by_user_id: Optional[int],
        payload: Dict[str, Any],
    ) -> Dict[str, Any]:
        normalized_data: Dict[str, Any] = self._validate_and_normalize_payload(
            payload=payload,
            society_id=society_id,
        )
        with database_transaction_scope() as database_cursor:
            created_ad_id: int = self.advertisement_repository.create_advertisement(
                database_cursor=database_cursor,
                society_id=society_id,
                created_by_user_id=created_by_user_id,
                **normalized_data,
            )
            created_row = self.advertisement_repository.find_ad_by_id(
                database_cursor=database_cursor,
                society_id=society_id,
                ad_id=created_ad_id,
            )
        return _serialize_admin_ad_record(created_row)

    def update_advertisement(
        self,
        society_id: int,
        ad_id: int,
        payload: Dict[str, Any],
    ) -> Dict[str, Any]:
        normalized_data: Dict[str, Any] = self._validate_and_normalize_payload(
            payload=payload,
            society_id=society_id,
        )
        with database_transaction_scope() as database_cursor:
            existing_row = self.advertisement_repository.find_ad_by_id(
                database_cursor=database_cursor,
                society_id=society_id,
                ad_id=ad_id,
            )
            if not existing_row:
                raise LookupError("Advertisement not found.")

            self.advertisement_repository.update_advertisement(
                database_cursor=database_cursor,
                society_id=society_id,
                ad_id=ad_id,
                **normalized_data,
            )
            updated_row = self.advertisement_repository.find_ad_by_id(
                database_cursor=database_cursor,
                society_id=society_id,
                ad_id=ad_id,
            )
        return _serialize_admin_ad_record(updated_row)

    def toggle_advertisement_status(
        self,
        society_id: int,
        ad_id: int,
        is_active: bool,
    ) -> Dict[str, Any]:
        with database_transaction_scope() as database_cursor:
            affected_rows: int = self.advertisement_repository.toggle_advertisement_status(
                database_cursor=database_cursor,
                society_id=society_id,
                ad_id=ad_id,
                is_active=is_active,
            )
            if affected_rows == 0:
                raise LookupError("Advertisement not found.")
            updated_row = self.advertisement_repository.find_ad_by_id(
                database_cursor=database_cursor,
                society_id=society_id,
                ad_id=ad_id,
            )
        return _serialize_admin_ad_record(updated_row)

    def delete_advertisement(self, society_id: int, ad_id: int) -> None:
        with database_transaction_scope() as database_cursor:
            affected_rows: int = self.advertisement_repository.delete_advertisement(
                database_cursor=database_cursor,
                society_id=society_id,
                ad_id=ad_id,
            )
            if affected_rows == 0:
                raise LookupError("Advertisement not found.")

    def list_member_active_ads(
        self,
        society_id: int,
        user_id: int,
    ) -> List[Dict[str, Any]]:
        with database_read_scope() as database_cursor:
            raw_ads = self.advertisement_repository.list_active_ads_for_member(
                database_cursor=database_cursor,
                society_id=society_id,
                user_id=user_id,
            )
        return [_serialize_member_ad_record(ad_row) for ad_row in raw_ads]

    def track_member_ad_event(
        self,
        society_id: int,
        ad_id: int,
        event_type: str,
    ) -> None:
        normalized_event: str = str(event_type or "").strip().upper()
        if normalized_event not in VALID_TRACK_EVENT_TYPES:
            raise ValueError("Invalid event_type. Must be IMPRESSION or CLICK.")

        with database_transaction_scope() as database_cursor:
            affected_rows: int = self.advertisement_repository.increment_ad_metric(
                database_cursor=database_cursor,
                society_id=society_id,
                ad_id=ad_id,
                metric_type=normalized_event,
            )
            if affected_rows == 0:
                raise LookupError("Advertisement not found.")

    def submit_member_ad_feedback(
        self,
        society_id: int,
        ad_id: int,
        user_id: int,
        feedback_type: str,
    ) -> Dict[str, Any]:
        normalized_feedback: str = str(feedback_type or "").strip().upper()
        if normalized_feedback not in VALID_FEEDBACK_TYPES:
            raise ValueError("Invalid feedback_type. Must be USEFUL or NOT_USEFUL.")

        with database_transaction_scope() as database_cursor:
            existing_ad = self.advertisement_repository.find_ad_by_id(
                database_cursor=database_cursor,
                society_id=society_id,
                ad_id=ad_id,
            )
            if not existing_ad:
                raise LookupError("Advertisement not found.")

            updated_counts: Dict[str, Any] = (
                self.advertisement_repository.upsert_member_ad_feedback(
                    database_cursor=database_cursor,
                    society_id=society_id,
                    ad_id=ad_id,
                    user_id=user_id,
                    feedback_type=normalized_feedback,
                )
            )
        return {
            "ad_id": int(ad_id),
            "useful_count": int(updated_counts.get("useful_count") or 0),
            "not_useful_count": int(updated_counts.get("not_useful_count") or 0),
            "my_feedback": updated_counts.get("my_feedback"),
        }

    def get_ad_revenue_report(
        self,
        society_id: int,
        start_date: str,
        end_date: str,
    ) -> Dict[str, Any]:
        with database_read_scope() as database_cursor:
            summary_row = self.advertisement_repository.get_ad_revenue_summary(
                database_cursor=database_cursor,
                society_id=society_id,
                start_date=start_date,
                end_date=end_date,
            )
            ad_rows = self.advertisement_repository.list_ads_for_revenue_report(
                database_cursor=database_cursor,
                society_id=society_id,
                start_date=start_date,
                end_date=end_date,
            )

        return {
            "summary": _serialize_summary_record(summary_row),
            "rows": [_serialize_admin_ad_record(ad_row) for ad_row in ad_rows],
        }
