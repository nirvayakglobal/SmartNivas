"""Applies community_engagement_schema.sql to the configured MySQL database."""

import os
import sys
from pathlib import Path

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "../..")))

from backend_api.database.mysql_connection_pool_manager import database_transaction_scope


def apply_migration() -> None:
    sql_path = Path(__file__).with_name("community_engagement_schema.sql")
    sql_text = sql_path.read_text(encoding="utf-8")
    raw_statements = [stmt.strip() for stmt in sql_text.split(";") if stmt.strip()]
    statements = []
    for raw_stmt in raw_statements:
        non_comment_lines = [
            line for line in raw_stmt.splitlines() if not line.strip().startswith("--")
        ]
        cleaned_stmt = "\n".join(non_comment_lines).strip()
        if cleaned_stmt:
            statements.append(cleaned_stmt)

    with database_transaction_scope() as database_cursor:
        for statement in statements:
            database_cursor.execute(statement)
    print(f"Applied {len(statements)} statements from {sql_path.name}.")


if __name__ == "__main__":
    apply_migration()
