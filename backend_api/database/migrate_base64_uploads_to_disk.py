"""
One-time (idempotent) migration script to move existing Base64 Data URLs
stored in MySQL columns to disk under Publish/Uploads/Society_<id>/<category>/
and update the DB columns to `/uploads/Society_<id>/<category>/<filename>`.

Usage:
    python -m backend_api.database.migrate_base64_uploads_to_disk [--dry-run]
"""

import argparse
import json
import os
import xml.etree.ElementTree as ET

from backend_api.services.file_storage_service import save_data_url_or_keep_url


def _load_mysql_env_from_web_config() -> None:
    if os.environ.get("MYSQL_DATABASE_HOST"):
        return

    repo_root = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
    for candidate in (
        os.path.join(repo_root, "Publish", "web.config"),
        os.path.join(repo_root, "web.config"),
    ):
        if os.path.isfile(candidate):
            tree = ET.parse(candidate)
            for elem in tree.findall(".//environmentVariable"):
                name = elem.attrib.get("name", "")
                value = elem.attrib.get("value", "")
                if name.startswith("MYSQL_") and name not in os.environ:
                    os.environ[name] = value
            break


def migrate_all_base64_uploads(dry_run: bool = False) -> int:
    _load_mysql_env_from_web_config()
    from backend_api.database.mysql_connection_pool_manager import (
        global_database_connection_manager,
    )

    migrated_count = 0

    with global_database_connection_manager.database_transaction_scope() as cursor:
        # 1. resident_verification_documents
        cursor.execute(
            "SELECT document_id, society_id, user_id, document_type, file_name, file_path_or_url "
            "FROM resident_verification_documents WHERE file_path_or_url LIKE 'data:%'"
        )
        for row in cursor.fetchall():
            new_url = (
                "/uploads/..."
                if dry_run
                else save_data_url_or_keep_url(
                    value=row["file_path_or_url"],
                    society_id=row["society_id"],
                    category="residents",
                    filename_prefix=f"res_{row['user_id']}_{str(row['document_type']).lower()}",
                    original_filename=row.get("file_name"),
                )
            )
            if not dry_run and new_url:
                cursor.execute(
                    "UPDATE resident_verification_documents SET file_path_or_url = %s WHERE document_id = %s",
                    (new_url, row["document_id"]),
                )
            migrated_count += 1

        # 2. notice_attachments
        cursor.execute(
            "SELECT attachment_id, society_id, file_name, file_path_or_url "
            "FROM notice_attachments WHERE file_path_or_url LIKE 'data:%'"
        )
        for row in cursor.fetchall():
            if not dry_run:
                new_url = save_data_url_or_keep_url(
                    value=row["file_path_or_url"],
                    society_id=row["society_id"],
                    category="notices",
                    filename_prefix="notice",
                    original_filename=row.get("file_name"),
                )
                if new_url:
                    cursor.execute(
                        "UPDATE notice_attachments SET file_path_or_url = %s WHERE attachment_id = %s",
                        (new_url, row["attachment_id"]),
                    )
            migrated_count += 1

        # 3. visit_logs
        cursor.execute(
            "SELECT visit_log_id, society_id, visitor_photo_url "
            "FROM visit_logs WHERE visitor_photo_url LIKE 'data:%'"
        )
        for row in cursor.fetchall():
            if not dry_run:
                new_url = save_data_url_or_keep_url(
                    value=row["visitor_photo_url"],
                    society_id=row["society_id"],
                    category="visitors",
                    filename_prefix="visitor",
                )
                if new_url:
                    cursor.execute(
                        "UPDATE visit_logs SET visitor_photo_url = %s WHERE visit_log_id = %s",
                        (new_url, row["visit_log_id"]),
                    )
            migrated_count += 1

        # 4. society_visitors
        cursor.execute(
            "SELECT visitor_profile_id, society_id, latest_photo_url "
            "FROM society_visitors WHERE latest_photo_url LIKE 'data:%'"
        )
        for row in cursor.fetchall():
            if not dry_run:
                new_url = save_data_url_or_keep_url(
                    value=row["latest_photo_url"],
                    society_id=row["society_id"],
                    category="visitors",
                    filename_prefix="visitor_profile",
                )
                if new_url:
                    cursor.execute(
                        "UPDATE society_visitors SET latest_photo_url = %s WHERE visitor_profile_id = %s",
                        (new_url, row["visitor_profile_id"]),
                    )
            migrated_count += 1

        # 5. society_expense_vouchers
        cursor.execute(
            "SELECT voucher_id, society_id, voucher_number, invoice_attachment_filename, invoice_attachment_url "
            "FROM society_expense_vouchers WHERE invoice_attachment_url LIKE 'data:%'"
        )
        for row in cursor.fetchall():
            if not dry_run:
                new_url = save_data_url_or_keep_url(
                    value=row["invoice_attachment_url"],
                    society_id=row["society_id"],
                    category="expenses",
                    filename_prefix=f"voucher_{row['voucher_number']}",
                    original_filename=row.get("invoice_attachment_filename"),
                )
                if new_url:
                    cursor.execute(
                        "UPDATE society_expense_vouchers SET invoice_attachment_url = %s WHERE voucher_id = %s",
                        (new_url, row["voucher_id"]),
                    )
            migrated_count += 1

        # 6. society_daily_staff
        cursor.execute(
            "SELECT staff_id, society_id, photo_url, id_proof_document_url, police_verification_doc_url "
            "FROM society_daily_staff "
            "WHERE photo_url LIKE 'data:%' OR id_proof_document_url LIKE 'data:%' OR police_verification_doc_url LIKE 'data:%'"
        )
        for row in cursor.fetchall():
            updates = {}
            for col, prefix in (
                ("photo_url", "staff_photo"),
                ("id_proof_document_url", "staff_id"),
                ("police_verification_doc_url", "staff_police"),
            ):
                val = row.get(col)
                if val and str(val).startswith("data:"):
                    migrated_count += 1
                    if not dry_run:
                        updates[col] = save_data_url_or_keep_url(
                            value=val,
                            society_id=row["society_id"],
                            category="staff",
                            filename_prefix=prefix,
                        )
            if updates and not dry_run:
                set_clause = ", ".join(f"{col} = %s" for col in updates)
                cursor.execute(
                    f"UPDATE society_daily_staff SET {set_clause} WHERE staff_id = %s",
                    (*updates.values(), row["staff_id"]),
                )

        # 7. helpdesk_tickets
        cursor.execute(
            "SELECT ticket_id, society_id, ticket_number, attachments_json "
            "FROM helpdesk_tickets WHERE attachments_json IS NOT NULL"
        )
        for row in cursor.fetchall():
            raw_json = row.get("attachments_json")
            if not raw_json:
                continue
            items = json.loads(raw_json) if isinstance(raw_json, str) else raw_json
            if not isinstance(items, list):
                continue
            changed = False
            new_items = []
            for item in items:
                if isinstance(item, str) and item.startswith("data:"):
                    changed = True
                    migrated_count += 1
                    if not dry_run:
                        new_items.append(
                            save_data_url_or_keep_url(
                                value=item,
                                society_id=row["society_id"],
                                category="helpdesk",
                                filename_prefix=f"ticket_{row['ticket_number']}",
                            )
                        )
                else:
                    new_items.append(item)
            if changed and not dry_run:
                cursor.execute(
                    "UPDATE helpdesk_tickets SET attachments_json = %s WHERE ticket_id = %s",
                    (json.dumps(new_items), row["ticket_id"]),
                )

        # 8. flat_payments
        cursor.execute(
            "SELECT payment_id, society_id, receipt_number, deposit_slip_image_url "
            "FROM flat_payments WHERE deposit_slip_image_url LIKE 'data:%'"
        )
        for row in cursor.fetchall():
            if not dry_run:
                new_url = save_data_url_or_keep_url(
                    value=row["deposit_slip_image_url"],
                    society_id=row["society_id"],
                    category="payments",
                    filename_prefix=f"deposit_slip_{row['receipt_number']}",
                )
                if new_url:
                    cursor.execute(
                        "UPDATE flat_payments SET deposit_slip_image_url = %s WHERE payment_id = %s",
                        (new_url, row["payment_id"]),
                    )
            migrated_count += 1

    return migrated_count


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Migrate Base64 DB uploads to Publish/Uploads.")
    parser.add_argument("--dry-run", action="store_true", help="Count records without writing files or updating DB.")
    args = parser.parse_args()

    total = migrate_all_base64_uploads(dry_run=args.dry_run)
    mode = "DRY RUN" if args.dry_run else "MIGRATED"
    print(f"[{mode}] Total Base64 upload records processed: {total}")
