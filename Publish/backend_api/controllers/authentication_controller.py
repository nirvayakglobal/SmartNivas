"""
Authentication HTTP Controller for Smart Nivas
Presentation Layer (Single Responsibility Principle) handling HTTP request/response validation.
Zero raw SQL queries, zero business calculations. Calls AuthenticationAndBootstrapService.
Routes:
  POST /api/auth/login
  POST /api/auth/activate-society-admin
  GET  /api/auth/me
"""

from typing import Any, Dict, Optional
from flask import Blueprint, request, jsonify, g as flask_global_context

from backend_api.services.authentication_and_bootstrap_service import (
    AuthenticationAndBootstrapService,
)
from backend_api.services.mobile_onboarding_service import (
    MobileOnboardingService,
)
from backend_api.repositories.society_topology_and_user_repository import (
    SocietyTopologyAndUserRepository,
)
from backend_api.repositories.mobile_otp_verification_repository import (
    MobileOtpVerificationRepository,
)
from backend_api.middlewares.jwt_authentication_middleware import (
    require_jwt_authentication,
    AuthenticatedUserContext,
)
from backend_api.database.mysql_connection_pool_manager import database_read_scope
from backend_api.services.committee_rbac_service import CommitteeRbacService


def create_authentication_blueprint(
    authentication_service: Optional[AuthenticationAndBootstrapService] = None,
) -> Blueprint:
    """
    Factory function creating the Flask Blueprint for authentication routes.
    Supports dependency injection for modularity and unit testability.
    """
    authentication_blueprint: Blueprint = Blueprint("authentication", __name__)

    # Default service instantiation if not injected
    society_topology_repository = SocietyTopologyAndUserRepository()
    if authentication_service is None:
        authentication_service = AuthenticationAndBootstrapService(
            society_topology_repository=society_topology_repository
        )
    mobile_onboarding_service = MobileOnboardingService(
        society_topology_repository=society_topology_repository,
        mobile_otp_repository=MobileOtpVerificationRepository(),
    )

    @authentication_blueprint.route("/login", methods=["POST"])
    def handle_user_login():
        """
        Endpoint: POST /api/auth/login
        Body: { "phone_number": "...", "password": "...", "society_code": "..." (optional) }
        """
        request_payload: Optional[Dict[str, Any]] = request.get_json(silent=True)
        if not request_payload:
            return (
                jsonify(
                    {
                        "success": False,
                        "error_code": "INVALID_JSON_BODY",
                        "message": "A valid JSON request body is required.",
                    }
                ),
                400,
            )

        phone_number: Optional[str] = request_payload.get("phone_number")
        plaintext_password: Optional[str] = request_payload.get("password")
        society_unique_code: Optional[str] = request_payload.get("society_code")
        require_society_selection: bool = bool(
            request_payload.get("require_society_selection", False)
        )
        raw_portal_mode: Optional[str] = request_payload.get("portal_mode")
        portal_mode: Optional[str] = (
            str(raw_portal_mode).strip().upper() if raw_portal_mode else None
        )

        if not phone_number or not plaintext_password:
            return (
                jsonify(
                    {
                        "success": False,
                        "error_code": "MISSING_REQUIRED_FIELDS",
                        "message": "Both 'phone_number' and 'password' are required.",
                    }
                ),
                400,
            )

        is_successful, response_message, response_data = (
            authentication_service.authenticate_user_credentials(
                phone_number=str(phone_number),
                plaintext_password=str(plaintext_password),
                society_unique_code=(
                    str(society_unique_code) if society_unique_code else None
                ),
                require_society_selection=require_society_selection,
                portal_mode=portal_mode,
            )
        )

        if not is_successful:
            status_code = 429 if "Too many" in response_message else 401
            return (
                jsonify(
                    {
                        "success": False,
                        "error_code": "RATE_LIMIT_EXCEEDED" if status_code == 429 else "AUTHENTICATION_FAILED",
                        "message": response_message,
                    }
                ),
                status_code,
            )

        return (
            jsonify(
                {
                    "success": True,
                    "message": response_message,
                    "data": response_data,
                }
            ),
            200,
        )

    @authentication_blueprint.route("/activate-society-admin/context", methods=["GET"])
    def handle_get_society_admin_activation_context():
        """
        Endpoint: GET /api/auth/activate-society-admin/context?token=...
        Returns society and contact flat metadata for the pending bootstrap token.
        """
        bootstrap_token: str = str(request.args.get("token") or "").strip()
        if not bootstrap_token:
            return (
                jsonify(
                    {
                        "success": False,
                        "error_code": "MISSING_BOOTSTRAP_TOKEN",
                        "message": "Query parameter 'token' is required.",
                    }
                ),
                400,
            )

        is_successful, response_message, context_data = (
            authentication_service.get_bootstrap_activation_context(
                bootstrap_activation_token=bootstrap_token
            )
        )
        if not is_successful:
            return (
                jsonify(
                    {
                        "success": False,
                        "error_code": "INVALID_BOOTSTRAP_TOKEN",
                        "message": response_message,
                    }
                ),
                404,
            )

        return (
            jsonify(
                {
                    "success": True,
                    "message": response_message,
                    "data": context_data,
                }
            ),
            200,
        )

    @authentication_blueprint.route("/activate-society-admin", methods=["POST"])
    def handle_society_admin_activation():
        """
        Endpoint: POST /api/auth/activate-society-admin
        Body: { "token": "...", "new_password": "...", "full_name": "..." (optional) }
        """
        request_payload: Optional[Dict[str, Any]] = request.get_json(silent=True)
        if not request_payload:
            return (
                jsonify(
                    {
                        "success": False,
                        "error_code": "INVALID_JSON_BODY",
                        "message": "A valid JSON request body is required.",
                    }
                ),
                400,
            )

        bootstrap_activation_token: Optional[str] = request_payload.get("token")
        new_plaintext_password: Optional[str] = request_payload.get("new_password")
        full_name: Optional[str] = request_payload.get("full_name")

        if not bootstrap_activation_token or not new_plaintext_password:
            return (
                jsonify(
                    {
                        "success": False,
                        "error_code": "MISSING_REQUIRED_FIELDS",
                        "message": "Both 'token' and 'new_password' are required for account activation.",
                    }
                ),
                400,
            )

        is_successful, response_message, response_data = (
            authentication_service.activate_society_admin_via_bootstrap_token(
                bootstrap_activation_token=str(bootstrap_activation_token),
                new_plaintext_password=str(new_plaintext_password),
                full_name=str(full_name) if full_name else None,
            )
        )

        if not is_successful:
            return (
                jsonify(
                    {
                        "success": False,
                        "error_code": "ACTIVATION_FAILED",
                        "message": response_message,
                    }
                ),
                400,
            )

        return (
            jsonify(
                {
                    "success": True,
                    "message": response_message,
                    "data": response_data,
                }
            ),
            200,
        )

    @authentication_blueprint.route("/me", methods=["GET"])
    @require_jwt_authentication
    def handle_get_current_authenticated_user():
        """
        Endpoint: GET /api/auth/me
        Returns current token subject claims plus live committee RBAC permissions.
        """
        authenticated_user: AuthenticatedUserContext = (
            flask_global_context.authenticated_user_context
        )
        rbac_service = CommitteeRbacService()
        with database_read_scope() as database_cursor:
            committee_access_profile = (
                rbac_service.resolve_user_access_profile_with_cursor(
                    database_cursor=database_cursor,
                    user_id=authenticated_user.user_id,
                    society_id=authenticated_user.society_id,
                    user_role=authenticated_user.user_role,
                )
            )
        user_payload = authenticated_user.to_dictionary()
        user_payload.update(committee_access_profile)

        return (
            jsonify(
                {
                    "success": True,
                    "data": {
                        "user": user_payload,
                    },
                }
            ),
            200,
        )

    @authentication_blueprint.route("/guard/verify-society-code", methods=["POST"])
    def handle_verify_guard_society_code():
        """
        Endpoint: POST /api/auth/guard/verify-society-code
        Body: { "society_code": "..." }
        """
        request_payload: Optional[Dict[str, Any]] = request.get_json(silent=True)
        if not request_payload or not request_payload.get("society_code"):
            return (
                jsonify(
                    {
                        "success": False,
                        "error_code": "MISSING_SOCIETY_CODE",
                        "message": "Society code is required.",
                    }
                ),
                400,
            )

        is_successful, response_message, society_data = (
            mobile_onboarding_service.verify_guard_society_code(
                society_code=str(request_payload["society_code"]),
            )
        )
        if not is_successful:
            return (
                jsonify(
                    {
                        "success": False,
                        "error_code": "INVALID_SOCIETY_CODE",
                        "message": response_message,
                    }
                ),
                404,
            )

        return (
            jsonify(
                {
                    "success": True,
                    "message": response_message,
                    "data": society_data,
                }
            ),
            200,
        )

    @authentication_blueprint.route("/otp/send", methods=["POST"])
    def handle_send_member_otp():
        """
        Endpoint: POST /api/auth/otp/send
        Body: { "phone_number": "..." }
        """
        request_payload: Optional[Dict[str, Any]] = request.get_json(silent=True)
        if not request_payload or not request_payload.get("phone_number"):
            return (
                jsonify(
                    {
                        "success": False,
                        "error_code": "MISSING_PHONE_NUMBER",
                        "message": "Mobile number is required.",
                    }
                ),
                400,
            )

        is_successful, response_message, otp_response_data = (
            mobile_onboarding_service.send_member_registration_otp(
                phone_number=str(request_payload["phone_number"]),
                purpose=str(request_payload.get("purpose", "MEMBER_REGISTRATION")),
                email=(
                    str(request_payload["email"])
                    if request_payload.get("email") is not None
                    else None
                ),
            )
        )
        if not is_successful:
            return (
                jsonify(
                    {
                        "success": False,
                        "error_code": "OTP_SEND_FAILED",
                        "message": response_message,
                    }
                ),
                400,
            )

        return (
            jsonify(
                {
                    "success": True,
                    "message": response_message,
                    "data": otp_response_data,
                }
            ),
            200,
        )

    @authentication_blueprint.route("/otp/verify", methods=["POST"])
    def handle_verify_member_otp():
        """
        Endpoint: POST /api/auth/otp/verify
        Body: { "phone_number": "...", "otp_code": "..." }
        """
        request_payload: Optional[Dict[str, Any]] = request.get_json(silent=True)
        if (
            not request_payload
            or not request_payload.get("phone_number")
            or not request_payload.get("otp_code")
        ):
            return (
                jsonify(
                    {
                        "success": False,
                        "error_code": "MISSING_OTP_FIELDS",
                        "message": "Both 'phone_number' and 'otp_code' are required.",
                    }
                ),
                400,
            )

        is_successful, response_message, verification_data = (
            mobile_onboarding_service.verify_member_registration_otp(
                phone_number=str(request_payload["phone_number"]),
                otp_code=str(request_payload["otp_code"]),
                email=(
                    str(request_payload["email"])
                    if request_payload.get("email") is not None
                    else None
                ),
            )
        )
        if not is_successful:
            return (
                jsonify(
                    {
                        "success": False,
                        "error_code": "OTP_VERIFICATION_FAILED",
                        "message": response_message,
                    }
                ),
                400,
            )

        return (
            jsonify(
                {
                    "success": True,
                    "message": response_message,
                    "data": verification_data,
                }
            ),
            200,
        )

    @authentication_blueprint.route("/societies", methods=["GET"])
    def handle_list_onboarding_societies():
        """
        Endpoint: GET /api/auth/societies
        Lists all active societies served by Smart Nivas for member registration.
        """
        societies_list = mobile_onboarding_service.list_active_societies()
        return (
            jsonify(
                {
                    "success": True,
                    "data": {
                        "societies": societies_list,
                    },
                }
            ),
            200,
        )

    @authentication_blueprint.route("/societies/<int:society_id>/topology", methods=["GET"])
    def handle_get_onboarding_society_topology(society_id: int):
        """
        Endpoint: GET /api/auth/societies/<society_id>/topology
        Returns wings and flats for the selected society during member registration.
        """
        is_successful, response_message, topology_data = (
            mobile_onboarding_service.get_society_topology_for_onboarding(
                society_id=society_id,
            )
        )
        if not is_successful:
            return (
                jsonify(
                    {
                        "success": False,
                        "error_code": "SOCIETY_NOT_FOUND",
                        "message": response_message,
                    }
                ),
                404,
            )

        return (
            jsonify(
                {
                    "success": True,
                    "message": response_message,
                    "data": topology_data,
                }
            ),
            200,
        )

    @authentication_blueprint.route("/member/register", methods=["POST"])
    def handle_member_self_registration():
        """
        Endpoint: POST /api/auth/member/register
        Submits member profile + KYC documents for Society Admin approval.
        """
        request_payload: Optional[Dict[str, Any]] = request.get_json(silent=True)
        if not request_payload:
            return (
                jsonify(
                    {
                        "success": False,
                        "error_code": "INVALID_JSON_BODY",
                        "message": "A valid JSON request body is required.",
                    }
                ),
                400,
            )

        required_fields = (
            "phone_number",
            "verification_token",
            "society_id",
            "flat_id",
            "full_name",
            "resident_type",
            "password",
        )
        missing_fields = [
            field_name
            for field_name in required_fields
            if not request_payload.get(field_name)
        ]
        if missing_fields:
            return (
                jsonify(
                    {
                        "success": False,
                        "error_code": "MISSING_REQUIRED_FIELDS",
                        "message": f"Missing required fields: {', '.join(missing_fields)}.",
                    }
                ),
                400,
            )

        try:
            parsed_society_id: int = int(request_payload["society_id"])
            parsed_flat_id: int = int(request_payload["flat_id"])
        except (TypeError, ValueError):
            return (
                jsonify(
                    {
                        "success": False,
                        "error_code": "INVALID_SOCIETY_OR_FLAT_ID",
                        "message": "Valid numeric society_id and flat_id are required.",
                    }
                ),
                400,
            )

        uploaded_documents = request_payload.get("documents", [])
        if not isinstance(uploaded_documents, list):
            return (
                jsonify(
                    {
                        "success": False,
                        "error_code": "INVALID_DOCUMENTS_FORMAT",
                        "message": "'documents' must be a list of uploaded documents.",
                    }
                ),
                400,
            )

        try:
            is_successful, response_message, registration_data = (
                mobile_onboarding_service.register_member_with_documents(
                    phone_number=str(request_payload["phone_number"]),
                    verification_token=str(request_payload["verification_token"]),
                    society_id=parsed_society_id,
                    flat_id=parsed_flat_id,
                    full_name=str(request_payload["full_name"]),
                    resident_type=str(request_payload["resident_type"]),
                    plaintext_password=str(request_payload["password"]),
                    uploaded_documents=uploaded_documents,
                    email=(
                        str(request_payload["email"])
                        if request_payload.get("email") is not None
                        else None
                    ),
                )
            )
        except ValueError as validation_error:
            return (
                jsonify(
                    {
                        "success": False,
                        "error_code": "DOCUMENT_UPLOAD_ERROR",
                        "message": str(validation_error),
                    }
                ),
                400,
            )

        if not is_successful:
            return (
                jsonify(
                    {
                        "success": False,
                        "error_code": "REGISTRATION_FAILED",
                        "message": response_message,
                    }
                ),
                400,
            )

        return (
            jsonify(
                {
                    "success": True,
                    "message": response_message,
                    "data": registration_data,
                }
            ),
            201,
        )

    @authentication_blueprint.route("/guard/login-passcode", methods=["POST"])
    def handle_guard_passcode_login():
        """
        Endpoint: POST /api/auth/guard/login-passcode
        Body: { "society_code": "...", "passcode": "..." }
        """
        request_payload: Optional[Dict[str, Any]] = request.get_json(silent=True)
        if (
            not request_payload
            or not request_payload.get("society_code")
            or not request_payload.get("passcode")
        ):
            return (
                jsonify(
                    {
                        "success": False,
                        "error_code": "MISSING_GUARD_PASSCODE",
                        "message": "Both 'society_code' and 'passcode' are required.",
                    }
                ),
                400,
            )

        is_successful, response_message, response_data = (
            authentication_service.authenticate_guard_by_passcode(
                society_unique_code=str(request_payload["society_code"]),
                passcode=str(request_payload["passcode"]),
            )
        )
        if not is_successful:
            status_code = 429 if "Too many" in response_message else 401
            return (
                jsonify(
                    {
                        "success": False,
                        "error_code": "RATE_LIMIT_EXCEEDED" if status_code == 429 else "AUTHENTICATION_FAILED",
                        "message": response_message,
                    }
                ),
                status_code,
            )

        return (
            jsonify(
                {
                    "success": True,
                    "message": response_message,
                    "data": response_data,
                }
            ),
            200,
        )

    @authentication_blueprint.route("/member/login-otp", methods=["POST"])
    def handle_member_otp_login():
        """
        Endpoint: POST /api/auth/member/login-otp
        Body: { "phone_number": "...", "otp_code": "..." }
        """
        request_payload: Optional[Dict[str, Any]] = request.get_json(silent=True)
        if (
            not request_payload
            or not request_payload.get("phone_number")
            or not request_payload.get("otp_code")
        ):
            return (
                jsonify(
                    {
                        "success": False,
                        "error_code": "MISSING_OTP_LOGIN_FIELDS",
                        "message": "Both 'phone_number' and 'otp_code' are required.",
                    }
                ),
                400,
            )

        raw_society_id = request_payload.get("society_id")
        parsed_society_id: Optional[int] = None
        if raw_society_id is not None and str(raw_society_id).strip() != "":
            try:
                parsed_society_id = int(raw_society_id)
            except (TypeError, ValueError):
                return (
                    jsonify(
                        {
                            "success": False,
                            "error_code": "INVALID_SOCIETY_ID",
                            "message": "'society_id' must be a valid integer.",
                        }
                    ),
                    400,
                )

        is_successful, response_message, response_data = (
            authentication_service.authenticate_member_by_otp(
                phone_number=str(request_payload["phone_number"]),
                otp_code=str(request_payload["otp_code"]),
                society_id=parsed_society_id,
                require_society_selection=bool(
                    request_payload.get("require_society_selection", False)
                ),
            )
        )
        if not is_successful:
            status_code = 429 if "Too many" in response_message else 401
            return (
                jsonify(
                    {
                        "success": False,
                        "error_code": "RATE_LIMIT_EXCEEDED" if status_code == 429 else "AUTHENTICATION_FAILED",
                        "message": response_message,
                    }
                ),
                status_code,
            )

        return (
            jsonify(
                {
                    "success": True,
                    "message": response_message,
                    "data": response_data,
                }
            ),
            200,
        )

    @authentication_blueprint.route("/member/reset-password", methods=["POST"])
    def handle_member_reset_password():
        """
        Endpoint: POST /api/auth/member/reset-password
        Body: { "phone_number": "...", "otp_code": "...", "new_password": "..." }
        """
        request_payload: Optional[Dict[str, Any]] = request.get_json(silent=True)
        if (
            not request_payload
            or not request_payload.get("phone_number")
            or not request_payload.get("otp_code")
            or not request_payload.get("new_password")
        ):
            return (
                jsonify(
                    {
                        "success": False,
                        "error_code": "MISSING_RESET_PASSWORD_FIELDS",
                        "message": "Phone number, 6-digit OTP, and new password are required.",
                    }
                ),
                400,
            )

        is_successful, response_message = (
            authentication_service.reset_member_password_with_otp(
                phone_number=str(request_payload["phone_number"]),
                otp_code=str(request_payload["otp_code"]),
                new_plaintext_password=str(request_payload["new_password"]),
            )
        )
        if not is_successful:
            return (
                jsonify(
                    {
                        "success": False,
                        "error_code": "PASSWORD_RESET_FAILED",
                        "message": response_message,
                    }
                ),
                400,
            )

        return (
            jsonify(
                {
                    "success": True,
                    "message": response_message,
                }
            ),
            200,
        )

    @authentication_blueprint.route("/change-password", methods=["POST"])
    @require_jwt_authentication
    def handle_authenticated_change_password():
        """
        Endpoint: POST /api/auth/change-password
        Body: { "current_password": "..." (optional on first-time setup), "new_password": "..." }
        """
        authenticated_user: AuthenticatedUserContext = (
            flask_global_context.authenticated_user_context
        )
        request_payload: Optional[Dict[str, Any]] = request.get_json(silent=True)
        if not request_payload or not request_payload.get("new_password"):
            return (
                jsonify(
                    {
                        "success": False,
                        "error_code": "MISSING_NEW_PASSWORD",
                        "message": "New password is required.",
                    }
                ),
                400,
            )

        is_successful, response_message = (
            authentication_service.change_authenticated_user_password(
                user_id=authenticated_user.user_id,
                current_password=request_payload.get("current_password"),
                new_plaintext_password=str(request_payload["new_password"]),
            )
        )
        if not is_successful:
            return (
                jsonify(
                    {
                        "success": False,
                        "error_code": "PASSWORD_CHANGE_FAILED",
                        "message": response_message,
                    }
                ),
                400,
            )

        return (
            jsonify(
                {
                    "success": True,
                    "message": response_message,
                }
            ),
            200,
        )

    return authentication_blueprint
