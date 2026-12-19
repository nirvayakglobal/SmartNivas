"""
Smart Nivas - Society Daily Staff & Helper Controller
Flask Blueprint exposing REST endpoints for Daily Staff & Helper Management.
"""

from typing import Optional
from flask import Blueprint, request, jsonify, Response, g as flask_global_context
from backend_api.services.society_daily_staff_service import SocietyDailyStaffService
from backend_api.middlewares.jwt_authentication_middleware import (
    AuthenticatedUserContext,
)
from backend_api.middlewares.tenant_privacy_and_entitlement_middleware import (
    require_society_permission,
)


def create_society_daily_staff_blueprint(
    staff_service: Optional[SocietyDailyStaffService] = None,
) -> Blueprint:
    blueprint = Blueprint("society_daily_staff_controller", __name__)
    if staff_service is None:
        staff_service = SocietyDailyStaffService()

    require_admin_or_guard = require_society_permission(
        allowed_roles=["SOCIETY_ADMIN", "GUARD", "GATE_SECURITY_GUARD"]
    )
    require_any_member = require_society_permission(
        allowed_roles=["SOCIETY_ADMIN", "GUARD", "GATE_SECURITY_GUARD", "RESIDENT"]
    )
    require_admin_only = require_society_permission(
        allowed_roles=["SOCIETY_ADMIN"],
        required_permission="staff",
    )

    # ----------------------------------------------------
    # Configuration Endpoints
    # ----------------------------------------------------
    @blueprint.route("/config", methods=["GET"])
    @require_admin_only
    def get_staff_configuration():
        user_context: AuthenticatedUserContext = (
            flask_global_context.authenticated_user_context
        )
        society_id = user_context.society_id
        config = staff_service.get_staff_config(society_id)
        return jsonify({"success": True, "data": config}), 200

    @blueprint.route("/config", methods=["PUT"])
    @require_admin_only
    def update_staff_configuration():
        user_context: AuthenticatedUserContext = (
            flask_global_context.authenticated_user_context
        )
        society_id = user_context.society_id
        payload = request.get_json() or {}
        try:
            updated_config = staff_service.update_staff_config(society_id, payload)
            return (
                jsonify(
                    {
                        "success": True,
                        "data": updated_config,
                        "message": "Staff rules updated successfully.",
                    }
                ),
                200,
            )
        except Exception as e:
            return jsonify({"success": False, "message": str(e)}), 400

    # ----------------------------------------------------
    # Staff Roster Endpoints
    # ----------------------------------------------------
    @blueprint.route("", methods=["GET"])
    @require_any_member
    def list_staff_roster():
        user_context: AuthenticatedUserContext = (
            flask_global_context.authenticated_user_context
        )
        society_id = user_context.society_id
        role_category = request.args.get("category", "ALL")
        status = request.args.get("status", "ALL")
        search = request.args.get("search", "")

        roster = staff_service.get_staff_roster(
            society_id=society_id,
            role_category=role_category,
            status=status,
            search_query=search,
        )
        if user_context.user_role == "RESIDENT":
            redacted_roster = []
            for staff_item in roster:
                sanitized_assignments = [
                    {
                        "assignment_id": assignment.get("assignment_id"),
                        "flat_id": assignment.get("flat_id"),
                        "flat_number": assignment.get("flat_number"),
                        "start_date": assignment.get("start_date"),
                    }
                    for assignment in (staff_item.get("assigned_flats") or [])
                ]
                redacted_roster.append(
                    {
                        "staff_id": staff_item.get("staff_id"),
                        "society_id": staff_item.get("society_id"),
                        "full_name": staff_item.get("full_name"),
                        "phone_number": staff_item.get("phone_number"),
                        "role_category": staff_item.get("role_category"),
                        "gender": staff_item.get("gender"),
                        "photo_url": staff_item.get("photo_url"),
                        "is_id_proof_verified": staff_item.get("is_id_proof_verified"),
                        "police_verification_status": staff_item.get("police_verification_status"),
                        "status": staff_item.get("status"),
                        "assigned_flats": sanitized_assignments,
                        "is_currently_inside": staff_item.get("is_currently_inside"),
                        "current_entry_timestamp": staff_item.get("current_entry_timestamp"),
                        "current_entry_gate": staff_item.get("current_entry_gate"),
                        "active_log_id": staff_item.get("active_log_id"),
                    }
                )
            roster = redacted_roster
        elif user_context.user_role in {"GUARD", "GATE_SECURITY_GUARD"}:
            for staff_item in roster:
                staff_item["assigned_flats"] = [
                    {
                        "assignment_id": assignment.get("assignment_id"),
                        "flat_id": assignment.get("flat_id"),
                        "flat_number": assignment.get("flat_number"),
                        "resident_name": assignment.get("resident_name"),
                        "start_date": assignment.get("start_date"),
                    }
                    for assignment in (staff_item.get("assigned_flats") or [])
                ]
        return jsonify({"success": True, "data": roster, "count": len(roster)}), 200

    @blueprint.route("/<staff_id>", methods=["GET"])
    @require_admin_or_guard
    def get_staff_details(staff_id):
        user_context: AuthenticatedUserContext = (
            flask_global_context.authenticated_user_context
        )
        society_id = user_context.society_id
        staff = staff_service.get_staff_detail(society_id, staff_id)
        if not staff:
            return jsonify({"success": False, "message": "Staff member not found."}), 404
        return jsonify({"success": True, "data": staff}), 200

    @blueprint.route("", methods=["POST"])
    @require_any_member
    def register_new_staff():
        user_context: AuthenticatedUserContext = (
            flask_global_context.authenticated_user_context
        )
        society_id = user_context.society_id
        payload = request.get_json() or {}
        if user_context.user_role == "RESIDENT":
            payload["status"] = "Pending_KYC"
            payload["is_id_proof_verified"] = False
            if not payload.get("assigned_flats") and (payload.get("flat_number") or user_context.flat_id):
                payload["assigned_flats"] = [
                    {
                        "flat_id": payload.get("flat_id") or user_context.flat_id,
                        "flat_number": payload.get("flat_number") or str(user_context.flat_id),
                        "resident_name": payload.get("resident_name") or user_context.full_name,
                        "resident_phone": payload.get("resident_phone") or user_context.phone_number,
                    }
                ]
        try:
            new_staff = staff_service.register_staff_member(society_id, payload)
            return (
                jsonify(
                    {
                        "success": True,
                        "data": new_staff,
                        "message": "Staff registered and sent for Admin approval."
                        if user_context.user_role == "RESIDENT"
                        else "Staff registered successfully.",
                    }
                ),
                201,
            )
        except ValueError as ve:
            return jsonify({"success": False, "message": str(ve)}), 400
        except Exception as e:
            return jsonify({"success": False, "message": f"Server error: {str(e)}"}), 500

    @blueprint.route("/<staff_id>/approve", methods=["POST"])
    @require_admin_only
    def approve_staff_member(staff_id):
        user_context: AuthenticatedUserContext = (
            flask_global_context.authenticated_user_context
        )
        try:
            approved = staff_service.approve_staff_member(user_context.society_id, staff_id)
            return (
                jsonify(
                    {
                        "success": True,
                        "data": approved,
                        "message": f"Staff approved. 4-digit gate code: {approved.get('pass_code')}",
                    }
                ),
                200,
            )
        except ValueError as ve:
            return jsonify({"success": False, "message": str(ve)}), 400
        except Exception as e:
            return jsonify({"success": False, "message": f"Server error: {str(e)}"}), 500

    @blueprint.route("/<staff_id>/link-flat", methods=["POST"])
    @require_any_member
    def link_staff_to_flat(staff_id):
        user_context: AuthenticatedUserContext = (
            flask_global_context.authenticated_user_context
        )
        payload = request.get_json() or {}
        if user_context.user_role == "RESIDENT":
            flat_id = user_context.flat_id
            flat_number = str(payload.get("flat_number") or flat_id or "")
            if not flat_id:
                return jsonify({"success": False, "message": "No flat associated with user."}), 400
        else:
            flat_id = payload.get("flat_id") or user_context.flat_id
            flat_number = payload.get("flat_number") or str(flat_id or "")
        if not flat_number:
            return jsonify({"success": False, "message": "flat_number is required."}), 400
        try:
            updated = staff_service.link_flat_to_staff(
                society_id=user_context.society_id,
                staff_id=staff_id,
                flat_id=flat_id,
                flat_number=flat_number,
                resident_name=payload.get("resident_name") or user_context.full_name,
                resident_phone=payload.get("resident_phone") or user_context.phone_number,
            )
            return jsonify({"success": True, "data": updated, "message": "Staff linked to flat."}), 200
        except ValueError as ve:
            return jsonify({"success": False, "message": str(ve)}), 400
        except Exception as e:
            return jsonify({"success": False, "message": f"Server error: {str(e)}"}), 500

    @blueprint.route("/<staff_id>/link-flat", methods=["DELETE"])
    @require_any_member
    def unlink_staff_from_flat(staff_id):
        user_context: AuthenticatedUserContext = (
            flask_global_context.authenticated_user_context
        )
        payload = request.get_json(silent=True) or {}
        if user_context.user_role == "RESIDENT":
            if not user_context.flat_id:
                return jsonify({"success": False, "message": "No flat associated with user."}), 400
            flat_number = str(user_context.flat_id)
            roster = staff_service.get_staff_roster(society_id=user_context.society_id)
            matching_staff = next((s for s in roster if str(s.get("staff_id")) == str(staff_id)), None)
            if matching_staff:
                own_assignment = next(
                    (
                        a for a in (matching_staff.get("assigned_flats") or [])
                        if str(a.get("flat_id")) == str(user_context.flat_id)
                    ),
                    None,
                )
                if own_assignment and own_assignment.get("flat_number"):
                    flat_number = str(own_assignment["flat_number"])
        else:
            flat_number = payload.get("flat_number") or request.args.get("flat_number") or str(user_context.flat_id or "")
        if not flat_number:
            return jsonify({"success": False, "message": "flat_number is required."}), 400
        try:
            updated = staff_service.unlink_flat_from_staff(
                society_id=user_context.society_id,
                staff_id=staff_id,
                flat_number=flat_number,
            )
            return jsonify({"success": True, "data": updated, "message": "Staff unlinked from flat."}), 200
        except Exception as e:
            return jsonify({"success": False, "message": f"Server error: {str(e)}"}), 500

    @blueprint.route("/verify-code", methods=["POST"])
    @require_admin_or_guard
    def verify_staff_pass_code():
        user_context: AuthenticatedUserContext = (
            flask_global_context.authenticated_user_context
        )
        payload = request.get_json() or {}
        pass_code = payload.get("pass_code") or payload.get("code") or ""
        gate_name = payload.get("gate_name") or "Main Gate"
        try:
            result = staff_service.verify_code_and_toggle_gate(
                society_id=user_context.society_id,
                raw_code=str(pass_code),
                gate_name=gate_name,
                guard_id=str(user_context.user_id) if user_context.user_id else None,
            )
            return jsonify({"success": True, "data": result}), 200
        except ValueError as ve:
            return jsonify({"success": False, "message": str(ve)}), 400
        except Exception as e:
            return jsonify({"success": False, "message": f"Server error: {str(e)}"}), 500

    @blueprint.route("/<staff_id>", methods=["PUT"])
    @require_admin_only
    def update_staff_profile(staff_id):
        user_context: AuthenticatedUserContext = (
            flask_global_context.authenticated_user_context
        )
        society_id = user_context.society_id
        payload = request.get_json() or {}
        try:
            updated_staff = staff_service.update_staff_member(society_id, staff_id, payload)
            return (
                jsonify(
                    {
                        "success": True,
                        "data": updated_staff,
                        "message": "Staff profile updated successfully.",
                    }
                ),
                200,
            )
        except ValueError as ve:
            return jsonify({"success": False, "message": str(ve)}), 400
        except Exception as e:
            return jsonify({"success": False, "message": f"Server error: {str(e)}"}), 500

    # ----------------------------------------------------
    # Blacklist & Unblacklist Actions
    # ----------------------------------------------------
    @blueprint.route("/<staff_id>/blacklist", methods=["POST"])
    @require_admin_only
    def blacklist_staff_member(staff_id):
        user_context: AuthenticatedUserContext = (
            flask_global_context.authenticated_user_context
        )
        society_id = user_context.society_id
        admin_id = user_context.user_id
        admin_name = getattr(user_context, "full_name", None) or getattr(
            user_context, "username", "Society Admin"
        )

        payload = request.get_json() or {}
        reason = payload.get("reason", "")
        try:
            updated_staff = staff_service.blacklist_staff(
                society_id=society_id,
                staff_id=staff_id,
                reason=reason,
                admin_id=str(admin_id),
                admin_name=admin_name,
            )
            return (
                jsonify(
                    {
                        "success": True,
                        "data": updated_staff,
                        "message": "Staff member has been blacklisted and access revoked.",
                    }
                ),
                200,
            )
        except ValueError as ve:
            return jsonify({"success": False, "message": str(ve)}), 400
        except Exception as e:
            return jsonify({"success": False, "message": f"Server error: {str(e)}"}), 500

    @blueprint.route("/<staff_id>/unblacklist", methods=["POST"])
    @require_admin_only
    def unblacklist_staff_member(staff_id):
        user_context: AuthenticatedUserContext = (
            flask_global_context.authenticated_user_context
        )
        society_id = user_context.society_id
        admin_id = user_context.user_id
        admin_name = getattr(user_context, "full_name", None) or getattr(
            user_context, "username", "Society Admin"
        )

        payload = request.get_json() or {}
        reason = payload.get("reason", "")
        try:
            updated_staff = staff_service.unblacklist_staff(
                society_id=society_id,
                staff_id=staff_id,
                reason=reason,
                admin_id=str(admin_id),
                admin_name=admin_name,
            )
            return (
                jsonify(
                    {
                        "success": True,
                        "data": updated_staff,
                        "message": "Staff member reinstated (set to Inactive pending review).",
                    }
                ),
                200,
            )
        except ValueError as ve:
            return jsonify({"success": False, "message": str(ve)}), 400
        except Exception as e:
            return jsonify({"success": False, "message": f"Server error: {str(e)}"}), 500

    # ----------------------------------------------------
    # Gate Attendance Actions & Real-Time Feed
    # ----------------------------------------------------
    @blueprint.route("/live-attendance", methods=["GET"])
    @require_any_member
    def get_live_attendance():
        user_context: AuthenticatedUserContext = (
            flask_global_context.authenticated_user_context
        )
        society_id = user_context.society_id
        feed = staff_service.get_live_attendance_feed(society_id)
        return jsonify({"success": True, "data": feed, "count": len(feed)}), 200

    @blueprint.route("/gate-checkin", methods=["POST"])
    @require_admin_or_guard
    def record_gate_entry():
        user_context: AuthenticatedUserContext = (
            flask_global_context.authenticated_user_context
        )
        society_id = user_context.society_id
        guard_id = user_context.user_id

        payload = request.get_json() or {}
        staff_id = payload.get("staff_id")
        flat_id = payload.get("flat_id")
        entry_gate = payload.get("entry_gate", "Main Gate")
        remarks = payload.get("remarks")
        override_timing = bool(payload.get("override_timing", False))

        if not staff_id:
            return jsonify({"success": False, "message": "staff_id is required."}), 400

        try:
            entry_log = staff_service.log_gate_entry(
                society_id=society_id,
                staff_id=staff_id,
                entry_gate=entry_gate,
                guard_id=str(guard_id) if guard_id else None,
                remarks=remarks,
                override_timing=override_timing,
            )
            if flat_id:
                try:
                    from backend_api.repositories.device_fcm_token_repository import DeviceFcmTokenRepository
                    from backend_api.services.fcm_push_notification_service import FcmPushNotificationService
                    token_repo = DeviceFcmTokenRepository()
                    tokens = token_repo.get_active_tokens_for_flat(int(flat_id))
                    if tokens:
                        staff_name = (entry_log or {}).get("staff_name") or "Daily Staff"
                        role_cat = (entry_log or {}).get("role_category") or "Helper"
                        FcmPushNotificationService(device_token_repository=token_repo).send_push_to_tokens(
                            device_tokens=tokens,
                            notification_title=f"Daily Staff Arrived: {staff_name}",
                            notification_body=f"{role_cat} checked in at {entry_gate} for your flat.",
                            data_payload={
                                "event_type": "DAILY_STAFF_CHECKIN",
                                "staff_id": str(staff_id),
                                "flat_id": str(flat_id),
                            },
                        )
                except Exception:
                    pass
            return (
                jsonify(
                    {
                        "success": True,
                        "data": entry_log,
                        "message": "Gate check-in recorded.",
                    }
                ),
                201,
            )
        except ValueError as ve:
            return jsonify({"success": False, "message": str(ve)}), 400
        except Exception as e:
            return jsonify({"success": False, "message": f"Server error: {str(e)}"}), 500

    @blueprint.route("/gate-checkout", methods=["POST"])
    @require_admin_or_guard
    def record_gate_exit():
        user_context: AuthenticatedUserContext = (
            flask_global_context.authenticated_user_context
        )
        society_id = user_context.society_id
        guard_id = user_context.user_id

        payload = request.get_json() or {}
        staff_id = payload.get("staff_id")
        exit_gate = payload.get("exit_gate", "Main Gate")
        remarks = payload.get("remarks")

        if not staff_id:
            return jsonify({"success": False, "message": "staff_id is required."}), 400

        try:
            exit_log = staff_service.log_gate_exit(
                society_id=society_id,
                staff_id=staff_id,
                exit_gate=exit_gate,
                guard_id=str(guard_id) if guard_id else None,
                remarks=remarks,
            )
            return (
                jsonify(
                    {
                        "success": True,
                        "data": exit_log,
                        "message": "Gate check-out recorded.",
                    }
                ),
                200,
            )
        except ValueError as ve:
            return jsonify({"success": False, "message": str(ve)}), 400
        except Exception as e:
            return jsonify({"success": False, "message": f"Server error: {str(e)}"}), 500

    # ----------------------------------------------------
    # Reports & Exports
    # ----------------------------------------------------
    @blueprint.route("/reports/attendance-log", methods=["GET"])
    @require_any_member
    def get_attendance_report():
        user_context: AuthenticatedUserContext = (
            flask_global_context.authenticated_user_context
        )
        society_id = user_context.society_id
        start_date = request.args.get("start_date")
        end_date = request.args.get("end_date")
        category = request.args.get("category", "ALL")
        export_format = request.args.get("format", "json")

        if export_format == "csv":
            if user_context.user_role == "RESIDENT":
                return jsonify({"success": False, "message": "CSV export is restricted to Society Admins."}), 403
            csv_data = staff_service.export_attendance_csv(
                society_id, start_date, end_date, category
            )
            return Response(
                csv_data,
                mimetype="text/csv",
                headers={
                    "Content-Disposition": "attachment;filename=staff_attendance_log.csv"
                },
            )

        logs = staff_service.get_attendance_timesheet_report(
            society_id, start_date, end_date, category
        )
        if user_context.user_role == "RESIDENT" and user_context.flat_id:
            roster = staff_service.get_staff_roster(society_id=society_id)
            linked_staff_ids = {
                str(staff_item.get("staff_id"))
                for staff_item in roster
                if any(
                    str(assign.get("flat_id")) == str(user_context.flat_id)
                    for assign in (staff_item.get("assigned_flats") or [])
                )
            }
            logs = [log for log in logs if str(log.get("staff_id")) in linked_staff_ids]
        return jsonify({"success": True, "data": logs, "count": len(logs)}), 200

    @blueprint.route("/reports/blacklist-audit", methods=["GET"])
    @require_admin_only
    def get_blacklist_audit():
        user_context: AuthenticatedUserContext = (
            flask_global_context.authenticated_user_context
        )
        society_id = user_context.society_id
        export_format = request.args.get("format", "json")

        if export_format == "csv":
            csv_data = staff_service.export_blacklist_audit_csv(society_id)
            return Response(
                csv_data,
                mimetype="text/csv",
                headers={
                    "Content-Disposition": "attachment;filename=staff_blacklist_audit_report.csv"
                },
            )

        audits = staff_service.get_blacklist_audit_report(society_id)
        return jsonify({"success": True, "data": audits, "count": len(audits)}), 200

    return blueprint
