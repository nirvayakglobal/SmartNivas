"""
Migration: Add default `max_flats_allowed` to `subscription_plans`.
Ensures FIXED (non-per-flat) subscription plans define a default flat cap
and CRM onboarding pre-fills `societies.billable_flats_count` for all plan types.
"""

import os
import sys

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "../..")))

from backend_api.database.mysql_connection_pool_manager import (
    global_database_connection_manager,
)


def run_plan_max_flats_migration() -> None:
    print("Running Subscription Plan Max Flats Migration...")
    with global_database_connection_manager.database_transaction_scope() as database_cursor:
        database_cursor.execute(
            "SHOW COLUMNS FROM subscription_plans LIKE 'max_flats_allowed'"
        )
        if not database_cursor.fetchone():
            database_cursor.execute(
                """
                ALTER TABLE subscription_plans
                ADD COLUMN max_flats_allowed INT NOT NULL DEFAULT 100 AFTER per_flat_monthly_price_inr
                """
            )
            print(" -> Added `max_flats_allowed` to `subscription_plans`.")
        else:
            print(" -> `subscription_plans.max_flats_allowed` already exists.")

    print("Subscription Plan Max Flats Migration complete.")


if __name__ == "__main__":
    run_plan_max_flats_migration()
