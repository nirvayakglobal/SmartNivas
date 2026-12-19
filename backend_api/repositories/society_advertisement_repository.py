"""
Repository for Society Advertisements & Revenue Tracking.
Executes parameterized MySQL InnoDB queries with strict tenant isolation.
"""

from typing import Any, Dict, List, Optional
from pymysql.cursors import DictCursor


class SocietyAdvertisementRepository:
    def list_ads_for_society(
        self,
        database_cursor: DictCursor,
        society_id: int,
        search_query: Optional[str] = None,
    ) -> List[Dict[str, Any]]:
        where_clauses: List[str] = ["society_id = %s"]
        query_parameters: List[Any] = [society_id]

        if search_query:
            like_pattern: str = f"%{search_query.strip()}%"
            where_clauses.append(
                "(advertiser_name LIKE %s OR ad_title LIKE %s OR contact_email LIKE %s OR contact_phone LIKE %s)"
            )
            query_parameters.extend(
                [like_pattern, like_pattern, like_pattern, like_pattern]
            )

        select_ads_sql: str = (
            "SELECT ad_id, society_id, advertiser_name, ad_title, ad_description, "
            "banner_image_url, cta_label, target_url, contact_phone, contact_email, "
            "earning_amount_inr, received_amount_inr, payment_status, payment_reference, payment_received_date, "
            "start_date, end_date, is_active, impression_count, click_count, "
            "useful_count, not_useful_count, created_by_user_id, created_at, updated_at "
            "FROM society_advertisements "
            f"WHERE {' AND '.join(where_clauses)} "
            "ORDER BY created_at DESC, ad_id DESC"
        )
        database_cursor.execute(select_ads_sql, tuple(query_parameters))
        return list(database_cursor.fetchall() or [])

    def get_ad_revenue_summary(
        self,
        database_cursor: DictCursor,
        society_id: int,
        start_date: Optional[str] = None,
        end_date: Optional[str] = None,
    ) -> Dict[str, Any]:
        where_clauses: List[str] = ["society_id = %s"]
        query_parameters: List[Any] = [society_id]

        if start_date and end_date:
            where_clauses.append("start_date <= %s AND end_date >= %s")
            query_parameters.extend([end_date, start_date])

        summary_sql: str = (
            "SELECT "
            "COUNT(*) AS total_ads_count, "
            "SUM(CASE WHEN is_active = TRUE AND CURDATE() BETWEEN start_date AND end_date THEN 1 ELSE 0 END) AS active_ads_count, "
            "COALESCE(SUM(earning_amount_inr), 0) AS total_earning_inr, "
            "COALESCE(SUM(CASE "
            "  WHEN payment_status = 'RECEIVED' THEN earning_amount_inr "
            "  WHEN payment_status = 'PARTIAL' THEN received_amount_inr "
            "  ELSE 0 END), 0) AS received_earning_inr, "
            "COALESCE(SUM(earning_amount_inr - CASE "
            "  WHEN payment_status = 'RECEIVED' THEN earning_amount_inr "
            "  WHEN payment_status = 'PARTIAL' THEN received_amount_inr "
            "  ELSE 0 END), 0) AS pending_earning_inr, "
            "COALESCE(SUM(impression_count), 0) AS total_impressions, "
            "COALESCE(SUM(click_count), 0) AS total_clicks, "
            "COALESCE(SUM(useful_count), 0) AS total_useful_votes, "
            "COALESCE(SUM(not_useful_count), 0) AS total_not_useful_votes "
            "FROM society_advertisements "
            f"WHERE {' AND '.join(where_clauses)}"
        )
        database_cursor.execute(summary_sql, tuple(query_parameters))
        return database_cursor.fetchone() or {}

    def find_ad_by_id(
        self,
        database_cursor: DictCursor,
        society_id: int,
        ad_id: int,
    ) -> Optional[Dict[str, Any]]:
        select_sql: str = (
            "SELECT ad_id, society_id, advertiser_name, ad_title, ad_description, "
            "banner_image_url, cta_label, target_url, contact_phone, contact_email, "
            "earning_amount_inr, received_amount_inr, payment_status, payment_reference, payment_received_date, "
            "start_date, end_date, is_active, impression_count, click_count, "
            "useful_count, not_useful_count, created_by_user_id, created_at, updated_at "
            "FROM society_advertisements "
            "WHERE society_id = %s AND ad_id = %s"
        )
        database_cursor.execute(select_sql, (society_id, ad_id))
        return database_cursor.fetchone()

    def create_advertisement(
        self,
        database_cursor: DictCursor,
        society_id: int,
        advertiser_name: str,
        ad_title: str,
        ad_description: Optional[str],
        banner_image_url: Optional[str],
        cta_label: Optional[str],
        target_url: Optional[str],
        contact_phone: Optional[str],
        contact_email: Optional[str],
        earning_amount_inr: float,
        received_amount_inr: float,
        payment_status: str,
        payment_reference: Optional[str],
        payment_received_date: Optional[str],
        start_date: str,
        end_date: str,
        is_active: bool,
        created_by_user_id: Optional[int],
    ) -> int:
        insert_sql: str = (
            "INSERT INTO society_advertisements ("
            "society_id, advertiser_name, ad_title, ad_description, banner_image_url, "
            "cta_label, target_url, contact_phone, contact_email, earning_amount_inr, "
            "received_amount_inr, payment_status, payment_reference, payment_received_date, "
            "start_date, end_date, is_active, created_by_user_id"
            ") VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)"
        )
        database_cursor.execute(
            insert_sql,
            (
                society_id,
                advertiser_name,
                ad_title,
                ad_description,
                banner_image_url,
                cta_label,
                target_url,
                contact_phone,
                contact_email,
                earning_amount_inr,
                received_amount_inr,
                payment_status,
                payment_reference,
                payment_received_date,
                start_date,
                end_date,
                is_active,
                created_by_user_id,
            ),
        )
        return int(database_cursor.lastrowid)

    def update_advertisement(
        self,
        database_cursor: DictCursor,
        society_id: int,
        ad_id: int,
        advertiser_name: str,
        ad_title: str,
        ad_description: Optional[str],
        banner_image_url: Optional[str],
        cta_label: Optional[str],
        target_url: Optional[str],
        contact_phone: Optional[str],
        contact_email: Optional[str],
        earning_amount_inr: float,
        received_amount_inr: float,
        payment_status: str,
        payment_reference: Optional[str],
        payment_received_date: Optional[str],
        start_date: str,
        end_date: str,
        is_active: bool,
    ) -> int:
        update_sql: str = (
            "UPDATE society_advertisements SET "
            "advertiser_name = %s, ad_title = %s, ad_description = %s, "
            "banner_image_url = %s, cta_label = %s, target_url = %s, "
            "contact_phone = %s, contact_email = %s, earning_amount_inr = %s, "
            "received_amount_inr = %s, payment_status = %s, payment_reference = %s, payment_received_date = %s, "
            "start_date = %s, end_date = %s, is_active = %s "
            "WHERE society_id = %s AND ad_id = %s"
        )
        database_cursor.execute(
            update_sql,
            (
                advertiser_name,
                ad_title,
                ad_description,
                banner_image_url,
                cta_label,
                target_url,
                contact_phone,
                contact_email,
                earning_amount_inr,
                received_amount_inr,
                payment_status,
                payment_reference,
                payment_received_date,
                start_date,
                end_date,
                is_active,
                society_id,
                ad_id,
            ),
        )
        return int(database_cursor.rowcount)

    def toggle_advertisement_status(
        self,
        database_cursor: DictCursor,
        society_id: int,
        ad_id: int,
        is_active: bool,
    ) -> int:
        update_sql: str = (
            "UPDATE society_advertisements SET is_active = %s "
            "WHERE society_id = %s AND ad_id = %s"
        )
        database_cursor.execute(update_sql, (is_active, society_id, ad_id))
        return int(database_cursor.rowcount)

    def delete_advertisement(
        self,
        database_cursor: DictCursor,
        society_id: int,
        ad_id: int,
    ) -> int:
        delete_sql: str = (
            "DELETE FROM society_advertisements WHERE society_id = %s AND ad_id = %s"
        )
        database_cursor.execute(delete_sql, (society_id, ad_id))
        return int(database_cursor.rowcount)

    def list_active_ads_for_member(
        self,
        database_cursor: DictCursor,
        society_id: int,
        user_id: int,
    ) -> List[Dict[str, Any]]:
        select_sql: str = (
            "SELECT ads.ad_id, ads.society_id, ads.advertiser_name, ads.ad_title, "
            "ads.ad_description, ads.banner_image_url, ads.cta_label, ads.target_url, "
            "ads.contact_phone, ads.contact_email, ads.start_date, ads.end_date, "
            "ads.useful_count, ads.not_useful_count, "
            "feedback.feedback_type AS my_feedback "
            "FROM society_advertisements ads "
            "LEFT JOIN society_ad_feedback feedback "
            "  ON feedback.ad_id = ads.ad_id AND feedback.user_id = %s "
            "WHERE ads.society_id = %s "
            "  AND ads.is_active = TRUE "
            "  AND CURDATE() BETWEEN ads.start_date AND ads.end_date "
            "ORDER BY ads.created_at DESC, ads.ad_id DESC"
        )
        database_cursor.execute(select_sql, (user_id, society_id))
        return list(database_cursor.fetchall() or [])

    def increment_ad_metric(
        self,
        database_cursor: DictCursor,
        society_id: int,
        ad_id: int,
        metric_type: str,
    ) -> int:
        if metric_type == "IMPRESSION":
            update_sql: str = (
                "UPDATE society_advertisements SET impression_count = impression_count + 1 "
                "WHERE society_id = %s AND ad_id = %s"
            )
        elif metric_type == "CLICK":
            update_sql = (
                "UPDATE society_advertisements SET click_count = click_count + 1 "
                "WHERE society_id = %s AND ad_id = %s"
            )
        else:
            return 0
        database_cursor.execute(update_sql, (society_id, ad_id))
        return int(database_cursor.rowcount)

    def upsert_member_ad_feedback(
        self,
        database_cursor: DictCursor,
        society_id: int,
        ad_id: int,
        user_id: int,
        feedback_type: str,
    ) -> Dict[str, Any]:
        upsert_sql: str = (
            "INSERT INTO society_ad_feedback (ad_id, society_id, user_id, feedback_type) "
            "VALUES (%s, %s, %s, %s) "
            "ON DUPLICATE KEY UPDATE feedback_type = VALUES(feedback_type), updated_at = CURRENT_TIMESTAMP"
        )
        database_cursor.execute(upsert_sql, (ad_id, society_id, user_id, feedback_type))

        recalculate_sql: str = (
            "UPDATE society_advertisements ads SET "
            "ads.useful_count = (SELECT COUNT(*) FROM society_ad_feedback fb WHERE fb.ad_id = ads.ad_id AND fb.feedback_type = 'USEFUL'), "
            "ads.not_useful_count = (SELECT COUNT(*) FROM society_ad_feedback fb WHERE fb.ad_id = ads.ad_id AND fb.feedback_type = 'NOT_USEFUL') "
            "WHERE ads.society_id = %s AND ads.ad_id = %s"
        )
        database_cursor.execute(recalculate_sql, (society_id, ad_id))

        fetch_counts_sql: str = (
            "SELECT ad_id, useful_count, not_useful_count "
            "FROM society_advertisements WHERE society_id = %s AND ad_id = %s"
        )
        database_cursor.execute(fetch_counts_sql, (society_id, ad_id))
        updated_counts: Dict[str, Any] = database_cursor.fetchone() or {}
        updated_counts["my_feedback"] = feedback_type
        return updated_counts

    def list_ads_for_revenue_report(
        self,
        database_cursor: DictCursor,
        society_id: int,
        start_date: str,
        end_date: str,
    ) -> List[Dict[str, Any]]:
        select_sql: str = (
            "SELECT ad_id, society_id, advertiser_name, ad_title, contact_phone, contact_email, "
            "earning_amount_inr, received_amount_inr, payment_status, payment_reference, payment_received_date, "
            "start_date, end_date, is_active, impression_count, click_count, "
            "useful_count, not_useful_count, created_at "
            "FROM society_advertisements "
            "WHERE society_id = %s AND start_date <= %s AND end_date >= %s "
            "ORDER BY start_date DESC, ad_id DESC"
        )
        database_cursor.execute(select_sql, (society_id, end_date, start_date))
        return list(database_cursor.fetchall() or [])
