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
from backend_api.repositories.society_topology_and_user_repository import (
    SocietyTopologyAndUserRepository,
)
from backend_api.middlewares.jwt_authentication_middleware import (
    require_jwt_authentication,
    AuthenticatedUserContext,
)


def create_security_guard_gate_blueprint(
    gate_service: Optional[GateSecurityOperationsService] = None,
    topology_repository: Optional[SocietyTopologyAndUserRepository] = None,
) -> Blueprint:
    guard_blueprint = Blueprint("security_guard_gate", __name__)
    service = gate_service or GateSecurityOperationsService()
    topo_repo = topology_repository or SocietyTopologyAndUserRepository()

    @guard_blueprint.route("/walkin-entry", methods=["POST"])
    @require_jwt_authentication
    def handle_walkin_entry():
        user: AuthenticatedUserContext = (
            flask_global_context.authenticated_user_context
        )
        if user.user_role not in {"GUARD", "SOCIETY_ADMIN"}:
            return jsonify({"success": False, "message": "Access restricted to guards."}), 403

        data = request.get_json(silent=True) or {}
        flat_id = data.get("flat_id")
        visitor_full_name = data.get("visitor_full_name")
        visitor_phone_number = data.get("visitor_phone_number", "")
        visitor_category = data.get("visitor_category", "GUEST")
        company_brand_name = data.get("company_brand_name")
        vehicle_reg = data.get("vehicle_registration_number")
        photo_url = data.get("visitor_photo_url")
        gate_id = data.get("entry_gate_id")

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
    @require_jwt_authentication
    def handle_check_visit_status(visit_log_id: int):
        success, msg, log = service.check_visit_status(visit_log_id)
        if not success:
            return jsonify({"success": False, "message": msg}), 404
        return jsonify({"success": True, "data": log}), 200

    @guard_blueprint.route("/verify-passcode", methods=["POST"])
    @require_jwt_authentication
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
    @require_jwt_authentication
    def handle_get_active_visitors():
        user: AuthenticatedUserContext = (
            flask_global_context.authenticated_user_context
        )
        visitors = service.get_live_campus_visitors(user.society_id)
        return jsonify({"success": True, "data": visitors}), 200

    @guard_blueprint.route("/checkout/<int:visit_log_id>", methods=["POST"])
    @require_jwt_authentication
    def handle_checkout(visit_log_id: int):
        user: AuthenticatedUserContext = (
            flask_global_context.authenticated_user_context
        )
        success, msg = service.checkout_visitor(visit_log_id, user.user_id)
        if not success:
            return jsonify({"success": False, "message": msg}), 400
        return jsonify({"success": True, "message": msg}), 200

    @guard_blueprint.route("/flats-lookup", methods=["GET"])
    @require_jwt_authentication
    def handle_flats_lookup():
        user: AuthenticatedUserContext = (
            flask_global_context.authenticated_user_context
        )
        flats = service.get_flats_directory(user.society_id)
        return jsonify({"success": True, "data": flats}), 200

    @guard_blueprint.route("/flat-past-visitors/<int:flat_id>", methods=["GET"])
    @require_jwt_authentication
    def handle_flat_past_visitors(flat_id: int):
        past_visitors = service.get_past_visitors_for_flat(flat_id)
        return jsonify({"success": True, "data": past_visitors}), 200

    return guard_blueprint
