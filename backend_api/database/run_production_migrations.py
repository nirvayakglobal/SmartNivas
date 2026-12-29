"""
Safe, Idempotent Production Database Migration Runner for Smart Nivas.
Runs ONLY additive, data-preserving schema migrations (ADD COLUMN / CREATE TABLE IF NOT EXISTS).
Never drops, truncates, or deletes any existing records.
Optionally loads MYSQL_DATABASE_* connection variables from an IIS web.config file.
"""

import argparse
import os
import sys
import xml.etree.ElementTree as xml_tree_parser
from typing import Dict

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "../..")))


def load_mysql_env_from_web_config(web_config_path: str) -> Dict[str, str]:
    """
    Reads MYSQL_DATABASE_* environmentVariable entries from IIS web.config
    and injects them into os.environ before importing the connection pool manager.
    """
    loaded_vars: Dict[str, str] = {}
    if not web_config_path or not os.path.isfile(web_config_path):
        return loaded_vars

    parsed_xml = xml_tree_parser.parse(web_config_path)
    root_element = parsed_xml.getroot()
    for env_element in root_element.findall(".//environmentVariable"):
        var_name = (env_element.attrib.get("name") or "").strip()
        var_value = env_element.attrib.get("value") or ""
        if var_name.startswith("MYSQL_DATABASE_"):
            os.environ[var_name] = var_value
            loaded_vars[var_name] = var_value
    return loaded_vars


def run_all_safe_migrations() -> None:
    from backend_api.database.apply_per_flat_subscription_plans_migration import (
        run_per_flat_subscription_plans_migration,
    )
    from backend_api.database.apply_plan_max_flats_migration import (
        run_plan_max_flats_migration,
    )

    migration_steps = [
        ("Per-Flat Subscription Plans", run_per_flat_subscription_plans_migration),
        ("Plan Max Flats Allowed", run_plan_max_flats_migration),
    ]

    for step_label, migration_callable in migration_steps:
        print(f"--- Executing Migration: {step_label} ---")
        migration_callable()


def main() -> int:
    argument_parser = argparse.ArgumentParser(
        description="Run non-destructive, idempotent Smart Nivas DB migrations."
    )
    argument_parser.add_argument(
        "--web-config",
        dest="web_config_path",
        default="",
        help="Optional path to IIS web.config containing MYSQL_DATABASE_* variables.",
    )
    parsed_args = argument_parser.parse_args()

    if parsed_args.web_config_path:
        loaded_mysql_vars = load_mysql_env_from_web_config(parsed_args.web_config_path)
        target_host = loaded_mysql_vars.get("MYSQL_DATABASE_HOST", "(env)")
        target_db = loaded_mysql_vars.get("MYSQL_DATABASE_NAME", "(env)")
        print(f"Loaded DB config from {parsed_args.web_config_path} -> {target_host} / {target_db}")

    run_all_safe_migrations()
    print("All safe production migrations completed without data loss.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
