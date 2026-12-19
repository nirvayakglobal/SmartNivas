"""
Integration verification tests for Mobile Onboarding, Guard Society Code,
Member OTP Verification, Conditional Owner/Tenant KYC Registration, and Admin Approval Gate.
"""

import os
import secrets
from typing import Any, Dict, List

import pytest

from backend_api.application_factory import create_smart_nivas_flask_application
from backend_api.database.mysql_connection_pool_manager import (
    database_read_scope,
    database_transaction_scope,
)
from backend_api.middlewares.jwt_authentication_middleware import (
    generate_jwt_access_token,
)
from backend_api.services.file_storage_service import delete_uploaded_file_if_local


SAMPLE_TINY_PNG_DATA_URL = (
    "data:image/png;base64,"
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII="
)


@pytest.fixture
def flask_test_client():
    flask_app = create_smart_nivas_flask_application()
    flask_app.config["TESTING"] = True
    with flask_app.test_client() as test_client:
        yield test_client


def _get_sample_society_and_flat() -> Dict[str, Any]:
    with database_read_scope() as database_cursor:
        database_cursor.execute(
            "SELECT s.society_id, s.society_unique_code, f.flat_id "
            "FROM societies s "
            "JOIN flats f ON s.society_id = f.society_id "
            "WHERE s.license_status IN ('TRIAL', 'ACTIVE', 'GRACE_PERIOD') "
            "LIMIT 1"
        )
        row = database_cursor.fetchone()
        assert row is not None, "Seeded society and flat required for verification."
        return row


def _cleanup_test_onboarding_records(
    phone_numbers: List[str],
    uploaded_file_urls: List[str],
) -> None:
    for file_url in uploaded_file_urls:
        delete_uploaded_file_if_local(file_url)

    with database_transaction_scope() as database_cursor:
        for phone_number in phone_numbers:
            database_cursor.execute(
                "DELETE FROM mobile_otp_verifications WHERE phone_number = %s",
                (phone_number,),
            )
            database_cursor.execute(
                "DELETE FROM users WHERE phone_number = %s AND user_role = 'RESIDENT'",
                (phone_number,),
            )


def test_guard_society_code_verification_and_admin_regenerate_read(flask_test_client):
    sample_data = _get_sample_society_and_flat()

    valid_response = flask_test_client.post(
        "/api/auth/guard/verify-society-code",
        json={"society_code": sample_data["society_unique_code"].lower()},
    )
    assert valid_response.status_code == 200
    valid_payload = valid_response.get_json()
    assert valid_payload["success"] is True
    assert valid_payload["data"]["society_id"] == sample_data["society_id"]

    invalid_response = flask_test_client.post(
        "/api/auth/guard/verify-society-code",
        json={"society_code": "NONEXISTENT-CODE-999"},
    )
    assert invalid_response.status_code == 404
    assert invalid_response.get_json()["success"] is False


