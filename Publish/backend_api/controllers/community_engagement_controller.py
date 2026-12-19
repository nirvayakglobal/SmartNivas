"""
Community Engagement HTTP Controller for Smart Nivas (/api/community/*)
Exposes tenant-isolated endpoints for:
- Society Amenities Catalog & Booking Approvals
- Polls & One-Vote-Per-Flat Voting
- Society Document Vault (with OWNER_ONLY vs RESIDENT_TENANT scoping)
- Society Emergency Contacts
"""

from typing import Any, Dict, Optional
from flask import Blueprint, jsonify, request, g as flask_global_context

from backend_api.middlewares.jwt_authentication_middleware import (
    AuthenticatedUserContext,
)
from backend_api.middlewares.tenant_privacy_and_entitlement_middleware import (
    require_society_permission,
)
from backend_api.services.community_engagement_service import (
    CommunityEngagementService,
)


def create_community_engagement_blueprint(
    community_service: Optional[CommunityEngagementService] = None,
) -> Blueprint:
    community_blueprint = Blueprint("community_engagement", __name__)
    service = community_service or CommunityEngagementService()

    require_admin = require_society_permission(
        allowed_roles=["SOCIETY_ADMIN"],
        required_permission="notices",
    )
    require_member_or_admin = require_society_permission(
        allowed_roles=["SOCIETY_ADMIN", "RESIDENT"],
    )
    require_resident = require_society_permission(
        allowed_roles=["RESIDENT"],
    )

    # -------------------------------------------------------------------------
    # Amenities Catalog & Booking Approval
    # -------------------------------------------------------------------------

    @community_blueprint.route("/amenities", methods=["GET"])
    @require_member_or_admin
    def handle_list_amenities():
        user: AuthenticatedUserContext = flask_global_context.authenticated_user_context
        rows = service.list_amenities(user.society_id)  # type: ignore
        return jsonify({"success": True, "data": rows}), 200

    @community_blueprint.route("/amenities", methods=["POST"])
    @require_society_permission(allowed_roles=["SOCIETY_ADMIN"], required_permission="residents")
    def handle_upsert_amenity():
        user: AuthenticatedUserContext = flask_global_context.authenticated_user_context
        payload: Dict[str, Any] = request.get_json(silent=True) or {}
        ok, msg, saved = service.save_amenity(user.society_id, payload)  # type: ignore
        return jsonify({"success": ok, "message": msg, "data": saved}), (201 if ok else 400)

    @community_blueprint.route("/amenities/bookings/<int:booking_id>/status", methods=["PATCH"])
    @require_society_permission(allowed_roles=["SOCIETY_ADMIN"], required_permission="residents")
    def handle_update_amenity_booking_status(booking_id: int):
        user: AuthenticatedUserContext = flask_global_context.authenticated_user_context
        payload: Dict[str, Any] = request.get_json(silent=True) or {}
        ok, msg = service.update_booking_status(
            user.society_id, booking_id, str(payload.get("booking_status") or "")  # type: ignore
        )
        return jsonify({"success": ok, "message": msg}), (200 if ok else 400)

    # -------------------------------------------------------------------------
    # Polls & Voting
    # -------------------------------------------------------------------------

    @community_blueprint.route("/polls", methods=["GET"])
    @require_member_or_admin
    def handle_list_polls():
        user: AuthenticatedUserContext = flask_global_context.authenticated_user_context
        rows = service.list_polls(user.society_id, flat_id=user.flat_id)  # type: ignore
        return jsonify({"success": True, "data": rows}), 200

    @community_blueprint.route("/polls", methods=["POST"])
    @require_admin
    def handle_create_poll():
        user: AuthenticatedUserContext = flask_global_context.authenticated_user_context
        payload: Dict[str, Any] = request.get_json(silent=True) or {}
        ok, msg, poll_id = service.create_poll(user.society_id, user.user_id, payload)  # type: ignore
        return (
            jsonify({"success": ok, "message": msg, "data": {"poll_id": poll_id}}),
            (201 if ok else 400),
        )

    @community_blueprint.route("/polls/<int:poll_id>/status", methods=["PATCH"])
    @require_admin
    def handle_toggle_poll_status(poll_id: int):
        user: AuthenticatedUserContext = flask_global_context.authenticated_user_context
        payload: Dict[str, Any] = request.get_json(silent=True) or {}
        ok, msg = service.toggle_poll_status(
            user.society_id, poll_id, str(payload.get("poll_status") or "")  # type: ignore
        )
        return jsonify({"success": ok, "message": msg}), (200 if ok else 400)

    @community_blueprint.route("/polls/<int:poll_id>/vote", methods=["POST"])
    @require_resident
    def handle_vote_on_poll(poll_id: int):
        user: AuthenticatedUserContext = flask_global_context.authenticated_user_context
        if not user.flat_id:
            return jsonify({"success": False, "message": "No flat associated with user."}), 400
        payload: Dict[str, Any] = request.get_json(silent=True) or {}
        option_ids = payload.get("option_ids") or []
        ok, msg = service.vote_on_poll(
            society_id=user.society_id,  # type: ignore
            poll_id=poll_id,
            flat_id=user.flat_id,
            user_id=user.user_id,
            option_ids=option_ids,
        )
        return jsonify({"success": ok, "message": msg}), (200 if ok else 400)

    # -------------------------------------------------------------------------
    # Society Document Vault
    # -------------------------------------------------------------------------

    @community_blueprint.route("/documents", methods=["GET"])
    @require_member_or_admin
    def handle_list_documents():
        user: AuthenticatedUserContext = flask_global_context.authenticated_user_context
        resident_type = None
        if user.user_role == "RESIDENT":
            from backend_api.database.mysql_connection_pool_manager import database_read_scope

            with database_read_scope() as cursor:
                cursor.execute(
                    "SELECT resident_type FROM users WHERE user_id = %s LIMIT 1",
                    (user.user_id,),
                )
                row = cursor.fetchone()
                resident_type = row.get("resident_type") if row else "TENANT"
        rows = service.list_documents(user.society_id, resident_type=resident_type)  # type: ignore
        return jsonify({"success": True, "data": rows}), 200

    @community_blueprint.route("/documents", methods=["POST"])
    @require_admin
    def handle_upload_document():
        user: AuthenticatedUserContext = flask_global_context.authenticated_user_context
        payload: Dict[str, Any] = request.get_json(silent=True) or {}
        try:
            ok, msg, doc_id = service.upload_document(
                user.society_id, user.user_id, payload  # type: ignore
            )
            return (
                jsonify({"success": ok, "message": msg, "data": {"document_id": doc_id}}),
                (201 if ok else 400),
            )
        except ValueError as err:
            return jsonify({"success": False, "message": str(err)}), 400

    @community_blueprint.route("/documents/<int:document_id>", methods=["DELETE"])
    @require_admin
    def handle_delete_document(document_id: int):
        user: AuthenticatedUserContext = flask_global_context.authenticated_user_context
        ok, msg = service.delete_document(user.society_id, document_id)  # type: ignore
        return jsonify({"success": ok, "message": msg}), (200 if ok else 404)

    # -------------------------------------------------------------------------
    # Emergency Contacts
    # -------------------------------------------------------------------------

    @community_blueprint.route("/emergency-contacts", methods=["GET"])
    @require_member_or_admin
    def handle_list_emergency_contacts():
        user: AuthenticatedUserContext = flask_global_context.authenticated_user_context
        rows = service.list_emergency_contacts(user.society_id)  # type: ignore
        return jsonify({"success": True, "data": rows}), 200

    @community_blueprint.route("/emergency-contacts", methods=["POST"])
    @require_admin
    def handle_create_emergency_contact():
        user: AuthenticatedUserContext = flask_global_context.authenticated_user_context
        payload: Dict[str, Any] = request.get_json(silent=True) or {}
        ok, msg, contact_id = service.create_emergency_contact(user.society_id, payload)  # type: ignore
        return (
            jsonify({"success": ok, "message": msg, "data": {"contact_id": contact_id}}),
            (201 if ok else 400),
        )

    @community_blueprint.route("/emergency-contacts/<int:contact_id>", methods=["DELETE"])
    @require_admin
    def handle_delete_emergency_contact(contact_id: int):
        user: AuthenticatedUserContext = flask_global_context.authenticated_user_context
        ok, msg = service.delete_emergency_contact(user.society_id, contact_id)  # type: ignore
        return jsonify({"success": ok, "message": msg}), (200 if ok else 404)

    return community_blueprint
