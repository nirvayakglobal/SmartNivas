"""
Tenant Privacy and Entitlement Enforcement Middleware for Smart Nivas
Guarantees the strict privacy wall:
1. Blocks SUPER_ADMIN from accessing private society operational endpoints (HTTP 403).
2. Restricts endpoint execution to allowed roles (SOCIETY_ADMIN, GUARD, RESIDENT, SUPER_ADMIN).
3. Verifies that the tenant society has an active license and the requested feature entitlement flag enabled.
"""

from functools import wraps
from typing import Any, Callable, List, Optional, Dict
from flask import jsonify, g as flask_global_context

from backend_api.middlewares.jwt_authentication_middleware import (
    require_jwt_authentication,
    AuthenticatedUserContext,
)
from backend_api.database.mysql_connection_pool_manager import database_read_scope
from backend_api.services.committee_rbac_service import CommitteeRbacService


def require_super_admin(
    endpoint_handler_function: Callable[..., Any],
) -> Callable[..., Any]:
    """
    Decorator for Niravayak Central CRM commercial routes (/api/central/*).
    Strictly permits only SUPER_ADMIN role.
    """

    @wraps(endpoint_handler_function)
    @require_jwt_authentication
    def decorated_super_admin_wrapper(*positional_arguments, **keyword_arguments):
        authenticated_user: AuthenticatedUserContext = (
            flask_global_context.authenticated_user_context
        )

        if authenticated_user.user_role != "SUPER_ADMIN":
            return (
                jsonify(
                    {
                        "success": False,
                        "error_code": "FORBIDDEN_CENTRAL_CRM_ACCESS",
                        "message": "Only Niravayak Global Super Administrators can access Central CRM endpoints.",
                    }
                ),
                403,
            )

        return endpoint_handler_function(*positional_arguments, **keyword_arguments)

    return decorated_super_admin_wrapper


