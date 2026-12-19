"""
Application Factory for Smart Nivas (Niravayak Global)
Initializes Flask application, registers blueprints, configures CORS,
error handling, and serves compiled static bundles for:
  - web_application: /central and /admin
  - mobile_application: /guard and /member
"""

import os
import mimetypes
from typing import Optional
from flask import Flask, jsonify, send_from_directory, request, make_response

# Ensure Windows registry doesn't misidentify JavaScript as text/plain
mimetypes.add_type("application/javascript", ".js")
mimetypes.add_type("application/javascript", ".mjs")
mimetypes.add_type("text/css", ".css")
mimetypes.add_type("application/json", ".json")

from backend_api.environment_configuration import (
    global_application_configuration,
    ApplicationEnvironmentConfiguration,
)
from backend_api.services.file_storage_service import resolve_uploads_root_directory
from backend_api.controllers.authentication_controller import (
    create_authentication_blueprint,
)
from backend_api.controllers.niravayak_central_crm_controller import (
    create_niravayak_central_crm_blueprint,
)
from backend_api.controllers.society_admin_portal_controller import (
    create_society_admin_portal_blueprint,
)
from backend_api.controllers.society_billing_controller import (
    create_society_billing_blueprint,
)
from backend_api.controllers.society_accounts_payable_controller import (
    create_society_accounts_payable_blueprint,
)
from backend_api.controllers.society_helpdesk_controller import (
    create_society_helpdesk_blueprint,
)
from backend_api.controllers.society_daily_staff_controller import (
    create_society_daily_staff_blueprint,
)
from backend_api.controllers.swagger_docs_controller import (
    create_swagger_docs_blueprint,
)
from backend_api.controllers.security_guard_gate_controller import (
    create_security_guard_gate_blueprint,
)
from backend_api.controllers.resident_member_app_controller import (
    create_resident_member_blueprint,
)
from backend_api.controllers.mobile_push_notifications_controller import (
    create_mobile_push_notifications_blueprint,
)
from backend_api.controllers.society_committee_rbac_controller import (
    create_society_committee_rbac_blueprint,
)
from backend_api.controllers.society_advertisement_controller import (
    create_society_advertisement_blueprint,
)


