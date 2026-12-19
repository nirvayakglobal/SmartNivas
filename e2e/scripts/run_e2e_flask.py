"""
Starts the Smart Nivas Flask server on 127.0.0.1:5002 strictly bound to
the local `smart_nivas_e2e` MySQL database (never production).
"""

import os
import sys
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT_DIR))

os.environ["FLASK_ENV"] = "development"
os.environ["UPLOADS_ROOT_DIR"] = str(ROOT_DIR / "e2e" / ".auth" / "uploads")
os.environ["MYSQL_DATABASE_HOST"] = os.getenv("E2E_LOCAL_MYSQL_HOST", "127.0.0.1")
os.environ["MYSQL_DATABASE_PORT"] = os.getenv("E2E_LOCAL_MYSQL_PORT", "3306")
os.environ["MYSQL_DATABASE_USER"] = os.getenv("E2E_LOCAL_MYSQL_USER", "root")
os.environ["MYSQL_DATABASE_PASSWORD"] = os.getenv("E2E_LOCAL_MYSQL_PASSWORD", "")
os.environ["MYSQL_DATABASE_NAME"] = os.getenv("E2E_LOCAL_MYSQL_DATABASE", "smart_nivas_e2e")

from passenger_wsgi import application  # noqa: E402

if __name__ == "__main__":
    print(
        f"[E2E Flask] Connecting to {os.environ['MYSQL_DATABASE_NAME']} @ "
        f"{os.environ['MYSQL_DATABASE_HOST']}:{os.environ['MYSQL_DATABASE_PORT']}"
    )
    application.run(host="127.0.0.1", port=5002, debug=False)
