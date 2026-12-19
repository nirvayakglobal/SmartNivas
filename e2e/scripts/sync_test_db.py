"""
Smart Nivas E2E Local Test Database Manager

Keeps a local MySQL database (`smart_nivas_e2e`) 100% schema-identical to the
production database WITHOUT copying any real production data.

Usage:
  python e2e/scripts/sync_test_db.py --sync     # Sync schema from prod + seed synthetic Super Admin
  python e2e/scripts/sync_test_db.py --diff     # Check schema parity between prod and local test DB
  python e2e/scripts/sync_test_db.py --cleanup  # Truncate all tables in local smart_nivas_e2e
"""

import argparse
import os
import re
import shutil
import sys
import xml.etree.ElementTree as ET
from pathlib import Path
from typing import Dict, List, Tuple

import pymysql
from werkzeug.security import generate_password_hash

ROOT_DIR = Path(__file__).resolve().parents[2]
DEFAULT_TEST_DB = "smart_nivas_e2e"


def load_prod_mysql_config() -> Dict[str, str]:
    """Reads MYSQL_* from Publish/web.config or web.config (read-only schema source)."""
    cfg_path = ROOT_DIR / "Publish" / "web.config"
    if not cfg_path.exists():
        cfg_path = ROOT_DIR / "web.config"
    if not cfg_path.exists():
        raise FileNotFoundError("Could not find Publish/web.config or web.config")

    tree = ET.parse(cfg_path)
    env_vars: Dict[str, str] = {}
    for elem in tree.findall(".//environmentVariable"):
        name = elem.attrib.get("name", "")
        if name.startswith("MYSQL_"):
            env_vars[name] = elem.attrib.get("value", "")
    return env_vars


def connect_prod(prod_cfg: Dict[str, str]):
    return pymysql.connect(
        host=prod_cfg["MYSQL_DATABASE_HOST"],
        port=int(prod_cfg.get("MYSQL_DATABASE_PORT", 3306)),
        user=prod_cfg["MYSQL_DATABASE_USER"],
        password=prod_cfg["MYSQL_DATABASE_PASSWORD"],
        database=prod_cfg["MYSQL_DATABASE_NAME"],
        cursorclass=pymysql.cursors.DictCursor,
    )


def get_local_db_params() -> Tuple[str, int, str, str, str]:
    host = os.getenv("E2E_LOCAL_MYSQL_HOST", "127.0.0.1").strip()
    port = int(os.getenv("E2E_LOCAL_MYSQL_PORT", "3306"))
    user = os.getenv("E2E_LOCAL_MYSQL_USER", "root").strip()
    password = os.getenv("E2E_LOCAL_MYSQL_PASSWORD", "")
    database = os.getenv("E2E_LOCAL_MYSQL_DATABASE", DEFAULT_TEST_DB).strip()

    # Safety guard: never allow local test operations on non-local host or non-e2e db
    if host not in ("127.0.0.1", "localhost"):
        raise RuntimeError(f"Refusing to run test DB mutation on non-local host: {host}")
    if "e2e" not in database.lower() and "test" not in database.lower():
        raise RuntimeError(
            f"Refusing to run test DB mutation on '{database}'. Name must include 'e2e' or 'test'."
        )
    return host, port, user, password, database


def connect_local(include_db: bool = True):
    host, port, user, password, database = get_local_db_params()
    kwargs = dict(
        host=host,
        port=port,
        user=user,
        password=password,
        cursorclass=pymysql.cursors.DictCursor,
        autocommit=True,
    )
    if include_db:
        kwargs["database"] = database
    return pymysql.connect(**kwargs), database


