"""
Migration: Add flat_payment_submissions table, YEARLY billing_cycle support,
and ensure `maintenance_approvals` mobile permission is registered on ADMIN / FINANCE_TREASURER roles.
"""

import json
import os
import sys

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "../..")))

from backend_api.database.mysql_connection_pool_manager import (
    global_database_connection_manager,
)


def run_payment_submissions_and_yearly_billing_migration() -> None:
    print("Running Payment Submissions & Yearly Billing Migration...")
    with global_database_connection_manager.database_transaction_scope() as cur:
        # 1. Extend society_billing_configurations.billing_cycle to include YEARLY
        cur.execute("SHOW COLUMNS FROM society_billing_configurations LIKE 'billing_cycle'")
        col = cur.fetchone()
        if col:
            cur.execute(
                """
                ALTER TABLE society_billing_configurations
                MODIFY COLUMN billing_cycle ENUM('MONTHLY', 'QUARTERLY', 'YEARLY') NOT NULL DEFAULT 'MONTHLY'
                """
            )
            print(" -> Updated `billing_cycle` ENUM to ('MONTHLY', 'QUARTERLY', 'YEARLY').")

        # 2. Create flat_payment_submissions table
        cur.execute(
            """
            CREATE TABLE IF NOT EXISTS flat_payment_submissions (
                submission_id INT AUTO_INCREMENT PRIMARY KEY,
                society_id INT NOT NULL,
                flat_id INT NOT NULL,
                invoice_id INT NOT NULL,
                submitted_by_user_id INT NULL,
                amount_paid_inr DECIMAL(10,2) NOT NULL,
                payment_mode ENUM('UPI', 'NEFT_IMPS', 'CASH', 'CHEQUE') NOT NULL DEFAULT 'UPI',
                transaction_reference VARCHAR(120) NULL,
                payment_date DATE NOT NULL,
                screenshot_url VARCHAR(500) NULL,
                notes TEXT NULL,
                approval_status ENUM('PENDING', 'APPROVED', 'REJECTED') NOT NULL DEFAULT 'PENDING',
                reviewed_by_user_id INT NULL,
                reviewed_at DATETIME NULL,
                rejection_reason VARCHAR(500) NULL,
                approved_payment_id INT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                CONSTRAINT fk_sub_society FOREIGN KEY (society_id) REFERENCES societies(society_id) ON DELETE CASCADE,
                CONSTRAINT fk_sub_flat FOREIGN KEY (flat_id) REFERENCES flats(flat_id) ON DELETE CASCADE,
                CONSTRAINT fk_sub_invoice FOREIGN KEY (invoice_id) REFERENCES flat_invoices(invoice_id) ON DELETE CASCADE,
                CONSTRAINT fk_sub_submitter FOREIGN KEY (submitted_by_user_id) REFERENCES users(user_id) ON DELETE SET NULL,
                CONSTRAINT fk_sub_reviewer FOREIGN KEY (reviewed_by_user_id) REFERENCES users(user_id) ON DELETE SET NULL,
                CONSTRAINT fk_sub_payment FOREIGN KEY (approved_payment_id) REFERENCES flat_payments(payment_id) ON DELETE SET NULL,
                INDEX idx_sub_soc_status (society_id, approval_status),
                INDEX idx_sub_invoice (invoice_id, approval_status),
                INDEX idx_sub_utr (society_id, transaction_reference)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
            """
        )
        print(" -> Ensured `flat_payment_submissions` table exists.")

        # 3. Backfill `maintenance_approvals` mobile permission on existing ADMIN & FINANCE_TREASURER roles
        cur.execute(
            """
            SELECT role_id, role_code, mobile_permissions
            FROM society_roles
            WHERE role_code IN ('ADMIN', 'FINANCE_TREASURER')
            """
        )
        roles = cur.fetchall() or []
        updated_roles = 0
        for role_row in roles:
            try:
                perms = json.loads(role_row.get("mobile_permissions") or "[]")
            except Exception:
                perms = []
            if not isinstance(perms, list):
                perms = []
            if "maintenance_approvals" not in perms:
                perms.append("maintenance_approvals")
                cur.execute(
                    "UPDATE society_roles SET mobile_permissions = %s WHERE role_id = %s",
                    (json.dumps(perms), role_row["role_id"]),
                )
                updated_roles += 1
        print(f" -> Backfilled `maintenance_approvals` permission on {updated_roles} society role(s).")

    print("Payment Submissions & Yearly Billing Migration completed successfully!")


if __name__ == "__main__":
    run_payment_submissions_and_yearly_billing_migration()
