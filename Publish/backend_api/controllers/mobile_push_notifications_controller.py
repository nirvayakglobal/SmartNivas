"""
Mobile Push Notifications HTTP Controller for Smart Nivas
Exposes JWT-protected endpoints for registering and unregistering device FCM tokens:
- POST /api/notifications/register-token
- POST /api/notifications/unregister-token
"""

from typing import Any, Dict, Optional
from flask import Blueprint, jsonify, request, g as flask_global_context

from backend_api.middlewares.jwt_authentication_middleware import (
    AuthenticatedUserContext,
    require_jwt_authentication,
)
from backend_api.repositories.device_fcm_token_repository import (
    DeviceFcmTokenRepository,
)


def create_mobile_push_notifications_blueprint(
    device_token_repository: Optional[DeviceFcmTokenRepository] = None,
) -> Blueprint:
    """
    Creates Flask Blueprint for device FCM push token lifecycle routes.
    """
    notifications_blueprint: Blueprint = Blueprint("mobile_push_notifications", __name__)
    token_repository: DeviceFcmTokenRepository = (
        device_token_repository or DeviceFcmTokenRepository()
    )

    @notifications_blueprint.route("/register-token", methods=["POST"])
    @require_jwt_authentication
    def handle_register_device_token():
        authenticated_user: AuthenticatedUserContext = (
            flask_global_context.authenticated_user_context
        )
        request_payload: Dict[str, Any] = request.get_json(silent=True) or {}

        raw_device_token = request_payload.get("device_token")
        raw_platform = request_payload.get("platform", "ANDROID")

        if not raw_device_token or not str(raw_device_token).strip():
            return (
                jsonify(
                    {
                        "success": False,
                        "message": "device_token is required.",
                    }
                ),
                400,
            )

        clean_device_token: str = str(raw_device_token).strip()
        if len(clean_device_token) > 512:
            return (
                jsonify(
                    {
                        "success": False,
                        "message": "device_token exceeds maximum allowed length.",
                    }
                ),
                400,
            )

        clean_platform: str = str(raw_platform).upper().strip()
        if clean_platform not in {"ANDROID", "IOS", "WEB"}:
            clean_platform = "ANDROID"

        token_repository.upsert_device_token(
            user_id=authenticated_user.user_id,
            society_id=authenticated_user.society_id,
            flat_id=authenticated_user.flat_id,
            user_role=authenticated_user.user_role,
            device_token=clean_device_token,
            platform=clean_platform,
        )

        return (
            jsonify(
                {
                    "success": True,
                    "message": "Device push token registered successfully.",
                }
            ),
            200,
        )

    @notifications_blueprint.route("/unregister-token", methods=["POST"])
    @require_jwt_authentication
    def handle_unregister_device_token():
        authenticated_user: AuthenticatedUserContext = (
            flask_global_context.authenticated_user_context
        )
        request_payload: Dict[str, Any] = request.get_json(silent=True) or {}
        raw_device_token = request_payload.get("device_token")

        if not raw_device_token or not str(raw_device_token).strip():
            return (
                jsonify(
                    {
                        "success": False,
                        "message": "device_token is required.",
                    }
                ),
                400,
            )

        token_repository.deactivate_device_token(
            device_token=str(raw_device_token).strip(),
            user_id=authenticated_user.user_id,
        )

        return (
            jsonify(
                {
                    "success": True,
                    "message": "Device push token unregistered successfully.",
                }
            ),
            200,
        )

    return notifications_blueprint