def fetch_prod_schema_ddl(prod_cfg: Dict[str, str]) -> Tuple[List[Tuple[str, str]], List[Tuple[str, str]]]:
    """Reads ONLY table/view DDL from production (zero table data read)."""
    conn = connect_prod(prod_cfg)
    tables: List[Tuple[str, str]] = []
    views: List[Tuple[str, str]] = []
    try:
        with conn.cursor() as cur:
            cur.execute("SHOW FULL TABLES")
            rows = cur.fetchall()
            for row in rows:
                values = list(row.values())
                name, table_type = values[0], values[1]
                cur.execute(f"SHOW CREATE TABLE `{name}`")
                ddl_row = cur.fetchone()
                if table_type == "VIEW":
                    ddl = ddl_row["Create View"]
                    # Strip DEFINER=`user`@`host` so it works on local root
                    ddl = re.sub(r"DEFINER=`[^`]+`@`[^`]+`\s*", "", ddl)
                    views.append((name, ddl))
                else:
                    ddl = ddl_row["Create Table"]
                    # Reset AUTO_INCREMENT so local test IDs start clean at 1
                    ddl = re.sub(r"\sAUTO_INCREMENT=\d+", "", ddl)
                    # Normalize MariaDB UCA1400 collation for local MySQL compatibility
                    ddl = ddl.replace("utf8mb4_uca1400_ai_ci", "utf8mb4_unicode_ci")
                    tables.append((name, ddl))
    finally:
        conn.close()
    return tables, views


def seed_synthetic_bootstrap(local_conn) -> None:
    """Seeds minimal synthetic Super Admin & subscription plan for E2E onboarding."""
    super_admin_phone = os.getenv("E2E_SUPER_ADMIN_PHONE", "9000000000").strip()
    super_admin_password = os.getenv("E2E_SUPER_ADMIN_PASSWORD", "E2eSuperAdmin@2026!").strip()
    password_hash = generate_password_hash(super_admin_password)

    with local_conn.cursor() as cur:
        cur.execute("SELECT user_id FROM users WHERE phone_number = %s LIMIT 1", (super_admin_phone,))
        if not cur.fetchone():
            cur.execute(
                """
                INSERT INTO users (
                    society_id, flat_id, full_name, phone_number, email,
                    password_hash, is_password_set, user_role, approval_status,
                    is_bootstrap_pending, is_active
                ) VALUES (
                    NULL, NULL, %s, %s, %s,
                    %s, 1, 'SUPER_ADMIN', 'APPROVED',
                    0, 1
                )
                """,
                (
                    "E2E Super Admin",
                    super_admin_phone,
                    "e2e.superadmin@smartnivas.test",
                    password_hash,
                ),
            )

        # Ensure at least one subscription plan exists for CRM onboarding
        cur.execute("SHOW TABLES LIKE 'subscription_plans'")
        if cur.fetchone():
            cur.execute("SELECT COUNT(*) AS cnt FROM subscription_plans")
            if cur.fetchone()["cnt"] == 0:
                cur.execute(
                    """
                    INSERT INTO subscription_plans (
                        plan_name, billing_cycle, base_price_inr, max_gates_allowed,
                        photo_retention_days, enable_walkin_approval,
                        enable_preapproval_passcode, enable_visitor_photo,
                        enable_leave_at_gate, enable_notice_board
                    ) VALUES (
                        'E2E Enterprise Plan', 'YEARLY', 29990.00, 5,
                        45, 1, 1, 1, 1, 1
                    )
                    """
                )


def cmd_sync() -> None:
    prod_cfg = load_prod_mysql_config()
    print(f"[sync] Reading schema-only DDL from production ({prod_cfg['MYSQL_DATABASE_HOST']})...")
    tables, views = fetch_prod_schema_ddl(prod_cfg)
    print(f"[sync] Fetched {len(tables)} tables and {len(views)} views (0 data rows read).")

    root_conn, db_name = connect_local(include_db=False)
    try:
        with root_conn.cursor() as cur:
            cur.execute(f"CREATE DATABASE IF NOT EXISTS `{db_name}` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci")
    finally:
        root_conn.close()

    local_conn, db_name = connect_local(include_db=True)
    try:
        with local_conn.cursor() as cur:
            cur.execute("SET FOREIGN_KEY_CHECKS = 0")
            for name, _ in views:
                cur.execute(f"DROP VIEW IF EXISTS `{name}`")
            for name, _ in tables:
                cur.execute(f"DROP TABLE IF EXISTS `{name}`")
            for _, ddl in tables:
                cur.execute(ddl)
            for _, ddl in views:
                cur.execute(ddl)
            # Ensure local-first incremental schemas (e.g. amenities_and_vehicles) exist in E2E DB
            extra_sql = ROOT_DIR / "backend_api" / "database" / "amenities_and_vehicles_schema.sql"
            if extra_sql.exists():
                for stmt in extra_sql.read_text(encoding="utf-8").split(";"):
                    if stmt.strip():
                        cur.execute(stmt.strip())
            cur.execute("SET FOREIGN_KEY_CHECKS = 1")

        seed_synthetic_bootstrap(local_conn)
        print(f"[sync] Local test DB `{db_name}` is synced and seeded with synthetic Super Admin.")
    finally:
        local_conn.close()


