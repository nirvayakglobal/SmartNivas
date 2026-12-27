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
from backend_api.middlewares.tenant_privacy_and_entitlement_middleware import (
    require_society_permission,
)
from backend_api.database.mysql_connection_pool_manager import database_read_scope
from backend_api.services.committee_rbac_service import CommitteeRbacService
from backend_api.services.society_administration_service import (
    SocietyAdministrationService,
)
from backend_api.services.society_billing_service import SocietyBillingService
from backend_api.services.flat_family_member_service import FlatFamilyMemberService
from backend_api.services.amenity_and_vehicle_service import AmenityAndVehicleService


def create_resident_member_blueprint(
    gate_service: Optional[GateSecurityOperationsService] = None,
    topology_repository: Optional[SocietyTopologyAndUserRepository] = None,
) -> Blueprint:
    member_blueprint = Blueprint("resident_member_app", __name__)
    service = gate_service or GateSecurityOperationsService()
    topo_repo = topology_repository or SocietyTopologyAndUserRepository()
    rbac_service = CommitteeRbacService()
    admin_service = SocietyAdministrationService(topology_repository=topo_repo)
    billing_service = SocietyBillingService()
    family_member_service = FlatFamilyMemberService(society_topology_repository=topo_repo)
    amenity_vehicle_service = AmenityAndVehicleService()

    def _resolve_effective_flat_id(user: AuthenticatedUserContext) -> Optional[int]:
        """Resolves active flat_id, validating X-Flat-Id or ?flat_id= against user's flats."""
        raw_override = request.headers.get("X-Flat-Id") or request.args.get("flat_id")
        if raw_override is not None and str(raw_override).strip() != "":
            try:
                requested_flat_id = int(raw_override)
            except (TypeError, ValueError):
                return user.flat_id
            if user.society_id is not None:
                with database_read_scope() as database_cursor:
                    user_flats = topo_repo.get_user_flats_with_wings(
                        database_cursor=database_cursor,
                        user_id=user.user_id,
                        society_id=user.society_id,
                        primary_flat_id=user.flat_id,
                    )
                allowed_ids = {int(f["flat_id"]) for f in user_flats if f.get("flat_id") is not None}
                if requested_flat_id in allowed_ids:
                    return requested_flat_id
                return None
        return user.flat_id

    @member_blueprint.route("/pending-visitors", methods=["GET"])
    @require_society_permission(allowed_roles=["RESIDENT", "SOCIETY_ADMIN"])
    def handle_get_pending_visitors():
        user: AuthenticatedUserContext = (
            flask_global_context.authenticated_user_context
        )
        effective_flat_id = _resolve_effective_flat_id(user)
        if not effective_flat_id:
            return jsonify({"success": False, "message": "No flat associated with user."}), 400

        pending = service.get_pending_visitor_approvals(effective_flat_id)
        return jsonify({"success": True, "data": pending}), 200

    @member_blueprint.route("/decide-visitor", methods=["POST"])
    @require_society_permission(allowed_roles=["RESIDENT", "SOCIETY_ADMIN"])
    def handle_decide_visitor():
        user: AuthenticatedUserContext = (
            flask_global_context.authenticated_user_context
        )
        effective_flat_id = _resolve_effective_flat_id(user)
        if not effective_flat_id:
            return jsonify({"success": False, "message": "No flat associated with user."}), 400
        data = request.get_json(silent=True) or {}
        visit_log_id = data.get("visit_log_id")
        decision = data.get("decision")  # APPROVED, DENIED, LEAVE_AT_GATE

        if not visit_log_id or not decision:
            return jsonify({"success": False, "message": "visit_log_id and decision are required."}), 400

        try:
            parsed_visit_log_id = int(visit_log_id)
        except (TypeError, ValueError):
            return jsonify({"success": False, "message": "visit_log_id must be a valid integer."}), 400

        if str(decision).upper().strip() == "LEAVE_AT_GATE":
            entitlements = getattr(flask_global_context, "society_entitlements", None) or {}
            if not entitlements.get("enable_leave_at_gate", False):
                return jsonify({
                    "success": False,
                    "error_code": "FEATURE_DISABLED_BY_PLAN",
                    "message": "Leave at Gate is disabled for your society's subscription plan.",
                }), 403

        success, msg = service.decide_visitor_approval(
            visit_log_id=parsed_visit_log_id,
            resident_user_id=user.user_id,
            decision=str(decision),
            flat_id=effective_flat_id,
            society_id=user.society_id,
        )

        if not success:
            return jsonify({"success": False, "message": msg}), 400

        return jsonify({"success": True, "message": msg}), 200

    @member_blueprint.route("/pre-approve-guest", methods=["POST"])
    @require_society_permission(allowed_roles=["RESIDENT", "SOCIETY_ADMIN"], required_feature_flag="enable_preapproval_passcode")
    def handle_pre_approve_guest():
        user: AuthenticatedUserContext = (
            flask_global_context.authenticated_user_context
        )
        effective_flat_id = _resolve_effective_flat_id(user)
        if not effective_flat_id:
            return jsonify({"success": False, "message": "No flat associated with user."}), 400

        data = request.get_json(silent=True) or {}
        visitor_name = data.get("expected_visitor_name")
        visitor_category = data.get("visitor_category", "GUEST")
        valid_hours = data.get("valid_hours", 12)
        company_name = data.get("company_brand_name")

        try:
            parsed_valid_hours = int(valid_hours)
        except (TypeError, ValueError):
            return jsonify({"success": False, "message": "valid_hours must be a valid integer."}), 400

        success, msg, result = service.create_guest_preapproval(
            society_id=user.society_id,
            flat_id=effective_flat_id,
            resident_user_id=user.user_id,
            expected_visitor_name=visitor_name,
            visitor_category=visitor_category,
            valid_hours=parsed_valid_hours,
            company_brand_name=company_name,
        )

        if not success:
            return jsonify({"success": False, "message": msg}), 400

        return jsonify({"success": True, "message": msg, "data": result}), 201

    @member_blueprint.route("/activity-history", methods=["GET"])
    @require_society_permission(allowed_roles=["RESIDENT", "SOCIETY_ADMIN"])
    def handle_get_activity_history():
        user: AuthenticatedUserContext = (
            flask_global_context.authenticated_user_context
        )
        effective_flat_id = _resolve_effective_flat_id(user)
        if not effective_flat_id:
            return jsonify({"success": False, "message": "No flat associated with user."}), 400

        history = service.get_resident_activity_history(effective_flat_id)
        return jsonify({"success": True, "data": history}), 200

    @member_blueprint.route("/dashboard-summary", methods=["GET"])
    @require_jwt_authentication
    def handle_get_dashboard_summary():
        user: AuthenticatedUserContext = (
            flask_global_context.authenticated_user_context
        )
        pending_visitors = []
        if user.flat_id:
            pending_visitors = service.get_pending_visitor_approvals(user.flat_id)

        user_flats = []
        with database_read_scope() as database_cursor:
            user_flats = topo_repo.get_user_flats_with_wings(
                database_cursor=database_cursor,
                user_id=user.user_id,
                society_id=user.society_id,
                primary_flat_id=user.flat_id,
            )

        user_dict = user.to_dictionary()
        if user_flats:
            user_dict["wing_name"] = user_flats[0].get("wing_name")
            user_dict["flat_number"] = user_flats[0].get("flat_number")
            user_dict["flats"] = user_flats

        return jsonify({
            "success": True,
            "data": {
                "user": user_dict,
                "flat_id": user.flat_id,
                "flats": user_flats,
                "pending_visitors_count": len(pending_visitors),
                "pending_visitors": pending_visitors,
            }
        }), 200

    @member_blueprint.route("/access-profile", methods=["GET"])
    @require_jwt_authentication
    def handle_get_member_access_profile():
        authenticated_user: AuthenticatedUserContext = (
            flask_global_context.authenticated_user_context
        )
        with database_read_scope() as database_cursor:
            access_profile = rbac_service.resolve_user_access_profile_with_cursor(
                database_cursor=database_cursor,
                user_id=authenticated_user.user_id,
                society_id=authenticated_user.society_id,
                user_role=authenticated_user.user_role,
            )
        return jsonify({"success": True, "data": access_profile}), 200

    @member_blueprint.route("/committee/overview", methods=["GET"])
    @require_society_permission(
        allowed_roles=["SOCIETY_ADMIN", "RESIDENT"],
        required_mobile_permission="society_overview",
    )
    def handle_get_committee_overview():
        authenticated_user: AuthenticatedUserContext = (
            flask_global_context.authenticated_user_context
        )
        metrics_data = admin_service.retrieve_society_dashboard_metrics(
            society_id=authenticated_user.society_id  # type: ignore
        )
        return jsonify({"success": True, "data": metrics_data}), 200

    @member_blueprint.route("/committee/visitors", methods=["GET"])
    @require_society_permission(
        allowed_roles=["SOCIETY_ADMIN", "RESIDENT"],
        required_mobile_permission="society_visitors",
    )
    def handle_get_committee_society_visitors():
        authenticated_user: AuthenticatedUserContext = (
            flask_global_context.authenticated_user_context
        )
        visitor_logs = admin_service.retrieve_society_visitor_logs(
            society_id=authenticated_user.society_id  # type: ignore
        )
        return jsonify({"success": True, "data": visitor_logs}), 200

    @member_blueprint.route("/committee/notices", methods=["GET"])
    @require_society_permission(
        allowed_roles=["SOCIETY_ADMIN", "RESIDENT"],
        required_mobile_permission="society_notices",
        required_feature_flag="enable_notice_board",
    )
    def handle_get_committee_notices():
        authenticated_user: AuthenticatedUserContext = (
            flask_global_context.authenticated_user_context
        )
        notices_list = admin_service.retrieve_society_notices(
            society_id=authenticated_user.society_id  # type: ignore
        )
        return jsonify({"success": True, "data": notices_list}), 200

    @member_blueprint.route("/committee/notices", methods=["POST"])
    @require_society_permission(
        allowed_roles=["SOCIETY_ADMIN", "RESIDENT"],
        required_mobile_permission="society_notices",
        required_feature_flag="enable_notice_board",
    )
    def handle_publish_committee_notice():
        authenticated_user: AuthenticatedUserContext = (
            flask_global_context.authenticated_user_context
        )
        request_payload = request.get_json(silent=True) or {}
        notice_title = str(request_payload.get("notice_title") or "").strip()
        notice_body = str(request_payload.get("notice_body_content") or "").strip()
        if not notice_title or not notice_body:
            return (
                jsonify(
                    {
                        "success": False,
                        "message": "Notice title and body content are required.",
                    }
                ),
                400,
            )
        is_successful, response_message, notice_id = admin_service.publish_society_notice(
            society_id=authenticated_user.society_id,  # type: ignore
            admin_user_id=authenticated_user.user_id,
            notice_title=notice_title,
            notice_body_content=notice_body,
            attachments=request_payload.get("attachments"),
        )
        if not is_successful:
            return jsonify({"success": False, "message": response_message}), 400
        return (
            jsonify(
                {
                    "success": True,
                    "message": response_message,
                    "data": {"notice_id": notice_id},
                }
            ),
            201,
        )

    @member_blueprint.route("/committee/payment-submissions", methods=["GET"])
    @require_society_permission(
        allowed_roles=["SOCIETY_ADMIN", "RESIDENT"],
        required_mobile_permission="maintenance_approvals",
    )
    def handle_get_committee_payment_submissions():
        authenticated_user: AuthenticatedUserContext = (
            flask_global_context.authenticated_user_context
        )
        status_filter = request.args.get("status", "PENDING")
        rows = billing_service.list_payment_submissions(
            society_id=authenticated_user.society_id,  # type: ignore
            status_filter=status_filter,
        )
        return jsonify({"success": True, "data": rows}), 200

    @member_blueprint.route("/committee/payment-submissions/<int:submission_id>/approve", methods=["POST"])
    @require_society_permission(
        allowed_roles=["SOCIETY_ADMIN", "RESIDENT"],
        required_mobile_permission="maintenance_approvals",
    )
    def handle_committee_approve_payment_submission(submission_id: int):
        authenticated_user: AuthenticatedUserContext = (
            flask_global_context.authenticated_user_context
        )
        success, message, data = billing_service.approve_payment_submission(
            society_id=authenticated_user.society_id,  # type: ignore
            submission_id=submission_id,
            reviewer_user_id=authenticated_user.user_id,
        )
        return jsonify({"success": success, "message": message, "data": data}), (200 if success else 400)

    @member_blueprint.route("/committee/payment-submissions/bulk-approve", methods=["POST"])
    @require_society_permission(
        allowed_roles=["SOCIETY_ADMIN", "RESIDENT"],
        required_mobile_permission="maintenance_approvals",
    )
    def handle_committee_bulk_approve_payment_submissions():
        authenticated_user: AuthenticatedUserContext = (
            flask_global_context.authenticated_user_context
        )
        payload = request.get_json(silent=True) or {}
        submission_ids = payload.get("submission_ids") or []
        approve_all = bool(payload.get("approve_all_pending", False))
        success, message, data = billing_service.bulk_approve_payment_submissions(
            society_id=authenticated_user.society_id,  # type: ignore
            reviewer_user_id=authenticated_user.user_id,
            submission_ids=submission_ids,
            approve_all_pending=approve_all,
        )
        return jsonify({"success": success, "message": message, "data": data}), (200 if success else 400)

    @member_blueprint.route("/committee/payment-submissions/<int:submission_id>/reject", methods=["POST"])
    @require_society_permission(
        allowed_roles=["SOCIETY_ADMIN", "RESIDENT"],
        required_mobile_permission="maintenance_approvals",
    )
    def handle_committee_reject_payment_submission(submission_id: int):
        authenticated_user: AuthenticatedUserContext = (
            flask_global_context.authenticated_user_context
        )
        payload = request.get_json(silent=True) or {}
        reason = str(payload.get("rejection_reason") or "").strip()
        success, message = billing_service.reject_payment_submission(
            society_id=authenticated_user.society_id,  # type: ignore
            submission_id=submission_id,
            reviewer_user_id=authenticated_user.user_id,
            rejection_reason=reason,
        )
        return jsonify({"success": success, "message": message}), (200 if success else 400)

    @member_blueprint.route("/family-members", methods=["GET"])
    @require_society_permission(allowed_roles=["RESIDENT", "SOCIETY_ADMIN"])
    def handle_list_flat_family_members():
        authenticated_user: AuthenticatedUserContext = (
            flask_global_context.authenticated_user_context
        )
        effective_flat_id = _resolve_effective_flat_id(authenticated_user)
        if not authenticated_user.society_id or not effective_flat_id:
            return jsonify({"success": False, "message": "No flat associated with user."}), 400

        is_successful, response_message, response_data = (
            family_member_service.list_flat_members(
                actor_user_id=authenticated_user.user_id,
                society_id=authenticated_user.society_id,
                flat_id=effective_flat_id,
            )
        )
        return (
            jsonify(
                {
                    "success": is_successful,
                    "message": response_message,
                    "data": response_data,
                }
            ),
            (200 if is_successful else 403),
        )

    @member_blueprint.route("/family-members", methods=["POST"])
    @require_society_permission(allowed_roles=["RESIDENT", "SOCIETY_ADMIN"])
    def handle_add_flat_family_member():
        authenticated_user: AuthenticatedUserContext = (
            flask_global_context.authenticated_user_context
        )
        effective_flat_id = _resolve_effective_flat_id(authenticated_user)
        if not authenticated_user.society_id or not effective_flat_id:
            return jsonify({"success": False, "message": "No flat associated with user."}), 400

        request_payload: Dict[str, Any] = request.get_json(silent=True) or {}
        full_name: str = str(request_payload.get("full_name") or "").strip()
        if not full_name:
            return jsonify({"success": False, "message": "Member full name is required."}), 400

        is_successful, response_message, response_data = (
            family_member_service.add_flat_family_member(
                actor_user_id=authenticated_user.user_id,
                society_id=authenticated_user.society_id,
                flat_id=effective_flat_id,
                full_name=full_name,
                phone_number=request_payload.get("phone_number"),
                relationship_type=str(request_payload.get("relationship_type") or "OTHER"),
                stays_regularly=bool(request_payload.get("stays_regularly", True)),
                receive_security_alerts=bool(
                    request_payload.get("receive_security_alerts", True)
                ),
            )
        )
        return (
            jsonify(
                {
                    "success": is_successful,
                    "message": response_message,
                    "data": response_data,
                }
            ),
            (201 if is_successful else 400),
        )

    @member_blueprint.route("/family-members/<int:member_user_id>", methods=["PUT"])
    @require_society_permission(allowed_roles=["RESIDENT", "SOCIETY_ADMIN"])
    def handle_update_flat_family_member(member_user_id: int):
        authenticated_user: AuthenticatedUserContext = (
            flask_global_context.authenticated_user_context
        )
        effective_flat_id = _resolve_effective_flat_id(authenticated_user)
        if not authenticated_user.society_id or not effective_flat_id:
            return jsonify({"success": False, "message": "No flat associated with user."}), 400

        request_payload: Dict[str, Any] = request.get_json(silent=True) or {}
        full_name: str = str(request_payload.get("full_name") or "").strip()
        if not full_name:
            return jsonify({"success": False, "message": "Member full name is required."}), 400

        is_successful, response_message, response_data = (
            family_member_service.update_flat_family_member(
                actor_user_id=authenticated_user.user_id,
                society_id=authenticated_user.society_id,
                flat_id=effective_flat_id,
                member_user_id=member_user_id,
                full_name=full_name,
                phone_number=request_payload.get("phone_number"),
                relationship_type=str(request_payload.get("relationship_type") or "OTHER"),
                stays_regularly=bool(request_payload.get("stays_regularly", True)),
                receive_security_alerts=bool(
                    request_payload.get("receive_security_alerts", True)
                ),
            )
        )
        return (
            jsonify(
                {
                    "success": is_successful,
                    "message": response_message,
                    "data": response_data,
                }
            ),
            (200 if is_successful else 400),
        )

    @member_blueprint.route("/family-members/<int:member_user_id>", methods=["DELETE"])
    @require_society_permission(allowed_roles=["RESIDENT", "SOCIETY_ADMIN"])
    def handle_remove_flat_family_member(member_user_id: int):
        authenticated_user: AuthenticatedUserContext = (
            flask_global_context.authenticated_user_context
        )
        effective_flat_id = _resolve_effective_flat_id(authenticated_user)
        if not authenticated_user.society_id or not effective_flat_id:
            return jsonify({"success": False, "message": "No flat associated with user."}), 400

        is_successful, response_message = (
            family_member_service.remove_flat_family_member(
                actor_user_id=authenticated_user.user_id,
                society_id=authenticated_user.society_id,
                flat_id=effective_flat_id,
                member_user_id=member_user_id,
            )
        )
        return (
            jsonify({"success": is_successful, "message": response_message}),
            (200 if is_successful else 400),
        )

    @member_blueprint.route("/amenities/bookings", methods=["GET"])
    @require_society_permission(allowed_roles=["RESIDENT", "SOCIETY_ADMIN"])
    def handle_get_member_amenity_bookings():
        user: AuthenticatedUserContext = flask_global_context.authenticated_user_context
        effective_flat_id = _resolve_effective_flat_id(user)
        if not user.society_id or not effective_flat_id:
            return jsonify({"success": False, "message": "No flat associated with user."}), 400
        rows = amenity_vehicle_service.get_flat_amenity_bookings(user.society_id, effective_flat_id)
        return jsonify({"success": True, "data": rows}), 200

    @member_blueprint.route("/amenities/bookings", methods=["POST"])
    @require_society_permission(allowed_roles=["RESIDENT", "SOCIETY_ADMIN"])
    def handle_create_member_amenity_booking():
        user: AuthenticatedUserContext = flask_global_context.authenticated_user_context
        effective_flat_id = _resolve_effective_flat_id(user)
        if not user.society_id or not effective_flat_id:
            return jsonify({"success": False, "message": "No flat associated with user."}), 400
        payload: Dict[str, Any] = request.get_json(silent=True) or {}
        ok, msg, data = amenity_vehicle_service.book_amenity(
            user.society_id, effective_flat_id, user.user_id, payload
        )
        return jsonify({"success": ok, "message": msg, "data": data}), (201 if ok else 400)

    @member_blueprint.route("/vehicles", methods=["GET"])
    @require_society_permission(allowed_roles=["RESIDENT", "SOCIETY_ADMIN"])
    def handle_get_member_vehicles():
        user: AuthenticatedUserContext = flask_global_context.authenticated_user_context
        effective_flat_id = _resolve_effective_flat_id(user)
        if not user.society_id or not effective_flat_id:
            return jsonify({"success": False, "message": "No flat associated with user."}), 400
        rows = amenity_vehicle_service.get_flat_vehicles(user.society_id, effective_flat_id)
        return jsonify({"success": True, "data": rows}), 200

    @member_blueprint.route("/vehicles", methods=["POST"])
    @require_society_permission(allowed_roles=["RESIDENT", "SOCIETY_ADMIN"])
    def handle_create_member_vehicle():
        user: AuthenticatedUserContext = flask_global_context.authenticated_user_context
        effective_flat_id = _resolve_effective_flat_id(user)
        if not user.society_id or not effective_flat_id:
            return jsonify({"success": False, "message": "No flat associated with user."}), 400
        payload: Dict[str, Any] = request.get_json(silent=True) or {}
        ok, msg, data = amenity_vehicle_service.register_vehicle(
            user.society_id, effective_flat_id, user.user_id, payload
        )
        return jsonify({"success": ok, "message": msg, "data": data}), (201 if ok else 400)

    @member_blueprint.route("/visitor-parking", methods=["GET"])
    @require_society_permission(allowed_roles=["RESIDENT", "SOCIETY_ADMIN"])
    def handle_get_member_visitor_parking():
        user: AuthenticatedUserContext = flask_global_context.authenticated_user_context
        effective_flat_id = _resolve_effective_flat_id(user)
        if not user.society_id or not effective_flat_id:
            return jsonify({"success": False, "message": "No flat associated with user."}), 400
        rows = amenity_vehicle_service.get_visitor_parking_passes(user.society_id, effective_flat_id)
        return jsonify({"success": True, "data": rows}), 200

    @member_blueprint.route("/visitor-parking", methods=["POST"])
    @require_society_permission(allowed_roles=["RESIDENT", "SOCIETY_ADMIN"])
    def handle_create_member_visitor_parking():
        user: AuthenticatedUserContext = flask_global_context.authenticated_user_context
        effective_flat_id = _resolve_effective_flat_id(user)
        if not user.society_id or not effective_flat_id:
            return jsonify({"success": False, "message": "No flat associated with user."}), 400
        payload: Dict[str, Any] = request.get_json(silent=True) or {}
        ok, msg, data = amenity_vehicle_service.reserve_visitor_parking(
            user.society_id, effective_flat_id, user.user_id, payload
        )
        return jsonify({"success": ok, "message": msg, "data": data}), (201 if ok else 400)

    @member_blueprint.route("/ads", methods=["GET"])
    @require_society_permission(allowed_roles=["RESIDENT", "SOCIETY_ADMIN"])
    def handle_get_member_active_ads():
        authenticated_user: AuthenticatedUserContext = (
            flask_global_context.authenticated_user_context
        )
        if not authenticated_user.society_id:
            return jsonify({"success": False, "message": "No society associated with user."}), 400

        from backend_api.services.society_advertisement_service import (
            SocietyAdvertisementService,
        )

        advertisement_service = SocietyAdvertisementService()
        try:
            active_ads = advertisement_service.list_member_active_ads(
                society_id=authenticated_user.society_id,
                user_id=authenticated_user.user_id,
            )
            return jsonify({"success": True, "advertisements": active_ads}), 200
        except Exception as server_error:
            return jsonify({"success": False, "message": str(server_error)}), 500

    @member_blueprint.route("/ads/<int:ad_id>/track", methods=["POST"])
    @require_society_permission(allowed_roles=["RESIDENT", "SOCIETY_ADMIN"])
    def handle_track_member_ad_event(ad_id: int):
        authenticated_user: AuthenticatedUserContext = (
            flask_global_context.authenticated_user_context
        )
        if not authenticated_user.society_id:
            return jsonify({"success": False, "message": "No society associated with user."}), 400

        from backend_api.services.society_advertisement_service import (
            SocietyAdvertisementService,
        )

        request_payload = request.get_json() or {}
        event_type: str = str(request_payload.get("event_type") or "CLICK")
        advertisement_service = SocietyAdvertisementService()
        try:
            advertisement_service.track_member_ad_event(
                society_id=authenticated_user.society_id,
                ad_id=ad_id,
                event_type=event_type,
            )
            return jsonify({"success": True}), 200
        except LookupError as not_found_error:
            return jsonify({"success": False, "message": str(not_found_error)}), 404
        except ValueError as validation_error:
            return jsonify({"success": False, "message": str(validation_error)}), 400
        except Exception as server_error:
            return jsonify({"success": False, "message": str(server_error)}), 500

    @member_blueprint.route("/ads/<int:ad_id>/feedback", methods=["POST"])
    @require_society_permission(allowed_roles=["RESIDENT", "SOCIETY_ADMIN"])
    def handle_submit_member_ad_feedback(ad_id: int):
        authenticated_user: AuthenticatedUserContext = (
            flask_global_context.authenticated_user_context
        )
        if not authenticated_user.society_id:
            return jsonify({"success": False, "message": "No society associated with user."}), 400

        from backend_api.services.society_advertisement_service import (
            SocietyAdvertisementService,
        )

        request_payload = request.get_json() or {}
        feedback_type: str = str(request_payload.get("feedback_type") or "")
        advertisement_service = SocietyAdvertisementService()
        try:
            feedback_result = advertisement_service.submit_member_ad_feedback(
                society_id=authenticated_user.society_id,
                ad_id=ad_id,
                user_id=authenticated_user.user_id,
                feedback_type=feedback_type,
            )
            return jsonify({"success": True, "data": feedback_result}), 200
        except LookupError as not_found_error:
            return jsonify({"success": False, "message": str(not_found_error)}), 404
        except ValueError as validation_error:
            return jsonify({"success": False, "message": str(validation_error)}), 400
        except Exception as server_error:
            return jsonify({"success": False, "message": str(server_error)}), 500

    return member_blueprint
