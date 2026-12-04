"""
Verification script for Society Committee Portfolios & Role-Based Access Control (RBAC).
Tests:
1. Listing roles & bifurcated members (Committee vs Non-Committee)
2. Creating & deleting a custom role
3. Assigning a resident to Visitor Manager role -> allowed /visitor-logs, blocked /residents & /billing
4. Mobile committee permissions -> allowed /member/committee/visitors, blocked /member/committee/overview
5. Upgrading resident to Admin role -> full web + mobile committee access
6. Removing resident from committee -> reverted to basic non-committee member (blocked from admin & committee endpoints)
"""

import os
import sys

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from backend_api.application_factory import create_smart_nivas_flask_application
from backend_api.middlewares.jwt_authentication_middleware import (
    generate_jwt_access_token,
)


def run_committee_rbac_verification() -> None:
    flask_app = create_smart_nivas_flask_application()
    test_client = flask_app.test_client()

    admin_token = generate_jwt_access_token(
        user_id=1,
        society_id=1,
        flat_id=None,
        user_role="SOCIETY_ADMIN",
        phone_number="9825000000",
        full_name="Society Admin",
    )
    admin_headers = {
        "Authorization": f"Bearer {admin_token}",
        "Content-Type": "application/json",
    }

    # 1. List roles
    roles_res = test_client.get("/api/admin/committee/roles", headers=admin_headers)
    assert roles_res.status_code == 200, f"Roles GET failed: {roles_res.data}"
    roles_data = roles_res.get_json()["data"]
    roles_list = roles_data["roles"]
    admin_role = next(role_item for role_item in roles_list if role_item["role_code"] == "ADMIN")
    visitor_role = next(
        role_item for role_item in roles_list if role_item["role_code"] == "VISITOR_MANAGER"
    )
    print(f"[PASS] Loaded {len(roles_list)} society roles (ADMIN id={admin_role['role_id']}, VISITOR_MANAGER id={visitor_role['role_id']})")

    # 2. List bifurcated members
    members_res = test_client.get("/api/admin/committee/members", headers=admin_headers)
    assert members_res.status_code == 200, f"Members GET failed: {members_res.data}"
    members_data = members_res.get_json()["data"]
    all_candidates = (
        members_data["non_committee_members"] + members_data["committee_members"]
    )
    assert len(all_candidates) > 0, "Expected at least one resident in society #1 to test RBAC"
    target_resident = all_candidates[0]
    was_already_committee = target_resident["is_committee_member"]
    previous_role_id = target_resident.get("role_id")
    previous_portfolio = target_resident.get("portfolio_title")

    resident_token = generate_jwt_access_token(
        user_id=target_resident["user_id"],
        society_id=1,
        flat_id=target_resident["flat_id"],
        user_role="RESIDENT",
        phone_number=target_resident["phone_number"],
        full_name=target_resident["full_name"],
    )
    resident_headers = {
        "Authorization": f"Bearer {resident_token}",
        "Content-Type": "application/json",
    }

    try:
        # 3. Assign Visitor Manager role
        assign_res = test_client.post(
            "/api/admin/committee/members/assign",
            headers=admin_headers,
            json={
                "user_id": target_resident["user_id"],
                "role_id": visitor_role["role_id"],
                "portfolio_title": "Security Convener",
            },
        )
        assert assign_res.status_code == 200, f"Assign failed: {assign_res.data}"
        print(f"[PASS] Assigned {target_resident['full_name']} as Security Convener (Visitor Manager)")

        # 4. Verify scoped web & mobile permissions
        assert test_client.get("/api/admin/visitor-logs", headers=resident_headers).status_code == 200
        assert test_client.get("/api/admin/residents", headers=resident_headers).status_code == 403
        assert test_client.get("/api/admin/billing/configuration", headers=resident_headers).status_code == 403
        assert test_client.get("/api/member/committee/visitors", headers=resident_headers).status_code == 200
        assert test_client.get("/api/member/committee/overview", headers=resident_headers).status_code == 403
        print("[PASS] Visitor Manager strictly scoped to visitor_logs (web) and society_visitors (mobile)")

        # 5. Upgrade to Admin role
        upgrade_res = test_client.post(
            "/api/admin/committee/members/assign",
            headers=admin_headers,
            json={
                "user_id": target_resident["user_id"],
                "role_id": admin_role["role_id"],
                "portfolio_title": "Secretary",
            },
        )
        assert upgrade_res.status_code == 200
        assert test_client.get("/api/admin/residents", headers=resident_headers).status_code == 200
        assert test_client.get("/api/admin/committee/members", headers=resident_headers).status_code == 200
        assert test_client.get("/api/member/committee/overview", headers=resident_headers).status_code == 200
        print("[PASS] Admin role grants full web portal & mobile committee access")

        # 6. Remove from committee -> Non-Committee Member
        remove_res = test_client.post(
            "/api/admin/committee/members/remove",
            headers=admin_headers,
            json={"user_id": target_resident["user_id"]},
        )
        assert remove_res.status_code == 200
        assert test_client.get("/api/admin/visitor-logs", headers=resident_headers).status_code == 403
        assert test_client.get("/api/member/committee/visitors", headers=resident_headers).status_code == 403
        assert test_client.get("/api/member/pending-visitors", headers=resident_headers).status_code == 200
        print("[PASS] Non-committee member blocked from admin/committee APIs, retains basic mobile access")

        # 7. Create & delete custom role
        create_role_res = test_client.post(
            "/api/admin/committee/roles",
            headers=admin_headers,
            json={
                "role_name": "Test Custom Role",
                "description": "Temporary verification role",
                "is_admin_role": False,
                "web_permissions": ["notices"],
                "mobile_permissions": ["society_notices"],
            },
        )
        assert create_role_res.status_code == 201
        created_role_id = create_role_res.get_json()["data"]["role_id"]
        delete_role_res = test_client.delete(
            f"/api/admin/committee/roles/{created_role_id}",
            headers=admin_headers,
        )
        assert delete_role_res.status_code == 200
        print("[PASS] Custom role creation and deletion verified")
    finally:
        # Restore prior state if resident was originally a committee member
        if was_already_committee and previous_role_id and previous_portfolio:
            test_client.post(
                "/api/admin/committee/members/assign",
                headers=admin_headers,
                json={
                    "user_id": target_resident["user_id"],
                    "role_id": previous_role_id,
                    "portfolio_title": previous_portfolio,
                },
            )


if __name__ == "__main__":
    run_committee_rbac_verification()
