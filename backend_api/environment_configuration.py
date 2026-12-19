"""
Environment Configuration Module for Smart Nivas (Niravayak Global)
Provides strongly-typed, centralized application configuration loaded from environment variables.
Follows SOLID principles and SKILL.md strict variable naming rules.
"""

import glob
import os
from dataclasses import dataclass


def _resolve_default_firebase_service_account_path() -> str:
    """
    Resolves the Firebase Admin SDK service account JSON path from environment
    or falls back to a local gitignored credential file inside backend_api/.
    """
    configured_path: str = os.environ.get("FIREBASE_SERVICE_ACCOUNT_PATH", "").strip()
    if configured_path:
        return configured_path

    backend_directory: str = os.path.dirname(os.path.abspath(__file__))
    explicit_default_path: str = os.path.join(
        backend_directory, "firebase-service-account.json"
    )
    if os.path.isfile(explicit_default_path):
        return explicit_default_path

    discovered_adminsdk_files = sorted(
        glob.glob(os.path.join(backend_directory, "*firebase-adminsdk*.json"))
    )
    if discovered_adminsdk_files:
        return discovered_adminsdk_files[0]

    return explicit_default_path


@dataclass(frozen=True)
class ApplicationEnvironmentConfiguration:
    # Flask runtime configuration
    flask_environment: str = os.environ.get("FLASK_ENV", "production")
    flask_secret_key: str = os.environ.get(
        "FLASK_SECRET_KEY", "niravayak-global-smart-nivas-session-secret-key-2026"
    )

    # JWT Authentication configuration
    jwt_secret_signature_key: str = os.environ.get(
        "JWT_SECRET_SIGNATURE_KEY",
        "niravayak-smart-nivas-jwt-token-cryptographic-signing-key-production-2026",
    )
    jwt_token_expiration_seconds: int = int(
        os.environ.get("JWT_TOKEN_EXPIRATION_SECONDS", "86400")
    )

    # MySQL Database connection configuration (Hostinger / Local)
    mysql_database_host: str = os.environ.get("MYSQL_DATABASE_HOST", "srv1328.hstgr.io")
    mysql_database_port: int = int(os.environ.get("MYSQL_DATABASE_PORT", "3306"))
    mysql_database_user: str = os.environ.get("MYSQL_DATABASE_USER", "u721775120_smartnivas")
    mysql_database_password: str = os.environ.get("MYSQL_DATABASE_PASSWORD", "Jnetsb56@")
    mysql_database_name: str = os.environ.get(
        "MYSQL_DATABASE_NAME", "u721775120_smartnivas"
    )
    mysql_connection_pool_size: int = int(
        os.environ.get("MYSQL_CONNECTION_POOL_SIZE", "10")
    )

    # VAPID Web Push Notification configuration
    vapid_public_key: str = os.environ.get(
        "VAPID_PUBLIC_KEY", "niravayak_vapid_public_key_placeholder"
    )
    vapid_private_key: str = os.environ.get(
        "VAPID_PRIVATE_KEY", "niravayak_vapid_private_key_placeholder"
    )
    vapid_claim_email_address: str = os.environ.get(
        "VAPID_CLAIM_EMAIL_ADDRESS", "mailto:contact@niravayak.com"
    )

    # File uploads directory path
    visitor_photo_upload_directory: str = os.environ.get(
        "VISITOR_PHOTO_UPLOAD_DIRECTORY", "uploads/visitors"
    )

    # Firebase Cloud Messaging (HTTP v1) service account credential file path
    firebase_service_account_path: str = _resolve_default_firebase_service_account_path()

    # SMTP Email Delivery configuration (for OTP verification & password reset)
    smtp_enabled: bool = os.environ.get("SMTP_ENABLED", "").lower() == "true"
    smtp_host: str = os.environ.get("SMTP_HOST", "").strip()
    smtp_port: int = int(os.environ.get("SMTP_PORT", "587"))
    smtp_username: str = os.environ.get("SMTP_USERNAME", "").strip()
    smtp_password: str = os.environ.get("SMTP_PASSWORD", "")
    smtp_from_email: str = os.environ.get(
        "SMTP_FROM_EMAIL", "no-reply@smartnivas.local"
    ).strip()
    smtp_use_tls: bool = os.environ.get("SMTP_USE_TLS", "true").lower() == "true"

    # Mobile App Force Update configuration
    mobile_android_min_version: str = os.environ.get("MOBILE_ANDROID_MIN_VERSION", "1.0.0")
    mobile_android_latest_version: str = os.environ.get("MOBILE_ANDROID_LATEST_VERSION", "1.0.0")
    mobile_android_store_url: str = os.environ.get(
        "MOBILE_ANDROID_STORE_URL",
        "https://play.google.com/store/apps/details?id=com.smartnivas.app",
    )
    mobile_ios_min_version: str = os.environ.get("MOBILE_IOS_MIN_VERSION", "1.0.0")
    mobile_ios_latest_version: str = os.environ.get("MOBILE_IOS_LATEST_VERSION", "1.0.0")
    mobile_ios_store_url: str = os.environ.get(
        "MOBILE_IOS_STORE_URL",
        "https://apps.apple.com",
    )
    mobile_force_update_message: str = os.environ.get(
        "MOBILE_FORCE_UPDATE_MESSAGE",
        "A newer version of Smart Nivas is required to continue. Please update the app.",
    )


# Global singleton configuration instance
global_application_configuration = ApplicationEnvironmentConfiguration()