def require_society_permission(
    allowed_roles: List[str],
    required_feature_flag: Optional[str] = None,
    required_permission: Optional[str] = None,
    required_mobile_permission: Optional[str] = None,
) -> Callable[..., Any]:
    """
    Decorator enforcing:
    1. STRICT PRIVACY WALL: SUPER_ADMIN is categorically blocked (HTTP 403) from society data.
    2. Role Authorization: User role must be present in allowed_roles, OR a RESIDENT who is an
       active Committee Member with the required web/mobile permission when SOCIETY_ADMIN is allowed.
    3. Active License Verification: Society license_status cannot be SUSPENDED.
    4. Feature Entitlement: If required_feature_flag is specified, society must have it set to TRUE.
    """

    rbac_service_instance = CommitteeRbacService()

    def decorator_generator(
        endpoint_handler_function: Callable[..., Any],
    ) -> Callable[..., Any]:
        @wraps(endpoint_handler_function)
        @require_jwt_authentication
        def decorated_society_permission_wrapper(*positional_arguments, **keyword_arguments):
            authenticated_user: AuthenticatedUserContext = (
                flask_global_context.authenticated_user_context
            )

            # Strict Privacy Wall: Super admin cannot view or mutate private society operational data
            if authenticated_user.user_role == "SUPER_ADMIN":
                return (
                    jsonify(
                        {
                            "success": False,
                            "error_code": "PRIVACY_WALL_RESTRICTION",
                            "message": "Access Denied: Niravayak Global Super Admins are strictly prohibited from accessing private society operations, flats, residents, or gate logs.",
                        }
                    ),
                    403,
                )

            # Society ID must be present for any society-level operation
            if not authenticated_user.society_id:
                return (
                    jsonify(
                        {
                            "success": False,
                            "error_code": "MISSING_SOCIETY_AFFILIATION",
                            "message": "User account is not bound to a registered society tenant.",
                        }
                    ),
                    403,
                )

            is_direct_role_allowed: bool = authenticated_user.user_role in allowed_roles
            is_committee_resident_candidate: bool = (
                authenticated_user.user_role == "RESIDENT"
                and "SOCIETY_ADMIN" in allowed_roles
            )

            if not is_direct_role_allowed and not is_committee_resident_candidate:
                return (
                    jsonify(
                        {
                            "success": False,
                            "error_code": "UNAUTHORIZED_ROLE_ACCESS",
                            "message": f"User role '{authenticated_user.user_role}' is not authorized for this resource. Required roles: {allowed_roles}",
                        }
                    ),
                    403,
                )

            # Fetch society licensing and entitlement status + live committee access profile
            query_society_entitlements_sql: str = (
                "SELECT society_id, license_status, "
                "enable_walkin_approval, enable_preapproval_passcode, "
                "enable_visitor_photo, enable_leave_at_gate, enable_notice_board "
                "FROM societies WHERE society_id = %s"
            )

            with database_read_scope() as database_cursor:
                database_cursor.execute(
                    query_society_entitlements_sql,
                    (authenticated_user.society_id,),
                )
                society_entitlement_record: Optional[Dict[str, Any]] = (
                    database_cursor.fetchone()
                )
                flask_global_context.society_entitlements = society_entitlement_record
                committee_access_profile: Dict[str, Any] = (
                    rbac_service_instance.resolve_user_access_profile_with_cursor(
                        database_cursor=database_cursor,
                        user_id=authenticated_user.user_id,
                        society_id=authenticated_user.society_id,
                        user_role=authenticated_user.user_role,
                    )
                )

            if not society_entitlement_record:
                return (
                    jsonify(
                        {
                            "success": False,
                            "error_code": "SOCIETY_NOT_FOUND",
                            "message": "Society tenant record could not be found.",
                        }
                    ),
                    404,
                )

            # Enforce granular RBAC for committee residents and reassigned SOCIETY_ADMIN users
            # on administrative/committee endpoints (skip when accessing flat-level RESIDENT routes).
            is_society_admin_rbac_subject: bool = (
                authenticated_user.user_role == "SOCIETY_ADMIN"
                and "SOCIETY_ADMIN" in allowed_roles
                and (
                    bool(required_permission)
                    or bool(required_mobile_permission)
                    or "RESIDENT" not in allowed_roles
                )
            )
            if (not is_direct_role_allowed and is_committee_resident_candidate) or is_society_admin_rbac_subject:
                if not committee_access_profile.get("is_committee_member"):
                    return (
                        jsonify(
                            {
                                "success": False,
                                "error_code": "UNAUTHORIZED_ROLE_ACCESS",
                                "message": "Access Denied: Only designated Society Committee Members with an assigned role can access this resource.",
                            }
                        ),
                        403,
                    )

                if not committee_access_profile.get("is_admin_role"):
                    if required_permission:
                        permitted_web_keys: List[str] = committee_access_profile.get(
                            "web_permissions", []
                        )
                        if required_permission not in permitted_web_keys:
                            return (
                                jsonify(
                                    {
                                        "success": False,
                                        "error_code": "INSUFFICIENT_ROLE_PERMISSION",
                                        "message": f"Your assigned committee role does not include '{required_permission}' access.",
                                    }
                                ),
                                403,
                            )
                    elif required_mobile_permission:
                        permitted_mobile_keys: List[str] = committee_access_profile.get(
                            "mobile_permissions", []
                        )
                        if required_mobile_permission not in permitted_mobile_keys:
                            return (
                                jsonify(
                                    {
                                        "success": False,
                                        "error_code": "INSUFFICIENT_MOBILE_PERMISSION",
                                        "message": f"Your assigned committee role does not include '{required_mobile_permission}' mobile access.",
                                    }
                                ),
                                403,
                            )
                    elif "RESIDENT" in allowed_roles:
                        pass
                    else:
                        return (
                            jsonify(
                                {
                                    "success": False,
                                    "error_code": "INSUFFICIENT_ROLE_PERMISSION",
                                    "message": "Your committee role does not have permission for this administrative action.",
                                }
                            ),
                            403,
                        )
            elif required_mobile_permission and authenticated_user.user_role == "RESIDENT":
                if not committee_access_profile.get("is_committee_member"):
                    return (
                        jsonify(
                            {
                                "success": False,
                                "error_code": "COMMITTEE_ACCESS_REQUIRED",
                                "message": "Only committee members can access this mobile feature.",
                            }
                        ),
                        403,
                    )
                if not committee_access_profile.get("is_admin_role"):
                    permitted_mobile_keys = committee_access_profile.get(
                        "mobile_permissions", []
                    )
                    if required_mobile_permission not in permitted_mobile_keys:
                        return (
                            jsonify(
                                {
                                    "success": False,
                                    "error_code": "INSUFFICIENT_MOBILE_PERMISSION",
                                    "message": f"Your assigned committee role does not include '{required_mobile_permission}' access.",
                                }
                            ),
                            403,
                        )

            # Check license status
            license_status: str = society_entitlement_record.get("license_status", "SUSPENDED")
            if license_status == "SUSPENDED":
                return (
                    jsonify(
                        {
                            "success": False,
                            "error_code": "SOCIETY_LICENSE_SUSPENDED",
                            "message": "Society subscription license is suspended. Please contact Niravayak Global sales.",
                        }
                    ),
                    403,
                )

            # Check specific feature entitlement flag if requested
            if required_feature_flag:
                is_feature_flag_active: bool = bool(
                    society_entitlement_record.get(required_feature_flag, False)
                )
                if not is_feature_flag_active:
                    return (
                        jsonify(
                            {
                                "success": False,
                                "error_code": "FEATURE_ENTITLEMENT_DISABLED",
                                "message": f"Feature '{required_feature_flag}' is not included or enabled in your society subscription plan.",
                            }
                        ),
                        403,
                    )

            # Store society entitlements & committee access profile in request context
            flask_global_context.society_entitlement_record = society_entitlement_record
            flask_global_context.committee_access_profile = committee_access_profile

            return endpoint_handler_function(*positional_arguments, **keyword_arguments)

        return decorated_society_permission_wrapper

    return decorator_generator
