"""
Integration verification for Society Onboarding Enhancements:
1. Auto-generation of society_unique_code from society name, area, pin code, and city.
2. Onboarding a society with contact person's wing & flat(s) and signed contract upload.
3. Listing & deleting onboarding documents.
4. Bootstrap activation context lookup, first-time admin activation, flat(s) sync into wings/flats/users,
   and immediate admin portal JWT login.
5. Zero single-letter variable AST check on all modified backend files.
"""

import ast
import base64
import os
import sys
import unittest

project_root_directory = os.path.abspath(
    os.path.join(os.path.dirname(__file__), "..")
)
if project_root_directory not in sys.path:
    sys.path.insert(0, project_root_directory)

from backend_api.application_factory import create_smart_nivas_flask_application
from backend_api.database.mysql_connection_pool_manager import (
    global_database_connection_manager,
)
from backend_api.middlewares.jwt_authentication_middleware import (
    generate_jwt_access_token,
)
from backend_api.services.file_storage_service import delete_uploaded_file_if_local
from backend_api.verification_milestone1_test import VariableNamingAuditor


class SocietyOnboardingEnhancementsTestCase(unittest.TestCase):
    def setUp(self) -> None:
        self.flask_app = create_smart_nivas_flask_application()
        self.test_client = self.flask_app.test_client()
        self.super_admin_token = generate_jwt_access_token(
            user_id=1,
            society_id=None,
            flat_id=None,
            user_role="SUPER_ADMIN",
            phone_number="9999999999",
            full_name="Niravayak Super Admin",
        )
        self.created_society_ids = []
        self.uploaded_file_urls = []

    def tearDown(self) -> None:
        for file_url in self.uploaded_file_urls:
            delete_uploaded_file_if_local(file_url)
        if self.created_society_ids:
            with global_database_connection_manager.database_transaction_scope() as database_cursor:
                for society_id in self.created_society_ids:
                    database_cursor.execute(
                        "DELETE FROM societies WHERE society_id = %s",
                        (society_id,),
                    )

    def test_zero_single_letter_variables_in_modified_files(self) -> None:
        modified_backend_files = [
            "backend_api/repositories/niravayak_crm_and_licensing_repository.py",
            "backend_api/services/niravayak_client_onboarding_service.py",
            "backend_api/controllers/niravayak_central_crm_controller.py",
            "backend_api/repositories/society_topology_and_user_repository.py",
            "backend_api/services/authentication_and_bootstrap_service.py",
            "backend_api/controllers/authentication_controller.py",
            "backend_api/database/apply_society_onboarding_enhancements_migration.py",
            "backend_api/repositories/committee_rbac_repository.py",
            "backend_api/services/committee_rbac_service.py",
            "backend_api/middlewares/tenant_privacy_and_entitlement_middleware.py",
        ]
        detected_violations = []
        for relative_path in modified_backend_files:
            full_file_path = os.path.join(project_root_directory, relative_path)
            with open(full_file_path, "r", encoding="utf-8") as python_file:
                source_code = python_file.read()
            syntax_tree = ast.parse(source_code, filename=full_file_path)
            auditor = VariableNamingAuditor(full_file_path)
            auditor.visit(syntax_tree)
            detected_violations.extend(auditor.naming_violations)

        self.assertEqual(
            len(detected_violations),
            0,
            f"Single-letter variables found:\n" + "\n".join(detected_violations),
        )

    def test_end_to_end_onboarding_auto_code_contract_and_flat_sync(self) -> None:
        super_admin_headers = {
            "Authorization": f"Bearer {self.super_admin_token}",
            "Content-Type": "application/json",
        }

        # 1. Fetch an existing subscription plan
        plans_response = self.test_client.get(
            "/api/central/plans", headers=super_admin_headers
        )
        self.assertEqual(plans_response.status_code, 200)
        plans_payload = plans_response.get_json()
        self.assertTrue(plans_payload["success"])
        self.assertGreater(len(plans_payload["data"]), 0)
        target_plan_id = plans_payload["data"][0]["plan_id"]

        # 2. Preview auto-generated society code
        preview_response = self.test_client.post(
            "/api/central/clients/preview-code",
            headers=super_admin_headers,
            json={
                "society_legal_name": "Emerald Greens RWA",
                "area_name": "Bopal",
                "pin_code": "380058",
                "city_name": "Ahmedabad",
            },
        )
        self.assertEqual(preview_response.status_code, 200)
        preview_code = preview_response.get_json()["data"]["society_unique_code"]
        self.assertEqual(preview_code, "EMERGR-BOP-058")

        # 3. Onboard society with contact person's flats & signed contract document
        sample_pdf_bytes = b"%PDF-1.4\n%Sample Signed Contract\n"
        sample_pdf_data_url = (
            "data:application/pdf;base64,"
            + base64.b64encode(sample_pdf_bytes).decode("ascii")
        )

        onboard_response = self.test_client.post(
            "/api/central/clients",
            headers=super_admin_headers,
            json={
                "society_legal_name": "Emerald Greens RWA",
                "area_name": "Bopal",
                "pin_code": "380058",
                "city_name": "Ahmedabad",
                "state_name": "Gujarat",
                "rwa_contact_person_name": "Ramesh Patel",
                "rwa_contact_phone_number": "9898012345",
                "rwa_contact_wing_name": "A",
                "rwa_contact_flat_number": "101, B-202",
                "subscribed_plan_id": target_plan_id,
                "onboarding_documents": [
                    {
                        "document_type": "SIGNED_CONTRACT",
                        "document_title": "Master SaaS Agreement",
                        "file_name": "emerald_contract.pdf",
                        "file_size_bytes": len(sample_pdf_bytes),
                        "file_data_url": sample_pdf_data_url,
                    }
                ],
            },
        )
        self.assertEqual(onboard_response.status_code, 201)
        onboard_json = onboard_response.get_json()
        self.assertTrue(onboard_json["success"])
        onboard_data = onboard_json["data"]
        new_society_id = onboard_data["society_id"]
        self.created_society_ids.append(new_society_id)

        self.assertEqual(onboard_data["society_unique_code"], "EMERGR-BOP-058")
        self.assertEqual(onboard_data["uploaded_documents_count"], 1)
        bootstrap_token = onboard_data["bootstrap_activation_token"]
        self.assertTrue(bootstrap_token)

        # 4. Verify onboarding documents endpoint returns the uploaded contract
        docs_response = self.test_client.get(
            f"/api/central/clients/{new_society_id}/documents",
            headers=super_admin_headers,
        )
        self.assertEqual(docs_response.status_code, 200)
        docs_list = docs_response.get_json()["data"]
        self.assertEqual(len(docs_list), 1)
        self.assertEqual(docs_list[0]["document_title"], "Master SaaS Agreement")
        self.assertTrue(docs_list[0]["file_path_or_url"].startswith("/uploads/"))
        self.uploaded_file_urls.append(docs_list[0]["file_path_or_url"])

        # 5. Verify bootstrap activation context endpoint
        context_response = self.test_client.get(
            f"/api/auth/activate-society-admin/context?token={bootstrap_token}"
        )
        self.assertEqual(context_response.status_code, 200)
        context_data = context_response.get_json()["data"]
        self.assertEqual(context_data["full_name"], "Ramesh Patel")
        self.assertEqual(
            context_data["society"]["rwa_contact_flat_number"], "101, B-202"
        )

        # 6. Activate first-time login link -> logged in + flats synced
        activate_response = self.test_client.post(
            "/api/auth/activate-society-admin",
            json={
                "token": bootstrap_token,
                "new_password": "StrongPassword@2026",
                "full_name": "Rameshbhai Patel",
            },
        )
        self.assertEqual(activate_response.status_code, 200)
        activate_json = activate_response.get_json()
        self.assertTrue(activate_json["success"])
        activate_data = activate_json["data"]

        self.assertTrue(activate_data["access_token"])
        self.assertEqual(activate_data["user"]["user_role"], "SOCIETY_ADMIN")
        self.assertIsNotNone(activate_data["user"]["flat_id"])
        self.assertEqual(len(activate_data["synced_flats"]), 2)
        synced_labels = [
            f"{flat_item['wing_name']}-{flat_item['flat_number']}"
            for flat_item in activate_data["synced_flats"]
        ]
        self.assertEqual(synced_labels, ["A-101", "B-202"])

        # 7. Verify Admin Portal access works immediately with the returned token
        admin_headers = {
            "Authorization": f"Bearer {activate_data['access_token']}",
        }
        topology_response = self.test_client.get(
            "/api/admin/topology", headers=admin_headers
        )
        self.assertEqual(topology_response.status_code, 200)
        topology_data = topology_response.get_json()["data"]
        self.assertEqual(len(topology_data["wings"]), 2)
        self.assertEqual(len(topology_data["flats"]), 2)
        self.assertEqual(
            topology_data["flats"][0]["members"][0]["full_name"], "Rameshbhai Patel"
        )

        # 8. Verify default Admin role assignment & full permissions
        self.assertTrue(activate_data["user"]["is_admin_role"])
        self.assertEqual(activate_data["user"]["role_code"], "ADMIN")
        self.assertEqual(activate_data["user"]["portfolio_title"], "Society Admin")
        self.assertIn("committee_roles", activate_data["user"]["web_permissions"])

        # 9. Verify Committee & Portfolios list includes the onboarded Admin without duplicate resident row
        committee_response = self.test_client.get(
            "/api/admin/committee/members", headers=admin_headers
        )
        self.assertEqual(committee_response.status_code, 200)
        committee_data = committee_response.get_json()["data"]
        self.assertEqual(len(committee_data["committee_members"]), 1)
        admin_member = committee_data["committee_members"][0]
        self.assertEqual(admin_member["user_id"], activate_data["user"]["user_id"])
        self.assertEqual(admin_member["role_code"], "ADMIN")

        # 10. Fetch roles and verify last-admin safeguard blocks downgrading the sole Admin
        roles_response = self.test_client.get(
            "/api/admin/committee/roles", headers=admin_headers
        )
        self.assertEqual(roles_response.status_code, 200)
        society_roles = roles_response.get_json()["data"]["roles"]
        admin_role = next(
            role_item for role_item in society_roles if role_item["role_code"] == "ADMIN"
        )
        finance_role = next(
            role_item
            for role_item in society_roles
            if role_item["role_code"] == "FINANCE_TREASURER"
        )

        downgrade_sole_admin_response = self.test_client.post(
            "/api/admin/committee/members/assign",
            headers={**admin_headers, "Content-Type": "application/json"},
            json={
                "user_id": activate_data["user"]["user_id"],
                "role_id": finance_role["role_id"],
                "portfolio_title": "Treasurer",
            },
        )
        self.assertEqual(downgrade_sole_admin_response.status_code, 400)

        # 11. Add a second resident, promote them to Admin, then reassign original Admin to Finance & Billing
        second_flat_id = activate_data["synced_flats"][1]["flat_id"]
        with global_database_connection_manager.database_transaction_scope() as database_cursor:
            database_cursor.execute(
                "INSERT INTO users (society_id, flat_id, full_name, phone_number, password_hash, "
                "user_role, resident_type, approval_status, is_active) "
                "VALUES (%s, %s, %s, %s, %s, 'RESIDENT', 'OWNER', 'APPROVED', TRUE)",
                (new_society_id, second_flat_id, "Suresh Mehta", "9898099999", "hash_placeholder"),
            )
            second_user_id = database_cursor.lastrowid

        promote_second_response = self.test_client.post(
            "/api/admin/committee/members/assign",
            headers={**admin_headers, "Content-Type": "application/json"},
            json={
                "user_id": second_user_id,
                "role_id": admin_role["role_id"],
                "portfolio_title": "Chairman",
            },
        )
        self.assertEqual(promote_second_response.status_code, 200)

        reassign_original_response = self.test_client.post(
            "/api/admin/committee/members/assign",
            headers={**admin_headers, "Content-Type": "application/json"},
            json={
                "user_id": activate_data["user"]["user_id"],
                "role_id": finance_role["role_id"],
                "portfolio_title": "Treasurer",
            },
        )
        self.assertEqual(reassign_original_response.status_code, 200)

        # 12. Verify original user now has Finance & Billing permissions (not Admin)
        me_response = self.test_client.get("/api/auth/me", headers=admin_headers)
        self.assertEqual(me_response.status_code, 200)
        me_user = me_response.get_json()["data"]["user"]
        self.assertFalse(me_user["is_admin_role"])
        self.assertEqual(me_user["role_code"], "FINANCE_TREASURER")
        self.assertEqual(me_user["portfolio_title"], "Treasurer")
        self.assertNotIn("gates", me_user["web_permissions"])

        # Gates endpoint should now be forbidden (403) for the reassigned user
        gates_response = self.test_client.get("/api/admin/gates", headers=admin_headers)
        self.assertEqual(gates_response.status_code, 403)

    def test_per_wing_uneven_topology_and_numbering_formats_on_onboarding(self) -> None:
        super_admin_headers = {
            "Authorization": f"Bearer {self.super_admin_token}",
            "Content-Type": "application/json",
        }
        plans_response = self.test_client.get(
            "/api/central/plans", headers=super_admin_headers
        )
        self.assertEqual(plans_response.status_code, 200)
        target_plan_id = plans_response.get_json()["data"][0]["plan_id"]

        onboard_response = self.test_client.post(
            "/api/central/clients",
            headers=super_admin_headers,
            json={
                "society_legal_name": "Skyline Towers RWA",
                "area_name": "Satellite",
                "pin_code": "380015",
                "city_name": "Ahmedabad",
                "rwa_contact_person_name": "Neha Desai",
                "rwa_contact_phone_number": "9898077777",
                "rwa_contact_wing_name": "A",
                "rwa_contact_flat_number": "101",
                "subscribed_plan_id": target_plan_id,
                "topology_config": {
                    "numbering_format": "FLOOR_PREFIX_3DIGIT",
                    "include_wing_prefix": True,
                    "wings_config": [
                        {
                            "wing_name": "A",
                            "start_floor_number": 1,
                            "end_floor_number": 5,
                            "flats_per_floor_count": 2,
                            "total_flats": 10,
                        },
                        {
                            "wing_name": "B",
                            "start_floor_number": 1,
                            "end_floor_number": 3,
                            "flats_per_floor_count": 4,
                            "total_flats": 11,
                            "numbering_format": "FLOOR_PREFIX_4DIGIT",
                        },
                    ],
                },
            },
        )
        self.assertEqual(onboard_response.status_code, 201)
        onboard_data = onboard_response.get_json()["data"]
        self.created_society_ids.append(onboard_data["society_id"])

        self.assertEqual(onboard_data["wings_created_count"], 2)
        self.assertEqual(onboard_data["flats_created_count"], 21)

        # Activate first-time login -> A-101 should match existing prefixed flat without duplicating
        activate_response = self.test_client.post(
            "/api/auth/activate-society-admin",
            json={
                "token": onboard_data["bootstrap_activation_token"],
                "new_password": "StrongPassword@2026",
            },
        )
        self.assertEqual(activate_response.status_code, 200)
        activate_data = activate_response.get_json()["data"]
        self.assertEqual(activate_data["synced_flats"][0]["flat_number"], "A-101")

        topology_response = self.test_client.get(
            "/api/admin/topology",
            headers={"Authorization": f"Bearer {activate_data['access_token']}"},
        )
        self.assertEqual(topology_response.status_code, 200)
        flats_list = topology_response.get_json()["data"]["flats"]
        self.assertEqual(len(flats_list), 21)

        wing_a_flats = [flat_item for flat_item in flats_list if flat_item["wing_name"] == "A"]
        wing_b_flats = [flat_item for flat_item in flats_list if flat_item["wing_name"] == "B"]
        self.assertEqual(len(wing_a_flats), 10)
        self.assertEqual(len(wing_b_flats), 11)
        self.assertIn("B-1001", [flat_item["flat_number"] for flat_item in wing_b_flats])

        flat_a101 = next(
            flat_item for flat_item in wing_a_flats if flat_item["flat_number"] == "A-101"
        )
        self.assertEqual(flat_a101["occupancy_status"], "OWNER_OCCUPIED")
        vacant_count = sum(
            1 for flat_item in flats_list if flat_item["occupancy_status"] == "VACANT"
        )
        self.assertEqual(vacant_count, 20)

    def test_per_floor_flat_overrides_across_wings(self) -> None:
        super_admin_headers = {
            "Authorization": f"Bearer {self.super_admin_token}",
            "Content-Type": "application/json",
        }
        plans_response = self.test_client.get(
            "/api/central/plans", headers=super_admin_headers
        )
        target_plan_id = plans_response.get_json()["data"][0]["plan_id"]

        onboard_response = self.test_client.post(
            "/api/central/clients",
            headers=super_admin_headers,
            json={
                "society_legal_name": "Horizon Heights RWA",
                "area_name": "Prahlad Nagar",
                "pin_code": "380015",
                "city_name": "Ahmedabad",
                "rwa_contact_person_name": "Kiran Mehta",
                "rwa_contact_phone_number": "9898066666",
                "rwa_contact_wing_name": "A",
                "rwa_contact_flat_number": "801",
                "subscribed_plan_id": target_plan_id,
                "topology_config": {
                    "numbering_format": "FLOOR_PREFIX_3DIGIT",
                    "include_wing_prefix": True,
                    "wings_config": [
                        {
                            "wing_name": "A",
                            "start_floor_number": 1,
                            "end_floor_number": 9,
                            "flats_per_floor_count": 4,
                            "floor_flats_map": {"8": 2, "9": 2},
                        },
                        {
                            "wing_name": "B",
                            "start_floor_number": 1,
                            "end_floor_number": 10,
                            "flats_per_floor_count": 3,
                            "floor_flats_map": {"10": 1},
                        },
                    ],
                },
            },
        )
        self.assertEqual(onboard_response.status_code, 201)
        onboard_data = onboard_response.get_json()["data"]
        self.created_society_ids.append(onboard_data["society_id"])

        # Wing A: 7*4 + 2*2 = 32 flats; Wing B: 9*3 + 1 = 28 flats -> 60 total
        self.assertEqual(onboard_data["wings_created_count"], 2)
        self.assertEqual(onboard_data["flats_created_count"], 60)

        provisioner_response = self.test_client.get(
            f"/api/central/provisioner/societies/{onboard_data['society_id']}/flats",
            headers=super_admin_headers,
        )
        self.assertEqual(provisioner_response.status_code, 200)
        flats_list = provisioner_response.get_json()["data"]["flats"]
        wing_a_numbers = {
            flat_item["flat_number"]
            for flat_item in flats_list
            if flat_item["wing_name"] == "A"
        }
        wing_b_numbers = {
            flat_item["flat_number"]
            for flat_item in flats_list
            if flat_item["wing_name"] == "B"
        }
        self.assertEqual(len(wing_a_numbers), 32)
        self.assertEqual(len(wing_b_numbers), 28)
        self.assertIn("A-801", wing_a_numbers)
        self.assertIn("A-802", wing_a_numbers)
        self.assertNotIn("A-803", wing_a_numbers)
        self.assertIn("B-1001", wing_b_numbers)
        self.assertNotIn("B-1002", wing_b_numbers)

        # Activate admin and verify default billing configuration seeds only REGULAR with yearly rates
        activate_response = self.test_client.post(
            "/api/auth/activate-society-admin",
            json={
                "token": onboard_data["bootstrap_activation_token"],
                "new_password": "StrongPassword@2026",
            },
        )
        self.assertEqual(activate_response.status_code, 200)
        activate_data = activate_response.get_json()["data"]
        admin_headers = {
            "Authorization": f"Bearer {activate_data['access_token']}",
            "Content-Type": "application/json",
        }
        billing_config_response = self.test_client.get(
            "/api/admin/billing/configuration", headers=admin_headers
        )
        self.assertEqual(billing_config_response.status_code, 200)
        billing_config = billing_config_response.get_json()["data"]["configuration"]
        parsed_rates = billing_config["parsed_flat_type_rates"]
        self.assertEqual(list(parsed_rates.keys()), ["REGULAR"])
        self.assertEqual(parsed_rates["REGULAR"]["owner_yearly"], 28800.0)
        self.assertEqual(parsed_rates["REGULAR"]["tenant_yearly"], 36000.0)


if __name__ == "__main__":
    unittest.main()
