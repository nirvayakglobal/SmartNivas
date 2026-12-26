"""
Automated Backend Tests for Gate Approval Push Notifications & Visitor Decisions
Covers TC-BE-01 through TC-BE-04 from tests/e2e/GATE_PUSH_APPROVAL_TEST_SPEC.md.
"""

import os
import sys
from typing import Any, Dict, List, Optional
import pytest

_REPO_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if _REPO_ROOT not in sys.path:
    sys.path.insert(0, _REPO_ROOT)

from backend_api.services.fcm_push_notification_service import (
    FcmPushNotificationService,
)
from backend_api.services.gate_security_operations_service import (
    GateSecurityOperationsService,
)


class _FakeResponse:
    def __init__(self, status_code: int, text: str = "{}") -> None:
        self.status_code = status_code
        self.text = text


class _StubDeviceTokenRepository:
    def __init__(self, flat_tokens: Optional[List[str]] = None) -> None:
        self._flat_tokens = flat_tokens or []
        self.deleted_tokens: List[str] = []

    def get_active_tokens_for_flat(self, flat_id: int) -> List[str]:
        return list(self._flat_tokens)

    def get_active_tokens_for_user(self, user_id: int) -> List[str]:
        return ["guard-token-1"]

    def get_active_guard_tokens_for_society(self, society_id: int) -> List[str]:
        return ["guard-token-1"]

    def delete_stale_device_token(self, device_token: str) -> None:
        self.deleted_tokens.append(device_token)


class _StubGateRepository:
    def __init__(self) -> None:
        self.visit_logs: Dict[int, Dict[str, Any]] = {}
        self.next_id = 101

    def create_walkin_visit_log(self, **kwargs: Any) -> int:
        visit_id = self.next_id
        self.next_id += 1
        self.visit_logs[visit_id] = {
            "visit_log_id": visit_id,
            "society_id": kwargs["society_id"],
            "flat_id": kwargs["flat_id"],
            "entry_guard_user_id": kwargs["entry_guard_user_id"],
            "visitor_full_name": kwargs["visitor_full_name"],
            "visitor_phone_number": kwargs["visitor_phone_number"],
            "visitor_category": kwargs["visitor_category"],
            "company_brand_name": kwargs.get("company_brand_name"),
            "vehicle_registration_number": kwargs.get("vehicle_registration_number"),
            "visitor_photo_url": kwargs.get("visitor_photo_url"),
            "wing_name": "A",
            "flat_number": "602",
            "approval_status": "PENDING",
        }
        return visit_id

    def get_visit_log_by_id(
        self, visit_log_id: int, society_id: Optional[int] = None
    ) -> Optional[Dict[str, Any]]:
        record = self.visit_logs.get(visit_log_id)
        if record and society_id is not None and record["society_id"] != society_id:
            return None
        return record

    def update_visit_approval_status(
        self,
        visit_log_id: int,
        status: str,
        decided_by_resident_user_id: int,
        parcel_otp: Optional[str] = None,
        flat_id: Optional[int] = None,
        society_id: Optional[int] = None,
    ) -> bool:
        record = self.visit_logs.get(visit_log_id)
        if not record:
            return False
        if flat_id is not None and record["flat_id"] != flat_id:
            return False
        if society_id is not None and record["society_id"] != society_id:
            return False
        if record["approval_status"] != "PENDING":
            return False
        record["approval_status"] = status
        record["decided_by_resident_user_id"] = decided_by_resident_user_id
        record["parcel_otp"] = parcel_otp
        return True


def _build_fcm_service(
    token_repo: _StubDeviceTokenRepository,
    captured_envelopes: List[Dict[str, Any]],
    status_code: int = 200,
    response_text: str = "{}",
) -> FcmPushNotificationService:
    def fake_post(url: str, headers=None, json=None, timeout: int = 5):
        captured_envelopes.append({"url": url, "json": json})
        return _FakeResponse(status_code=status_code, text=response_text)

    fcm = FcmPushNotificationService(
        device_token_repository=token_repo,  # type: ignore[arg-type]
        http_post_callable=fake_post,
    )
    fcm._obtain_oauth_access_token = lambda: "fake-oauth-token"  # type: ignore[method-assign]
    fcm._firebase_project_id = "smartnivas-test"
    return fcm


