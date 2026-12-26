"""
Centralized Local File Storage Service for Smart Nivas.

Persists uploaded images and documents (Base64 data URLs) to disk under:
    <Publish>/Uploads/Society_<society_id>/<category>/<prefix>_<timestamp>_<uuid8>.<ext>

And returns a relative web URL:
    /uploads/Society_<society_id>/<category>/<filename>
"""

import base64
import hashlib
import hmac
import os
import re
import time
import urllib.parse
import uuid
from datetime import datetime
from typing import Any, Optional

from backend_api.environment_configuration import global_application_configuration

_MAX_IMAGE_UPLOAD_BYTES = 5 * 1024 * 1024  # 5 MB
_MAX_DOCUMENT_UPLOAD_BYTES = 10 * 1024 * 1024  # 10 MB

_MIME_EXTENSION_MAP = {
    "image/jpeg": ".jpg",
    "image/jpg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
    "image/gif": ".gif",
    "application/pdf": ".pdf",
    "text/csv": ".csv",
    "text/plain": ".txt",
    "application/msword": ".doc",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document": ".docx",
    "application/vnd.ms-excel": ".xls",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": ".xlsx",
}

_DATA_URL_PATTERN = re.compile(
    r"^data:(?P<mime>[^;,]+)(?:;[^;,]+)*;base64,(?P<data>.+)$",
    re.IGNORECASE | re.DOTALL,
)


def resolve_uploads_root_directory() -> str:
    """
    Resolves the canonical Uploads root directory.
    - Respects UPLOADS_ROOT_DIR env var if set.
    - When running from <repo>/Publish/, resolves to <repo>/Publish/Uploads.
    - When running from <repo>/, resolves to <repo>/Publish/Uploads so local dev
      and IIS production share the exact same upload directory.
    """
    configured_dir = os.environ.get("UPLOADS_ROOT_DIR", "").strip()
    if configured_dir:
        uploads_root = os.path.abspath(configured_dir)
    else:
        backend_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        base_project_dir = os.path.dirname(backend_dir)
        if os.path.basename(base_project_dir).lower() == "publish":
            uploads_root = os.path.join(base_project_dir, "Uploads")
        else:
            uploads_root = os.path.join(base_project_dir, "Publish", "Uploads")

    os.makedirs(uploads_root, exist_ok=True)
    return uploads_root


def _sanitize_segment(raw_value: str, fallback: str = "item") -> str:
    cleaned = re.sub(r"[^A-Za-z0-9_-]+", "_", str(raw_value or "").strip()).strip("_")
    return cleaned or fallback


def _resolve_extension(mime_type: str, original_filename: Optional[str]) -> str:
    normalized_mime = (mime_type or "").strip().lower()
    if normalized_mime in _MIME_EXTENSION_MAP:
        return _MIME_EXTENSION_MAP[normalized_mime]

    if original_filename:
        _, ext = os.path.splitext(original_filename.strip())
        if ext and re.match(r"^\.[A-Za-z0-9]{1,8}$", ext):
            return ext.lower()

    return ".bin"


def save_data_url_or_keep_url(
    value: Optional[str],
    society_id: object,
    category: str,
    filename_prefix: str,
    original_filename: Optional[str] = None,
) -> Optional[str]:
    """
    If `value` is a Base64 data URL, decodes and writes it to:
        Publish/Uploads/Society_<society_id>/<category>/<prefix>_<timestamp>_<uuid8>.<ext>
    and returns `/uploads/Society_<society_id>/<category>/<filename>`.

    If `value` is already a URL/path (e.g. `/uploads/...`, `http://...`, `https://...`),
    returns it unchanged. Returns None if `value` is empty.
    """
    if value is None:
        return None

    trimmed = str(value).strip()
    if not trimmed:
        return None

    match = _DATA_URL_PATTERN.match(trimmed)
    if not match:
        # Strip any ephemeral query signature if a previously signed /uploads/ URL is re-submitted
        if trimmed.startswith("/uploads/"):
            clean_upload_path = trimmed.split("?", 1)[0]
            expected_society_prefix = f"/uploads/Society_{_sanitize_segment(str(society_id), '0')}/"
            if ".." in clean_upload_path or not clean_upload_path.startswith(expected_society_prefix):
                raise ValueError("Cross-society or invalid upload URL reference is not permitted.")
            return clean_upload_path
        return trimmed

    mime_type = match.group("mime").strip().lower()
    if mime_type == "image/svg+xml":
        raise ValueError("SVG image uploads are not permitted for security reasons.")
    b64_data = match.group("data").strip()
    try:
        binary_bytes = base64.b64decode(b64_data, validate=False)
    except Exception as decode_error:
        raise ValueError(f"Invalid Base64 upload payload: {decode_error}") from decode_error

    max_allowed_bytes = (
        _MAX_IMAGE_UPLOAD_BYTES if mime_type.startswith("image/") else _MAX_DOCUMENT_UPLOAD_BYTES
    )
    if len(binary_bytes) > max_allowed_bytes:
        max_mb = max_allowed_bytes // (1024 * 1024)
        raise ValueError(f"Uploaded file exceeds maximum allowed size of {max_mb} MB.")

    society_folder = f"Society_{_sanitize_segment(str(society_id), '0')}"
    category_folder = _sanitize_segment(category, "general").lower()
    safe_prefix = _sanitize_segment(filename_prefix, "file")[:60]
    ext = _resolve_extension(mime_type, original_filename)

    timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
    unique_suffix = uuid.uuid4().hex[:8]
    filename = f"{safe_prefix}_{timestamp}_{unique_suffix}{ext}"

    uploads_root = resolve_uploads_root_directory()
    target_dir = os.path.join(uploads_root, society_folder, category_folder)
    os.makedirs(target_dir, exist_ok=True)

    target_path = os.path.join(target_dir, filename)
    with open(target_path, "wb") as output_file:
        output_file.write(binary_bytes)

    return f"/uploads/{society_folder}/{category_folder}/{filename}"