def create_smart_nivas_flask_application(
    application_configuration: ApplicationEnvironmentConfiguration = global_application_configuration,
) -> Flask:
    """
    Creates and configures the Flask application instance.
    Follows factory pattern for clean isolation and testing.
    """
    flask_application: Flask = Flask(__name__)
    flask_application.config["SECRET_KEY"] = application_configuration.flask_secret_key

    def _get_allowed_cors_origin() -> Optional[str]:
        origin = request.headers.get("Origin")
        if not origin:
            return None
        if (
            origin.startswith("http://localhost:")
            or origin.startswith("http://127.0.0.1:")
            or origin == "https://smartnivas.nirvayakglobal.com"
        ):
            return origin
        return None

    @flask_application.before_request
    def handle_cors_preflight():
        if request.method == "OPTIONS":
            allowed_origin = _get_allowed_cors_origin()
            resp = make_response("", 204)
            if allowed_origin:
                resp.headers["Access-Control-Allow-Origin"] = allowed_origin
                resp.headers["Access-Control-Allow-Methods"] = "GET, POST, PUT, PATCH, DELETE, OPTIONS"
                resp.headers["Access-Control-Allow-Headers"] = "Content-Type, Authorization"
                resp.headers["Access-Control-Allow-Credentials"] = "true"
            return resp
        return None

    @flask_application.after_request
    def apply_cors_headers(response):
        allowed_origin = _get_allowed_cors_origin()
        if allowed_origin:
            response.headers["Access-Control-Allow-Origin"] = allowed_origin
            response.headers["Access-Control-Allow-Methods"] = "GET, POST, PUT, PATCH, DELETE, OPTIONS"
            response.headers["Access-Control-Allow-Headers"] = "Content-Type, Authorization"
            response.headers["Access-Control-Allow-Credentials"] = "true"
        return response

    # Calculate absolute base directory of the project
    base_project_directory: str = os.path.abspath(
        os.path.join(os.path.dirname(__file__), "..")
    )
    web_application_distribution_directory: str = os.path.join(
        base_project_directory, "web_application", "dist"
    )
    mobile_application_distribution_directory: str = os.path.join(
        base_project_directory, "mobile_application", "dist"
    )

    # Register API Blueprints
    authentication_blueprint = create_authentication_blueprint()
    flask_application.register_blueprint(
        authentication_blueprint,
        url_prefix="/api/auth",
    )

    central_crm_blueprint = create_niravayak_central_crm_blueprint()
    flask_application.register_blueprint(
        central_crm_blueprint,
        url_prefix="/api/central",
    )

    society_admin_blueprint = create_society_admin_portal_blueprint()
    flask_application.register_blueprint(
        society_admin_blueprint,
        url_prefix="/api/admin",
    )

    society_billing_blueprint = create_society_billing_blueprint()
    flask_application.register_blueprint(
        society_billing_blueprint,
        url_prefix="/api/admin/billing",
    )

    society_accounts_payable_blueprint = create_society_accounts_payable_blueprint()
    flask_application.register_blueprint(
        society_accounts_payable_blueprint,
        url_prefix="/api/admin/accounts-payable",
    )

    society_helpdesk_blueprint = create_society_helpdesk_blueprint()
    flask_application.register_blueprint(
        society_helpdesk_blueprint,
        url_prefix="/api/admin/helpdesk",
    )

    society_daily_staff_blueprint = create_society_daily_staff_blueprint()
    flask_application.register_blueprint(
        society_daily_staff_blueprint,
        url_prefix="/api/admin/staff",
    )

    society_committee_rbac_blueprint = create_society_committee_rbac_blueprint()
    flask_application.register_blueprint(
        society_committee_rbac_blueprint,
        url_prefix="/api/admin/committee",
    )

    society_advertisement_blueprint = create_society_advertisement_blueprint()
    flask_application.register_blueprint(
        society_advertisement_blueprint,
        url_prefix="/api/admin/ads",
    )

    swagger_docs_blueprint = create_swagger_docs_blueprint()
    flask_application.register_blueprint(
        swagger_docs_blueprint,
        url_prefix="/api",
    )

    security_guard_gate_blueprint = create_security_guard_gate_blueprint()
    flask_application.register_blueprint(
        security_guard_gate_blueprint,
        url_prefix="/api/guard",
    )

    resident_member_blueprint = create_resident_member_blueprint()
    flask_application.register_blueprint(
        resident_member_blueprint,
        url_prefix="/api/member",
    )

    mobile_push_notifications_blueprint = create_mobile_push_notifications_blueprint()
    flask_application.register_blueprint(
        mobile_push_notifications_blueprint,
        url_prefix="/api/notifications",
    )

    # Global Health Check & API Metadata Endpoint
    @flask_application.route("/api/health", methods=["GET"])
    def handle_api_health_check():
        return (
            jsonify(
                {
                    "success": True,
                    "platform": "Smart Nivas",
                    "operator": "Niravayak Global",
                    "status": "OPERATIONAL",
                    "version": "1.0.0",
                }
            ),
            200,
        )

    def _parse_semver_tuple(raw_version: str) -> tuple:
        cleaned = str(raw_version or "0.0.0").strip().lstrip("vV")
        parts = []
        for segment in cleaned.split(".")[:3]:
            digits = "".join(ch for ch in segment if ch.isdigit())
            parts.append(int(digits) if digits else 0)
        while len(parts) < 3:
            parts.append(0)
        return tuple(parts)

    @flask_application.route("/api/mobile/app-version", methods=["GET"])
    def handle_mobile_app_version_policy():
        platform_param = str(request.args.get("platform", "android")).strip().lower()
        current_version = str(request.args.get("current_version", "")).strip()

        if platform_param == "ios":
            min_version = application_configuration.mobile_ios_min_version
            latest_version = application_configuration.mobile_ios_latest_version
            store_url = application_configuration.mobile_ios_store_url
        else:
            platform_param = "android"
            min_version = application_configuration.mobile_android_min_version
            latest_version = application_configuration.mobile_android_latest_version
            store_url = application_configuration.mobile_android_store_url

        force_update_required = False
        update_available = False
        if current_version:
            current_tuple = _parse_semver_tuple(current_version)
            force_update_required = current_tuple < _parse_semver_tuple(min_version)
            update_available = current_tuple < _parse_semver_tuple(latest_version)

        if force_update_required:
            resolved_message = application_configuration.mobile_force_update_message
        elif update_available:
            resolved_message = os.environ.get(
                "MOBILE_OPTIONAL_UPDATE_MESSAGE",
                "A newer version of Smart Nivas is available. You can update now or tap Later to continue.",
            )
        else:
            resolved_message = application_configuration.mobile_force_update_message

        return (
            jsonify(
                {
                    "success": True,
                    "data": {
                        "platform": platform_param,
                        "current_version": current_version or None,
                        "min_version": min_version,
                        "latest_version": latest_version,
                        "store_url": store_url,
                        "force_update_required": force_update_required,
                        "update_available": update_available,
                        "message": resolved_message,
                    },
                }
            ),
            200,
        )

    # Static file serving and SPA fallback for Desktop Web Application
    # Routes: /CRM, /CRM/*, /Society, /Society/*, and legacy /central, /admin
    @flask_application.route("/CRM", defaults={"subpath": ""})
    @flask_application.route("/CRM/", defaults={"subpath": ""})
    @flask_application.route("/CRM/<path:subpath>")
    @flask_application.route("/crm", defaults={"subpath": ""})
    @flask_application.route("/crm/", defaults={"subpath": ""})
    @flask_application.route("/crm/<path:subpath>")
    @flask_application.route("/Society", defaults={"subpath": ""})
    @flask_application.route("/Society/", defaults={"subpath": ""})
    @flask_application.route("/Society/<path:subpath>")
    @flask_application.route("/society", defaults={"subpath": ""})
    @flask_application.route("/society/", defaults={"subpath": ""})
    @flask_application.route("/society/<path:subpath>")
    @flask_application.route("/central", defaults={"subpath": ""})
    @flask_application.route("/central/", defaults={"subpath": ""})
    @flask_application.route("/central/<path:subpath>")
    @flask_application.route("/admin", defaults={"subpath": ""})
    @flask_application.route("/admin/", defaults={"subpath": ""})
    @flask_application.route("/admin/<path:subpath>")
    def serve_desktop_web_application(subpath: str):
        if os.path.exists(web_application_distribution_directory):
            requested_file_path: str = os.path.join(
                web_application_distribution_directory, subpath
            )
            if subpath and os.path.isfile(requested_file_path):
                return send_from_directory(
                    web_application_distribution_directory, subpath
                )
            return send_from_directory(
                web_application_distribution_directory, "index.html"
            )
        return (
            jsonify(
                {
                    "message": "Desktop Web Application bundle is being compiled or not yet built.",
                    "portal_target": request.path,
                }
            ),
            200,
        )

    # Static file serving and SPA fallback for Dedicated Mobile Application
    # Routes: /guard, /guard/*, /member, /member/*
    @flask_application.route("/guard", defaults={"subpath": ""})
    @flask_application.route("/guard/", defaults={"subpath": ""})
    @flask_application.route("/guard/<path:subpath>")
    @flask_application.route("/member", defaults={"subpath": ""})
    @flask_application.route("/member/", defaults={"subpath": ""})
    @flask_application.route("/member/<path:subpath>")
    def serve_dedicated_mobile_application(subpath: str):
        if os.path.exists(mobile_application_distribution_directory):
            requested_file_path: str = os.path.join(
                mobile_application_distribution_directory, subpath
            )
            if subpath and os.path.isfile(requested_file_path):
                return send_from_directory(
                    mobile_application_distribution_directory, subpath
                )
            return send_from_directory(
                mobile_application_distribution_directory, "index.html"
            )
        return (
            jsonify(
                {
                    "message": "Dedicated Mobile Application bundle is being compiled or not yet built.",
                    "mobile_target": request.path,
                }
            ),
            200,
        )

    # Static assets serving for Vite compiled bundles (/assets/*)
    @flask_application.route("/assets/<path:asset_filename>")
    def serve_compiled_static_assets(asset_filename: str):
        web_assets_directory: str = os.path.join(
            web_application_distribution_directory, "assets"
        )
        if os.path.exists(web_assets_directory):
            candidate_file_path: str = os.path.join(
                web_assets_directory, asset_filename
            )
            if os.path.isfile(candidate_file_path):
                return send_from_directory(web_assets_directory, asset_filename)

        mobile_assets_directory: str = os.path.join(
            mobile_application_distribution_directory, "assets"
        )
        if os.path.exists(mobile_assets_directory):
            candidate_file_path = os.path.join(
                mobile_assets_directory, asset_filename
            )
            if os.path.isfile(candidate_file_path):
                return send_from_directory(mobile_assets_directory, asset_filename)

        return jsonify({"error": f"Asset '{asset_filename}' not found."}), 404

    # Uploaded society documents & images (/uploads/Society_<id>/<category>/<filename>)
    @flask_application.route("/uploads/<path:upload_subpath>")
    def serve_uploaded_society_file(upload_subpath: str):
        uploads_root: str = resolve_uploads_root_directory()
        return send_from_directory(uploads_root, upload_subpath)

    # PWA Manifests and Service Worker routes
    @flask_application.route("/manifest-security-guard.json")
    def serve_security_guard_manifest():
        pwa_public_directory: str = os.path.join(
            base_project_directory, "mobile_application", "public"
        )
        if os.path.exists(pwa_public_directory):
            return send_from_directory(
                pwa_public_directory, "manifest-security-guard.json"
            )
        return jsonify({"error": "manifest-security-guard.json not found"}), 404

    @flask_application.route("/manifest-resident-member.json")
    def serve_resident_member_manifest():
        pwa_public_directory: str = os.path.join(
            base_project_directory, "mobile_application", "public"
        )
        if os.path.exists(pwa_public_directory):
            return send_from_directory(
                pwa_public_directory, "manifest-resident-member.json"
            )
        return jsonify({"error": "manifest-resident-member.json not found"}), 404

    # Global 404 handler for API routes and root static files
    @flask_application.errorhandler(404)
    def handle_not_found_error(error_event):
        if request.path.startswith("/api/"):
            return (
                jsonify(
                    {
                        "success": False,
                        "error_code": "RESOURCE_NOT_FOUND",
                        "message": f"The requested API endpoint '{request.path}' was not found.",
                    }
                ),
                404,
            )
        # Check if the requested file exists in web_application/dist (e.g. /smartnivas_login_logo.png, /favicon.png)
        relative_path = request.path.lstrip("/")
        if os.path.exists(web_application_distribution_directory):
            candidate_dist_file = os.path.join(
                web_application_distribution_directory, relative_path
            )
            if relative_path and os.path.isfile(candidate_dist_file):
                return send_from_directory(
                    web_application_distribution_directory, relative_path
                )
            return send_from_directory(
                web_application_distribution_directory, "index.html"
            )
        return (
            jsonify(
                {
                    "platform": "Smart Nivas",
                    "message": "Root entrypoint. Access /CRM/login or /Society/Admin/login.",
                }
            ),
            200,
        )

    # Global 500 handler
    @flask_application.errorhandler(500)
    def handle_internal_server_error(error_event):
        return (
            jsonify(
                {
                    "success": False,
                    "error_code": "INTERNAL_SERVER_ERROR",
                    "message": "An unexpected internal server error occurred.",
                }
            ),
            500,
        )

    return flask_application
