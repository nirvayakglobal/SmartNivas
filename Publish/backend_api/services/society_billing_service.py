"""
Financial and Maintenance Billing Service
Business Logic Layer (Single Responsibility Principle) for Smart Nivas Accounts Receivable.
Calculates maintenance dynamically (fixed or per-sqft), late fee grace periods & penalties,
bulk invoice generation, payment reconciliation, and double-entry ledger balance updates.
"""

from datetime import datetime, date
from typing import Any, Dict, List, Optional, Tuple
import json
import urllib.parse

from backend_api.repositories.society_billing_repository import SocietyBillingRepository
from backend_api.database.mysql_connection_pool_manager import (
    MySQLConnectionPoolManager,
    global_database_connection_manager,
)
from backend_api.services.file_storage_service import save_data_url_or_keep_url


class SocietyBillingService:
    """
    Orchestrates maintenance billing, rules engine, ledger tracking, and payment receipts.
    """

    def __init__(
        self,
        billing_repository: Optional[SocietyBillingRepository] = None,
        database_connection_manager: MySQLConnectionPoolManager = global_database_connection_manager,
    ) -> None:
        self._billing_repository = billing_repository or SocietyBillingRepository()
        self._database_connection_manager = database_connection_manager

    # =========================================================================
    # 1. Configuration & Master Heads
    # =========================================================================

    def get_or_initialize_configuration(
        self, society_id: int
    ) -> Dict[str, Any]:
        with self._database_connection_manager.database_transaction_scope() as cur:
            config = self._billing_repository.get_billing_configuration(cur, society_id)
            if not config:
                # Seed only REGULAR default category; admin can add custom categories later
                default_tiered_rates = {
                    "REGULAR": {
                        "owner_monthly": 2400.00,
                        "tenant_monthly": 3000.00,
                        "owner_quarterly": 7200.00,
                        "tenant_quarterly": 9000.00,
                        "owner_yearly": 28800.00,
                        "tenant_yearly": 36000.00,
                    },
                }
                default_config = {
                    "calculation_mode": "TIERED_FLAT_TYPE",
                    "billing_cycle": "QUARTERLY",
                    "fixed_monthly_rate_inr": 2400.00,
                    "rate_per_sqft_inr": 2.50,
                    "flat_type_rates_json": json.dumps(default_tiered_rates),
                    "due_day_of_month": 10,
                    "grace_period_days": 5,
                    "penalty_type": "FLAT_FEE",
                    "penalty_amount_or_rate": 500.00,
                    "beneficiary_name": "Society Maintenance Account",
                    "bank_name": "",
                    "account_number": "",
                    "ifsc_code": "",
                    "upi_vpa": "",
                }
                self._billing_repository.upsert_billing_configuration(
                    cur, society_id, default_config
                )
                config = self._billing_repository.get_billing_configuration(cur, society_id)

            # Ensure default master heads exist
            heads = self._billing_repository.list_billing_heads(cur, society_id)
            if not heads:
                default_heads = [
                    ("General Maintenance", 0.00, True),
                    ("Sinking Fund", 500.00, True),
                    ("Repair & Replacement Fund", 250.00, False),
                    ("Non-Occupancy Charges", 300.00, False),
                    ("Car Parking Dues", 200.00, False),
                ]
                for head_name, amount, is_mand in default_heads:
                    self._billing_repository.create_billing_head(
                        cur, society_id, head_name, amount, is_mand
                    )
                heads = self._billing_repository.list_billing_heads(cur, society_id)

            # Parse flat_type_rates_json if present
            if config and config.get("flat_type_rates_json"):
                try:
                    config["parsed_flat_type_rates"] = json.loads(config["flat_type_rates_json"])
                except Exception:
                    config["parsed_flat_type_rates"] = {}

            return {
                "configuration": config,
                "billing_heads": heads,
            }

    def update_configuration(
        self, society_id: int, config_payload: Dict[str, Any]
    ) -> Tuple[bool, str, Optional[Dict[str, Any]]]:
        # Validate calculation mode
        calc_mode = config_payload.get("calculation_mode", "FIXED_PER_FLAT")
        if calc_mode not in ["FIXED_PER_FLAT", "PER_SQFT_AREA", "TIERED_FLAT_TYPE"]:
            return False, "Calculation mode must be FIXED_PER_FLAT, PER_SQFT_AREA, or TIERED_FLAT_TYPE.", None

        billing_cycle = config_payload.get("billing_cycle", "MONTHLY")
        if billing_cycle not in ["MONTHLY", "QUARTERLY", "YEARLY"]:
            return False, "Billing cycle must be MONTHLY, QUARTERLY, or YEARLY.", None

        # Convert dictionary to JSON string if passed as parsed dict
        if "parsed_flat_type_rates" in config_payload and not config_payload.get("flat_type_rates_json"):
            config_payload["flat_type_rates_json"] = json.dumps(config_payload["parsed_flat_type_rates"])

        with self._database_connection_manager.database_transaction_scope() as cur:
            self._billing_repository.upsert_billing_configuration(
                cur, society_id, config_payload
            )
            updated_config = self._billing_repository.get_billing_configuration(
                cur, society_id
            )
            if updated_config and updated_config.get("flat_type_rates_json"):
                try:
                    updated_config["parsed_flat_type_rates"] = json.loads(updated_config["flat_type_rates_json"])
                except Exception:
                    updated_config["parsed_flat_type_rates"] = {}
            return True, "Billing configuration updated successfully.", updated_config

    def create_custom_billing_head(
        self, society_id: int, head_name: str, default_amount: float, is_mandatory: bool
    ) -> Tuple[bool, str, Optional[int]]:
        clean_name = head_name.strip()
        if not clean_name:
            return False, "Billing head name cannot be empty.", None

        with self._database_connection_manager.database_transaction_scope() as cur:
            head_id = self._billing_repository.create_billing_head(
                cur, society_id, clean_name, float(default_amount), is_mandatory
            )
            return True, "Billing head created successfully.", head_id

    # =========================================================================
    # 2. Dashboard Summary
    # =========================================================================

    def get_dashboard_summary(self, society_id: int) -> Dict[str, Any]:
        with self._database_connection_manager.database_read_scope() as cur:
            return self._billing_repository.get_dashboard_summary(cur, society_id)

    # =========================================================================
    # 3. Bulk Invoice Generation
    # =========================================================================

    def _calculate_flat_base_maintenance(
        self,
        config: Dict[str, Any],
        flat: Dict[str, Any],
        billing_cycle_override: Optional[str] = None,
    ) -> Tuple[float, str]:
        """
        Calculates base maintenance amount and line item label based on calculation_mode:
        - FIXED_PER_FLAT
        - PER_SQFT_AREA
        - TIERED_FLAT_TYPE (Flat Type & Occupancy matrix: Owner vs Tenant vs Penthouse/Regular)
        """
        calc_mode = config.get("calculation_mode", "FIXED_PER_FLAT")
        cycle = billing_cycle_override or config.get("billing_cycle", "MONTHLY")
        is_quarterly = cycle == "QUARTERLY"
        is_yearly = cycle == "YEARLY"
        multiplier = 12 if is_yearly else (3 if is_quarterly else 1)
        cycle_label = "Yearly" if is_yearly else ("Quarterly" if is_quarterly else "Monthly")

        area = float(flat.get("super_builtup_area_sqft") or 1000.00)
        flat_type = (flat.get("flat_type") or "REGULAR").upper()
        occupancy = (flat.get("occupancy_status") or "OWNER_OCCUPIED").upper()
        is_tenant = occupancy == "TENANT_OCCUPIED"

        if calc_mode == "PER_SQFT_AREA":
            sqft_rate = float(config.get("rate_per_sqft_inr", 2.50))
            base_maint = round(area * sqft_rate * multiplier, 2)
            return base_maint, f"{cycle_label} Maintenance ({area} sq.ft. @ ₹{sqft_rate}/sq.ft.)"

        elif calc_mode == "TIERED_FLAT_TYPE":
            rates_json = config.get("flat_type_rates_json")
            rates_dict = {}
            if rates_json:
                try:
                    rates_dict = json.loads(rates_json) if isinstance(rates_json, str) else rates_json
                except Exception:
                    rates_dict = {}

            type_tier = rates_dict.get(flat_type) or rates_dict.get("REGULAR") or {}
            fallback_monthly_key = "tenant_monthly" if is_tenant else "owner_monthly"
            default_monthly = 3000.0 if (flat_type == "REGULAR" and is_tenant) else 2400.0
            if flat_type == "PENTHOUSE":
                default_monthly = 3500.0 if is_tenant else 2900.0

            if is_yearly:
                rate_key = "tenant_yearly" if is_tenant else "owner_yearly"
                base_rate = float(
                    type_tier.get(rate_key)
                    or (float(type_tier.get(fallback_monthly_key, default_monthly)) * 12)
                )
            elif is_quarterly:
                rate_key = "tenant_quarterly" if is_tenant else "owner_quarterly"
                base_rate = float(
                    type_tier.get(rate_key)
                    or (float(type_tier.get(fallback_monthly_key, default_monthly)) * 3)
                )
            else:
                rate_key = fallback_monthly_key
                base_rate = float(type_tier.get(rate_key) or default_monthly)

            occ_label = "Tenant / Rented" if is_tenant else "Owner / Vacant / Builder"
            return round(base_rate, 2), f"{cycle_label} Maintenance ({flat_type} - {occ_label})"

        else:
            # FIXED_PER_FLAT
            fixed_rate = float(config.get("fixed_monthly_rate_inr", 2000.00))
            total_fixed = round(fixed_rate * multiplier, 2)
            return total_fixed, f"{cycle_label} Fixed Maintenance"

    def preview_invoice_generation(
        self,
        society_id: int,
        billing_period_month: str, # "YYYY-MM" or "YYYY-Q1"
        billing_period_label: str, # "November 2026" or "Q3: Oct-Dec 2026"
        selected_heads: List[Dict[str, Any]],
        billing_cycle_override: Optional[str] = None,
    ) -> Dict[str, Any]:
        """
        Simulates generation: calculates base amount per flat based on rules (fixed vs sqft vs tiered flat type)
        and sums selected additional heads.
        """
        with self._database_connection_manager.database_read_scope() as cur:
            config = self._billing_repository.get_billing_configuration(cur, society_id) or {}
            flats = self._billing_repository.get_flats_for_billing(cur, society_id)
            already_generated = self._billing_repository.check_invoices_exist_for_month(
                cur, society_id, billing_period_month
            )

        calc_mode = config.get("calculation_mode", "FIXED_PER_FLAT")
        cycle = billing_cycle_override or config.get("billing_cycle", "MONTHLY")
        additional_heads_total = sum(float(h.get("amount_inr", 0.0)) for h in selected_heads)

        flat_previews = []
        grand_total_inr = 0.0

        for f in flats:
            base_maintenance, base_label = self._calculate_flat_base_maintenance(
                config, f, billing_cycle_override=cycle
            )
            total_flat_invoice = round(base_maintenance + additional_heads_total, 2)
            grand_total_inr += total_flat_invoice

            flat_previews.append({
                "flat_id": f["flat_id"],
                "wing_name": f["wing_name"],
                "flat_number": f["flat_number"],
                "resident_name": f.get("resident_name") or "Vacant / Unassigned",
                "flat_type": f.get("flat_type", "REGULAR"),
                "occupancy_status": f.get("occupancy_status", "OWNER_OCCUPIED"),
                "area_sqft": float(f.get("super_builtup_area_sqft") or 1000.00),
                "base_maintenance_inr": base_maintenance,
                "base_maintenance_label": base_label,
                "additional_heads_inr": additional_heads_total,
                "total_invoice_inr": total_flat_invoice,
            })

        rate_display = "Tiered Matrix (Type & Occupancy)" if calc_mode == "TIERED_FLAT_TYPE" else (
            f"₹{config.get('rate_per_sqft_inr', 2.50)}/sq.ft." if calc_mode == "PER_SQFT_AREA" else f"Fixed ₹{config.get('fixed_monthly_rate_inr', 2000.00)}/flat"
        )

        return {
            "billing_period_month": billing_period_month,
            "billing_period_label": billing_period_label,
            "flats_count": len(flats),
            "already_generated_count": already_generated,
            "calculation_mode": calc_mode,
            "billing_cycle": cycle,
            "rate_used": rate_display,
            "additional_heads": selected_heads,
            "grand_total_inr": round(grand_total_inr, 2),
            "sample_flats": flat_previews[:15],
            "all_flats_preview": flat_previews,
        }

    def generate_bulk_invoices(
        self,
        society_id: int,
        billing_period_month: str,
        billing_period_label: str,
        due_date_str: str,
        selected_heads: List[Dict[str, Any]],
        billing_cycle_override: Optional[str] = None,
    ) -> Tuple[bool, str, Dict[str, Any]]:
        """
        Executes bulk invoice creation inside an ACID transaction.
        Writes flat_invoices, line items, and debits flat_ledger_entries.
        """
        today_date = date.today()
        try:
            parsed_due_date = datetime.strptime(due_date_str, "%Y-%m-%d").date()
        except Exception:
            parsed_due_date = today_date

        with self._database_connection_manager.database_transaction_scope() as cur:
            # Check if invoices already generated for this month/period
            existing_count = self._billing_repository.check_invoices_exist_for_month(
                cur, society_id, billing_period_month
            )
            if existing_count > 0:
                return (
                    False,
                    f"Invoices for {billing_period_label} have already been generated ({existing_count} existing).",
                    {"existing_count": existing_count},
                )

            config = self._billing_repository.get_billing_configuration(cur, society_id) or {}
            flats = self._billing_repository.get_flats_for_billing(cur, society_id)
            if not flats:
                return False, "No flats found in society to generate invoices for.", {}

            cycle = billing_cycle_override or config.get("billing_cycle", "MONTHLY")
            additional_heads_total = sum(float(h.get("amount_inr", 0.0)) for h in selected_heads)

            # GST Parameters
            enable_gst = bool(config.get("enable_gst", False))
            gst_rate = float(config.get("gst_rate_percent", 18.00))
            exemption_limit = float(config.get("gst_exemption_limit_inr", 7500.00))

            invoices_created_count = 0
            total_amount_billed = 0.0
            clean_month_tag = billing_period_month.replace("-", "").replace(" ", "_")

            for f in flats:
                base_maint, base_label = self._calculate_flat_base_maintenance(
                    config, f, billing_cycle_override=cycle
                )
                taxable_amount = round(base_maint + additional_heads_total, 2)
                gst_amount = 0.00
                applied_gst_rate = 0.00

                # Statutory Exemption Check: Maintenance under threshold is exempt from GST
                if enable_gst and taxable_amount > exemption_limit:
                    applied_gst_rate = gst_rate
                    gst_amount = round((taxable_amount * gst_rate) / 100.0, 2)

                total_amount = round(taxable_amount + gst_amount, 2)
                inv_number = f"INV-{clean_month_tag}-{f['wing_name']}{f['flat_number']}"

                # 1. Insert Invoice
                invoice_id = self._billing_repository.insert_flat_invoice(
                    cur,
                    {
                        "society_id": society_id,
                        "flat_id": f["flat_id"],
                        "invoice_number": inv_number,
                        "billing_period_month": billing_period_month,
                        "billing_period_label": billing_period_label,
                        "issue_date": today_date,
                        "due_date": parsed_due_date,
                        "base_maintenance_amount_inr": base_maint,
                        "additional_heads_amount_inr": additional_heads_total,
                        "penalty_amount_inr": 0.00,
                        "taxable_amount_inr": taxable_amount,
                        "gst_rate_percent": applied_gst_rate,
                        "gst_amount_inr": gst_amount,
                        "total_invoice_amount_inr": total_amount,
                    },
                )

                # 2. Insert line items: Base Maintenance + Additional Heads
                line_items = [{"head_name": base_label, "amount_inr": base_maint}]
                for h in selected_heads:
                    h_amt = float(h.get("amount_inr", 0.0))
                    if h_amt > 0:
                        line_items.append({"head_name": h.get("head_name", "Head"), "amount_inr": h_amt})
                if gst_amount > 0:
                    line_items.append({"head_name": f"GST @ {applied_gst_rate}%", "amount_inr": gst_amount})

                self._billing_repository.insert_invoice_line_items(cur, invoice_id, line_items)

                # 3. Post DEBIT to flat ledger entries
                desc = f"Invoice {inv_number} for {billing_period_label} ({base_label})"
                self._billing_repository.insert_ledger_entry(
                    cur,
                    {
                        "society_id": society_id,
                        "flat_id": f["flat_id"],
                        "entry_date": today_date,
                        "entry_type": "INVOICE_DEBIT",
                        "reference_id": inv_number,
                        "description": desc,
                        "debit_amount_inr": total_amount,
                        "credit_amount_inr": 0.00,
                        "running_balance_inr": 0.00,
                    },
                )

                invoices_created_count += 1
                total_amount_billed += total_amount

            return (
                True,
                f"Successfully generated {invoices_created_count} invoices for {billing_period_label} totaling ₹{total_amount_billed:,.2f}.",
                {
                    "invoices_generated": invoices_created_count,
                    "total_amount_billed_inr": round(total_amount_billed, 2),
                    "billing_period_month": billing_period_month,
                    "billing_period_label": billing_period_label,
                },
            )

    # =========================================================================
    # 4. Ledger & Flat Invoices
    # =========================================================================

    def get_flats_ledger(self, society_id: int) -> List[Dict[str, Any]]:
        with self._database_connection_manager.database_read_scope() as cur:
            return self._billing_repository.get_society_flats_ledger_overview(cur, society_id)

    def get_flat_statement(
        self, society_id: int, flat_id: int
    ) -> Dict[str, Any]:
        today = date.today()
        with self._database_connection_manager.database_read_scope() as cur:
            entries = self._billing_repository.get_flat_ledger_entries(cur, society_id, flat_id)
            running_balance = 0.0
            for entry in reversed(entries):
                debit_amt = float(entry.get("debit_amount_inr") or 0)
                credit_amt = float(entry.get("credit_amount_inr") or 0)
                running_balance = round(running_balance + debit_amt - credit_amt, 2)
                entry["running_balance_inr"] = running_balance
            unpaid_invoices = self._billing_repository.get_flat_unpaid_invoices(cur, society_id, flat_id)
            payments = self._billing_repository.get_flat_payments_history(cur, society_id, flat_id)
            submissions = self._billing_repository.get_flat_payment_submissions(cur, society_id, flat_id)
            config = self._billing_repository.get_billing_configuration(cur, society_id) or {}

            submissions_by_invoice: Dict[int, Dict[str, Any]] = {}
            for sub in submissions:
                inv_id = sub.get("invoice_id")
                if inv_id and inv_id not in submissions_by_invoice:
                    submissions_by_invoice[inv_id] = sub

            for inv in unpaid_invoices:
                due_val = inv.get("due_date")
                if isinstance(due_val, str):
                    try:
                        due_dt = datetime.strptime(due_val, "%Y-%m-%d").date()
                    except Exception:
                        due_dt = today
                elif isinstance(due_val, datetime):
                    due_dt = due_val.date()
                elif isinstance(due_val, date):
                    due_dt = due_val
                else:
                    due_dt = today

                issue_val = inv.get("issue_date")
                if isinstance(issue_val, str):
                    try:
                        issue_dt = datetime.strptime(issue_val, "%Y-%m-%d").date()
                    except Exception:
                        issue_dt = today
                elif isinstance(issue_val, datetime):
                    issue_dt = issue_val.date()
                elif isinstance(issue_val, date):
                    issue_dt = issue_val
                else:
                    issue_dt = today

                days_until_due = (due_dt - today).days
                inv["days_until_due"] = days_until_due
                inv["is_overdue"] = days_until_due < 0
                inv["is_within_due_window"] = (today >= issue_dt) and (days_until_due >= 0)

                latest_sub = submissions_by_invoice.get(inv.get("invoice_id"))
                inv["latest_submission"] = latest_sub

            return {
                "flat_id": flat_id,
                "ledger_entries": entries,
                "unpaid_invoices": unpaid_invoices,
                "payments": payments,
                "payment_submissions": submissions,
                "billing_config": {
                    "billing_cycle": config.get("billing_cycle", "MONTHLY"),
                    "due_day_of_month": int(config.get("due_day_of_month") or 10),
                    "grace_period_days": int(config.get("grace_period_days") or 5),
                },
            }

    # =========================================================================
    # 5. Payment Recording & Reconciliation
    # =========================================================================

    def _record_payment_with_cursor(
        self,
        cur: Any,
        society_id: int,
        recorded_by_user_id: int,
        payment_payload: Dict[str, Any],
    ) -> Tuple[bool, str, Optional[Dict[str, Any]]]:
        """
        Shared helper that records a payment, updates invoice balance, and credits flat ledger
        within an active database transaction cursor.
        """
        flat_id = int(payment_payload["flat_id"])
        amount_paid = float(payment_payload["amount_paid_inr"])
        payment_mode = payment_payload.get("payment_mode", "CASH")
        payment_date_str = str(payment_payload.get("payment_date") or date.today().isoformat())

        if amount_paid <= 0:
            return False, "Amount paid must be greater than zero.", None

        receipt_number = f"REC-{datetime.now().strftime('%Y%m%d%H%M%S')}-F{flat_id}"

        target_invoice_id = payment_payload.get("invoice_id")
        if not target_invoice_id:
            unpaid = self._billing_repository.get_flat_unpaid_invoices(cur, society_id, flat_id)
            if unpaid:
                target_invoice_id = unpaid[0]["invoice_id"]

        payment_id = self._billing_repository.record_payment_receipt(
            cur,
            {
                "society_id": society_id,
                "flat_id": flat_id,
                "invoice_id": target_invoice_id,
                "receipt_number": receipt_number,
                "amount_paid_inr": amount_paid,
                "payment_mode": payment_mode,
                "transaction_reference": payment_payload.get("transaction_reference"),
                "cheque_number": payment_payload.get("cheque_number"),
                "cheque_date": payment_payload.get("cheque_date"),
                "bank_name": payment_payload.get("bank_name"),
                "deposit_slip_image_url": save_data_url_or_keep_url(
                    value=payment_payload.get("deposit_slip_image_url"),
                    society_id=society_id,
                    category="payments",
                    filename_prefix=f"deposit_slip_{receipt_number}",
                ),
                "payment_date": payment_date_str,
                "notes": payment_payload.get("notes"),
                "recorded_by_user_id": recorded_by_user_id,
            },
        )

        if target_invoice_id:
            self._billing_repository.update_invoice_payment_progress(
                cur, target_invoice_id, amount_paid
            )

        desc = f"Payment received via {payment_mode}"
        if payment_payload.get("cheque_number"):
            desc += f" (Cheque #{payment_payload['cheque_number']})"
        elif payment_payload.get("transaction_reference"):
            desc += f" (Ref #{payment_payload['transaction_reference']})"

        self._billing_repository.insert_ledger_entry(
            cur,
            {
                "society_id": society_id,
                "flat_id": flat_id,
                "entry_date": payment_date_str,
                "entry_type": "PAYMENT_CREDIT",
                "reference_id": receipt_number,
                "description": desc,
                "debit_amount_inr": 0.00,
                "credit_amount_inr": amount_paid,
                "running_balance_inr": 0.00,
            },
        )

        return True, "Payment recorded and ledger reconciled successfully.", {
            "payment_id": payment_id,
            "receipt_number": receipt_number,
            "amount_paid_inr": amount_paid,
        }

    def record_manual_payment(
        self,
        society_id: int,
        recorded_by_user_id: int,
        payment_payload: Dict[str, Any],
    ) -> Tuple[bool, str, Optional[Dict[str, Any]]]:
        """
        Records payment for a flat, applies it against specific invoice (or oldest unpaid),
        and adds credit entry to ledger.
        """
        if float(payment_payload.get("amount_paid_inr") or 0) <= 0:
            return False, "Amount paid must be greater than zero.", None

        with self._database_connection_manager.database_transaction_scope() as cur:
            return self._record_payment_with_cursor(
                cur=cur,
                society_id=society_id,
                recorded_by_user_id=recorded_by_user_id,
                payment_payload=payment_payload,
            )

    # =========================================================================
    # 6. UPI Intent & QR Code Payload
    # =========================================================================

    def generate_invoice_upi_details(
        self, society_id: int, invoice_id: int
    ) -> Optional[Dict[str, Any]]:
        with self._database_connection_manager.database_read_scope() as cur:
            config = self._billing_repository.get_billing_configuration(cur, society_id)
            invoice = self._billing_repository.get_invoice_by_id(cur, society_id, invoice_id)

            if not invoice or not config:
                return None

            vpa = config.get("upi_vpa") or "smartnivas@upi"
            payee_name = config.get("beneficiary_name") or "Smart Nivas Housing Society"
            amount = float(invoice["outstanding_balance_inr"])
            note = f"Maint {invoice['invoice_number']}"

            # Standard NPCI UPI URI string
            # upi://pay?pa=...&pn=...&am=...&cu=INR&tn=...
            encoded_pn = urllib.parse.quote(payee_name)
            encoded_tn = urllib.parse.quote(note)
            upi_intent_uri = f"upi://pay?pa={vpa}&pn={encoded_pn}&am={amount:.2f}&cu=INR&tn={encoded_tn}"

            return {
                "flat_id": invoice.get("flat_id"),
                "invoice_number": invoice["invoice_number"],
                "flat_number": f"{invoice['wing_name']}-{invoice['flat_number']}",
                "resident_name": invoice["resident_name"],
                "amount_due_inr": amount,
                "upi_vpa": vpa,
                "payee_name": payee_name,
                "upi_intent_uri": upi_intent_uri,
                "bank_details": {
                    "bank_name": config.get("bank_name"),
                    "account_number": config.get("account_number"),
                    "ifsc_code": config.get("ifsc_code"),
                },
            }

    def update_flat_classification(
        self, society_id: int, flat_id: int, flat_type: str, occupancy_status: str
    ) -> Tuple[bool, str]:
        valid_types = ["REGULAR", "PENTHOUSE", "2BHK", "3BHK", "4BHK", "SHOP"]
        valid_occupancies = ["OWNER_OCCUPIED", "TENANT_OCCUPIED", "VACANT"]

        flat_type = flat_type.upper().strip()
        occupancy_status = occupancy_status.upper().strip()

        if flat_type not in valid_types:
            return False, f"Invalid flat_type. Allowed: {', '.join(valid_types)}"
        if occupancy_status not in valid_occupancies:
            return False, f"Invalid occupancy_status. Allowed: {', '.join(valid_occupancies)}"

        with self._database_connection_manager.database_transaction_scope() as cur:
            success = self._billing_repository.update_flat_classification(
                cur, society_id, flat_id, flat_type, occupancy_status
            )
            if success:
                return True, "Flat classification updated successfully."
            return False, "Flat not found or update failed."

    def get_society_notice_circular_data(
        self, society_id: int, period_label: Optional[str] = None
    ) -> Dict[str, Any]:
        with self._database_connection_manager.database_read_scope() as cur:
            info = self._billing_repository.get_society_notice_details(cur, society_id)
            if not info:
                return {}

            rates_dict = {}
            if info.get("flat_type_rates_json"):
                try:
                    rates_dict = json.loads(info["flat_type_rates_json"])
                except Exception:
                    rates_dict = {}

            return {
                "society_legal_name": info.get("society_legal_name") or "SHILP SERENITY CO OPERATIVE HOUSING SERVICE SOCIETY LIMITED",
                "registration_number": info.get("registration_number") or "REG/GNR/SA(HAA)19102/2024",
                "billing_address": info.get("billing_address") or "Near Shiva Blessing, Behind Swagat flamingo, Sarkhej-Gandhinagar Highway, Sargasan, Gandhinagar, Gujarat 382421",
                "date": date.today().strftime("%d.%m.%Y"),
                "period_label": period_label or "વર્ષ ૨૦૨૬-૨૭ Q3: ઓક્ટોબર - ૨૬ થી ડીસેમ્બર - ૨૬ મેઈન્ટેનન્સની રકમ જમા કરવાનો સમય મર્યાદા અને માધ્યમ",
                "billing_cycle": info.get("billing_cycle", "QUARTERLY"),
                "due_day_of_month": info.get("due_day_of_month", 10),
                "penalty_amount_inr": float(info.get("penalty_amount_or_rate", 500.00)),
                "rates": rates_dict,
                "bank": {
                    "beneficiary_name": info.get("beneficiary_name"),
                    "bank_name": info.get("bank_name"),
                    "account_number": info.get("account_number"),
                    "ifsc_code": info.get("ifsc_code"),
                    "upi_vpa": info.get("upi_vpa"),
                },
            }

    # =========================================================================
    # 7. Financial & Statutory Reports Service Methods
    # =========================================================================

    def get_defaulters_aging_report(
        self, society_id: int, as_of_date: Optional[str] = None
    ) -> Dict[str, Any]:
        with self._database_connection_manager.database_read_scope() as cur:
            records = self._billing_repository.get_defaulters_aging_report(
                cur, society_id, as_of_date
            )
            total_0_30 = sum(float(r["bucket_0_to_30_inr"]) for r in records)
            total_31_60 = sum(float(r["bucket_31_to_60_inr"]) for r in records)
            total_61_90 = sum(float(r["bucket_61_to_90_inr"]) for r in records)
            total_90_plus = sum(float(r["bucket_90_plus_inr"]) for r in records)
            grand_total = sum(float(r["total_overdue_balance_inr"]) for r in records)

            return {
                "as_of_date": as_of_date or date.today().isoformat(),
                "defaulter_units_count": len(records),
                "summary_buckets": {
                    "bucket_0_to_30_inr": total_0_30,
                    "bucket_31_to_60_inr": total_31_60,
                    "bucket_61_to_90_inr": total_61_90,
                    "bucket_90_plus_inr": total_90_plus,
                    "grand_total_overdue_inr": grand_total,
                },
                "defaulters": records,
            }

    def get_collection_report(
        self, society_id: int, start_date: str, end_date: str, group_by: str = "DAILY"
    ) -> Dict[str, Any]:
        with self._database_connection_manager.database_read_scope() as cur:
            return self._billing_repository.get_collection_report(
                cur, society_id, start_date, end_date, group_by
            )

    def get_tax_gst_output_report(
        self, society_id: int, start_date: str, end_date: str
    ) -> Dict[str, Any]:
        with self._database_connection_manager.database_read_scope() as cur:
            return self._billing_repository.get_tax_gst_output_report(
                cur, society_id, start_date, end_date
            )

    # =========================================================================
    # 8. Resident Payment Proof Submissions & Admin/Committee Approvals
    # =========================================================================

    def submit_resident_payment_proof(
        self,
        society_id: int,
        user_id: int,
        flat_id: Optional[int],
        invoice_id: int,
        payload: Dict[str, Any],
    ) -> Tuple[bool, str, Optional[Dict[str, Any]]]:
        """
        Allows a resident to submit UTR / transaction details and optional screenshot
        for admin or committee approval.
        """
        payment_mode = str(payload.get("payment_mode") or "UPI").upper()
        if payment_mode not in ("UPI", "NEFT_IMPS", "CASH", "CHEQUE"):
            payment_mode = "UPI"

        tx_ref = str(payload.get("transaction_reference") or "").strip() or None
        screenshot_raw = payload.get("screenshot_url") or payload.get("screenshot_data_url")
        if not tx_ref and not screenshot_raw:
            return False, "Please provide a UTR / Transaction Reference or upload a payment screenshot.", None

        with self._database_connection_manager.database_transaction_scope() as cur:
            invoice = self._billing_repository.get_invoice_by_id(cur, society_id, invoice_id)
            if not invoice:
                return False, "Invoice not found.", None

            if flat_id and int(invoice["flat_id"]) != int(flat_id):
                return False, "You can only submit payment proof for your own flat.", None

            if float(invoice.get("outstanding_balance_inr") or 0) <= 0:
                return False, "This invoice is already fully paid.", None

            dup_error = self._billing_repository.check_duplicate_submission(
                cur, society_id, invoice_id, tx_ref
            )
            if dup_error:
                return False, dup_error, None

            amount_paid = float(
                payload.get("amount_paid_inr") or invoice["outstanding_balance_inr"]
            )
            if amount_paid <= 0:
                return False, "Submitted amount must be greater than zero.", None

            saved_screenshot = save_data_url_or_keep_url(
                value=screenshot_raw,
                society_id=society_id,
                category="payment_proofs",
                filename_prefix=f"proof_inv_{invoice_id}_u{user_id}",
            )

            payment_date_str = str(payload.get("payment_date") or date.today().isoformat())
            submission_id = self._billing_repository.create_payment_submission(
                cur,
                {
                    "society_id": society_id,
                    "flat_id": invoice["flat_id"],
                    "invoice_id": invoice_id,
                    "submitted_by_user_id": user_id,
                    "amount_paid_inr": amount_paid,
                    "payment_mode": payment_mode,
                    "transaction_reference": tx_ref,
                    "payment_date": payment_date_str,
                    "screenshot_url": saved_screenshot,
                    "notes": payload.get("notes"),
                },
            )

            return True, "Payment proof submitted for committee/admin approval.", {
                "submission_id": submission_id,
                "invoice_id": invoice_id,
                "approval_status": "PENDING",
                "transaction_reference": tx_ref,
                "screenshot_url": saved_screenshot,
            }

    def list_payment_submissions(
        self, society_id: int, status_filter: Optional[str] = "PENDING"
    ) -> List[Dict[str, Any]]:
        with self._database_connection_manager.database_read_scope() as cur:
            return self._billing_repository.list_society_payment_submissions(
                cur, society_id, status_filter=status_filter
            )

    def _approve_single_submission_with_cursor(
        self,
        cur: Any,
        society_id: int,
        submission_id: int,
        reviewer_user_id: int,
    ) -> Tuple[bool, str, Optional[Dict[str, Any]]]:
        submission = self._billing_repository.get_payment_submission_by_id(
            cur, society_id, submission_id
        )
        if not submission:
            return False, f"Submission #{submission_id} not found.", None
        if submission["approval_status"] != "PENDING":
            return False, f"Submission #{submission_id} is already {submission['approval_status']}.", None

        ok, msg, pay_data = self._record_payment_with_cursor(
            cur=cur,
            society_id=society_id,
            recorded_by_user_id=reviewer_user_id,
            payment_payload={
                "flat_id": submission["flat_id"],
                "invoice_id": submission["invoice_id"],
                "amount_paid_inr": float(submission["amount_paid_inr"]),
                "payment_mode": submission["payment_mode"],
                "transaction_reference": submission.get("transaction_reference"),
                "deposit_slip_image_url": submission.get("screenshot_url"),
                "payment_date": str(submission.get("payment_date") or date.today().isoformat()),
                "notes": submission.get("notes") or "Approved from resident payment submission",
            },
        )
        if not ok or not pay_data:
            return False, msg, None

        self._billing_repository.mark_submission_approved(
            cur,
            society_id=society_id,
            submission_id=submission_id,
            reviewer_user_id=reviewer_user_id,
            approved_payment_id=pay_data["payment_id"],
        )
        return True, "Approved", {
            "submission_id": submission_id,
            "flat_number": f"{submission['wing_name']}-{submission['flat_number']}",
            "receipt_number": pay_data["receipt_number"],
            "amount_paid_inr": pay_data["amount_paid_inr"],
        }

    def approve_payment_submission(
        self, society_id: int, submission_id: int, reviewer_user_id: int
    ) -> Tuple[bool, str, Optional[Dict[str, Any]]]:
        with self._database_connection_manager.database_transaction_scope() as cur:
            ok, msg, data = self._approve_single_submission_with_cursor(
                cur, society_id, submission_id, reviewer_user_id
            )
            if not ok:
                return False, msg, None
            return True, f"Payment approved and receipt {data['receipt_number']} generated.", data

    def bulk_approve_payment_submissions(
        self,
        society_id: int,
        reviewer_user_id: int,
        submission_ids: Optional[List[int]] = None,
        approve_all_pending: bool = False,
    ) -> Tuple[bool, str, Dict[str, Any]]:
        with self._database_connection_manager.database_transaction_scope() as cur:
            target_ids: List[int] = [int(sid) for sid in (submission_ids or [])]
            if approve_all_pending or not target_ids:
                pending_rows = self._billing_repository.list_society_payment_submissions(
                    cur, society_id, status_filter="PENDING"
                )
                target_ids = [int(r["submission_id"]) for r in pending_rows]

            if not target_ids:
                return False, "No pending payment submissions found to approve.", {
                    "approved_count": 0,
                    "receipts": [],
                }

            approved_receipts: List[Dict[str, Any]] = []
            skipped: List[str] = []
            for sid in target_ids:
                ok, msg, data = self._approve_single_submission_with_cursor(
                    cur, society_id, sid, reviewer_user_id
                )
                if ok and data:
                    approved_receipts.append(data)
                else:
                    skipped.append(msg)

            return (
                len(approved_receipts) > 0,
                f"Approved {len(approved_receipts)} payment submission(s) and generated receipts.",
                {
                    "approved_count": len(approved_receipts),
                    "receipts": approved_receipts,
                    "skipped": skipped,
                },
            )

    def reject_payment_submission(
        self,
        society_id: int,
        submission_id: int,
        reviewer_user_id: int,
        rejection_reason: str,
    ) -> Tuple[bool, str]:
        reason = (rejection_reason or "").strip() or "Payment proof could not be verified."
        with self._database_connection_manager.database_transaction_scope() as cur:
            updated = self._billing_repository.mark_submission_rejected(
                cur, society_id, submission_id, reviewer_user_id, reason
            )
            if not updated:
                return False, "Submission not found or no longer pending."
            return True, "Payment submission rejected."