def test_tc_be_01_walkin_sends_data_only_high_priority_fcm_with_photo_and_metadata():
    captured: List[Dict[str, Any]] = []
    token_repo = _StubDeviceTokenRepository(flat_tokens=["res-token-1", "res-token-2"])
    gate_repo = _StubGateRepository()
    fcm_service = _build_fcm_service(token_repo, captured)

    service = GateSecurityOperationsService(
        gate_repository=gate_repo,  # type: ignore[arg-type]
        device_token_repository=token_repo,  # type: ignore[arg-type]
        fcm_notification_service=fcm_service,
    )

    ok, _msg, visit_log = service.register_walkin_visitor(
        society_id=1,
        guard_user_id=10,
        flat_id=602,
        visitor_full_name="Vinayak Darji",
        visitor_phone_number="9925481843",
        visitor_category="GUEST",
        company_brand_name="Acme",
        vehicle_registration_number="GJ01AB1234",
        visitor_photo_url="/uploads/Society_1/visitors/vinayak.jpg",
    )

    assert ok is True
    assert visit_log is not None
    assert len(captured) == 2

    msg = captured[0]["json"]["message"]
    assert "notification" not in msg
    assert msg["android"]["priority"] == "HIGH"
    assert msg["android"]["ttl"] == "60s"
    assert msg["data"]["event_type"] == "WALKIN_APPROVAL_REQUEST"
    assert msg["data"]["android_channel_id"] == "visitor_gate_ring"
    assert msg["data"]["flat_label"] == "A-602"
    assert msg["data"]["visitor_full_name"] == "Vinayak Darji"
    assert msg["data"]["visitor_phone_number"] == "9925481843"
    assert msg["data"]["visitor_category"] == "GUEST"
    assert msg["data"]["visitor_photo_url"] == "/uploads/Society_1/visitors/vinayak.jpg"
    assert msg["data"]["company_brand_name"] == "Acme"
    assert msg["data"]["vehicle_registration_number"] == "GJ01AB1234"


def test_tc_be_02_stale_fcm_token_pruned_on_unregistered_404():
    captured: List[Dict[str, Any]] = []
    token_repo = _StubDeviceTokenRepository(flat_tokens=["stale-token-xyz"])
    fcm_service = _build_fcm_service(
        token_repo,
        captured,
        status_code=404,
        response_text='{"error":{"status":"NOT_FOUND","details":[{"errorCode":"UNREGISTERED"}]}}',
    )

    summary = fcm_service.send_push_to_tokens(
        device_tokens=["stale-token-xyz"],
        notification_title="Visitor at Gate",
        notification_body="Tap to Approve or Deny",
        data_payload={"event_type": "WALKIN_APPROVAL_REQUEST"},
        data_only=True,
        ttl_seconds=60,
    )

    assert summary["requested"] == 1
    assert summary["sent"] == 0
    assert summary["failed"] == 1
    assert summary["pruned"] == 1
    assert token_repo.deleted_tokens == ["stale-token-xyz"]


def test_tc_be_03_and_04_decide_visitor_atomic_and_cross_flat_rejection():
    captured: List[Dict[str, Any]] = []
    token_repo = _StubDeviceTokenRepository(flat_tokens=["res-token-1"])
    gate_repo = _StubGateRepository()
    fcm_service = _build_fcm_service(token_repo, captured)

    service = GateSecurityOperationsService(
        gate_repository=gate_repo,  # type: ignore[arg-type]
        device_token_repository=token_repo,  # type: ignore[arg-type]
        fcm_notification_service=fcm_service,
    )

    _, _, visit_log = service.register_walkin_visitor(
        society_id=1,
        guard_user_id=10,
        flat_id=602,
        visitor_full_name="Vinayak Darji",
        visitor_phone_number="9925481843",
        visitor_category="GUEST",
    )
    visit_id = int(visit_log["visit_log_id"])

    # Invalid decision enum rejected
    ok_invalid, _ = service.decide_visitor_approval(
        visit_log_id=visit_id,
        resident_user_id=201,
        decision="INVALID_ENUM",
        flat_id=602,
        society_id=1,
    )
    assert ok_invalid is False

    # Cross-flat IDOR rejected
    ok_cross_flat, _ = service.decide_visitor_approval(
        visit_log_id=visit_id,
        resident_user_id=999,
        decision="APPROVED",
        flat_id=101,
        society_id=1,
    )
    assert ok_cross_flat is False

    # First valid resident decision succeeds
    ok_first, _ = service.decide_visitor_approval(
        visit_log_id=visit_id,
        resident_user_id=201,
        decision="APPROVED",
        flat_id=602,
        society_id=1,
    )
    assert ok_first is True

    # Second family member attempting to overwrite decision is rejected atomically
    ok_second, _ = service.decide_visitor_approval(
        visit_log_id=visit_id,
        resident_user_id=202,
        decision="DENIED",
        flat_id=602,
        society_id=1,
    )
    assert ok_second is False
    assert gate_repo.visit_logs[visit_id]["approval_status"] == "APPROVED"


def test_non_gate_deep_link_push_notification_envelopes():
    """Verify deep-link event_type payloads for HELPER_CHECKIN, OVERDUE_BILL, and TICKET_STATUS_CHANGE."""
    captured: List[Dict[str, Any]] = []
    fcm_service = _build_fcm_service(_StubDeviceTokenRepository(), captured)

    for event_type, extra in [
        ("HELPER_CHECKIN", {"staff_id": "12"}),
        ("OVERDUE_BILL", {"flat_id": "602"}),
        ("TICKET_STATUS_CHANGE", {"ticket_id": "45"}),
    ]:
        summary = fcm_service.send_push_to_tokens(
            device_tokens=["member-token-1"],
            notification_title="Smart Nivas Update",
            notification_body=f"Event {event_type}",
            data_payload={"event_type": event_type, **extra},
            data_only=False,
        )
        assert summary["sent"] == 1

    assert [c["json"]["message"]["data"]["event_type"] for c in captured] == [
        "HELPER_CHECKIN",
        "OVERDUE_BILL",
        "TICKET_STATUS_CHANGE",
    ]
    assert captured[2]["json"]["message"]["data"]["ticket_id"] == "45"
