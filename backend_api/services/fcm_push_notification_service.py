"""
Firebase Cloud Messaging (FCM HTTP v1) Push Notification Service for Smart Nivas
Uses official google-auth Service Account OAuth2 credentials and FCM HTTP v1 API
without requiring external C/gRPC runtime dependencies.
"""

import json
import logging
import os
from typing import Any, Callable, Dict, List, Optional
import requests
from google.auth.transport.requests import Request as GoogleAuthTransportRequest
from google.oauth2 import service_account

from backend_api.environment_configuration import (
    ApplicationEnvironmentConfiguration,
    global_application_configuration,
)
from backend_api.repositories.device_fcm_token_repository import (
    DeviceFcmTokenRepository,
)

FCM_MESSAGING_SCOPE: str = "https://www.googleapis.com/auth/firebase.messaging"
DEFAULT_ANDROID_NOTIFICATION_CHANNEL_ID: str = "visitor_alerts"

logger = logging.getLogger(__name__)


class FcmPushNotificationService:
    """
    Sends high-priority push notifications directly via Firebase Cloud Messaging HTTP v1 API.
    Gracefully becomes a safe no-op if service account credentials are not configured.
    """

    def __init__(
        self,
        application_configuration: ApplicationEnvironmentConfiguration = global_application_configuration,
        device_token_repository: Optional[DeviceFcmTokenRepository] = None,
        http_post_callable: Optional[Callable[..., requests.Response]] = None,
    ) -> None:
        self._application_configuration: ApplicationEnvironmentConfiguration = (
            application_configuration
        )
        self._device_token_repository: DeviceFcmTokenRepository = (
            device_token_repository or DeviceFcmTokenRepository()
        )
        self._http_post_callable: Callable[..., requests.Response] = (
            http_post_callable or requests.post
        )
        self._service_account_credentials: Optional[service_account.Credentials] = None
        self._firebase_project_id: Optional[str] = None
        self._credentials_load_attempted: bool = False

    def _ensure_credentials_loaded(self) -> bool:
        """
        Lazily loads the Firebase service account JSON and extracts project_id.
        """
        if (
            self._service_account_credentials is not None
            and self._firebase_project_id is not None
        ):
            return True

        if self._credentials_load_attempted:
            return False

        self._credentials_load_attempted = True
        service_account_path: str = (
            self._application_configuration.firebase_service_account_path
        )
        if not service_account_path or not os.path.isfile(service_account_path):
            logger.warning(
                "FCM service account credential file not found at '%s'. Push notifications disabled.",
                service_account_path,
            )
            return False

        try:
            with open(
                service_account_path, "r", encoding="utf-8"
            ) as credential_file_handle:
                service_account_info: Dict[str, Any] = json.load(credential_file_handle)

            project_id: Optional[str] = service_account_info.get("project_id")
            if not project_id:
                logger.warning(
                    "FCM service account JSON is missing 'project_id'. Push notifications disabled."
                )
                return False

            self._service_account_credentials = (
                service_account.Credentials.from_service_account_info(
                    service_account_info,
                    scopes=[FCM_MESSAGING_SCOPE],
                )
            )
            self._firebase_project_id = str(project_id)
            return True
        except Exception as credential_error:
            logger.exception(
                "Failed to load FCM service account credentials: %s",
                credential_error,
            )
            return False

    def _obtain_oauth_access_token(self) -> Optional[str]:
        """
        Refreshes and returns a valid OAuth2 Bearer token for FCM HTTP v1.
        """
        if not self._ensure_credentials_loaded():
            return None

        assert self._service_account_credentials is not None
        if (
            not self._service_account_credentials.valid
            or self._service_account_credentials.expired
        ):
            self._service_account_credentials.refresh(GoogleAuthTransportRequest())

        return self._service_account_credentials.token

    def send_push_to_tokens(
        self,
        device_tokens: List[str],
        notification_title: str,
        notification_body: str,
        data_payload: Optional[Dict[str, Any]] = None,
        android_channel_id: str = DEFAULT_ANDROID_NOTIFICATION_CHANNEL_ID,
        data_only: bool = False,
        ttl_seconds: Optional[int] = None,
    ) -> Dict[str, int]:
        """
        Dispatches a high-priority FCM notification to each device token.
        When data_only=True, omits the top-level 'notification' block so Android wakes
        the app's background handler (even when killed) to render rich/full-screen UI.
        Automatically prunes permanently unregistered tokens from MySQL.
        """
        delivery_summary: Dict[str, int] = {
            "requested": len(device_tokens),
            "sent": 0,
            "failed": 0,
            "pruned": 0,
        }
        if not device_tokens:
            return delivery_summary

        oauth_access_token: Optional[str] = self._obtain_oauth_access_token()
        if not oauth_access_token or not self._firebase_project_id:
            delivery_summary["failed"] = len(device_tokens)
            return delivery_summary

        fcm_endpoint_url: str = (
            f"https://fcm.googleapis.com/v1/projects/{self._firebase_project_id}/messages:send"
        )
        request_headers: Dict[str, str] = {
            "Authorization": f"Bearer {oauth_access_token}",
            "Content-Type": "application/json; charset=UTF-8",
        }
        stringified_data: Dict[str, str] = {
            str(payload_key): str(payload_value)
            for payload_key, payload_value in (data_payload or {}).items()
            if payload_value is not None
        }
        if data_only:
            stringified_data.setdefault("notification_title", notification_title)
            stringified_data.setdefault("notification_body", notification_body)
            stringified_data.setdefault("android_channel_id", android_channel_id)

        unique_tokens: List[str] = list(dict.fromkeys(device_tokens))
        delivery_summary["requested"] = len(unique_tokens)

        for target_device_token in unique_tokens:
            android_config: Dict[str, Any] = {
                "priority": "HIGH",
            }
            if ttl_seconds is not None and ttl_seconds > 0:
                android_config["ttl"] = f"{int(ttl_seconds)}s"

            message_body: Dict[str, Any] = {
                "token": target_device_token,
                "data": stringified_data,
                "android": android_config,
            }
            if not data_only:
                android_config["notification"] = {
                    "channel_id": android_channel_id,
                    "sound": "default",
                }
                message_body["notification"] = {
                    "title": notification_title,
                    "body": notification_body,
                }
                message_body["apns"] = {
                    "headers": {"apns-priority": "10"},
                    "payload": {
                        "aps": {
                            "sound": "default",
                            "alert": {
                                "title": notification_title,
                                "body": notification_body,
                            },
                        }
                    },
                }
            else:
                message_body["apns"] = {
                    "headers": {"apns-priority": "10"},
                    "payload": {
                        "aps": {
                            "content-available": 1,
                            "sound": "default",
                            "alert": {
                                "title": notification_title,
                                "body": notification_body,
                            },
                        }
                    },
                }

            message_envelope: Dict[str, Any] = {"message": message_body}

            try:
                fcm_http_response: requests.Response = self._http_post_callable(
                    fcm_endpoint_url,
                    headers=request_headers,
                    json=message_envelope,
                    timeout=5,
                )
                if 200 <= fcm_http_response.status_code < 300:
                    delivery_summary["sent"] += 1
                    continue

                delivery_summary["failed"] += 1
                response_text_upper: str = (fcm_http_response.text or "").upper()
                if (
                    fcm_http_response.status_code in {400, 404}
                    and (
                        "UNREGISTERED" in response_text_upper
                        or "NOT_FOUND" in response_text_upper
                        or "INVALID_ARGUMENT" in response_text_upper
                    )
                ):
                    self._device_token_repository.delete_stale_device_token(
                        target_device_token
                    )
                    delivery_summary["pruned"] += 1
                else:
                    logger.warning(
                        "FCM send failed with status %s: %s",
                        fcm_http_response.status_code,
                        fcm_http_response.text,
                    )
            except Exception as dispatch_error:
                delivery_summary["failed"] += 1
                logger.warning(
                    "FCM dispatch error for token '%s...': %s",
                    target_device_token[:12],
                    dispatch_error,
                )

        return delivery_summary
