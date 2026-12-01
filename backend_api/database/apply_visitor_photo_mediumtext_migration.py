"""
Smart Nivas - Visitor Photo Column Expansion Migration
Upgrades visit_logs.visitor_photo_url and society_visitors.latest_photo_url
from VARCHAR(255) to MEDIUMTEXT so Base64-encoded visitor photos are not truncated.
"""

import os
import sys

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "../..")))

from backend_api.database.mysql_connection_pool_manager import (
    global_database_connection_manager,
)


def apply_visitor_photo_mediumtext_migration() -> None:
    """
    Expands visitor photo columns in visit_logs and society_visitors to MEDIUMTEXT.
    """
    print("[MIGRATION] Expanding visitor photo columns to MEDIUMTEXT...")

    with global_database_connection_manager.database_transaction_scope() as database_cursor:
        database_cursor.execute(
            "ALTER TABLE visit_logs MODIFY COLUMN visitor_photo_url MEDIUMTEXT NULL"
        )
        print(" -> Altered visit_logs.visitor_photo_url to MEDIUMTEXT NULL")

        database_cursor.execute(
            "ALTER TABLE society_visitors MODIFY COLUMN latest_photo_url MEDIUMTEXT NULL"
        )
        print(" -> Altered society_visitors.latest_photo_url to MEDIUMTEXT NULL")

    print("[MIGRATION SUCCESS] Visitor photo columns upgraded to MEDIUMTEXT.")


if __name__ == "__main__":
    apply_visitor_photo_mediumtext_migration()
