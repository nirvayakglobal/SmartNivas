"""
Niravayak Central CRM Controller for Smart Nivas
Presentation Layer (Single Responsibility Principle) handling HTTP endpoints for Super Admin:
- /api/central/leads
- /api/central/plans
- /api/central/clients
- /api/central/invoices

Protected strictly by @require_super_admin. Zero SQL queries inside controller.
"""

from typing import Any, Dict, List, Optional
from flask import Blueprint, request, jsonify, g as flask_global_context

from backend_api.middlewares.tenant_privacy_and_entitlement_middleware import (
    require_super_admin,
)
from backend_api.services.niravayak_client_onboarding_service import (
    NiravayakClientOnboardingService,
)
from backend_api.repositories.niravayak_crm_and_licensing_repository import (
    NiravayakCrmAndLicensingRepository,
)


def create_niravayak_central_crm_blueprint(
    onboarding_service: Optional[NiravayakClientOnboardingService] = None,
) -> Blueprint:
    """
    Factory creating the Flask Blueprint for Niravayak Central CRM.
    Supports dependency injection for testing.
    """
    central_crm_blueprint: Blueprint = Blueprint("niravayak_central_crm", __name__)

    if onboarding_service is None:
        crm_repository = NiravayakCrmAndLicensingRepository()
        onboarding_service = NiravayakClientOnboardingService(
            crm_repository=crm_repository
        )

    # -------------------------------------------------------------------------
    # LEADS ENDPOINTS (/api/central/leads)
    # -------------------------------------------------------------------------

    @central_crm_blueprint.route("/leads", methods=["GET"])
    @require_super_admin
    def handle_get_all_crm_leads():
        leads_list = onboarding_service.retrieve_all_pipeline_leads()
        return jsonify({"success": True, "data": leads_list}), 200

    @central_crm_blueprint.route("/leads", methods=["POST"])
    @require_super_admin
    def handle_create_crm_lead():
        request_payload: Optional[Dict[str, Any]] = request.get_json(silent=True)
        if not request_payload:
            return (
                jsonify(
                    {
                        "success": False,
                        "error_code": "INVALID_JSON_BODY",
                        "message": "A valid JSON payload is required.",
                    }
                ),
                400,
            )

        prospective_society_name: Optional[str] = request_payload.get(
            "prospective_society_name"
        )
        city_name: Optional[str] = request_payload.get("city_name", "Ahmedabad")
        contact_person_name: Optional[str] = request_payload.get("contact_person_name")
        contact_phone_number: Optional[str] = request_payload.get(
            "contact_phone_number"
        )
        contact_email_address: Optional[str] = request_payload.get(
            "contact_email_address"
        )
        follow_up_notes: Optional[str] = request_payload.get("follow_up_notes")

        if not prospective_society_name or not contact_person_name or not contact_phone_number:
            return (
                jsonify(
                    {
                        "success": False,
                        "error_code": "MISSING_REQUIRED_FIELDS",
                        "message": "'prospective_society_name', 'contact_person_name', and 'contact_phone_number' are required.",
                    }
                ),
                400,
            )

        is_successful, response_message, new_lead_id = (
            onboarding_service.capture_new_crm_lead(
                prospective_society_name=str(prospective_society_name),
                city_name=str(city_name),
                contact_person_name=str(contact_person_name),
                contact_phone_number=str(contact_phone_number),
                contact_email_address=(
                    str(contact_email_address) if contact_email_address else None
                ),
                follow_up_notes=str(follow_up_notes) if follow_up_notes else None,
            )
        )

        if not is_successful:
            return (
                jsonify(
                    {
                        "success": False,
                        "error_code": "CREATE_LEAD_FAILED",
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
                    "data": {"lead_id": new_lead_id},
                }
            ),
            201,
        )

    @central_crm_blueprint.route("/leads/<int:lead_id>/stage", methods=["PATCH"])
    @require_super_admin
    def handle_update_lead_stage(lead_id: int):
        request_payload: Optional[Dict[str, Any]] = request.get_json(silent=True)
        if not request_payload or "pipeline_stage" not in request_payload:
            return (
                jsonify(
                    {
                        "success": False,
                        "error_code": "MISSING_PIPELINE_STAGE",
                        "message": "'pipeline_stage' is required.",
                    }
                ),
                400,
            )

        pipeline_stage: str = str(request_payload["pipeline_stage"])
        follow_up_notes: Optional[str] = request_payload.get("follow_up_notes")

        is_successful, response_message = onboarding_service.update_lead_pipeline_stage(
            lead_id=lead_id,
            pipeline_stage=pipeline_stage,
            follow_up_notes=str(follow_up_notes) if follow_up_notes else None,
        )

        if not is_successful:
            return (
                jsonify(
                    {
                        "success": False,
                        "error_code": "UPDATE_STAGE_FAILED",
                        "message": response_message,
                    }
                ),
                400,
            )

        return jsonify({"success": True, "message": response_message}), 200

    # -------------------------------------------------------------------------
    # PLANS ENDPOINTS (/api/central/plans)
    # -------------------------------------------------------------------------

    @central_crm_blueprint.route("/plans", methods=["GET"])
    @require_super_admin
    def handle_get_all_plans():
        subscription_plans = onboarding_service.retrieve_all_plans()
        return jsonify({"success": True, "data": subscription_plans}), 200

    @central_crm_blueprint.route("/plans", methods=["POST"])
    @require_super_admin
    def handle_create_plan():
        request_payload: Optional[Dict[str, Any]] = request.get_json(silent=True)
        if not request_payload:
            return jsonify({"success": False, "message": "Invalid JSON body."}), 400

        try:
            pricing_model = str(request_payload.get("pricing_model", "FIXED")).upper()
            base_price_inr = float(request_payload.get("base_price_inr", 0.0))
            per_flat_monthly_price_inr = float(
                request_payload.get("per_flat_monthly_price_inr", 0.0)
            )
            max_gates_allowed = int(request_payload.get("max_gates_allowed", 2))
            photo_retention_days = int(request_payload.get("photo_retention_days", 45))
        except (TypeError, ValueError):
            return jsonify({"success": False, "message": "Invalid numeric value in plan payload."}), 400

        is_successful, response_message, new_plan_id = (
            onboarding_service.create_new_subscription_plan(
                plan_name=str(request_payload.get("plan_name", "Custom Plan")),
                billing_cycle=str(request_payload.get("billing_cycle", "YEARLY")),
                pricing_model=pricing_model,
                base_price_inr=base_price_inr,
                per_flat_monthly_price_inr=per_flat_monthly_price_inr,
                max_gates_allowed=max_gates_allowed,
                photo_retention_days=photo_retention_days,
                enable_walkin_approval=bool(
                    request_payload.get("enable_walkin_approval", True)
                ),
                enable_preapproval_passcode=bool(
                    request_payload.get("enable_preapproval_passcode", True)
                ),
                enable_visitor_photo=bool(
                    request_payload.get("enable_visitor_photo", True)
                ),
                enable_leave_at_gate=bool(
                    request_payload.get("enable_leave_at_gate", False)
                ),
                enable_notice_board=bool(
                    request_payload.get("enable_notice_board", False)
                ),
            )
        )

        if not is_successful:
            return jsonify({"success": False, "message": response_message}), 400

        return (
            jsonify(
                {
                    "success": True,
                    "message": response_message,
                    "data": {"plan_id": new_plan_id},
                }
            ),
            201,
        )

    @central_crm_blueprint.route("/plans/<int:plan_id>", methods=["PUT"])
    @require_super_admin
    def handle_update_plan(plan_id: int):
        request_payload: Optional[Dict[str, Any]] = request.get_json(silent=True)
        if not request_payload:
            return jsonify({"success": False, "message": "Invalid JSON body."}), 400

        try:
            pricing_model = str(request_payload.get("pricing_model", "FIXED")).upper()
            base_price_inr = float(request_payload.get("base_price_inr", 0.0))
            per_flat_monthly_price_inr = float(
                request_payload.get("per_flat_monthly_price_inr", 0.0)
            )
            max_gates_allowed = int(request_payload.get("max_gates_allowed", 2))
            photo_retention_days = int(request_payload.get("photo_retention_days", 45))
        except (TypeError, ValueError):
            return jsonify({"success": False, "message": "Invalid numeric value in plan payload."}), 400

        is_successful, response_message = (
            onboarding_service.update_existing_subscription_plan(
                plan_id=plan_id,
                plan_name=str(request_payload.get("plan_name", "")),
                billing_cycle=str(request_payload.get("billing_cycle", "YEARLY")),
                pricing_model=pricing_model,
                base_price_inr=base_price_inr,
                per_flat_monthly_price_inr=per_flat_monthly_price_inr,
                max_gates_allowed=max_gates_allowed,
                photo_retention_days=photo_retention_days,
                enable_walkin_approval=bool(request_payload.get("enable_walkin_approval", True)),
                enable_preapproval_passcode=bool(request_payload.get("enable_preapproval_passcode", True)),
                enable_visitor_photo=bool(request_payload.get("enable_visitor_photo", True)),
                enable_leave_at_gate=bool(request_payload.get("enable_leave_at_gate", False)),
                enable_notice_board=bool(request_payload.get("enable_notice_board", False)),
            )
        )
        if not is_successful:
            status_code = 404 if "not found" in response_message.lower() else 400
            return jsonify({"success": False, "message": response_message}), status_code
        return jsonify({"success": True, "message": response_message}), 200

    # -------------------------------------------------------------------------
    # ONBOARDED SOCIETY CLIENTS ENDPOINTS (/api/central/clients)
    # -------------------------------------------------------------------------

    @central_crm_blueprint.route("/clients", methods=["GET"])
    @require_super_admin
    def handle_get_all_society_clients():
        society_clients = onboarding_service.retrieve_all_onboarded_societies()
        return jsonify({"success": True, "data": society_clients}), 200

    @central_crm_blueprint.route("/clients/preview-code", methods=["POST"])
    @require_super_admin
    def handle_preview_society_unique_code():
        request_payload: Optional[Dict[str, Any]] = request.get_json(silent=True) or {}
        society_legal_name: str = str(request_payload.get("society_legal_name") or "").strip()
        area_name: Optional[str] = request_payload.get("area_name")
        pin_code: Optional[str] = request_payload.get("pin_code")
        city_name: Optional[str] = request_payload.get("city_name")

        if not society_legal_name:
            return jsonify({"success": True, "data": {"society_unique_code": ""}}), 200

        generated_code: str = onboarding_service.preview_unique_society_code(
            society_legal_name=society_legal_name,
            area_name=str(area_name) if area_name else None,
            pin_code=str(pin_code) if pin_code else None,
            city_name=str(city_name) if city_name else None,
        )
        return (
            jsonify(
                {
                    "success": True,
                    "data": {"society_unique_code": generated_code},
                }
            ),
            200,
        )

    @central_crm_blueprint.route("/clients", methods=["POST"])
    @require_super_admin
    def handle_onboard_society_client():
        request_payload: Optional[Dict[str, Any]] = request.get_json(silent=True)
        if not request_payload:
            return jsonify({"success": False, "message": "Invalid JSON body."}), 400

        required_fields = [
            "society_legal_name",
            "city_name",
            "rwa_contact_person_name",
            "rwa_contact_phone_number",
            "subscribed_plan_id",
        ]
        for field_name in required_fields:
            if not request_payload.get(field_name):
                return (
                    jsonify(
                        {
                            "success": False,
                            "error_code": "MISSING_REQUIRED_FIELD",
                            "message": f"Field '{field_name}' is required.",
                        }
                    ),
                    400,
                )

        current_user_context = getattr(flask_global_context, "authenticated_user_context", None)
        uploader_user_id: Optional[int] = (
            int(current_user_context.user_id)
            if current_user_context and getattr(current_user_context, "user_id", None)
            else None
        )

        try:
            is_successful, response_message, onboarding_data = (
                onboarding_service.onboard_new_society_client(
                    society_legal_name=str(request_payload["society_legal_name"]),
                    society_unique_code=(
                        str(request_payload["society_unique_code"])
                        if request_payload.get("society_unique_code")
                        else None
                    ),
                    area_name=request_payload.get("area_name"),
                    pin_code=request_payload.get("pin_code"),
                    city_name=str(request_payload["city_name"]),
                    rwa_contact_person_name=str(
                        request_payload["rwa_contact_person_name"]
                    ),
                    rwa_contact_phone_number=str(
                        request_payload["rwa_contact_phone_number"]
                    ),
                    subscribed_plan_id=int(request_payload["subscribed_plan_id"]),
                    state_name=str(request_payload.get("state_name", "Gujarat")),
                    registration_number=request_payload.get("registration_number"),
                    billing_address=request_payload.get("billing_address"),
                    gstin_number=request_payload.get("gstin_number"),
                    rwa_contact_email_address=request_payload.get(
                        "rwa_contact_email_address"
                    ),
                    rwa_contact_wing_name=request_payload.get("rwa_contact_wing_name"),
                    rwa_contact_flat_number=request_payload.get(
                        "rwa_contact_flat_number"
                    ),
                    associated_lead_id=(
                        int(request_payload["associated_lead_id"])
                        if request_payload.get("associated_lead_id")
                        else None
                    ),
                    onboarding_documents=request_payload.get("onboarding_documents"),
                    uploaded_by_user_id=uploader_user_id,
                    topology_config=request_payload.get("topology_config"),
                    billable_flats_count=(
                        int(request_payload["billable_flats_count"])
                        if request_payload.get("billable_flats_count") not in (None, "")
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
                        "error_code": "ONBOARDING_FAILED",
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
                    "data": onboarding_data,
                }
            ),
            201,
        )

    @central_crm_blueprint.route(
        "/clients/<int:society_id>/documents", methods=["GET"]
    )
    @require_super_admin
    def handle_get_society_onboarding_documents(society_id: int):
        documents_list = onboarding_service.retrieve_society_onboarding_documents(
            society_id=society_id
        )
        return jsonify({"success": True, "data": documents_list}), 200

    @central_crm_blueprint.route(
        "/clients/<int:society_id>/documents", methods=["POST"]
    )
    @require_super_admin
    def handle_upload_society_onboarding_document(society_id: int):
        request_payload: Optional[Dict[str, Any]] = request.get_json(silent=True)
        if not request_payload:
            return jsonify({"success": False, "message": "Invalid JSON body."}), 400

        file_data_url: Optional[str] = (
            request_payload.get("file_data_url")
            or request_payload.get("file_path_or_url")
        )
        file_name: str = str(request_payload.get("file_name") or "").strip()
        if not file_data_url or not file_name:
            return (
                jsonify(
                    {
                        "success": False,
                        "error_code": "MISSING_DOCUMENT_FIELDS",
                        "message": "'file_name' and 'file_data_url' are required.",
                    }
                ),
                400,
            )

        current_user_context = getattr(flask_global_context, "authenticated_user_context", None)
        uploader_user_id: Optional[int] = (
            int(current_user_context.user_id)
            if current_user_context and getattr(current_user_context, "user_id", None)
            else None
        )

        try:
            is_successful, response_message, document_record = (
                onboarding_service.upload_society_onboarding_document(
                    society_id=society_id,
                    document_type=str(
                        request_payload.get("document_type") or "SIGNED_CONTRACT"
                    ),
                    document_title=str(
                        request_payload.get("document_title") or file_name
                    ),
                    file_name=file_name,
                    file_data_url=str(file_data_url),
                    file_size_bytes=(
                        int(request_payload["file_size_bytes"])
                        if request_payload.get("file_size_bytes") is not None
                        else None
                    ),
                    uploaded_by_user_id=uploader_user_id,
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
            return jsonify({"success": False, "message": response_message}), 400

        return (
            jsonify(
                {
                    "success": True,
                    "message": response_message,
                    "data": document_record,
                }
            ),
            201,
        )

    @central_crm_blueprint.route(
        "/clients/<int:society_id>/documents/<int:document_id>", methods=["DELETE"]
    )
    @require_super_admin
    def handle_delete_society_onboarding_document(society_id: int, document_id: int):
        is_successful, response_message = (
            onboarding_service.remove_society_onboarding_document(
                society_id=society_id,
                document_id=document_id,
            )
        )
        if not is_successful:
            return jsonify({"success": False, "message": response_message}), 404
        return jsonify({"success": True, "message": response_message}), 200

    @central_crm_blueprint.route(
        "/clients/<int:society_id>/entitlements", methods=["PUT"]
    )
    @require_super_admin
    def handle_update_society_entitlements(society_id: int):
        request_payload: Optional[Dict[str, Any]] = request.get_json(silent=True)
        if not request_payload:
            return jsonify({"success": False, "message": "Invalid JSON body."}), 400

        is_successful, response_message = (
            onboarding_service.update_society_entitlements_and_licensing(
                society_id=society_id,
                max_gates_allowed=int(request_payload.get("max_gates_allowed", 2)),
                photo_retention_days=int(request_payload.get("photo_retention_days", 45)),
                enable_walkin_approval=bool(
                    request_payload.get("enable_walkin_approval", True)
                ),
                enable_preapproval_passcode=bool(
                    request_payload.get("enable_preapproval_passcode", True)
                ),
                enable_visitor_photo=bool(
                    request_payload.get("enable_visitor_photo", True)
                ),
                enable_leave_at_gate=bool(
                    request_payload.get("enable_leave_at_gate", False)
                ),
                enable_notice_board=bool(
                    request_payload.get("enable_notice_board", False)
                ),
                license_status=str(request_payload.get("license_status", "ACTIVE")),
                subscription_expiry_date=str(
                    request_payload.get("subscription_expiry_date", "2027-12-31")
                ),
                billable_flats_count=(
                    int(request_payload["billable_flats_count"])
                    if request_payload.get("billable_flats_count") not in (None, "")
                    else None
                ),
            )
        )

        if not is_successful:
            return jsonify({"success": False, "message": response_message}), 400

        return jsonify({"success": True, "message": response_message}), 200

    # -------------------------------------------------------------------------
    # INVOICES ENDPOINTS (/api/central/invoices)
    # -------------------------------------------------------------------------

    @central_crm_blueprint.route("/invoices", methods=["GET"])
    @require_super_admin
    def handle_get_all_invoices():
        invoices_list = onboarding_service.retrieve_all_invoices()
        return jsonify({"success": True, "data": invoices_list}), 200

    @central_crm_blueprint.route("/invoices", methods=["POST"])
    @require_super_admin
    def handle_create_manual_b2b_invoice():
        request_payload: Optional[Dict[str, Any]] = request.get_json(silent=True)
        if not request_payload:
            return jsonify({"success": False, "message": "Invalid JSON body."}), 400
        society_id = request_payload.get("society_id")
        base_amount_inr = request_payload.get("base_amount_inr")
        billing_period_start = request_payload.get("billing_period_start")
        billing_period_end = request_payload.get("billing_period_end")
        if not society_id or base_amount_inr is None or not billing_period_start or not billing_period_end:
            return (
                jsonify(
                    {
                        "success": False,
                        "message": "society_id, base_amount_inr, billing_period_start, and billing_period_end are required.",
                    }
                ),
                400,
            )
        billed_flats_count = request_payload.get("billed_flats_count")
        per_flat_rate_inr = request_payload.get("per_flat_rate_inr")
        is_successful, response_message, invoice_data = (
            onboarding_service.generate_manual_b2b_invoice(
                society_id=int(society_id),
                base_amount_inr=float(base_amount_inr),
                billing_period_start=str(billing_period_start),
                billing_period_end=str(billing_period_end),
                billed_flats_count=(
                    int(billed_flats_count)
                    if billed_flats_count not in (None, "")
                    else None
                ),
                per_flat_rate_inr=(
                    float(per_flat_rate_inr)
                    if per_flat_rate_inr not in (None, "")
                    else None
                ),
            )
        )
        if not is_successful:
            return jsonify({"success": False, "message": response_message}), 400
        return jsonify({"success": True, "message": response_message, "data": invoice_data}), 201

    @central_crm_blueprint.route(
        "/invoices/<int:invoice_id>/status", methods=["PATCH"]
    )
    @require_super_admin
    def handle_update_invoice_status(invoice_id: int):
        request_payload: Optional[Dict[str, Any]] = request.get_json(silent=True)
        if not request_payload or "payment_status" not in request_payload:
            return (
                jsonify(
                    {
                        "success": False,
                        "message": "'payment_status' is required.",
                    }
                ),
                400,
            )

        is_successful, response_message = onboarding_service.update_invoice_status(
            invoice_id=invoice_id,
            payment_status=str(request_payload["payment_status"]),
        )

        if not is_successful:
            return jsonify({"success": False, "message": response_message}), 400

        return jsonify({"success": True, "message": response_message}), 200

    # -------------------------------------------------------------------------
    # WING & FLAT PROVISIONING ENDPOINTS (/api/central/provisioner/...)
    # -------------------------------------------------------------------------

    @central_crm_blueprint.route("/provisioner/societies/<int:society_id>/flats", methods=["GET"])
    @require_super_admin
    def handle_get_provisioned_flats_for_society(society_id: int):
        topology_data = onboarding_service.retrieve_society_wings_and_flats(
            society_id=society_id
        )
        return jsonify({"success": True, "data": topology_data}), 200

    @central_crm_blueprint.route("/provisioner/societies/<int:society_id>/bulk-generate", methods=["POST"])
    @require_super_admin
    def handle_bulk_provision_flats(society_id: int):
        request_payload: Optional[Dict[str, Any]] = request.get_json(silent=True)
        if not request_payload:
            return jsonify({"success": False, "message": "Invalid JSON body."}), 400

        try:
            wing_names = request_payload.get("wing_names", [])
            start_floor_number = int(request_payload.get("start_floor_number", 1))
            end_floor_number = int(request_payload.get("end_floor_number", 5))
            flats_per_floor_count = int(request_payload.get("flats_per_floor_count", 4))
            numbering_pattern = str(request_payload.get("numbering_pattern", "FLOOR_PREFIX"))
            flat_type = str(request_payload.get("flat_type", "REGULAR"))
            super_builtup_area_sqft = float(request_payload.get("super_builtup_area_sqft", 1000.0))
            topology_config = request_payload.get("topology_config")
        except (TypeError, ValueError):
            return jsonify({"success": False, "message": "Invalid numeric value in bulk provisioner payload."}), 400

        try:
            is_successful, response_message, summary_data = (
                onboarding_service.bulk_provision_wings_and_flats(
                    society_id=society_id,
                    wing_names_list=wing_names,
                    start_floor_number=start_floor_number,
                    end_floor_number=end_floor_number,
                    flats_per_floor_count=flats_per_floor_count,
                    numbering_pattern=numbering_pattern,
                    flat_type=flat_type,
                    super_builtup_area_sqft=super_builtup_area_sqft,
                    topology_config=topology_config,
                )
            )
            return (
                jsonify(
                    {
                        "success": is_successful,
                        "message": response_message,
                        "data": summary_data,
                    }
                ),
                201,
            )
        except ValueError as validation_error:
            return (
                jsonify(
                    {
                        "success": False,
                        "error_code": "PROVISIONING_FAILED",
                        "message": str(validation_error),
                    }
                ),
                400,
            )

    @central_crm_blueprint.route("/provisioner/societies/<int:society_id>/flats", methods=["POST"])
    @require_super_admin
    def handle_provision_single_flat(society_id: int):
        request_payload: Optional[Dict[str, Any]] = request.get_json(silent=True)
        if not request_payload:
            return jsonify({"success": False, "message": "Invalid JSON body."}), 400

        try:
            wing_name = str(request_payload.get("wing_name", "")).strip()
            floor_number = int(request_payload.get("floor_number", 1))
            flat_number = str(request_payload.get("flat_number", "")).strip()
            flat_type = str(request_payload.get("flat_type", "REGULAR"))
            super_builtup_area_sqft = float(request_payload.get("super_builtup_area_sqft", 1000.0))
        except (TypeError, ValueError):
            return jsonify({"success": False, "message": "Invalid numeric value in flat payload."}), 400

        try:
            is_successful, response_message, flat_data = (
                onboarding_service.provision_single_flat(
                    society_id=society_id,
                    wing_name=wing_name,
                    floor_number=floor_number,
                    flat_number=flat_number,
                    flat_type=flat_type,
                    super_builtup_area_sqft=super_builtup_area_sqft,
                )
            )
            return (
                jsonify(
                    {
                        "success": is_successful,
                        "message": response_message,
                        "data": flat_data,
                    }
                ),
                201,
            )
        except ValueError as validation_error:
            return (
                jsonify(
                    {
                        "success": False,
                        "error_code": "PROVISION_FLAT_FAILED",
                        "message": str(validation_error),
                    }
                ),
                400,
            )

    @central_crm_blueprint.route("/provisioner/societies/<int:society_id>/flats/<int:flat_id>", methods=["PATCH"])
    @require_super_admin
    def handle_modify_provisioned_flat(society_id: int, flat_id: int):
        request_payload: Optional[Dict[str, Any]] = request.get_json(silent=True)
        if not request_payload:
            return jsonify({"success": False, "message": "Invalid JSON body."}), 400

        flat_number = str(request_payload.get("flat_number", "")).strip()
        floor_number = int(request_payload.get("floor_number", 1))
        flat_type = str(request_payload.get("flat_type", "REGULAR"))
        super_builtup_area_sqft = float(request_payload.get("super_builtup_area_sqft", 1000.0))

        try:
            is_successful, response_message = (
                onboarding_service.modify_provisioned_flat(
                    society_id=society_id,
                    flat_id=flat_id,
                    flat_number=flat_number,
                    floor_number=floor_number,
                    flat_type=flat_type,
                    super_builtup_area_sqft=super_builtup_area_sqft,
                )
            )
            return jsonify({"success": is_successful, "message": response_message}), 200
        except ValueError as validation_error:
            return (
                jsonify(
                    {
                        "success": False,
                        "error_code": "MODIFY_FLAT_FAILED",
                        "message": str(validation_error),
                    }
                ),
                400,
            )

    @central_crm_blueprint.route("/provisioner/societies/<int:society_id>/flats/<int:flat_id>", methods=["DELETE"])
    @require_super_admin
    def handle_remove_provisioned_flat(society_id: int, flat_id: int):
        try:
            is_successful, response_message = (
                onboarding_service.remove_provisioned_flat(
                    society_id=society_id,
                    flat_id=flat_id,
                )
            )
            return jsonify({"success": is_successful, "message": response_message}), 200
        except ValueError as validation_error:
            return (
                jsonify(
                    {
                        "success": False,
                        "error_code": "DELETE_FLAT_FAILED",
                        "message": str(validation_error),
                    }
                ),
                400,
            )

    return central_crm_blueprint
