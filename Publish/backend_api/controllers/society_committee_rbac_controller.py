"""
Society Committee & Role-Based Access Control (RBAC) HTTP Controller for Smart Nivas
Routes:
  GET    /api/admin/committee/roles
  POST   /api/admin/committee/roles
  PUT    /api/admin/committee/roles/<role_id>
  DELETE /api/admin/committee/roles/<role_id>
  GET    /api/admin/committee/members
  POST   /api/admin/committee/members/assign
  POST   /api/admin/committee/members/remove
"""

from typing import Any, Dict, List, Optional
from flask import Blueprint, request, jsonify, g as flask_global_context

from backend_api.middlewares.jwt_authentication_middleware import (
    AuthenticatedUserContext,
)
from backend_api.middlewares.tenant_privacy_and_entitlement_middleware import (
    require_society_permission,
)
from backend_api.services.committee_rbac_service import CommitteeRbacService


def create_society_committee_rbac_blueprint(
    committee_rbac_service: Optional[CommitteeRbacService] = None,
) -> Blueprint:
    """
    Factory creating the Flask Blueprint for Society Committee & RBAC management.
    """
    committee_blueprint: Blueprint = Blueprint("society_committee_rbac", __name__)
    rbac_service: CommitteeRbacService = committee_rbac_service or CommitteeRbacService()

    @committee_blueprint.route("/roles", methods=["GET"])
    @require_society_permission(
        allowed_roles=["SOCIETY_ADMIN"],
        required_permission="committee_roles",
    )
    def handle_list_society_roles():
        authenticated_user: AuthenticatedUserContext = (
            flask_global_context.authenticated_user_context
        )
        roles_payload: Dict[str, Any] = rbac_service.list_society_roles_and_catalog(
            society_id=authenticated_user.society_id  # type: ignore
        )
        return jsonify({"success": True, "data": roles_payload}), 200

    @committee_blueprint.route("/roles", methods=["POST"])
    @require_society_permission(
        allowed_roles=["SOCIETY_ADMIN"],
        required_permission="committee_roles",
    )
    def handle_create_society_role():
        authenticated_user: AuthenticatedUserContext = (
            flask_global_context.authenticated_user_context
        )
        request_payload: Dict[str, Any] = request.get_json(silent=True) or {}
        role_name: str = str(request_payload.get("role_name") or "")
        description: Optional[str] = request_payload.get("description")
        is_admin_role: bool = bool(request_payload.get("is_admin_role", False))
        web_permissions: List[str] = list(request_payload.get("web_permissions") or [])
        mobile_permissions: List[str] = list(
            request_payload.get("mobile_permissions") or []
        )

        is_successful, response_message, created_role_data = (
            rbac_service.create_society_role(
                society_id=authenticated_user.society_id,  # type: ignore
                role_name=role_name,
                description=str(description) if description else None,
                is_admin_role=is_admin_role,
                web_permissions=web_permissions,
                mobile_permissions=mobile_permissions,
            )
        )
        if not is_successful:
            return jsonify({"success": False, "message": response_message}), 400

        return (
            jsonify(
                {
                    "success": True,
                    "message": response_message,
                    "data": created_role_data,
                }
            ),
            201,
        )

    @committee_blueprint.route("/roles/<int:role_id>", methods=["PUT"])
    @require_society_permission(
        allowed_roles=["SOCIETY_ADMIN"],
        required_permission="committee_roles",
    )
    def handle_update_society_role(role_id: int):
        authenticated_user: AuthenticatedUserContext = (
            flask_global_context.authenticated_user_context
        )
        request_payload: Dict[str, Any] = request.get_json(silent=True) or {}
        role_name: str = str(request_payload.get("role_name") or "")
        description: Optional[str] = request_payload.get("description")
        is_admin_role: bool = bool(request_payload.get("is_admin_role", False))
        web_permissions: List[str] = list(request_payload.get("web_permissions") or [])
        mobile_permissions: List[str] = list(
            request_payload.get("mobile_permissions") or []
        )

        is_successful, response_message = rbac_service.update_society_role(
            society_id=authenticated_user.society_id,  # type: ignore
            role_id=role_id,
            role_name=role_name,
            description=str(description) if description else None,
            is_admin_role=is_admin_role,
            web_permissions=web_permissions,
            mobile_permissions=mobile_permissions,
        )
        if not is_successful:
            return jsonify({"success": False, "message": response_message}), 400

        return jsonify({"success": True, "message": response_message}), 200

    @committee_blueprint.route("/roles/<int:role_id>", methods=["DELETE"])
    @require_society_permission(
        allowed_roles=["SOCIETY_ADMIN"],
        required_permission="committee_roles",
    )
    def handle_delete_society_role(role_id: int):
        authenticated_user: AuthenticatedUserContext = (
            flask_global_context.authenticated_user_context
        )
        is_successful, response_message = rbac_service.delete_society_role(
            society_id=authenticated_user.society_id,  # type: ignore
            role_id=role_id,
        )
        if not is_successful:
            return jsonify({"success": False, "message": response_message}), 400

        return jsonify({"success": True, "message": response_message}), 200

    @committee_blueprint.route("/members", methods=["GET"])
    @require_society_permission(
        allowed_roles=["SOCIETY_ADMIN"],
        required_permission="committee_roles",
    )
    def handle_list_bifurcated_members():
        authenticated_user: AuthenticatedUserContext = (
            flask_global_context.authenticated_user_context
        )
        members_payload: Dict[str, Any] = rbac_service.list_society_members_bifurcated(
            society_id=authenticated_user.society_id  # type: ignore
        )
        return jsonify({"success": True, "data": members_payload}), 200

    @committee_blueprint.route("/members/assign", methods=["POST"])
    @require_society_permission(
        allowed_roles=["SOCIETY_ADMIN"],
        required_permission="committee_roles",
    )
    def handle_assign_committee_member():
        authenticated_user: AuthenticatedUserContext = (
            flask_global_context.authenticated_user_context
        )
        request_payload: Dict[str, Any] = request.get_json(silent=True) or {}
        target_user_id = request_payload.get("user_id")
        role_id = request_payload.get("role_id")
        portfolio_title: str = str(request_payload.get("portfolio_title") or "")

        if not target_user_id or not role_id or not portfolio_title.strip():
            return (
                jsonify(
                    {
                        "success": False,
                        "message": "user_id, role_id, and portfolio_title are required.",
                    }
                ),
                400,
            )

        is_successful, response_message = rbac_service.assign_committee_member(
            society_id=authenticated_user.society_id,  # type: ignore
            target_user_id=int(target_user_id),
            role_id=int(role_id),
            portfolio_title=portfolio_title,
            assigned_by_user_id=authenticated_user.user_id,
        )
        if not is_successful:
            return jsonify({"success": False, "message": response_message}), 400

        return jsonify({"success": True, "message": response_message}), 200

    @committee_blueprint.route("/members/remove", methods=["POST"])
    @require_society_permission(
        allowed_roles=["SOCIETY_ADMIN"],
        required_permission="committee_roles",
    )
    def handle_remove_committee_member():
        authenticated_user: AuthenticatedUserContext = (
            flask_global_context.authenticated_user_context
        )
        request_payload: Dict[str, Any] = request.get_json(silent=True) or {}
        target_user_id = request_payload.get("user_id")
        if not target_user_id:
            return jsonify({"success": False, "message": "user_id is required."}), 400

        is_successful, response_message = rbac_service.remove_committee_member(
            society_id=authenticated_user.society_id,  # type: ignore
            target_user_id=int(target_user_id),
        )
        if not is_successful:
            return jsonify({"success": False, "message": response_message}), 400

        return jsonify({"success": True, "message": response_message}), 200

    return committee_blueprint
