"""
Resident Member App HTTP Controller for Smart Nivas
Exposes endpoints for the Resident / Member Application:
- GET  /api/member/pending-visitors
- POST /api/member/decide-visitor
- POST /api/member/pre-approve-guest
- GET  /api/member/activity-history
- GET  /api/member/dashboard-summary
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


def create_resident_member_blueprint(
    gate_service: Optional[GateSecurityOperationsService] = None,
    topology_repository: Optional[SocietyTopologyAndUserRepository] = None,
) -> Blueprint:
    member_blueprint = Blueprint("resident_member_app", __name__)
    service = gate_service or GateSecurityOperationsService()
    topo_repo = topology_repository or SocietyTopologyAndUserRepository()

    @member_blueprint.route("/pending-visitors", methods=["GET"])
    @require_jwt_authentication
    def handle_get_pending_visitors():
        user: AuthenticatedUserContext = (
            flask_global_context.authenticated_user_context
        )
        if not user.flat_id:
            return jsonify({"success": False, "message": "No flat associated with user."}), 400

        pending = service.get_pending_visitor_approvals(user.flat_id)
        return jsonify({"success": True, "data": pending}), 200

    @member_blueprint.route("/decide-visitor", methods=["POST"])
    @require_jwt_authentication
    def handle_decide_visitor():
        user: AuthenticatedUserContext = (
            flask_global_context.authenticated_user_context
        )
        data = request.get_json(silent=True) or {}
        visit_log_id = data.get("visit_log_id")
        decision = data.get("decision")  # APPROVED, DENIED, LEAVE_AT_GATE

        if not visit_log_id or not decision:
            return jsonify({"success": False, "message": "visit_log_id and decision are required."}), 400

        success, msg = service.decide_visitor_approval(
            visit_log_id=int(visit_log_id),
            resident_user_id=user.user_id,
            decision=str(decision),
        )

        if not success:
            return jsonify({"success": False, "message": msg}), 400

        return jsonify({"success": True, "message": msg}), 200

    @member_blueprint.route("/pre-approve-guest", methods=["POST"])
    @require_jwt_authentication
    def handle_pre_approve_guest():
        user: AuthenticatedUserContext = (
            flask_global_context.authenticated_user_context
        )
        if not user.flat_id:
            return jsonify({"success": False, "message": "No flat associated with user."}), 400

        data = request.get_json(silent=True) or {}
        visitor_name = data.get("expected_visitor_name")
        visitor_category = data.get("visitor_category", "GUEST")
        valid_hours = data.get("valid_hours", 12)
        company_name = data.get("company_brand_name")

        success, msg, result = service.create_guest_preapproval(
            society_id=user.society_id,
            flat_id=user.flat_id,
            resident_user_id=user.user_id,
            expected_visitor_name=visitor_name,
            visitor_category=visitor_category,
            valid_hours=int(valid_hours),
            company_brand_name=company_name,
        )

        if not success:
            return jsonify({"success": False, "message": msg}), 400

        return jsonify({"success": True, "message": msg, "data": result}), 201

    @member_blueprint.route("/activity-history", methods=["GET"])
    @require_jwt_authentication
    def handle_get_activity_history():
        user: AuthenticatedUserContext = (
            flask_global_context.authenticated_user_context
        )
        if not user.flat_id:
            return jsonify({"success": False, "message": "No flat associated with user."}), 400

        history = service.get_resident_activity_history(user.flat_id)
        return jsonify({"success": True, "data": history}), 200

    @member_blueprint.route("/dashboard-summary", methods=["GET"])
    @require_jwt_authentication
    def handle_get_dashboard_summary():
        user: AuthenticatedUserContext = (
            flask_global_context.authenticated_user_context
        )
        flat_info = None
        if user.flat_id:
            # Look up flat details
            with topo_repo.database_read_scope() if hasattr(topo_repo, "database_read_scope") else None:
                pass

        pending_visitors = []
        if user.flat_id:
            pending_visitors = service.get_pending_visitor_approvals(user.flat_id)

        return jsonify({
            "success": True,
            "data": {
                "user": user.to_dictionary(),
                "flat_id": user.flat_id,
                "pending_visitors_count": len(pending_visitors),
                "pending_visitors": pending_visitors,
            }
        }), 200

    return member_blueprint