def delete_uploaded_file_if_local(file_url: Optional[str]) -> bool:
    """
    Deletes a file from Uploads root if `file_url` is a local `/uploads/...` path.
    Returns True if a file was deleted, False otherwise.
    """
    if not file_url or not str(file_url).strip().startswith("/uploads/"):
        return False

    relative_path = str(file_url).strip()[len("/uploads/"):].lstrip("/\\")
    if not relative_path:
        return False

    uploads_root = resolve_uploads_root_directory()
    candidate_path = os.path.abspath(os.path.join(uploads_root, relative_path))
    if os.path.commonpath([uploads_root, candidate_path]) != uploads_root:
        return False

    if os.path.isfile(candidate_path):
        os.remove(candidate_path)
        return True
    return False


def _compute_upload_signature(
    normalized_subpath: str,
    expires_at_epoch: int,
    society_scope: str,
) -> str:
    signing_secret = global_application_configuration.flask_secret_key.encode("utf-8")
    message = f"{normalized_subpath}|{expires_at_epoch}|{society_scope}".encode("utf-8")
    return hmac.new(signing_secret, message, hashlib.sha256).hexdigest()


def sign_upload_url_if_local(
    raw_value: str,
    ttl_seconds: int = 43200,
) -> str:
    """
    Appends a short-lived HMAC signature to local `/uploads/...` paths so
    browser <img>/<a href>/<iframe> and mobile <Image> can load authorized files
    without leaving /uploads/* publicly enumerable.
    """
    if not isinstance(raw_value, str) or not raw_value.startswith("/uploads/"):
        return raw_value
    clean_path = raw_value.split("?", 1)[0]
    subpath = clean_path[len("/uploads/"):].lstrip("/")
    if not subpath:
        return raw_value
    first_segment = subpath.split("/", 1)[0]
    expires_at_epoch = int(time.time()) + ttl_seconds
    signature = _compute_upload_signature(subpath, expires_at_epoch, first_segment)
    query = urllib.parse.urlencode(
        {"exp": expires_at_epoch, "sid": first_segment, "sig": signature}
    )
    return f"{clean_path}?{query}"


def verify_signed_upload_url(
    upload_subpath: str,
    expires_at_raw: Optional[str],
    society_scope_raw: Optional[str],
    signature_raw: Optional[str],
) -> bool:
    if not upload_subpath or not expires_at_raw or not society_scope_raw or not signature_raw:
        return False
    try:
        expires_at_epoch = int(expires_at_raw)
    except (TypeError, ValueError):
        return False
    if expires_at_epoch < int(time.time()):
        return False
    normalized_subpath = upload_subpath.replace("\\", "/").lstrip("/")
    expected_scope = normalized_subpath.split("/", 1)[0]
    if society_scope_raw != expected_scope:
        return False
    expected_signature = _compute_upload_signature(
        normalized_subpath, expires_at_epoch, expected_scope
    )
    return hmac.compare_digest(expected_signature, str(signature_raw).strip())


def sign_upload_urls_in_payload(payload_node: Any) -> Any:
    """
    Recursively signs any `/uploads/...` string values inside a JSON-serializable structure.
    """
    if isinstance(payload_node, str):
        return sign_upload_url_if_local(payload_node)
    if isinstance(payload_node, list):
        return [sign_upload_urls_in_payload(item) for item in payload_node]
    if isinstance(payload_node, dict):
        return {
            key: sign_upload_urls_in_payload(value)
            for key, value in payload_node.items()
        }
    return payload_node
