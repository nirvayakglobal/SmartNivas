"""
End-to-End Verification Tests for Flat Family Members, Alert Preferences,
First-Time Password Setup, OTP Password Reset, and Multi-Member Visitor Approval.
"""

import os
import sys
import secrets

project_root_directory = os.path.abspath(
    os.path.join(os.path.dirname(__file__), "..")
)
if project_root_directory not in sys.path:
    sys.path.insert(0, project_root_directory)

from werkzeug.security import generate_password_hash
from backend_api.application_factory import create_smart_nivas_flask_application
from backend_api.database.mysql_connection_pool_manager import (
    global_database_connection_manager,
)
from backend_api.repositories.device_fcm_token_repository import (
    DeviceFcmTokenRepository,
)
from backend_api.repositories.gate_visitor_and_preapproval_repository import (
    GateVisitorAndPreapprovalRepository,
)


def run_family_members_verification() -> None:
    flask_app = create_smart_nivas_flask_application()
    test_client = flask_app.test_client()

    suffix = secrets.token_hex(3)
    owner_phone = f"99{secrets.randbelow(89999999) + 10000000}"
    son_phone = f"98{secrets.randbelow(89999999) + 10000000}"
    guard_phone = f"97{secrets.randbelow(89999999) + 10000000}"

    created_society_id = None

    try:
        with global_database_connection_manager.database_transaction_scope() as database_cursor:
            database_cursor.execute(
                "SELECT plan_id FROM subscription_plans LIMIT 1"
            )
            plan_row = database_cursor.fetchone()
            plan_id = plan_row["plan_id"]

            database_cursor.execute(
                "INSERT INTO societies ("
                "society_legal_name, society_unique_code, city_name, "
                "rwa_contact_person_name, rwa_contact_phone_number, subscribed_plan_id, "
                "license_status, subscription_start_date, subscription_expiry_date"
                ") VALUES (%s, %s, 'Ahmedabad', 'Test Owner', %s, %s, 'ACTIVE', CURDATE(), DATE_ADD(CURDATE(), INTERVAL 1 YEAR))",
                (f"Test Family Society {suffix}", f"FAM{suffix.upper()}", owner_phone, plan_id),
            )
            created_society_id = database_cursor.lastrowid

            database_cursor.execute(
                "INSERT INTO wings (society_id, wing_name) VALUES (%s, 'A')",
                (created_society_id,),
            )
            wing_id = database_cursor.lastrowid

            database_cursor.execute(
                "INSERT INTO flats (society_id, wing_id, flat_number, floor_number, occupancy_status) "
                "VALUES (%s, %s, '101', 1, 'OWNER_OCCUPIED')",
                (created_society_id, wing_id),
            )
            flat_id = database_cursor.lastrowid

            owner_hash = generate_password_hash("OwnerPass123", method="pbkdf2:sha256")
            database_cursor.execute(
                "INSERT INTO users (society_id, flat_id, full_name, phone_number, password_hash, is_password_set, user_role, resident_type, relationship_type, stays_regularly, receive_security_alerts, approval_status, is_active) "
                "VALUES (%s, %s, 'Primary Owner', %s, %s, TRUE, 'RESIDENT', 'OWNER', 'SELF', TRUE, TRUE, 'APPROVED', TRUE)",
                (created_society_id, flat_id, owner_phone, owner_hash),
            )
            owner_user_id = database_cursor.lastrowid

            guard_hash = generate_password_hash("1234", method="pbkdf2:sha256")
            database_cursor.execute(
                "INSERT INTO users (society_id, flat_id, full_name, phone_number, password_hash, user_role, approval_status, is_active) "
                "VALUES (%s, NULL, 'Main Gate Guard', %s, %s, 'GUARD', 'APPROVED', TRUE)",
                (created_society_id, guard_phone, guard_hash),
            )
            guard_user_id = database_cursor.lastrowid

        # 1. Owner logs in
        login_response = test_client.post(
            "/api/auth/login",
            json={
                "phone_number": owner_phone,
                "password": "OwnerPass123",
                "society_code": f"FAM{suffix.upper()}",
            },
        )
        assert login_response.status_code == 200, f"Owner login failed: {login_response.get_json()}"
        owner_token = login_response.get_json()["data"]["access_token"]
        owner_headers = {"Authorization": f"Bearer {owner_token}"}

        # 2. Owner adds a son with mobile number & alerts ON
        add_son_response = test_client.post(
            "/api/member/family-members",
            headers=owner_headers,
            json={
                "full_name": "Rohan Patel",
                "phone_number": son_phone,
                "relationship_type": "SON",
                "stays_regularly": True,
                "receive_security_alerts": True,
            },
        )
        assert add_son_response.status_code == 201, f"Add son failed: {add_son_response.get_json()}"
        son_member = add_son_response.get_json()["data"]["member"]
        assert son_member["approval_status"] == "APPROVED"
        assert son_member["is_password_set"] is False
        assert son_member["receive_security_alerts"] is True
        son_user_id = son_member["user_id"]

        # 3. Owner adds two non-mobile family members (should not collide on phone_number=NULL)
        for non_mobile_name, relation_value in [("Meera Patel", "DAUGHTER"), ("Kamla Patel", "MOTHER")]:
            non_mobile_response = test_client.post(
                "/api/member/family-members",
                headers=owner_headers,
                json={
                    "full_name": non_mobile_name,
                    "phone_number": None,
                    "relationship_type": relation_value,
                    "stays_regularly": relation_value == "DAUGHTER",
                    "receive_security_alerts": True,
                },
            )
            assert non_mobile_response.status_code == 201, f"Add non-mobile failed: {non_mobile_response.get_json()}"
            assert non_mobile_response.get_json()["data"]["member"]["receive_security_alerts"] is False

        # 4. Son logs in via OTP and gets requires_password_setup=True
        otp_send_resp = test_client.post(
            "/api/auth/otp/send",
            json={"phone_number": son_phone, "purpose": "MEMBER_LOGIN"},
        )
        assert otp_send_resp.status_code == 200, f"OTP send failed: {otp_send_resp.get_json()}"
        login_otp = otp_send_resp.get_json()["data"]["debug_otp"]

        otp_login_resp = test_client.post(
            "/api/auth/member/login-otp",
            json={"phone_number": son_phone, "otp_code": login_otp, "society_id": created_society_id},
        )
        assert otp_login_resp.status_code == 200, f"Son OTP login failed: {otp_login_resp.get_json()}"
        son_login_data = otp_login_resp.get_json()["data"]
        assert son_login_data["user"]["requires_password_setup"] is True
        son_token = son_login_data["access_token"]
        son_headers = {"Authorization": f"Bearer {son_token}"}

        # 5. Son cannot add another family member (only primary Owner/Tenant can)
        forbidden_add_resp = test_client.post(
            "/api/member/family-members",
            headers=son_headers,
            json={
                "full_name": "Unauthorized Member",
                "phone_number": None,
                "relationship_type": "BROTHER",
            },
        )
        assert forbidden_add_resp.status_code == 400
        assert "Only the primary Owner or Tenant" in forbidden_add_resp.get_json()["message"]

        # 6. Son sets first-time password via /api/auth/change-password
        set_pwd_resp = test_client.post(
            "/api/auth/change-password",
            headers=son_headers,
            json={"new_password": "SonFirstPassword1"},
        )
        assert set_pwd_resp.status_code == 200, f"Set password failed: {set_pwd_resp.get_json()}"

        # 7. Son resets password from login screen via OTP
        reset_otp_resp = test_client.post(
            "/api/auth/otp/send",
            json={"phone_number": son_phone, "purpose": "PASSWORD_RESET"},
        )
        assert reset_otp_resp.status_code == 200
        reset_otp = reset_otp_resp.get_json()["data"]["debug_otp"]

        reset_pwd_resp = test_client.post(
            "/api/auth/member/reset-password",
            json={
                "phone_number": son_phone,
                "otp_code": reset_otp,
                "new_password": "SonResetPassword2",
            },
        )
        assert reset_pwd_resp.status_code == 200, f"Reset password failed: {reset_pwd_resp.get_json()}"

        son_pwd_login_resp = test_client.post(
            "/api/auth/login",
            json={
                "phone_number": son_phone,
                "password": "SonResetPassword2",
                "society_code": f"FAM{suffix.upper()}",
            },
        )
        assert son_pwd_login_resp.status_code == 200, "Son login with reset password failed"

        # 8. FCM Alert Filtering: Register tokens for Owner & Son, then disable Son's alerts
        fcm_repo = DeviceFcmTokenRepository()
        fcm_repo.upsert_device_token(
            user_id=owner_user_id,
            society_id=created_society_id,
            flat_id=flat_id,
            user_role="RESIDENT",
            device_token=f"owner_token_{suffix}",
        )
        fcm_repo.upsert_device_token(
            user_id=son_user_id,
            society_id=created_society_id,
            flat_id=flat_id,
            user_role="RESIDENT",
            device_token=f"son_token_{suffix}",
        )
        tokens_both_on = fcm_repo.get_active_tokens_for_flat(flat_id)
        assert f"owner_token_{suffix}" in tokens_both_on
        assert f"son_token_{suffix}" in tokens_both_on

        # Owner disables Son's security alerts
        toggle_off_resp = test_client.put(
            f"/api/member/family-members/{son_user_id}",
            headers=owner_headers,
            json={
                "full_name": "Rohan Patel",
                "phone_number": son_phone,
                "relationship_type": "SON",
                "stays_regularly": False,
                "receive_security_alerts": False,
            },
        )
        assert toggle_off_resp.status_code == 200
        tokens_son_off = fcm_repo.get_active_tokens_for_flat(flat_id)
        assert f"owner_token_{suffix}" in tokens_son_off
        assert f"son_token_{suffix}" not in tokens_son_off

        # 9. Multi-member Visitor Approval & Deduplication
        gate_repo = GateVisitorAndPreapprovalRepository()
        visit_log_id = gate_repo.create_walkin_visit_log(
            society_id=created_society_id,
            flat_id=flat_id,
            entry_guard_user_id=guard_user_id,
            visitor_full_name="Courier Delivery",
            visitor_phone_number="9000012345",
            visitor_category="DELIVERY",
        )
        pending_for_flat = gate_repo.get_pending_approvals_for_flat(flat_id)
        assert len(pending_for_flat) == 1, f"Expected 1 pending row, got {len(pending_for_flat)}"

        # Son approves the visitor
        decide_resp = test_client.post(
            "/api/member/decide-visitor",
            headers=son_headers,
            json={"visit_log_id": visit_log_id, "decision": "APPROVED"},
        )
        assert decide_resp.status_code == 200

        # Owner tries to decide again -> rejected as already resolved
        second_decide_resp = test_client.post(
            "/api/member/decide-visitor",
            headers=owner_headers,
            json={"visit_log_id": visit_log_id, "decision": "DENIED"},
        )
        assert second_decide_resp.status_code == 400

        # History shows Son's name & relation
        history_rows = gate_repo.get_flat_visit_history(flat_id)
        assert len(history_rows) == 1
        assert history_rows[0]["decided_by_name"] == "Rohan Patel"
        assert history_rows[0]["decided_by_relation"] == "SON"

        print("ALL FAMILY MEMBERS & PASSWORD VERIFICATION TESTS PASSED!")

    finally:
        if created_society_id is not None:
            with global_database_connection_manager.database_transaction_scope() as cleanup_cursor:
                cleanup_cursor.execute(
                    "DELETE FROM mobile_otp_verifications WHERE phone_number IN (%s, %s)",
                    (owner_phone, son_phone),
                )
                cleanup_cursor.execute(
                    "DELETE FROM societies WHERE society_id = %s",
                    (created_society_id,),
                )


if __name__ == "__main__":
    run_family_members_verification()