def test_member_otp_owner_and_tenant_registration_and_approval_gate(flask_test_client):
    sample_data = _get_sample_society_and_flat()
    society_id: int = sample_data["society_id"]
    flat_id: int = sample_data["flat_id"]

    owner_phone: str = f"99{secrets.randbelow(90000000) + 10000000}"
    owner_email: str = f"owner_{owner_phone}@example.com"
    tenant_phone: str = f"98{secrets.randbelow(90000000) + 10000000}"
    tenant_email: str = f"tenant_{tenant_phone}@example.com"
    uploaded_urls: List[str] = []

    try:
        # 1. Active societies & topology discovery
        societies_response = flask_test_client.get("/api/auth/societies")
        assert societies_response.status_code == 200
        assert len(societies_response.get_json()["data"]["societies"]) >= 1

        topology_response = flask_test_client.get(
            f"/api/auth/societies/{society_id}/topology"
        )
        assert topology_response.status_code == 200
        assert len(topology_response.get_json()["data"]["flats"]) >= 1

        # 2. Missing email rejected, then send & verify Email OTP for Owner
        missing_email_otp_response = flask_test_client.post(
            "/api/auth/otp/send",
            json={"phone_number": owner_phone},
        )
        assert missing_email_otp_response.status_code == 400

        send_otp_response = flask_test_client.post(
            "/api/auth/otp/send",
            json={"phone_number": owner_phone, "email": owner_email},
        )
        assert send_otp_response.status_code == 200
        assert send_otp_response.get_json()["data"]["email"] == owner_email
        owner_otp = send_otp_response.get_json()["data"]["debug_otp"]

        # Wrong OTP fails
        bad_verify_response = flask_test_client.post(
            "/api/auth/otp/verify",
            json={"phone_number": owner_phone, "email": owner_email, "otp_code": "000000"},
        )
        assert bad_verify_response.status_code == 400

        # Correct OTP succeeds and returns empty existing_memberships for new number
        verify_response = flask_test_client.post(
            "/api/auth/otp/verify",
            json={"phone_number": owner_phone, "email": owner_email, "otp_code": owner_otp},
        )
        assert verify_response.status_code == 200
        owner_verify_data = verify_response.get_json()["data"]
        owner_token = owner_verify_data["verification_token"]
        assert owner_verify_data["email"] == owner_email
        assert owner_verify_data["existing_memberships"] == []

        # 3. Missing Owner documents rejected
        incomplete_owner_response = flask_test_client.post(
            "/api/auth/member/register",
            json={
                "phone_number": owner_phone,
                "verification_token": owner_token,
                "society_id": society_id,
                "flat_id": flat_id,
                "full_name": "Test Owner",
                "resident_type": "OWNER",
                "password": "pass1234",
                "documents": [
                    {
                        "document_type": "AADHAAR_CARD",
                        "file_name": "aadhaar.png",
                        "file_data_url": SAMPLE_TINY_PNG_DATA_URL,
                    }
                ],
            },
        )
        assert incomplete_owner_response.status_code == 400

        # 4. Complete Owner registration succeeds -> PENDING
        owner_register_response = flask_test_client.post(
            "/api/auth/member/register",
            json={
                "phone_number": owner_phone,
                "email": owner_email,
                "verification_token": owner_token,
                "society_id": society_id,
                "flat_id": flat_id,
                "full_name": "Test Owner",
                "resident_type": "OWNER",
                "password": "pass1234",
                "documents": [
                    {
                        "document_type": "AADHAAR_CARD",
                        "file_name": "aadhaar.png",
                        "file_data_url": SAMPLE_TINY_PNG_DATA_URL,
                    },
                    {
                        "document_type": "FLAT_INDEX_COPY",
                        "file_name": "index.png",
                        "file_data_url": SAMPLE_TINY_PNG_DATA_URL,
                    },
                    {
                        "document_type": "OWNER_PHOTO",
                        "file_name": "photo.png",
                        "file_data_url": SAMPLE_TINY_PNG_DATA_URL,
                    },
                ],
            },
        )
        assert owner_register_response.status_code == 201
        owner_reg_data = owner_register_response.get_json()["data"]
        owner_user_id = owner_reg_data["user_id"]
        assert owner_reg_data["username"] == owner_phone
        assert owner_reg_data["email"] == owner_email

        # 5. Login blocked while PENDING
        pending_login_response = flask_test_client.post(
            "/api/auth/login",
            json={"phone_number": owner_phone, "password": "pass1234"},
        )
        assert pending_login_response.status_code == 401
        assert "pending approval" in pending_login_response.get_json()["message"].lower()

        # 6. Admin approves Owner -> Login succeeds
        admin_token = generate_jwt_access_token(
            user_id=1,
            society_id=society_id,
            flat_id=None,
            user_role="SOCIETY_ADMIN",
            phone_number="9000000000",
            full_name="Test Admin",
        )
        approve_response = flask_test_client.patch(
            f"/api/admin/residents/{owner_user_id}/approval",
            headers={"Authorization": f"Bearer {admin_token}"},
            json={"approval_status": "APPROVED"},
        )
        assert approve_response.status_code == 200

        approved_login_response = flask_test_client.post(
            "/api/auth/login",
            json={"phone_number": owner_phone, "password": "pass1234"},
        )
        assert approved_login_response.status_code == 200
        assert approved_login_response.get_json()["data"]["user"]["user_id"] == owner_user_id

        # 6b. Approved Member can also sign in using Mobile Number + OTP
        member_login_otp_res = flask_test_client.post(
            "/api/auth/otp/send",
            json={"phone_number": owner_phone, "purpose": "MEMBER_LOGIN"},
        )
        assert member_login_otp_res.status_code == 200
        member_login_otp = member_login_otp_res.get_json()["data"]["debug_otp"]

        member_otp_signin_res = flask_test_client.post(
            "/api/auth/member/login-otp",
            json={
                "phone_number": owner_phone,
                "otp_code": member_login_otp,
                "society_id": society_id,
            },
        )
        assert member_otp_signin_res.status_code == 200
        assert member_otp_signin_res.get_json()["data"]["user"]["user_id"] == owner_user_id

        # 6b-2. Re-verifying OTP via registration flow detects existing membership
        reverify_otp_send = flask_test_client.post(
            "/api/auth/otp/send",
            json={"phone_number": owner_phone, "email": owner_email, "purpose": "MEMBER_REGISTRATION"},
        )
        assert reverify_otp_send.status_code == 200
        reverify_otp = reverify_otp_send.get_json()["data"]["debug_otp"]
        reverify_res = flask_test_client.post(
            "/api/auth/otp/verify",
            json={"phone_number": owner_phone, "email": owner_email, "otp_code": reverify_otp},
        )
        assert reverify_res.status_code == 200
        existing_memberships = reverify_res.get_json()["data"]["existing_memberships"]
        assert any(
            int(membership["society_id"]) == int(society_id)
            and membership["approval_status"] == "APPROVED"
            for membership in existing_memberships
        )

        # 6b-3. Password reset OTP is routed to the registered email address
        reset_otp_res = flask_test_client.post(
            "/api/auth/otp/send",
            json={"phone_number": owner_phone, "purpose": "PASSWORD_RESET"},
        )
        assert reset_otp_res.status_code == 200
        assert reset_otp_res.get_json()["data"]["email"] == owner_email
        reset_otp_code = reset_otp_res.get_json()["data"]["debug_otp"]

        reset_pw_res = flask_test_client.post(
            "/api/auth/member/reset-password",
            json={
                "phone_number": owner_phone,
                "otp_code": reset_otp_code,
                "new_password": "newpass123",
            },
        )
        assert reset_pw_res.status_code == 200

        # 6c. Guard Passcode-only login
        guard_pin = str(secrets.randbelow(9000) + 1000)
        guard_phone = f"97{secrets.randbelow(90000000) + 10000000}"
        guard_create_res = flask_test_client.post(
            "/api/admin/guards",
            headers={"Authorization": f"Bearer {admin_token}"},
            json={"full_name": "Test Guard", "phone_number": guard_phone, "pin": guard_pin},
        )
        assert guard_create_res.status_code == 201
        created_guard_id = guard_create_res.get_json()["data"]["user_id"]

        try:
            bad_guard_login = flask_test_client.post(
                "/api/auth/guard/login-passcode",
                json={"society_code": sample_data["society_unique_code"], "passcode": "0000"},
            )
            assert bad_guard_login.status_code == 401

            good_guard_login = flask_test_client.post(
                "/api/auth/guard/login-passcode",
                json={"society_code": sample_data["society_unique_code"], "passcode": guard_pin},
            )
            assert good_guard_login.status_code == 200
            assert good_guard_login.get_json()["data"]["user"]["user_role"] == "GUARD"
        finally:
            with database_transaction_scope() as database_cursor:
                database_cursor.execute("DELETE FROM users WHERE user_id = %s", (created_guard_id,))

        # 7. Tenant Email OTP + Registration with 4 required documents
        tenant_otp_res = flask_test_client.post(
            "/api/auth/otp/send",
            json={"phone_number": tenant_phone, "email": tenant_email},
        )
        assert tenant_otp_res.status_code == 200
        tenant_otp = tenant_otp_res.get_json()["data"]["debug_otp"]

        tenant_verify_res = flask_test_client.post(
            "/api/auth/otp/verify",
            json={"phone_number": tenant_phone, "email": tenant_email, "otp_code": tenant_otp},
        )
        assert tenant_verify_res.status_code == 200
        tenant_token = tenant_verify_res.get_json()["data"]["verification_token"]

        tenant_reg_res = flask_test_client.post(
            "/api/auth/member/register",
            json={
                "phone_number": tenant_phone,
                "email": tenant_email,
                "verification_token": tenant_token,
                "society_id": society_id,
                "flat_id": flat_id,
                "full_name": "Test Tenant",
                "resident_type": "TENANT",
                "password": "pass5678",
                "documents": [
                    {
                        "document_type": "AADHAAR_CARD",
                        "file_name": "aadhaar.png",
                        "file_data_url": SAMPLE_TINY_PNG_DATA_URL,
                    },
                    {
                        "document_type": "OWNER_PHOTO",
                        "file_name": "photo.png",
                        "file_data_url": SAMPLE_TINY_PNG_DATA_URL,
                    },
                    {
                        "document_type": "RENT_AGREEMENT",
                        "file_name": "rent.png",
                        "file_data_url": SAMPLE_TINY_PNG_DATA_URL,
                    },
                    {
                        "document_type": "POLICE_VERIFICATION",
                        "file_name": "police.png",
                        "file_data_url": SAMPLE_TINY_PNG_DATA_URL,
                    },
                ],
            },
        )
        assert tenant_reg_res.status_code == 201
        tenant_user_id = tenant_reg_res.get_json()["data"]["user_id"]

        with database_read_scope() as database_cursor:
            database_cursor.execute(
                "SELECT file_path_or_url FROM resident_verification_documents WHERE user_id IN (%s, %s)",
                (owner_user_id, tenant_user_id),
            )
            doc_rows = database_cursor.fetchall()
            assert len(doc_rows) == 7
            uploaded_urls = [doc_row["file_path_or_url"] for doc_row in doc_rows]
    finally:
        _cleanup_test_onboarding_records([owner_phone, tenant_phone], uploaded_urls)
