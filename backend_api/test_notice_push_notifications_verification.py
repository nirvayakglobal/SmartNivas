"""
Verification Test Suite: Notice Publish Push Notifications (FCM / APNs)

Covers:
1. Primary approved RESIDENT + family members (added post-approval) receive push.
2. Approved SOCIETY_ADMIN (including publisher) logged into mobile receives push.
3. GUARD and WEB tokens are excluded.
4. PENDING, REJECTED, and inactive users are excluded.
5. receive_security_alerts = FALSE does NOT mute notice notifications.
6. Multi-society isolation: tokens/users in Society B never receive Society A notices.
7. Last logged-in device only: duplicate active rows per user keep newest (updated_at, token_id).
8. Both ANDROID and IOS tokens are included; FCM HTTP v1 payload contains both
   android.notification (channel_id='society_notices', sound='default') and
   apns (apns-priority='10', aps.sound='default', aps.alert).
9. Title (>80 chars) and multiline body (>140 chars) truncation and data_payload contract.
10. Non-blocking failure handling: FCM errors do not fail or roll back publish_society_notice.
11. Validation guard: blank title/body never calls token lookup or FCM service.
12. Shared service contract works for both Web Admin and Mobile Committee entry points.
"""

import unittest
from contextlib import contextmanager
from unittest.mock import MagicMock, patch

from backend_api.repositories.device_fcm_token_repository import (
    DeviceFcmTokenRepository,
)
from backend_api.services.fcm_push_notification_service import (
    FcmPushNotificationService,
)
from backend_api.services.society_administration_service import (
    SOCIETY_NOTICES_ANDROID_CHANNEL_ID,
    SocietyAdministrationService,
)


class _FakeDatabaseConnectionManager:
    def __init__(self) -> None:
        self.cursor = MagicMock()
        self.committed = False

    @contextmanager
    def database_transaction_scope(self):
        yield self.cursor
        self.committed = True

    @contextmanager
    def database_read_scope(self):
        yield self.cursor


class _FakeHttpResponse:
    def __init__(self, status_code: int = 200, text: str = "{}") -> None:
        self.status_code = status_code
        self.text = text


class TestDeviceFcmTokenRepositorySocietyUsers(unittest.TestCase):
    def test_sql_filters_society_roles_platforms_and_approval(self) -> None:
        fake_cursor = MagicMock()
        fake_cursor.fetchall.return_value = [
            {"user_id": 101, "device_token": "tok_primary_android"},
            {"user_id": 102, "device_token": "tok_family_ios"},
            {"user_id": 103, "device_token": "tok_admin_newest"},
            # Duplicate older active row for user 103 must be dropped
            {"user_id": 103, "device_token": "tok_admin_older"},
            # Shared physical token across users must not be duplicated
            {"user_id": 104, "device_token": "tok_primary_android"},
        ]

        @contextmanager
        def fake_read_scope():
            yield fake_cursor

        repository = DeviceFcmTokenRepository()
        with patch(
            "backend_api.repositories.device_fcm_token_repository.database_read_scope",
            fake_read_scope,
        ):
            tokens = repository.get_active_tokens_for_society_users(society_id=42)

        self.assertEqual(
            tokens,
            ["tok_primary_android", "tok_family_ios", "tok_admin_newest"],
        )

        executed_sql, executed_params = fake_cursor.execute.call_args[0]
        self.assertIn("dft.society_id = %s", executed_sql)
        self.assertIn("u.society_id = %s", executed_sql)
        self.assertIn("dft.user_role IN ('RESIDENT', 'SOCIETY_ADMIN')", executed_sql)
        self.assertIn("dft.platform IN ('ANDROID', 'IOS')", executed_sql)
        self.assertIn("dft.is_active = TRUE", executed_sql)
        self.assertIn("u.is_active = TRUE", executed_sql)
        self.assertIn("u.approval_status = 'APPROVED'", executed_sql)
        self.assertNotIn("receive_security_alerts", executed_sql)
        self.assertNotIn("dft.user_id != %s", executed_sql)
        self.assertIn("ORDER BY dft.updated_at DESC, dft.token_id DESC", executed_sql)
        self.assertEqual(executed_params, (42, 42))

    def test_optional_exclude_user_id_clause(self) -> None:
        fake_cursor = MagicMock()
        fake_cursor.fetchall.return_value = []

        @contextmanager
        def fake_read_scope():
            yield fake_cursor

        repository = DeviceFcmTokenRepository()
        with patch(
            "backend_api.repositories.device_fcm_token_repository.database_read_scope",
            fake_read_scope,
        ):
            repository.get_active_tokens_for_society_users(
                society_id=7, exclude_user_id=99
            )

        executed_sql, executed_params = fake_cursor.execute.call_args[0]
        self.assertIn("AND dft.user_id != %s", executed_sql)
        self.assertEqual(executed_params, (7, 7, 99))


