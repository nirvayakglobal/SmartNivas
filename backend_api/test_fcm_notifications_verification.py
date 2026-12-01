"""
Verification script for Smart Nivas Mobile FCM Push Notification integration.
Tests:
1. Service account credential parsing and configuration resolution.
2. Flask /api/notifications/register-token and /api/notifications/unregister-token endpoints.
3. FCM HTTP v1 payload formatting and stale UNREGISTERED token pruning.
4. GateSecurityOperationsService dispatch on walk-in entry and resident decision.
"""

import os
import sys
from typing import Any, Dict, List
from unittest.mock import MagicMock

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from backend_api.application_factory import create_smart_nivas_flask_application
from backend_api.environment_configuration import global_application_configuration
from backend_api.middlewares.jwt_authentication_middleware import (
    generate_jwt_access_token,
)
from backend_api.repositories.device_fcm_token_repository import (
    DeviceFcmTokenRepository,
)
from backend_api.services.fcm_push_notification_service import (
    FcmPushNotificationService,
)
from backend_api.services.gate_security_operations_service import (
    GateSecurityOperationsService,
)


def run_fcm_verification() -> None:
    print("=====================================================================")
    print("  VERIFYING SMART NIVAS FCM PUSH NOTIFICATIONS")
    print("=====================================================================")

    # 1. Verify Firebase service account config discovery
    service_account_path: str = (
        global_application_configuration.firebase_service_account_path
    )
    assert os.path.isfile(service_account_path), (
        f"Expected Firebase service account file at {service_account_path}"
    )
    print(f"[Step 1] Service account file resolved: {os.path.basename(service_account_path)}")

    # 2. Verify FcmPushNotificationService credential loading & HTTP v1 dispatch + stale token pruning
    mock_token_repository = MagicMock(spec=DeviceFcmTokenRepository)
    dispatched_requests: List[Dict[str, Any]] = []

    def fake_http_post(
        target_url: str,
        headers: Dict[str, str],
        json: Dict[str, Any],
        timeout: int,
    ):
        dispatched_requests.append(
            {"url": target_url, "headers": headers, "body": json, "timeout": timeout}
        )
        fake_response = MagicMock()
        target_token = json["message"]["token"]
        if target_token == "stale-token-404":
            fake_response.status_code = 404
            fake_response.text = '{"error":{"status":"NOT_FOUND","details":[{"errorCode":"UNREGISTERED"}]}}'
        else:
            fake_response.status_code = 200
            fake_response.text = '{"name":"projects/smartnivas-6fd4c/messages/msg-1"}'
        return fake_response

    fcm_service = FcmPushNotificationService(
        device_token_repository=mock_token_repository,
        http_post_callable=fake_http_post,
    )
    fcm_service._obtain_oauth_access_token = lambda: "mock-oauth2-access-token"
    fcm_service._firebase_project_id = "smartnivas-6fd4c"

    dispatch_summary = fcm_service.send_push_to_tokens(
        device_tokens=["valid-token-1", "stale-token-404", "valid-token-1"],
        notification_title="Visitor at Gate: Rohan",
        notification_body="Guest arrival for Flat A-101.",
        data_payload={"event_type": "WALKIN_APPROVAL_REQUEST", "visit_log_id": 42},
    )
    assert dispatch_summary == {
        "requested": 2,
        "sent": 1,
        "failed": 1,
        "pruned": 1,
    }, f"Unexpected summary: {dispatch_summary}"
    mock_token_repository.delete_stale_device_token.assert_called_once_with(
        "stale-token-404"
    )
    assert dispatched_requests[0]["body"]["message"]["data"]["visit_log_id"] == "42"
    print(f"[Step 2] HTTP v1 payload & stale token pruning verified: {dispatch_summary}")

    # 3. Verify GateSecurityOperationsService triggers FCM on walk-in & resident decision
    mock_gate_repository = MagicMock()
    mock_gate_repository.create_walkin_visit_log.return_value = 99
    mock_gate_repository.get_visit_log_by_id.return_value = {
        "visit_log_id": 99,
        "society_id": 1,
        "flat_id": 10,
        "flat_number": "101",
        "wing_name": "A",
        "entry_guard_user_id": 7,
        "visitor_full_name": "Rohan Sharma",
    }
    mock_gate_repository.update_visit_approval_status.return_value = True

    mock_token_repository_for_gate = MagicMock(spec=DeviceFcmTokenRepository)
    mock_token_repository_for_gate.get_active_tokens_for_flat.return_value = [
        "resident-fcm-token-1"
    ]
    mock_token_repository_for_gate.get_active_tokens_for_user.return_value = [
        "guard-fcm-token-1"
    ]
    mock_fcm_service_for_gate = MagicMock(spec=FcmPushNotificationService)

    gate_service = GateSecurityOperationsService(
        gate_repository=mock_gate_repository,
        device_token_repository=mock_token_repository_for_gate,
        fcm_notification_service=mock_fcm_service_for_gate,
    )

    walkin_ok, walkin_msg, _ = gate_service.register_walkin_visitor(
        society_id=1,
        guard_user_id=7,
        flat_id=10,
        visitor_full_name="Rohan Sharma",
        visitor_phone_number="9998887776",
        visitor_category="GUEST",
    )
    assert walkin_ok is True, walkin_msg
    mock_fcm_service_for_gate.send_push_to_tokens.assert_called_once()
    walkin_push_kwargs = mock_fcm_service_for_gate.send_push_to_tokens.call_args.kwargs
    assert walkin_push_kwargs["device_tokens"] == ["resident-fcm-token-1"]
    assert walkin_push_kwargs["data_payload"]["event_type"] == "WALKIN_APPROVAL_REQUEST"

    mock_fcm_service_for_gate.reset_mock()
    decision_ok, decision_msg = gate_service.decide_visitor_approval(
        visit_log_id=99,
        resident_user_id=15,
        decision="APPROVED",
    )
    assert decision_ok is True, decision_msg
    mock_fcm_service_for_gate.send_push_to_tokens.assert_called_once()
    decision_push_kwargs = mock_fcm_service_for_gate.send_push_to_tokens.call_args.kwargs
    assert decision_push_kwargs["device_tokens"] == ["guard-fcm-token-1"]
    assert decision_push_kwargs["data_payload"]["event_type"] == "VISITOR_DECISION_UPDATE"
    assert decision_push_kwargs["data_payload"]["approval_status"] == "APPROVED"
    print("[Step 3] GateSecurityOperationsService walk-in and decision FCM triggers verified.")

    # 4. Verify Flask /api/notifications/register-token & unregister-token with MySQL
    flask_app = create_smart_nivas_flask_application()
    test_client = flask_app.test_client()
    resident_jwt = generate_jwt_access_token(
        user_id=1,
        society_id=1,
        flat_id=None,
        user_role="SUPER_ADMIN",
        phone_number="9999999999",
        full_name="Verification User",
    )
    auth_headers = {
        "Authorization": f"Bearer {resident_jwt}",
        "Content-Type": "application/json",
    }
    sample_device_token = "verification-fcm-token-sample-001"

    register_response = test_client.post(
        "/api/notifications/register-token",
        headers=auth_headers,
        json={"device_token": sample_device_token, "platform": "ANDROID"},
    )
    assert register_response.status_code == 200, register_response.data
    assert register_response.get_json()["success"] is True

    unregister_response = test_client.post(
        "/api/notifications/unregister-token",
        headers=auth_headers,
        json={"device_token": sample_device_token},
    )
    assert unregister_response.status_code == 200, unregister_response.data
    assert unregister_response.get_json()["success"] is True

    # Clean up verification row from MySQL
    DeviceFcmTokenRepository().delete_stale_device_token(sample_device_token)
    print("[Step 4] Flask register/unregister endpoints + MySQL persistence verified and cleaned up.")

    # 5. Verify OAuth2 credential parsing against the real service account JSON
    real_fcm_service = FcmPushNotificationService()
    assert real_fcm_service._ensure_credentials_loaded() is True
    assert real_fcm_service._firebase_project_id == "smartnivas-6fd4c"
    print(f"[Step 5] Real Firebase service account JSON parsed for project '{real_fcm_service._firebase_project_id}'.")
    print("=====================================================================")
    print("  ALL FCM VERIFICATION CHECKS PASSED!")
    print("=====================================================================")


if __name__ == "__main__":
    run_fcm_verification()
