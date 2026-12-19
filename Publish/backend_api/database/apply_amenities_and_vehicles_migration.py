"""Applies amenities_and_vehicles_schema.sql to the configured MySQL database."""

import os
import sys
from pathlib import Path

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "../..")))

from backend_api.database.mysql_connection_pool_manager import database_transaction_scope


def apply_migration() -> None:
    sql_path = Path(__file__).with_name("amenities_and_vehicles_schema.sql")
    sql_text = sql_path.read_text(encoding="utf-8")
    statements = [stmt.strip() for stmt in sql_text.split(";") if stmt.strip()]

    with database_transaction_scope() as cursor:
        for stmt in statements:
            cursor.execute(stmt)
    print(f"Applied {len(statements)} statements from {sql_path.name}.")


if __name__ == "__main__":
    apply_migration()
