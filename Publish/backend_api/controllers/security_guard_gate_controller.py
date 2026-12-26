"""
Security Guard Gate HTTP Controller for Smart Nivas
Exposes endpoints for the Guard Gate Application:
- POST /api/guard/walkin-entry
- GET  /api/guard/visit-status/<visit_log_id>
- POST /api/guard/verify-passcode
- GET  /api/guard/active-visitors
- POST /api/guard/checkout/<visit_log_id>
- GET  /api/guard/flats-lookup
"""

from typing import Any, Dict, Optional
from flask import Blueprint, request, jsonify, g as flask_global_context

from backend_api.services.gate_security_operations_service import (
    GateSecurityOperationsService,
)
from backend_api.services.guard_geofence_service import (
    GuardGeofenceService,
)
from backend_api.repositories.society_topology_and_user_repository import (
    SocietyTopologyAndUserRepository,
)
from backend_api.middlewares.jwt_authentication_middleware import (
    AuthenticatedUserContext,
)
from backend_api.middlewares.tenant_privacy_and_entitlement_middleware import (
    require_society_permission,
)


def create_security_guard_gate_blueprint(
    gate_service: Optional[GateSecurityOperationsService] = None,
    topology_repository: Optional[SocietyTopologyAndUserRepository] = None,
    geofence_service: Optional[GuardGeofenceService] = None,
) -> Blueprint:
    guard_blueprint = Blueprint("security_guard_gate", __name__)
    service = gate_service or GateSecurityOperationsService()
    topo_repo = topology_repository or SocietyTopologyAndUserRepository()
    guard_geofence_service = geofence_service or GuardGeofenceService()

    @guard_blueprint.route("/walkin-entry", methods=["POST"])
    @require_society_permission(
        allowed_roles=["GUARD", "SOCIETY_ADMIN"],
        required_feature_flag="enable_walkin_approval",
        required_permission="visitor_logs",
    )
    def handle_walkin_entry():
        user: AuthenticatedUserContext = (
            flask_global_context.authenticated_user_context
        )

        data = request.get_json(silent=True) or {}
        flat_id = data.get("flat_id")
        visitor_full_name = data.get("visitor_full_name")
        visitor_phone_number = data.get("visitor_phone_number", "")
        visitor_category = data.get("visitor_category", "GUEST")
        company_brand_name = data.get("company_brand_name")
        vehicle_reg = data.get("vehicle_registration_number")
        photo_url = data.get("visitor_photo_url")
        gate_id = data.get("entry_gate_id")

        if photo_url:
            entitlements = getattr(flask_global_context, "society_entitlements", None) or {}
            if not entitlements.get("enable_visitor_photo", False):
                return jsonify({
                    "success": False,
                    "error_code": "FEATURE_DISABLED_BY_PLAN",
                    "message": "Visitor photo capture is disabled for your society's subscription plan.",
                }), 403

        success, msg, log = service.register_walkin_visitor(
            society_id=user.society_id,
            guard_user_id=user.user_id,
            flat_id=flat_id,
            visitor_full_name=visitor_full_name,
            visitor_phone_number=visitor_phone_number,
            visitor_category=visitor_category,
            company_brand_name=company_brand_name,
            vehicle_registration_number=vehicle_reg,
            visitor_photo_url=photo_url,
            entry_gate_id=gate_id,
        )

        if not success:
            return jsonify({"success": False, "message": msg}), 400

        return jsonify({"success": True, "message": msg, "data": log}), 201

    @guard_blueprint.route("/visit-status/<int:visit_log_id>", methods=["GET"])
    @require_society_permission(allowed_roles=["GUARD", "SOCIETY_ADMIN"], required_permission="visitor_logs")
    def handle_check_visit_status(visit_log_id: int):
        user: AuthenticatedUserContext = (
            flask_global_context.authenticated_user_context
        )
        success, msg, log = service.check_visit_status(
            visit_log_id, society_id=user.society_id
        )
        if not success:
            return jsonify({"success": False, "message": msg}), 404
        return jsonify({"success": True, "data": log}), 200

    @guard_blueprint.route("/verify-passcode", methods=["POST"])
    @require_society_permission(
        allowed_roles=["GUARD", "SOCIETY_ADMIN"],
        required_feature_flag="enable_preapproval_passcode",
        required_permission="visitor_logs",
    )
    def handle_verify_passcode():
        user: AuthenticatedUserContext = (
            flask_global_context.authenticated_user_context
        )
        data = request.get_json(silent=True) or {}
        passcode = data.get("passcode")
        gate_id = data.get("entry_gate_id")

        success, msg, result = service.verify_preapproval_passcode(
            society_id=user.society_id,
            guard_user_id=user.user_id,
            passcode=str(passcode) if passcode else "",
            entry_gate_id=gate_id,
        )

        if not success:
            return jsonify({"success": False, "message": msg}), 400

        return jsonify({"success": True, "message": msg, "data": result}), 200

    @guard_blueprint.route("/active-visitors", methods=["GET"])
    @require_society_permission(allowed_roles=["GUARD", "SOCIETY_ADMIN"], required_permission="visitor_logs")
    def handle_get_active_visitors():
        user: AuthenticatedUserContext = (
            flask_global_context.authenticated_user_context
        )
        visitors = service.get_live_campus_visitors(user.society_id)
        return jsonify({"success": True, "data": visitors}), 200

    @guard_blueprint.route("/checkout/<int:visit_log_id>", methods=["POST"])
    @require_society_permission(allowed_roles=["GUARD", "SOCIETY_ADMIN"], required_permission="visitor_logs")
    def handle_checkout(visit_log_id: int):
        user: AuthenticatedUserContext = (
            flask_global_context.authenticated_user_context
        )
        success, msg = service.checkout_visitor(
            visit_log_id, user.user_id, society_id=user.society_id
        )
        if not success:
            return jsonify({"success": False, "message": msg}), 400
        return jsonify({"success": True, "message": msg}), 200

    @guard_blueprint.route("/flats-lookup", methods=["GET"])
    @require_society_permission(allowed_roles=["GUARD", "SOCIETY_ADMIN"], required_permission="visitor_logs")
    def handle_flats_lookup():
        user: AuthenticatedUserContext = (
            flask_global_context.authenticated_user_context
        )
        flats = service.get_flats_directory(user.society_id)
        return jsonify({"success": True, "data": flats}), 200

    @guard_blueprint.route("/flat-past-visitors/<int:flat_id>", methods=["GET"])
    @require_society_permission(allowed_roles=["GUARD", "SOCIETY_ADMIN"], required_permission="visitor_logs")
    def handle_flat_past_visitors(flat_id: int):
        user: AuthenticatedUserContext = (
            flask_global_context.authenticated_user_context
        )
        past_visitors = service.get_past_visitors_for_flat(
            flat_id, society_id=user.society_id
        )
        return jsonify({"success": True, "data": past_visitors}), 200

    @guard_blueprint.route("/geofence-config", methods=["GET"])
    @require_society_permission(allowed_roles=["GUARD", "SOCIETY_ADMIN"], required_permission="gates")
    def handle_get_guard_geofence_config():
        authenticated_user: AuthenticatedUserContext = (
            flask_global_context.authenticated_user_context
        )

        is_successful, response_message, geofence_config = (
            guard_geofence_service.get_geofence_configuration(
                society_id=authenticated_user.society_id  # type: ignore
            )
        )
        if not is_successful:
            return jsonify({"success": False, "message": response_message}), 404
        return jsonify({"success": True, "data": geofence_config}), 200

    @guard_blueprint.route("/location-ping", methods=["POST"])
    @require_society_permission(allowed_roles=["GUARD", "SOCIETY_ADMIN"], required_permission="gates")
    def handle_guard_location_ping():
        authenticated_user: AuthenticatedUserContext = (
            flask_global_context.authenticated_user_context
        )

        request_payload: Dict[str, Any] = request.get_json(silent=True) or {}
        raw_latitude = request_payload.get("latitude")
        raw_longitude = request_payload.get("longitude")
        raw_accuracy = request_payload.get("accuracy_meters")

        if raw_latitude is None or raw_longitude is None:
            return (
                jsonify(
                    {
                        "success": False,
                        "message": "'latitude' and 'longitude' are required.",
                    }
                ),
                400,
            )

        try:
            latitude = float(raw_latitude)
            longitude = float(raw_longitude)
            accuracy_meters = (
                float(raw_accuracy) if raw_accuracy is not None else None
            )
        except (TypeError, ValueError):
            return (
                jsonify(
                    {
                        "success": False,
                        "message": "Invalid numeric GPS coordinates.",
                    }
                ),
                400,
            )

        is_successful, response_message, ping_result = (
            guard_geofence_service.record_guard_location_ping(
                society_id=authenticated_user.society_id,  # type: ignore
                guard_user_id=authenticated_user.user_id,
                latitude=latitude,
                longitude=longitude,
                accuracy_meters=accuracy_meters,
            )
        )
        if not is_successful:
            return jsonify({"success": False, "message": response_message}), 400
        return (
            jsonify(
                {"success": True, "message": response_message, "data": ping_result}
            ),
            200,
        )

    return guard_blueprint
