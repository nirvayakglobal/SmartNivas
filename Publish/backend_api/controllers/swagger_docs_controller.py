"""
Swagger / OpenAPI 3.0.3 Documentation Controller for Smart Nivas
Dynamically generates an OpenAPI specification from all registered /api/* Flask routes
and serves an interactive Swagger UI at /api/docs.
"""

import inspect
import os
import re
from typing import Any, Dict, List, Tuple
from flask import Blueprint, Response, current_app, jsonify, request


FLASK_PARAM_PATTERN = re.compile(r"<(?:(?P<converter>[a-zA-Z_]+):)?(?P<name>[a-zA-Z_][a-zA-Z0-9_]*)>")

TAG_PREFIX_RULES: List[Tuple[str, str]] = [
    ("/api/auth", "Auth"),
    ("/api/central", "Central CRM"),
    ("/api/admin/billing", "Society Admin - Billing"),
    ("/api/admin/accounts-payable", "Society Admin - Accounts Payable"),
    ("/api/admin/helpdesk", "Society Admin - Helpdesk"),
    ("/api/admin/staff", "Society Admin - Daily Staff"),
    ("/api/admin", "Society Admin"),
    ("/api/health", "System"),
]

PUBLIC_ENDPOINTS = {
    "/api/health",
    "/api/auth/login",
    "/api/auth/activate-society-admin",
}


def _resolve_tag(rule_path: str) -> str:
    for prefix, tag_name in TAG_PREFIX_RULES:
        if rule_path.startswith(prefix):
            return tag_name
    return "API"


def _convert_flask_path(rule_path: str) -> Tuple[str, List[Dict[str, Any]]]:
    """Convert Flask route syntax (<int:id>) to OpenAPI syntax ({id}) and extract parameters."""
    parameters: List[Dict[str, Any]] = []

    def _replace(match: re.Match) -> str:
        converter = match.group("converter") or "string"
        param_name = match.group("name")
        param_type = "integer" if converter == "int" else "string"
        parameters.append(
            {
                "name": param_name,
                "in": "path",
                "required": True,
                "schema": {"type": param_type},
            }
        )
        return f"{{{param_name}}}"

    openapi_path = FLASK_PARAM_PATTERN.sub(_replace, rule_path)
    return openapi_path, parameters


def _extract_docstring_info(view_func: Any, fallback_name: str) -> Tuple[str, str]:
    raw_doc = inspect.getdoc(view_func) or ""
    if not raw_doc:
        return fallback_name.replace("_", " ").strip().title(), ""
    lines = [line.strip() for line in raw_doc.splitlines() if line.strip()]
    summary = lines[0][:120] if lines else fallback_name
    description = "\n".join(lines)
    return summary, description


def _build_request_body(openapi_path: str) -> Dict[str, Any]:
    if openapi_path == "/api/auth/login":
        return {
            "required": True,
            "content": {
                "application/json": {
                    "schema": {
                        "type": "object",
                        "required": ["phone_number", "password"],
                        "properties": {
                            "phone_number": {"type": "string", "example": "9800000000"},
                            "password": {"type": "string", "example": "YourPasswordHere"},
                            "society_code": {
                                "type": "string",
                                "description": "Optional when phone exists in multiple societies",
                            },
                        },
                    }
                }
            },
        }

    return {
        "required": False,
        "content": {
            "application/json": {
                "schema": {"type": "object", "additionalProperties": True}
            }
        },
    }


def _build_openapi_spec() -> Dict[str, Any]:
    paths: Dict[str, Dict[str, Any]] = {}

    for rule in sorted(current_app.url_map.iter_rules(), key=lambda r: r.rule):
        if not rule.rule.startswith("/api/"):
            continue
        if rule.rule in ("/api/openapi.json", "/api/docs", "/api/docs/"):
            continue

        openapi_path, path_params = _convert_flask_path(rule.rule)
        view_func = current_app.view_functions.get(rule.endpoint)
        summary, description = _extract_docstring_info(view_func, rule.endpoint)
        tag = _resolve_tag(rule.rule)

        methods = sorted(m for m in (rule.methods or set()) if m not in ("HEAD", "OPTIONS"))
        path_item = paths.setdefault(openapi_path, {})

        for method in methods:
            method_lower = method.lower()
            operation: Dict[str, Any] = {
                "tags": [tag],
                "summary": summary,
                "responses": {
                    "200": {"description": "Success"},
                    "400": {"description": "Bad Request"},
                    "401": {"description": "Unauthorized"},
                },
            }
            if description:
                operation["description"] = description
            if path_params:
                operation["parameters"] = path_params
            if method_lower in ("post", "put", "patch"):
                operation["requestBody"] = _build_request_body(openapi_path)
            if openapi_path not in PUBLIC_ENDPOINTS:
                operation["security"] = [{"BearerAuth": []}]

            path_item[method_lower] = operation

    server_url = request.host_url.rstrip("/")
    return {
        "openapi": "3.0.3",
        "info": {
            "title": "Smart Nivas API (Niravayak Global)",
            "version": "1.0.0",
            "description": (
                "Interactive API documentation for Smart Nivas. "
                "Call **POST /api/auth/login** to obtain a JWT token, then click **Authorize** "
                "and paste the token to test protected endpoints."
            ),
        },
        "servers": [{"url": server_url}],
        "components": {
            "securitySchemes": {
                "BearerAuth": {
                    "type": "http",
                    "scheme": "bearer",
                    "bearerFormat": "JWT",
                }
            }
        },
        "paths": paths,
    }


SWAGGER_UI_HTML = """<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Smart Nivas — API Docs (Swagger UI)</title>
  <link rel="stylesheet" href="https://unpkg.com/swagger-ui-dist@5/swagger-ui.css" />
  <style>
    body { margin: 0; background: #fafafa; }
    .swagger-ui .topbar { background-color: #0f172a; }
  </style>
</head>
<body>
  <div id="swagger-ui"></div>
  <script src="https://unpkg.com/swagger-ui-dist@5/swagger-ui-bundle.js"></script>
  <script>
    window.onload = function () {
      SwaggerUIBundle({
        url: "/api/openapi.json",
        dom_id: "#swagger-ui",
        deepLinking: true,
        persistAuthorization: true,
        docExpansion: "list",
        filter: true,
        presets: [SwaggerUIBundle.presets.apis]
      });
    };
  </script>
</body>
</html>
"""


def create_swagger_docs_blueprint() -> Blueprint:
    blueprint = Blueprint("swagger_docs", __name__)

    @blueprint.route("/openapi.json", methods=["GET"])
    def serve_openapi_spec():
        if (
            os.environ.get("FLASK_ENV", "production").lower() == "production"
            and os.environ.get("ENABLE_PUBLIC_API_DOCS", "").lower() != "true"
        ):
            return jsonify({"success": False, "message": "API docs are disabled in production."}), 404
        return jsonify(_build_openapi_spec()), 200

    @blueprint.route("/docs", methods=["GET"])
    @blueprint.route("/docs/", methods=["GET"])
    def serve_swagger_ui():
        if (
            os.environ.get("FLASK_ENV", "production").lower() == "production"
            and os.environ.get("ENABLE_PUBLIC_API_DOCS", "").lower() != "true"
        ):
            return jsonify({"success": False, "message": "API docs are disabled in production."}), 404
        return Response(SWAGGER_UI_HTML, mimetype="text/html")

    return blueprint
