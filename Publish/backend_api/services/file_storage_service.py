"""
Centralized Local File Storage Service for Smart Nivas.

Persists uploaded images and documents (Base64 data URLs) to disk under:
    <Publish>/Uploads/Society_<society_id>/<category>/<prefix>_<timestamp>_<uuid8>.<ext>

And returns a relative web URL:
    /uploads/Society_<society_id>/<category>/<filename>
"""

import base64
import os
import re
import uuid
from datetime import datetime
from typing import Optional

_MIME_EXTENSION_MAP = {
    "image/jpeg": ".jpg",
    "image/jpg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
    "image/gif": ".gif",
    "image/svg+xml": ".svg",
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
        # Already a regular URL or relative path
        return trimmed

    mime_type = match.group("mime")
    b64_data = match.group("data").strip()
    try:
        binary_bytes = base64.b64decode(b64_data, validate=False)
    except Exception as decode_error:
        raise ValueError(f"Invalid Base64 upload payload: {decode_error}") from decode_error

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