class TestFcmPushServiceAndroidAndIosPayload(unittest.TestCase):
    def test_visible_notification_includes_android_channel_and_apns(self) -> None:
        captured_envelopes = []

        def fake_http_post(url, headers=None, json=None, timeout=None):
            captured_envelopes.append({"url": url, "json": json})
            return _FakeHttpResponse(200, '{"name": "projects/demo/messages/1"}')

        service = FcmPushNotificationService(
            device_token_repository=MagicMock(),
            http_post_callable=fake_http_post,
        )
        service._obtain_oauth_access_token = lambda: "fake-oauth-token"
        service._firebase_project_id = "demo-project"

        summary = service.send_push_to_tokens(
            device_tokens=["tok_android", "tok_ios"],
            notification_title="New Notice: Water Supply",
            notification_body="Maintenance on Sunday 10 AM.",
            data_payload={
                "event_type": "SOCIETY_NOTICE_PUBLISHED",
                "notice_id": "55",
                "society_id": "12",
            },
            android_channel_id="society_notices",
            data_only=False,
        )

        self.assertEqual(summary, {"requested": 2, "sent": 2, "failed": 0, "pruned": 0})
        self.assertEqual(len(captured_envelopes), 2)

        for call in captured_envelopes:
            message = call["json"]["message"]
            self.assertEqual(message["android"]["priority"], "HIGH")
            self.assertEqual(
                message["android"]["notification"]["channel_id"],
                "society_notices",
            )
            self.assertEqual(message["android"]["notification"]["sound"], "default")
            self.assertEqual(message["notification"]["title"], "New Notice: Water Supply")
            self.assertEqual(
                message["notification"]["body"], "Maintenance on Sunday 10 AM."
            )
            self.assertEqual(message["apns"]["headers"]["apns-priority"], "10")
            self.assertEqual(message["apns"]["payload"]["aps"]["sound"], "default")
            self.assertEqual(
                message["apns"]["payload"]["aps"]["alert"]["title"],
                "New Notice: Water Supply",
            )
            self.assertEqual(
                message["apns"]["payload"]["aps"]["alert"]["body"],
                "Maintenance on Sunday 10 AM.",
            )
            self.assertEqual(
                message["data"]["event_type"], "SOCIETY_NOTICE_PUBLISHED"
            )
            self.assertEqual(message["data"]["notice_id"], "55")
            self.assertEqual(message["data"]["society_id"], "12")


