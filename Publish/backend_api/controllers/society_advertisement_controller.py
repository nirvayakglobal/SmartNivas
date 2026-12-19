"""
Society Advertisement & Revenue Tracking Controller
Exposes REST endpoints under /api/admin/ads for Society Admin Portal
and financial ad revenue reporting.
"""

from datetime import date
from typing import Optional
from flask import Blueprint, jsonify, request, g as flask_global_context

from backend_api.middlewares.jwt_authentication_middleware import (
    AuthenticatedUserContext,
)
from backend_api.middlewares.tenant_privacy_and_entitlement_middleware import (
    require_society_permission,
)
from backend_api.services.society_advertisement_service import (
    SocietyAdvertisementService,
)


def create_society_advertisement_blueprint(
    advertisement_service: Optional[SocietyAdvertisementService] = None,
) -> Blueprint:
    advertisement_blueprint = Blueprint("society_advertisement_controller", __name__)
    if advertisement_service is None:
        advertisement_service = SocietyAdvertisementService()

    require_ads_admin = require_society_permission(
        allowed_roles=["SOCIETY_ADMIN"],
        required_permission="advertisements",
    )
    require_reports_admin = require_society_permission(
        allowed_roles=["SOCIETY_ADMIN"],
        required_permission="reports",
    )

    @advertisement_blueprint.route("", methods=["GET"])
    @advertisement_blueprint.route("/", methods=["GET"])
    @require_ads_admin
    def handle_list_advertisements():
        authenticated_user: AuthenticatedUserContext = (
            flask_global_context.authenticated_user_context
        )
        status_filter: Optional[str] = request.args.get("status")
        search_query: Optional[str] = request.args.get("search")
        try:
            result_payload = advertisement_service.list_admin_advertisements(
                society_id=authenticated_user.society_id,
                status_filter=status_filter,
                search_query=search_query,
            )
            return jsonify({"success": True, "data": result_payload}), 200
        except Exception as server_error:
            return jsonify({"success": False, "message": str(server_error)}), 500

    @advertisement_blueprint.route("", methods=["POST"])
    @advertisement_blueprint.route("/", methods=["POST"])
    @require_ads_admin
    def handle_create_advertisement():
        authenticated_user: AuthenticatedUserContext = (
            flask_global_context.authenticated_user_context
        )
        request_payload = request.get_json() or {}
        try:
            created_ad = advertisement_service.create_advertisement(
                society_id=authenticated_user.society_id,
                created_by_user_id=authenticated_user.user_id,
                payload=request_payload,
            )
            return (
                jsonify(
                    {
                        "success": True,
                        "message": "Advertisement created successfully.",
                        "data": created_ad,
                    }
                ),
                201,
            )
        except ValueError as validation_error:
            return jsonify({"success": False, "message": str(validation_error)}), 400
        except Exception as server_error:
            return jsonify({"success": False, "message": str(server_error)}), 500

    @advertisement_blueprint.route("/<int:ad_id>", methods=["PUT"])
    @require_ads_admin
    def handle_update_advertisement(ad_id: int):
        authenticated_user: AuthenticatedUserContext = (
            flask_global_context.authenticated_user_context
        )
        request_payload = request.get_json() or {}
        try:
            updated_ad = advertisement_service.update_advertisement(
                society_id=authenticated_user.society_id,
                ad_id=ad_id,
                payload=request_payload,
            )
            return (
                jsonify(
                    {
                        "success": True,
                        "message": "Advertisement updated successfully.",
                        "data": updated_ad,
                    }
                ),
                200,
            )
        except LookupError as not_found_error:
            return jsonify({"success": False, "message": str(not_found_error)}), 404
        except ValueError as validation_error:
            return jsonify({"success": False, "message": str(validation_error)}), 400
        except Exception as server_error:
            return jsonify({"success": False, "message": str(server_error)}), 500

    @advertisement_blueprint.route("/<int:ad_id>/status", methods=["PATCH"])
    @require_ads_admin
    def handle_toggle_advertisement_status(ad_id: int):
        authenticated_user: AuthenticatedUserContext = (
            flask_global_context.authenticated_user_context
        )
        request_payload = request.get_json() or {}
        if "is_active" not in request_payload:
            return jsonify({"success": False, "message": "is_active is required."}), 400
        try:
            updated_ad = advertisement_service.toggle_advertisement_status(
                society_id=authenticated_user.society_id,
                ad_id=ad_id,
                is_active=bool(request_payload.get("is_active")),
            )
            return (
                jsonify(
                    {
                        "success": True,
                        "message": "Advertisement status updated.",
                        "data": updated_ad,
                    }
                ),
                200,
            )
        except LookupError as not_found_error:
            return jsonify({"success": False, "message": str(not_found_error)}), 404
        except Exception as server_error:
            return jsonify({"success": False, "message": str(server_error)}), 500

    @advertisement_blueprint.route("/<int:ad_id>", methods=["DELETE"])
    @require_ads_admin
    def handle_delete_advertisement(ad_id: int):
        authenticated_user: AuthenticatedUserContext = (
            flask_global_context.authenticated_user_context
        )
        try:
            advertisement_service.delete_advertisement(
                society_id=authenticated_user.society_id,
                ad_id=ad_id,
            )
            return (
                jsonify(
                    {
                        "success": True,
                        "message": "Advertisement deleted successfully.",
                    }
                ),
                200,
            )
        except LookupError as not_found_error:
            return jsonify({"success": False, "message": str(not_found_error)}), 404
        except Exception as server_error:
            return jsonify({"success": False, "message": str(server_error)}), 500

    @advertisement_blueprint.route("/reports/revenue", methods=["GET"])
    @require_reports_admin
    def handle_get_ad_revenue_report():
        authenticated_user: AuthenticatedUserContext = (
            flask_global_context.authenticated_user_context
        )
        today_date: date = date.today()
        first_day_of_month: str = today_date.replace(day=1).isoformat()
        start_date: str = request.args.get("start_date") or first_day_of_month
        end_date: str = request.args.get("end_date") or today_date.isoformat()
        try:
            report_payload = advertisement_service.get_ad_revenue_report(
                society_id=authenticated_user.society_id,
                start_date=start_date,
                end_date=end_date,
            )
            return jsonify({"success": True, "data": report_payload}), 200
        except Exception as server_error:
            return jsonify({"success": False, "message": str(server_error)}), 500

    return advertisement_blueprint
