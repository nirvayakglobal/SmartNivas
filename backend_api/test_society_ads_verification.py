"""
Verification tests for Society Advertisements & Revenue Tracking.
Tests Admin CRUD, revenue summary, Member active ads, click tracking,
Useful/Not Useful feedback, and Financial Ad Revenue report.
"""

from datetime import date, timedelta
import os
import sys

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from backend_api.application_factory import create_smart_nivas_flask_application
from backend_api.database.mysql_connection_pool_manager import (
    database_read_scope,
    database_transaction_scope,
)
from backend_api.middlewares.jwt_authentication_middleware import (
    generate_jwt_access_token,
)


def _fetch_test_society_and_users():
    with database_read_scope() as database_cursor:
        database_cursor.execute(
            "SELECT user_id, society_id, full_name, phone_number, user_role "
            "FROM users WHERE user_role = 'SOCIETY_ADMIN' AND is_active = TRUE LIMIT 1"
        )
        admin_user = database_cursor.fetchone()
        assert admin_user is not None, "Need at least one active SOCIETY_ADMIN in DB"

        database_cursor.execute(
            "SELECT user_id, society_id, flat_id, full_name, phone_number, user_role "
            "FROM users WHERE society_id = %s AND user_role = 'RESIDENT' AND is_active = TRUE LIMIT 1",
            (admin_user["society_id"],),
        )
        resident_user = database_cursor.fetchone()
        assert resident_user is not None, "Need at least one active RESIDENT in same society"
        return admin_user, resident_user


def test_society_advertisements_end_to_end():
    flask_app = create_smart_nivas_flask_application()
    test_client = flask_app.test_client()

    admin_user, resident_user = _fetch_test_society_and_users()
    admin_token = generate_jwt_access_token(
        user_id=admin_user["user_id"],
        society_id=admin_user["society_id"],
        user_role="SOCIETY_ADMIN",
        full_name=admin_user["full_name"],
        phone_number=admin_user["phone_number"] or "9999999999",
        flat_id=None,
    )
    resident_token = generate_jwt_access_token(
        user_id=resident_user["user_id"],
        society_id=resident_user["society_id"],
        user_role="RESIDENT",
        full_name=resident_user["full_name"],
        phone_number=resident_user["phone_number"] or "8888888888",
        flat_id=resident_user["flat_id"],
    )

    admin_headers = {"Authorization": f"Bearer {admin_token}"}
    resident_headers = {"Authorization": f"Bearer {resident_token}"}

    today_str = date.today().isoformat()
    end_str = (date.today() + timedelta(days=15)).isoformat()

    created_ad_id = None
    try:
        # 1. Create advertisement as Society Admin
        create_response = test_client.post(
            "/api/admin/ads/",
            headers=admin_headers,
            json={
                "advertiser_name": "Pytest Verification Mart",
                "ad_title": "15% Off Society Residents",
                "ad_description": "Show resident badge at checkout.",
                "contact_email": "offers@pytestmart.example",
                "contact_phone": "9876543210",
                "cta_label": "Visit Offer",
                "target_url": "https://example.com/offer",
                "earning_amount_inr": 7500.0,
                "payment_status": "RECEIVED",
                "payment_reference": "UTR-TEST-001",
                "payment_received_date": today_str,
                "start_date": today_str,
                "end_date": end_str,
                "is_active": True,
            },
        )
        assert create_response.status_code == 201, create_response.get_json()
        created_ad = create_response.get_json()["data"]
        created_ad_id = created_ad["ad_id"]
        assert created_ad["contact_email"] == "offers@pytestmart.example"
        assert created_ad["earning_amount_inr"] == 7500.0

        # 2. Fetch active ads as Resident Member
        member_ads_response = test_client.get(
            "/api/member/ads", headers=resident_headers
        )
        assert member_ads_response.status_code == 200
        member_ads = member_ads_response.get_json()["advertisements"]
        matched_ad = next(
            (ad_item for ad_item in member_ads if ad_item["ad_id"] == created_ad_id),
            None,
        )
        assert matched_ad is not None

        # 3. Track click & submit Useful -> switch to Not Useful
        track_response = test_client.post(
            f"/api/member/ads/{created_ad_id}/track",
            headers=resident_headers,
            json={"event_type": "CLICK"},
        )
        assert track_response.status_code == 200

        useful_response = test_client.post(
            f"/api/member/ads/{created_ad_id}/feedback",
            headers=resident_headers,
            json={"feedback_type": "USEFUL"},
        )
        assert useful_response.status_code == 200
        assert useful_response.get_json()["data"]["useful_count"] == 1
        assert useful_response.get_json()["data"]["my_feedback"] == "USEFUL"

        not_useful_response = test_client.post(
            f"/api/member/ads/{created_ad_id}/feedback",
            headers=resident_headers,
            json={"feedback_type": "NOT_USEFUL"},
        )
        assert not_useful_response.status_code == 200
        assert not_useful_response.get_json()["data"]["useful_count"] == 0
        assert not_useful_response.get_json()["data"]["not_useful_count"] == 1
        assert not_useful_response.get_json()["data"]["my_feedback"] == "NOT_USEFUL"

        # 4. Update to PARTIAL payment and verify received vs pending
        partial_update_response = test_client.put(
            f"/api/admin/ads/{created_ad_id}",
            headers=admin_headers,
            json={
                "advertiser_name": "Pytest Verification Mart",
                "ad_title": "15% Off Society Residents",
                "ad_description": "Show resident badge at checkout.",
                "contact_email": "offers@pytestmart.example",
                "contact_phone": "9876543210",
                "cta_label": "Visit Offer",
                "target_url": "https://example.com/offer",
                "earning_amount_inr": 10000.0,
                "received_amount_inr": 4000.0,
                "payment_status": "PARTIAL",
                "payment_reference": "UTR-PARTIAL-001",
                "payment_received_date": today_str,
                "start_date": today_str,
                "end_date": end_str,
                "is_active": True,
            },
        )
        assert partial_update_response.status_code == 200, partial_update_response.get_json()
        partial_ad = partial_update_response.get_json()["data"]
        assert partial_ad["earning_amount_inr"] == 10000.0
        assert partial_ad["received_amount_inr"] == 4000.0

        # 5. Verify Financial Ad Revenue Report
        report_response = test_client.get(
            f"/api/admin/ads/reports/revenue?start_date={today_str}&end_date={end_str}",
            headers=admin_headers,
        )
        assert report_response.status_code == 200, report_response.get_json()
        report_data = report_response.get_json()["data"]
        assert report_data["summary"]["total_earning_inr"] >= 10000.0
        assert report_data["summary"]["received_earning_inr"] >= 4000.0
        assert report_data["summary"]["pending_earning_inr"] >= 6000.0
        assert any(
            row_item["ad_id"] == created_ad_id for row_item in report_data["rows"]
        )
    finally:
        if created_ad_id is not None:
            with database_transaction_scope() as database_cursor:
                database_cursor.execute(
                    "DELETE FROM society_advertisements WHERE ad_id = %s",
                    (created_ad_id,),
                )