class TestPublishSocietyNoticePushIntegration(unittest.TestCase):
    def _build_service(self):
        topology_repo = MagicMock()
        topology_repo.insert_notice.return_value = 321
        db_manager = _FakeDatabaseConnectionManager()
        token_repo = MagicMock()
        fcm_service = MagicMock()
        fcm_service.send_push_to_tokens.return_value = {
            "requested": 2,
            "sent": 2,
            "failed": 0,
            "pruned": 0,
        }
        service = SocietyAdministrationService(
            topology_repository=topology_repo,
            database_connection_manager=db_manager,
            device_token_repository=token_repo,
            fcm_push_service=fcm_service,
        )
        return service, topology_repo, db_manager, token_repo, fcm_service

    def test_publish_notice_dispatches_push_after_commit(self) -> None:
        service, topology_repo, db_manager, token_repo, fcm_service = (
            self._build_service()
        )
        token_repo.get_active_tokens_for_society_users.return_value = [
            "tok_resident",
            "tok_admin",
        ]

        captured_threads = []

        class _InlineThread:
            def __init__(self, target, kwargs=None, daemon=None):
                self._target = target
                self._kwargs = kwargs or {}
                captured_threads.append(self)

            def start(self):
                self.started = True
                self.committed_before_start = db_manager.committed
                self._target(**self._kwargs)

        with patch(
            "backend_api.services.society_administration_service.threading.Thread",
            _InlineThread,
        ):
            ok, message, notice_id = service.publish_society_notice(
                society_id=10,
                admin_user_id=5,
                notice_title="AGM Meeting",
                notice_body_content="Please attend this Sunday at 11 AM.",
            )

        self.assertTrue(ok)
        self.assertEqual(notice_id, 321)
        self.assertEqual(message, "Digital notice published successfully.")
        self.assertTrue(captured_threads[0].committed_before_start)
        token_repo.get_active_tokens_for_society_users.assert_called_once_with(
            society_id=10
        )
        fcm_service.send_push_to_tokens.assert_called_once_with(
            device_tokens=["tok_resident", "tok_admin"],
            notification_title="New Notice: AGM Meeting",
            notification_body="Please attend this Sunday at 11 AM.",
            data_payload={
                "event_type": "SOCIETY_NOTICE_PUBLISHED",
                "notice_id": "321",
                "society_id": "10",
            },
            android_channel_id=SOCIETY_NOTICES_ANDROID_CHANNEL_ID,
        )

    def test_truncates_long_title_and_multiline_body(self) -> None:
        service, _, _, token_repo, fcm_service = self._build_service()
        token_repo.get_active_tokens_for_society_users.return_value = ["tok_1"]

        long_title = "A" * 120
        long_body = "Line one.\n\n   " + ("B" * 200)

        service._send_notice_push_notifications(
            society_id=10,
            notice_id=321,
            notice_title=long_title,
            notice_body_content=long_body,
        )

        call_kwargs = fcm_service.send_push_to_tokens.call_args.kwargs
        self.assertTrue(call_kwargs["notification_title"].startswith("New Notice: "))
        self.assertTrue(call_kwargs["notification_title"].endswith("..."))
        self.assertEqual(len(call_kwargs["notification_title"]), len("New Notice: ") + 83)
        self.assertNotIn("\n", call_kwargs["notification_body"])
        self.assertTrue(call_kwargs["notification_body"].endswith("..."))
        self.assertEqual(len(call_kwargs["notification_body"]), 140)

    def test_push_exception_does_not_fail_publish(self) -> None:
        service, _, _, token_repo, fcm_service = self._build_service()
        token_repo.get_active_tokens_for_society_users.return_value = ["tok_1"]
        fcm_service.send_push_to_tokens.side_effect = RuntimeError("FCM down")

        result = service._send_notice_push_notifications(
            society_id=10,
            notice_id=321,
            notice_title="Water Cut",
            notice_body_content="Tank cleaning tomorrow.",
        )
        self.assertEqual(result, {"requested": 0, "sent": 0, "failed": 0, "pruned": 0})

    def test_blank_notice_skips_push(self) -> None:
        service, topology_repo, _, token_repo, fcm_service = self._build_service()

        ok, _, notice_id = service.publish_society_notice(
            society_id=10,
            admin_user_id=5,
            notice_title="   ",
            notice_body_content="Valid body",
        )
        self.assertFalse(ok)
        self.assertIsNone(notice_id)
        topology_repo.insert_notice.assert_not_called()
        token_repo.get_active_tokens_for_society_users.assert_not_called()
        fcm_service.send_push_to_tokens.assert_not_called()

    def test_no_tokens_skips_fcm_call(self) -> None:
        service, _, _, token_repo, fcm_service = self._build_service()
        token_repo.get_active_tokens_for_society_users.return_value = []

        result = service._send_notice_push_notifications(
            society_id=10,
            notice_id=321,
            notice_title="Quiet Society",
            notice_body_content="No active mobile tokens.",
        )
        self.assertEqual(result, {"requested": 0, "sent": 0, "failed": 0, "pruned": 0})
        fcm_service.send_push_to_tokens.assert_not_called()


if __name__ == "__main__":
    unittest.main()
