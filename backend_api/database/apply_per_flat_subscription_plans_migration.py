"""
Migration: Add flexible per-flat subscription plan pricing support.
- Adds `pricing_model` and `per_flat_monthly_price_inr` to `subscription_plans`
- Adds `billable_flats_count` to `societies`
- Adds `billed_flats_count` and `per_flat_rate_inr` to `b2b_invoices`
"""

import os
import sys

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "../..")))

from backend_api.database.mysql_connection_pool_manager import (
    global_database_connection_manager,
)


def run_per_flat_subscription_plans_migration() -> None:
    print("Running Per-Flat Subscription Plans Migration...")
    with global_database_connection_manager.database_transaction_scope() as database_cursor:
        # 1. Add pricing_model & per_flat_monthly_price_inr to subscription_plans
        database_cursor.execute("SHOW COLUMNS FROM subscription_plans LIKE 'pricing_model'")
        if not database_cursor.fetchone():
            database_cursor.execute(
                """
                ALTER TABLE subscription_plans
                ADD COLUMN pricing_model ENUM('FIXED', 'PER_FLAT') NOT NULL DEFAULT 'FIXED' AFTER billing_cycle,
                ADD COLUMN per_flat_monthly_price_inr DECIMAL(10,2) NOT NULL DEFAULT 0.00 AFTER base_price_inr
                """
            )
            print(" -> Added `pricing_model` and `per_flat_monthly_price_inr` to `subscription_plans`.")
        else:
            print(" -> `subscription_plans.pricing_model` already exists.")

        # 2. Add billable_flats_count to societies
        database_cursor.execute("SHOW COLUMNS FROM societies LIKE 'billable_flats_count'")
        if not database_cursor.fetchone():
            database_cursor.execute(
                """
                ALTER TABLE societies
                ADD COLUMN billable_flats_count INT NOT NULL DEFAULT 0 AFTER subscribed_plan_id
                """
            )
            print(" -> Added `billable_flats_count` to `societies`.")
        else:
            print(" -> `societies.billable_flats_count` already exists.")

        # 3. Add billed_flats_count & per_flat_rate_inr to b2b_invoices
        database_cursor.execute("SHOW COLUMNS FROM b2b_invoices LIKE 'billed_flats_count'")
        if not database_cursor.fetchone():
            database_cursor.execute(
                """
                ALTER TABLE b2b_invoices
                ADD COLUMN billed_flats_count INT NULL AFTER total_amount_inr,
                ADD COLUMN per_flat_rate_inr DECIMAL(10,2) NULL AFTER billed_flats_count
                """
            )
            print(" -> Added `billed_flats_count` and `per_flat_rate_inr` to `b2b_invoices`.")
        else:
            print(" -> `b2b_invoices.billed_flats_count` already exists.")

    print("Per-Flat Subscription Plans Migration complete.")


if __name__ == "__main__":
    run_per_flat_subscription_plans_migration()