def cmd_diff() -> int:
    prod_cfg = load_prod_mysql_config()
    prod_conn = connect_prod(prod_cfg)
    local_conn, local_db = connect_local(include_db=True)

    def fetch_cols(conn, db_name: str) -> Dict[str, Dict[str, str]]:
        schema: Dict[str, Dict[str, str]] = {}
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT TABLE_NAME, COLUMN_NAME, COLUMN_TYPE, IS_NULLABLE
                FROM INFORMATION_SCHEMA.COLUMNS
                WHERE TABLE_SCHEMA = %s
                ORDER BY TABLE_NAME, ORDINAL_POSITION
                """,
                (db_name,),
            )
            for row in cur.fetchall():
                schema.setdefault(row["TABLE_NAME"], {})[row["COLUMN_NAME"]] = (
                    f"{row['COLUMN_TYPE']} NULL={row['IS_NULLABLE']}"
                )
        return schema

    try:
        prod_schema = fetch_cols(prod_conn, prod_cfg["MYSQL_DATABASE_NAME"])
        local_schema = fetch_cols(local_conn, local_db)
    finally:
        prod_conn.close()
        local_conn.close()

    diffs = 0
    for table, cols in prod_schema.items():
        if table not in local_schema:
            print(f"[DIFF] Missing table in {local_db}: {table}")
            diffs += 1
            continue
        for col, sig in cols.items():
            if col not in local_schema[table]:
                print(f"[DIFF] Missing column in {local_db}: {table}.{col} ({sig})")
                diffs += 1
            elif local_schema[table][col] != sig:
                print(
                    f"[DIFF] Column mismatch on {table}.{col}: prod=({sig}) local=({local_schema[table][col]})"
                )
                diffs += 1

    if diffs == 0:
        print(f"[diff] OK: `{local_db}` matches production schema ({len(prod_schema)} tables).")
    else:
        print(f"[diff] Found {diffs} schema difference(s). Run with --sync to update `{local_db}`.")
    return 1 if diffs else 0


def cmd_cleanup() -> None:
    local_conn, db_name = connect_local(include_db=True)
    try:
        with local_conn.cursor() as cur:
            cur.execute("SET FOREIGN_KEY_CHECKS = 0")
            cur.execute("SHOW FULL TABLES WHERE Table_type = 'BASE TABLE'")
            for row in cur.fetchall():
                table_name = list(row.values())[0]
                cur.execute(f"TRUNCATE TABLE `{table_name}`")
            cur.execute("SET FOREIGN_KEY_CHECKS = 1")
        seed_synthetic_bootstrap(local_conn)
        e2e_uploads_dir = ROOT_DIR / "e2e" / ".auth" / "uploads"
        if e2e_uploads_dir.exists():
            shutil.rmtree(e2e_uploads_dir, ignore_errors=True)
        print(f"[cleanup] Truncated all tables in `{db_name}`, cleared E2E uploads, and restored synthetic Super Admin.")
    finally:
        local_conn.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Manage Smart Nivas local E2E MySQL DB")
    group = parser.add_mutually_exclusive_group(required=True)
    group.add_argument("--sync", action="store_true", help="Sync schema from prod and seed bootstrap")
    group.add_argument("--diff", action="store_true", help="Check schema parity with prod")
    group.add_argument("--cleanup", action="store_true", help="Truncate local E2E DB and re-seed")
    args = parser.parse_args()

    if args.sync:
        cmd_sync()
    elif args.diff:
        sys.exit(cmd_diff())
    elif args.cleanup:
        cmd_cleanup()
