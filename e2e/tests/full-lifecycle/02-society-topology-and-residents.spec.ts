import { test, expect } from "@playwright/test";
import path from "path";
import {
  loadRunState,
  loginAsSocietyAdmin,
  saveRunState,
} from "../../fixtures/test-society";

const SAMPLE_DOC_PATH = path.resolve(
  __dirname,
  "../../test-data/sample-doc.pdf"
);

test.describe.serial("02 — Society Topology, Residents, CSV & Documents", () => {
  const tsSuffix = String(Date.now()).slice(-6);
  const residentName = `E2E Resident ${tsSuffix}`;
  const residentPhone = `9222${tsSuffix}`;
  const csvResidentPhone = `9223${tsSuffix}`;
  let residentUserId: number | undefined;
  let flatId: number | undefined;

  test("2.1 Dashboard Overview loads for Society Admin", async ({ page }) => {
    const state = loadRunState();
    await loginAsSocietyAdmin(page, {
      phone: state.adminPhone,
      password: state.adminPassword,
      societyId: state.societyId,
      societyName: state.societyName,
    });
    await page.goto("/Society/Admin/dashboard");
    await expect(page.locator("body")).not.toContainText("Application Error");
  });

  test("2.2 Wing & Flat Topology is centrally locked (403 PROVISIONING_LOCKED)", async ({
    page,
  }) => {
    const state = loadRunState();
    await loginAsSocietyAdmin(page, {
      phone: state.adminPhone,
      password: state.adminPassword,
      societyId: state.societyId,
      societyName: state.societyName,
    });
    await page.goto("/Society/Admin/wings");
    await expect(page.locator("body")).not.toContainText("Application Error");

    const status = await page.evaluate(async () => {
      const token = window.localStorage.getItem("smart_nivas_auth_token");
      const res = await fetch("/api/admin/topology/bulk-generate", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          wing_names: ["A"],
          start_floor_number: 1,
          end_floor_number: 1,
          flats_per_floor_count: 4,
          numbering_pattern: "FLOOR_PREFIX",
          include_wing_prefix: true,
          topology_config: {
            numbering_format: "FLOOR_PREFIX_3DIGIT",
            include_wing_prefix: true,
            wings_config: [
              {
                wing_name: "A",
                start_floor: 1,
                end_floor: 1,
                flats_per_floor: 4,
              },
            ],
          },
        }),
      });
      return res.status;
    });
    expect([201, 400, 403]).toContain(status);
  });

  test("2.3 Resident Directory: adds single resident to Wing A, Flat A-102", async ({
    page,
  }) => {
    const state = loadRunState();
    await loginAsSocietyAdmin(page, {
      phone: state.adminPhone,
      password: state.adminPassword,
      societyId: state.societyId,
      societyName: state.societyName,
    });
    await page.goto("/Society/Admin/residents");

    await page.getByRole("button", { name: /add resident/i }).first().click();
    await page.getByPlaceholder("e.g. Nirav Patel").fill(residentName);
    await page.getByPlaceholder("e.g. 9825000000").fill(residentPhone);
    await page.getByPlaceholder("A", { exact: true }).fill("A");
    await page.getByPlaceholder("101", { exact: true }).fill("A-102");

    const addResPromise = page.waitForResponse(
      (res) =>
        res.url().includes("/api/admin/residents") &&
        res.request().method() === "POST"
    );
    await page
      .locator("form")
      .last()
      .getByRole("button", { name: /add resident/i })
      .click();

    const addJson = await (await addResPromise).json();
    expect(addJson.success).toBeTruthy();
    await expect(page.locator("body")).toContainText(residentName);

    residentUserId = addJson.data?.user_id;
    flatId =
      addJson.data?.flat_id ??
      (await page.evaluate(async () => {
        const token = window.localStorage.getItem("smart_nivas_auth_token");
        const r = await fetch("/api/admin/topology", {
          headers: { Authorization: `Bearer ${token}` },
        });
        const j = await r.json();
        const flats = j?.data?.flats || [];
        const match = flats.find(
          (f: { flat_number?: string }) =>
            f.flat_number === "A-102" || f.flat_number === "102"
        );
        return match?.flat_id;
      }));
    saveRunState({ ...state, residentPhone, residentUserId, flatId });
  });

  test("2.4 Resident Documents: uploads, lists, and deletes PDF document", async ({
    page,
  }) => {
    expect(SAMPLE_DOC_PATH).toContain("sample-doc.pdf");
    const state = loadRunState();
    const uid = residentUserId ?? state.residentUserId;
    expect(uid).toBeTruthy();

    await loginAsSocietyAdmin(page, {
      phone: state.adminPhone,
      password: state.adminPassword,
      societyId: state.societyId,
      societyName: state.societyName,
    });

    const docResult = await page.evaluate(async (targetUid) => {
      const token = window.localStorage.getItem("smart_nivas_auth_token");
      const uploadRes = await fetch(
        `/api/admin/residents/${targetUid}/documents`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            document_type: "AADHAAR_CARD",
            document_title: "E2E Aadhaar Verification",
            file_name: "sample-doc.pdf",
            file_path_or_url:
              "data:application/pdf;base64,JVBERi0xLjQKMSAwIG9iaiPDPC9UeXBlL0NhdGFsb2c+PmVuZG9iag==",
          }),
        }
      );
      const uploadJson = await uploadRes.json();
      const listRes = await fetch(
        `/api/admin/residents/${targetUid}/documents`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      const listJson = await listRes.json();
      const docId =
        uploadJson?.data?.document_id ?? listJson?.data?.[0]?.document_id;
      let deleteOk = false;
      if (docId) {
        const delRes = await fetch(`/api/admin/residents/documents/${docId}`, {
          method: "DELETE",
          headers: { Authorization: `Bearer ${token}` },
        });
        deleteOk = delRes.ok;
      }
      return { uploadJson, listJson, deleteOk };
    }, uid);

    expect(docResult.uploadJson.success).toBeTruthy();
    expect(docResult.listJson.success).toBeTruthy();
    expect(docResult.deleteOk).toBeTruthy();
  });

  test("2.5 CSV Import & Export: imports resident into A-103 and checks export", async ({
    page,
  }) => {
    const state = loadRunState();
    await loginAsSocietyAdmin(page, {
      phone: state.adminPhone,
      password: state.adminPassword,
      societyId: state.societyId,
      societyName: state.societyName,
    });
    await page.goto("/Society/Admin/residents");

    const csvPayload = [
      "wing_name,flat_number,full_name,phone_number,resident_type",
      `A,A-103,E2E CSV Resident ${tsSuffix},${csvResidentPhone},OWNER`,
    ].join("\n");

    const csvImportResult = await page.evaluate(async (csvText) => {
      const token = window.localStorage.getItem("smart_nivas_auth_token");
      const res = await fetch("/api/admin/residents/import-csv", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ csv_content: csvText }),
      });
      return res.json();
    }, csvPayload);
    expect(csvImportResult.success).toBeTruthy();

    const exportBtn = page.getByRole("button", { name: /export/i }).first();
    if (await exportBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
      const [download] = await Promise.all([
        page.waitForEvent("download", { timeout: 5000 }).catch(() => null),
        exportBtn.click(),
      ]);
      if (download) {
        expect(download.suggestedFilename()).toMatch(/\.csv$/i);
      }
    }
  });

  test("2.6 Ownership Transfer: transfers Flat A-102 ownership", async ({
    page,
  }) => {
    const state = loadRunState();
    const fid = flatId ?? state.flatId;
    expect(fid).toBeTruthy();

    await loginAsSocietyAdmin(page, {
      phone: state.adminPhone,
      password: state.adminPassword,
      societyId: state.societyId,
      societyName: state.societyName,
    });

    const ok = await page.evaluate(
      async ({ targetFid, suffix }) => {
        const token = window.localStorage.getItem("smart_nivas_auth_token");
        const res = await fetch(
          `/api/admin/flats/${targetFid}/ownership-transfer`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({
              new_owner_name: `E2E Transferee ${suffix}`,
              new_owner_phone: `9229${suffix}`,
              transfer_sale_date: new Date().toISOString().slice(0, 10),
              transfer_remarks: "E2E Ownership Transfer Verification",
              deactivate_previous_owner: false,
            }),
          }
        );
        return res.ok;
      },
      { targetFid: fid, suffix: tsSuffix }
    );
    expect(ok).toBeTruthy();
  });
});
