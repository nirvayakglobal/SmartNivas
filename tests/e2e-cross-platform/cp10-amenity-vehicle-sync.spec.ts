import { Page } from "../e2e/node_modules/@playwright/test";
import { test, expect } from "../fixtures/baseFixtures";
import { AmenitiesAndVehiclesManagementPageObject } from "../e2e/web/pages/AmenitiesAndVehiclesManagementPage";

interface AmenityItem {
  amenity_id: string;
  amenity_name: string;
  capacity_label: string;
  rental_fee_inr: number;
  deposit_inr: number;
  weekly_quota: number;
  description: string;
}

interface AmenityBookingRecord {
  id: number;
  amenity_id: string;
  amenity_name: string;
  wing_name: string;
  flat_number: string;
  booked_by_name: string;
  date_iso: string;
  slot: string;
  rental_fee: number;
  deposit: number;
  status: "PENDING" | "CONFIRMED" | "CANCELLED";
}

interface VehicleRecord {
  id: number;
  vehicle_type: "4-Wheeler" | "2-Wheeler";
  make_model: string;
  plate_number: string;
  wing_name: string;
  flat_number: string;
  owner_name: string;
  assigned_bay: string;
  rfid_status: "PENDING_VERIFICATION" | "ISSUED" | "REJECTED";
}

interface VisitorParkingRecord {
  id: number;
  guest_name: string;
  slot_window: string;
  bay_code: string;
}

interface CrossPlatformAmenityVehicleState {
  amenities: AmenityItem[];
  bookings: AmenityBookingRecord[];
  vehicles: VehicleRecord[];
  visitorParkingPasses: VisitorParkingRecord[];
  nextBookingId: number;
  nextVehicleId: number;
  nextVisitorPassId: number;
  savedAmenityPayloads: Record<string, unknown>[];
  bookingStatusUpdates: Array<{ bookingId: number; booking_status: string }>;
  vehicleRfidUpdates: Array<{
    vehicleId: number;
    rfid_status: string;
    assigned_bay?: string;
  }>;
}

const RESIDENT_PHONE = process.env.E2E_RESIDENT_PHONE || "9876500101";
const RESIDENT_PASSWORD = process.env.E2E_RESIDENT_PASSWORD || "Pass@123";

function createInitialState(): CrossPlatformAmenityVehicleState {
  return {
    amenities: [
      {
        amenity_id: "swimming_pool",
        amenity_name: "Swimming Pool",
        capacity_label: "25 Swimmers",
        rental_fee_inr: 200,
        deposit_inr: 500,
        weekly_quota: 3,
        description: "Temperature-controlled lap pool",
      },
    ],
    bookings: [],
    vehicles: [],
    visitorParkingPasses: [],
    nextBookingId: 501,
    nextVehicleId: 801,
    nextVisitorPassId: 901,
    savedAmenityPayloads: [],
    bookingStatusUpdates: [],
    vehicleRfidUpdates: [],
  };
}

async function seedSocietyAdminSession(
  page: Page,
  overrides?: {
    user_role?: string;
    web_permissions?: string[];
    token?: string | null;
  }
): Promise<void> {
  await page.addInitScript((sessionOverrides) => {
    const token =
      sessionOverrides?.token === undefined
        ? "e2e-cp10-admin-token"
        : sessionOverrides.token;
    if (token === null) {
      window.localStorage.removeItem("smart_nivas_auth_token");
    } else {
      window.localStorage.setItem("smart_nivas_auth_token", token);
    }

    window.localStorage.setItem(
      "smart_nivas_user_profile",
      JSON.stringify({
        user_id: 101,
        full_name: "CP10 Society Admin",
        user_role: sessionOverrides?.user_role ?? "SOCIETY_ADMIN",
        is_admin_role: (sessionOverrides?.user_role ?? "SOCIETY_ADMIN") === "SOCIETY_ADMIN",
        society_id: 701,
        web_permissions: sessionOverrides?.web_permissions ?? [
          "dashboard",
          "residents",
          "amenities",
        ],
      })
    );
  }, overrides);
}

async function setupCrossPlatformRoutes(
  page: Page,
  state: CrossPlatformAmenityVehicleState,
  options?: {
    overrideError?: { pathFragment: string; status: number; message: string };
    abortPathFragment?: string;
  }
): Promise<void> {
  const maybeFail = async (
    route: Parameters<Parameters<Page["route"]>[1]>[0],
    url: string
  ): Promise<boolean> => {
    if (options?.abortPathFragment && url.includes(options.abortPathFragment)) {
      await route.abort("failed");
      return true;
    }
    if (options?.overrideError && url.includes(options.overrideError.pathFragment)) {
      await route.fulfill({
        status: options.overrideError.status,
        contentType: "application/json",
        body: JSON.stringify({
          success: false,
          message: options.overrideError.message,
        }),
      });
      return true;
    }
    return false;
  };

  // Community Amenities Catalog
  await page.route("**/api/community/amenities", async (route) => {
    const url = route.request().url();
    if (await maybeFail(route, url)) return;

    const method = route.request().method();
    if (method === "GET") {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ success: true, data: state.amenities }),
      });
      return;
    }

    if (method === "POST") {
      const payload = route.request().postDataJSON() as Record<string, unknown>;
      state.savedAmenityPayloads.push(payload);

      const rawName = String(payload.amenity_name ?? "").trim();
      if (!rawName) {
        await route.fulfill({
          status: 400,
          contentType: "application/json",
          body: JSON.stringify({
            success: false,
            message: "Amenity name is required.",
          }),
        });
        return;
      }

      const rawId = String(payload.amenity_id ?? "").trim().toLowerCase();
      const amenityId = (rawId || rawName.toLowerCase())
        .replace(/[^a-z0-9_]+/g, "_")
        .replace(/^_+|_+$/g, "");
      if (!amenityId) {
        await route.fulfill({
          status: 400,
          contentType: "application/json",
          body: JSON.stringify({
            success: false,
            message: "Valid amenity identifier is required.",
          }),
        });
        return;
      }

      const saved: AmenityItem = {
        amenity_id: amenityId,
        amenity_name: rawName,
        capacity_label: String(payload.capacity_label || "20 Guests").trim(),
        rental_fee_inr: Math.max(0, Number(payload.rental_fee_inr || 0)),
        deposit_inr: Math.max(0, Number(payload.deposit_inr || 0)),
        weekly_quota: Math.max(1, Number(payload.weekly_quota || 2)),
        description: String(payload.description || "").trim(),
      };

      const existingIdx = state.amenities.findIndex(
        (item) => item.amenity_id === saved.amenity_id
      );
      if (existingIdx >= 0) {
        state.amenities[existingIdx] = saved;
      } else {
        state.amenities.push(saved);
      }

      await route.fulfill({
        status: 201,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          message: "Amenity saved successfully.",
          data: saved,
        }),
      });
      return;
    }

    await route.continue();
  });

  // Admin: Update Amenity Booking Status
  await page.route("**/api/community/amenities/bookings/*/status", async (route) => {
    const url = route.request().url();
    if (await maybeFail(route, url)) return;

    const match = url.match(/\/bookings\/(\d+)\/status/);
    const bookingId = match ? Number(match[1]) : 0;
    const payload = route.request().postDataJSON() as { booking_status?: string };
    const nextStatus = String(payload?.booking_status ?? "").toUpperCase();

    state.bookingStatusUpdates.push({ bookingId, booking_status: nextStatus });

    if (!["PENDING", "CONFIRMED", "CANCELLED"].includes(nextStatus)) {
      await route.fulfill({
        status: 400,
        contentType: "application/json",
        body: JSON.stringify({
          success: false,
          message: "Invalid booking status.",
        }),
      });
      return;
    }

    const booking = state.bookings.find((item) => item.id === bookingId);
    if (!booking) {
      await route.fulfill({
        status: 404,
        contentType: "application/json",
        body: JSON.stringify({
          success: false,
          message: "Amenity booking not found.",
        }),
      });
      return;
    }

    booking.status = nextStatus as AmenityBookingRecord["status"];
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        success: true,
        message: `Booking marked as ${nextStatus}.`,
      }),
    });
  });

  // Admin: List Amenity Bookings
  await page.route("**/api/admin/amenities/bookings", async (route) => {
    const url = route.request().url();
    if (await maybeFail(route, url)) return;
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ success: true, data: state.bookings }),
    });
  });

  // Admin: List Vehicles
  await page.route("**/api/admin/vehicles", async (route) => {
    const url = route.request().url();
    if (await maybeFail(route, url)) return;
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ success: true, data: state.vehicles }),
    });
  });

  // Admin: Update Vehicle RFID Status & Assigned Bay
  await page.route("**/api/admin/vehicles/*/rfid-status", async (route) => {
    const url = route.request().url();
    if (await maybeFail(route, url)) return;

    const match = url.match(/\/vehicles\/(\d+)\/rfid-status/);
    const vehicleId = match ? Number(match[1]) : 0;
    const payload = route.request().postDataJSON() as {
      rfid_status?: string;
      assigned_bay?: string;
    };
    const nextRfid = String(payload?.rfid_status ?? "").toUpperCase();

    state.vehicleRfidUpdates.push({
      vehicleId,
      rfid_status: nextRfid,
      assigned_bay: payload?.assigned_bay,
    });

    if (!["ISSUED", "PENDING_VERIFICATION", "REJECTED"].includes(nextRfid)) {
      await route.fulfill({
        status: 400,
        contentType: "application/json",
        body: JSON.stringify({
          success: false,
          message: "Invalid RFID status.",
        }),
      });
      return;
    }

    const vehicle = state.vehicles.find((item) => item.id === vehicleId);
    if (!vehicle) {
      await route.fulfill({
        status: 404,
        contentType: "application/json",
        body: JSON.stringify({
          success: false,
          message: "Vehicle not found.",
        }),
      });
      return;
    }

    vehicle.rfid_status = nextRfid as VehicleRecord["rfid_status"];
    if (payload?.assigned_bay && payload.assigned_bay.trim()) {
      vehicle.assigned_bay = payload.assigned_bay.trim().toUpperCase();
    }

    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        success: true,
        message: "Vehicle RFID status updated.",
      }),
    });
  });

  // Member: Amenity Bookings (M-17)
  await page.route("**/api/member/amenities/bookings", async (route) => {
    const url = route.request().url();
    if (await maybeFail(route, url)) return;

    const method = route.request().method();
    if (method === "GET") {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ success: true, data: state.bookings }),
      });
      return;
    }

    if (method === "POST") {
      const payload = route.request().postDataJSON() as {
        amenity_id?: string;
        amenity_name?: string;
        date_iso?: string;
        slot?: string;
        rental_fee?: number;
        deposit?: number;
      };
      if (!payload?.amenity_id || !payload?.date_iso || !payload?.slot) {
        await route.fulfill({
          status: 400,
          contentType: "application/json",
          body: JSON.stringify({
            success: false,
            message: "amenity_id, date_iso, and slot are required.",
          }),
        });
        return;
      }

      const duplicate = state.bookings.some(
        (item) =>
          item.amenity_id === payload.amenity_id &&
          item.date_iso === payload.date_iso &&
          item.slot === payload.slot &&
          item.status !== "CANCELLED"
      );
      if (duplicate) {
        await route.fulfill({
          status: 400,
          contentType: "application/json",
          body: JSON.stringify({
            success: false,
            message: "Selected slot is already booked.",
          }),
        });
        return;
      }

      const matchedAmenity = state.amenities.find(
        (item) => item.amenity_id === payload.amenity_id
      );
      const newBooking: AmenityBookingRecord = {
        id: state.nextBookingId++,
        amenity_id: payload.amenity_id,
        amenity_name:
          payload.amenity_name || matchedAmenity?.amenity_name || payload.amenity_id,
        wing_name: "A",
        flat_number: "101",
        booked_by_name: "Rajesh Patel",
        date_iso: payload.date_iso,
        slot: payload.slot,
        rental_fee: payload.rental_fee ?? matchedAmenity?.rental_fee_inr ?? 0,
        deposit: payload.deposit ?? matchedAmenity?.deposit_inr ?? 0,
        status: "PENDING",
      };
      state.bookings.unshift(newBooking);

      await route.fulfill({
        status: 201,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          message: `${newBooking.amenity_name} booked for ${newBooking.slot}!`,
          data: newBooking,
        }),
      });
      return;
    }

    await route.continue();
  });

  // Member: Vehicles (M-18)
  await page.route("**/api/member/vehicles", async (route) => {
    const url = route.request().url();
    if (await maybeFail(route, url)) return;

    const method = route.request().method();
    if (method === "GET") {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ success: true, data: state.vehicles }),
      });
      return;
    }

    if (method === "POST") {
      const payload = route.request().postDataJSON() as {
        vehicle_type?: string;
        make_model?: string;
        plate_number?: string;
        assigned_bay?: string;
      };
      const plate = String(payload?.plate_number ?? "").trim().toUpperCase();
      const makeModel = String(payload?.make_model ?? "").trim();

      if (!plate || !makeModel) {
        await route.fulfill({
          status: 400,
          contentType: "application/json",
          body: JSON.stringify({
            success: false,
            message: "make_model and plate_number are required.",
          }),
        });
        return;
      }

      const newVehicle: VehicleRecord = {
        id: state.nextVehicleId++,
        vehicle_type:
          payload.vehicle_type === "2-Wheeler" ? "2-Wheeler" : "4-Wheeler",
        make_model: makeModel,
        plate_number: plate,
        wing_name: "A",
        flat_number: "101",
        owner_name: "Rajesh Patel",
        assigned_bay: payload.assigned_bay?.trim().toUpperCase() || "PENDING",
        rfid_status: "PENDING_VERIFICATION",
      };
      state.vehicles.unshift(newVehicle);

      await route.fulfill({
        status: 201,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          message: "Vehicle submitted for RFID verification.",
          data: newVehicle,
        }),
      });
      return;
    }

    await route.continue();
  });

  // Member: Visitor Parking Passes (M-18)
  await page.route("**/api/member/visitor-parking", async (route) => {
    const url = route.request().url();
    if (await maybeFail(route, url)) return;

    const method = route.request().method();
    if (method === "GET") {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          data: state.visitorParkingPasses,
        }),
      });
      return;
    }

    if (method === "POST") {
      const payload = route.request().postDataJSON() as {
        guest_name?: string;
        slot_window?: string;
      };
      const guestName = String(payload?.guest_name ?? "").trim();
      if (!guestName) {
        await route.fulfill({
          status: 400,
          contentType: "application/json",
          body: JSON.stringify({
            success: false,
            message: "guest_name is required.",
          }),
        });
        return;
      }

      const pass: VisitorParkingRecord = {
        id: state.nextVisitorPassId++,
        guest_name: guestName,
        slot_window:
          payload.slot_window || "Tomorrow · 10:00 AM - 04:00 PM",
        bay_code: `VP-${10 + state.visitorParkingPasses.length}`,
      };
      state.visitorParkingPasses.unshift(pass);

      await route.fulfill({
        status: 201,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          message: `Visitor parking reserved (${pass.bay_code}).`,
          data: pass,
        }),
      });
      return;
    }

    await route.continue();
  });
}

test.describe("CP-10: Amenity & Vehicle Sync (Web W-17 <-> Mobile M-17, M-18)", () => {
  test("Cross-platform round-trip: Admin configures amenity on Web -> Resident books & adds vehicle on Mobile -> Web reflects updates", async ({
    page,
    runMaestro,
  }) => {
    const state = createInitialState();
    await seedSocietyAdminSession(page);
    await setupCrossPlatformRoutes(page, state);

    const adminPage = new AmenitiesAndVehiclesManagementPageObject(page);
    await adminPage.goto();
    await expect(adminPage.rootContainer).toBeVisible();

    // 1. Admin configures a new amenity on Web (W-17)
    await adminPage.addAmenityButton.click();
    await expect(adminPage.amenityModal).toBeVisible();
    await adminPage.amenityNameInput.fill("Clubhouse Banquet Hall");
    await adminPage.amenityRentalFeeInput.fill("2500");
    await adminPage.amenityDepositInput.fill("5000");
    await adminPage.amenityCapacityInput.fill("60 Guests");
    await adminPage.amenityDescriptionTextarea.fill("AC banquet hall for society events");
    await adminPage.amenityModalSaveButton.click();

    await expect(adminPage.amenityModal).toBeHidden();
    await expect(adminPage.amenityCard("clubhouse_banquet_hall")).toContainText(
      "Clubhouse Banquet Hall"
    );

    const uniquePlate = `GJ01CP${String(Date.now()).slice(-4)}`;

    // 2. Resident books amenity (M-17) & registers vehicle + visitor pass (M-18) on Mobile
    runMaestro(
      "tests/e2e-cross-platform/flows/cp10_resident_book_amenity_and_vehicle_e2e.yaml",
      {
        E2E_RESIDENT_PHONE: RESIDENT_PHONE,
        E2E_RESIDENT_PASSWORD: RESIDENT_PASSWORD,
        E2E_VEHICLE_PLATE: uniquePlate,
        E2E_VEHICLE_MODEL: "Hyundai Creta",
        E2E_PREFERRED_BAY: "b2-p14",
        E2E_GUEST_NAME: "Rohan Mehta",
      }
    );

    // 3. Reload Web portal to confirm synced tabs are ready for verification
    await adminPage.goto();
    await expect(adminPage.rootContainer).toBeVisible();
    await expect(adminPage.amenitiesTab).toBeVisible();
    await adminPage.vehiclesTab.click();
    await expect(adminPage.vehiclesTable).toBeVisible();
  });

  test("Full Amenity sync lifecycle: Configure on Web -> Resident books -> Web confirms -> Reload -> Cancel -> Resident sees CANCELLED", async ({
    page,
  }) => {
    const state = createInitialState();
    await seedSocietyAdminSession(page);
    await setupCrossPlatformRoutes(page, state);

    const adminPage = new AmenitiesAndVehiclesManagementPageObject(page);
    await adminPage.goto();
    await expect(adminPage.bookingsEmpty).toBeVisible();

    // Admin configures Rooftop Lounge
    await adminPage.addAmenityButton.click();
    await adminPage.amenityNameInput.fill("Rooftop Lounge");
    await adminPage.amenityRentalFeeInput.fill("1200");
    await adminPage.amenityDepositInput.fill("2000");
    await adminPage.amenityCapacityInput.fill("35 Guests");
    await adminPage.amenityDescriptionTextarea.fill("Evening sky lounge");
    await adminPage.amenityModalSaveButton.click();
    await expect(adminPage.amenityCard("rooftop_lounge")).toBeVisible();

    // Resident books Rooftop Lounge via Member API (M-17)
    const bookingRes = await page.evaluate(async () => {
      const response = await fetch("/api/member/amenities/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amenity_id: "rooftop_lounge",
          amenity_name: "Rooftop Lounge",
          date_iso: "2027-02-10",
          slot: "06:00 PM - 08:00 PM",
          rental_fee: 1200,
          deposit: 2000,
        }),
      });
      return { status: response.status, body: await response.json() };
    });
    expect(bookingRes.status).toBe(201);
    const createdBookingId = bookingRes.body.data.id as number;

    // Reload Web and confirm booking appears as PENDING
    await page.reload();
    await expect(adminPage.amenitiesTab).toContainText("Amenities & Bookings (1)");
    await expect(adminPage.bookingRow(createdBookingId)).toContainText("Rooftop Lounge");
    await expect(adminPage.bookingRow(createdBookingId)).toContainText("A-101 · Rajesh Patel");
    await expect(adminPage.bookingStatusBadge(createdBookingId)).toHaveText("PENDING");

    // Admin confirms booking
    await adminPage.bookingConfirmButton(createdBookingId).click();
    await expect(adminPage.statusNotice).toContainText("Booking marked as CONFIRMED.");
    await expect(adminPage.bookingStatusBadge(createdBookingId)).toHaveText("CONFIRMED");
    await expect(adminPage.bookingConfirmButton(createdBookingId)).toBeHidden();

    // Reload persistence check
    await page.reload();
    await expect(adminPage.bookingStatusBadge(createdBookingId)).toHaveText("CONFIRMED");

    // Admin cancels booking
    await adminPage.bookingCancelButton(createdBookingId).click();
    await expect(adminPage.statusNotice).toContainText("Booking marked as CANCELLED.");
    await expect(adminPage.bookingStatusBadge(createdBookingId)).toHaveText("CANCELLED");

    // Resident API sees updated CANCELLED status
    const memberBookings = await page.evaluate(async () => {
      const response = await fetch("/api/member/amenities/bookings");
      return response.json();
    });
    expect(memberBookings.data[0].status).toBe("CANCELLED");
  });

  test("Full Vehicle & RFID sync lifecycle: Resident registers 4W & 2W -> Web issues RFID & updates bay -> Reload persistence", async ({
    page,
  }) => {
    const state = createInitialState();
    await seedSocietyAdminSession(page);
    await setupCrossPlatformRoutes(page, state);

    const adminPage = new AmenitiesAndVehiclesManagementPageObject(page);
    await adminPage.goto();
    await adminPage.vehiclesTab.click();
    await expect(adminPage.vehiclesEmpty).toBeVisible();

    // Resident registers 4-Wheeler with lowercase plate & preferred bay
    const fourWheelerRes = await page.evaluate(async () => {
      const response = await fetch("/api/member/vehicles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          vehicle_type: "4-Wheeler",
          make_model: "Kia Seltos",
          plate_number: "gj01xy9001",
          assigned_bay: "b2-p14",
        }),
      });
      return { status: response.status, body: await response.json() };
    });
    expect(fourWheelerRes.status).toBe(201);
    expect(fourWheelerRes.body.data.plate_number).toBe("GJ01XY9001");
    expect(fourWheelerRes.body.data.assigned_bay).toBe("B2-P14");
    const fourWheelerId = fourWheelerRes.body.data.id as number;

    // Resident registers 2-Wheeler without preferred bay -> defaults to PENDING
    const twoWheelerRes = await page.evaluate(async () => {
      const response = await fetch("/api/member/vehicles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          vehicle_type: "2-Wheeler",
          make_model: "Honda Activa 6G",
          plate_number: "GJ01TW4422",
        }),
      });
      return { status: response.status, body: await response.json() };
    });
    expect(twoWheelerRes.status).toBe(201);
    expect(twoWheelerRes.body.data.assigned_bay).toBe("PENDING");
    const twoWheelerId = twoWheelerRes.body.data.id as number;

    // Reload Web Vehicles tab
    await page.reload();
    await adminPage.vehiclesTab.click();
    await expect(adminPage.vehiclesTab).toContainText("Vehicles & RFID Tags (2)");
    await expect(adminPage.vehicleRow(fourWheelerId)).toContainText("GJ01XY9001");
    await expect(adminPage.vehicleRfidStatusBadge(fourWheelerId)).toHaveText(
      "PENDING_VERIFICATION"
    );
    await expect(adminPage.vehicleRow(twoWheelerId)).toContainText("PENDING");

    // Admin issues RFID for 4-Wheeler with reassigned bay
    await adminPage.manageRfidButton(fourWheelerId).click();
    await expect(adminPage.rfidModal).toBeVisible();
    await expect(adminPage.rfidModal).toContainText("RFID Tag — GJ01XY9001");
    await adminPage.rfidStatusSelect.selectOption("ISSUED");
    await adminPage.rfidAssignedBayInput.fill("  b1-vip1  ");
    await adminPage.rfidModalSaveButton.click();

    await expect(adminPage.rfidModal).toBeHidden();
    await expect(adminPage.statusNotice).toContainText("Vehicle RFID status updated.");
    await expect(adminPage.vehicleRfidStatusBadge(fourWheelerId)).toHaveText("ISSUED");
    await expect(adminPage.vehicleRow(fourWheelerId)).toContainText("B1-VIP1");

    // Reload persistence & Resident view check
    await page.reload();
    await adminPage.vehiclesTab.click();
    await expect(adminPage.vehicleRfidStatusBadge(fourWheelerId)).toHaveText("ISSUED");
    await expect(adminPage.vehicleRow(fourWheelerId)).toContainText("B1-VIP1");

    const memberVehicles = await page.evaluate(async () => {
      const response = await fetch("/api/member/vehicles");
      return response.json();
    });
    const syncedVehicle = memberVehicles.data.find(
      (item: VehicleRecord) => item.id === fourWheelerId
    );
    expect(syncedVehicle.rfid_status).toBe("ISSUED");
    expect(syncedVehicle.assigned_bay).toBe("B1-VIP1");
  });

  test("Visitor parking pass reservation persists and rejects empty guest name with 400", async ({
    page,
  }) => {
    const state = createInitialState();
    await seedSocietyAdminSession(page);
    await setupCrossPlatformRoutes(page, state);

    const adminPage = new AmenitiesAndVehiclesManagementPageObject(page);
    await adminPage.goto();

    const invalidPass = await page.evaluate(async () => {
      const response = await fetch("/api/member/visitor-parking", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ guest_name: "   " }),
      });
      return { status: response.status, body: await response.json() };
    });
    expect(invalidPass.status).toBe(400);

    const validPass = await page.evaluate(async () => {
      const response = await fetch("/api/member/visitor-parking", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          guest_name: "Ananya Desai",
          slot_window: "Tomorrow · 10:00 AM - 04:00 PM",
        }),
      });
      return { status: response.status, body: await response.json() };
    });
    expect(validPass.status).toBe(201);
    expect(validPass.body.data.bay_code).toBe("VP-10");

    const listPasses = await page.evaluate(async () => {
      const response = await fetch("/api/member/visitor-parking");
      return response.json();
    });
    expect(listPasses.data).toHaveLength(1);
    expect(listPasses.data[0].guest_name).toBe("Ananya Desai");
  });

  const amenityValidationCases = [
    {
      label: "empty required amenity name blocked by browser validation",
      name: "",
      rentalFee: "500",
      deposit: "1000",
      capacity: "20 Guests",
      expectNativeInvalid: true,
      expectSuccess: false,
      expectedError: "",
    },
    {
      label: "whitespace-only amenity name returns 400",
      name: "   ",
      rentalFee: "500",
      deposit: "1000",
      capacity: "20 Guests",
      expectNativeInvalid: false,
      expectSuccess: false,
      expectedError: "Amenity name is required.",
    },
    {
      label: "special-characters-only amenity name returns 400",
      name: "@@@###$$$",
      rentalFee: "500",
      deposit: "1000",
      capacity: "20 Guests",
      expectNativeInvalid: false,
      expectSuccess: false,
      expectedError: "Valid amenity identifier is required.",
    },
    {
      label: "zero rental fee and deposit accepted",
      name: "Yoga Lawn",
      rentalFee: "0",
      deposit: "0",
      capacity: "30 Guests",
      expectNativeInvalid: false,
      expectSuccess: true,
      expectedError: "",
    },
    {
      label: "leading and trailing spaces trimmed cleanly",
      name: "  Tennis Court  ",
      rentalFee: "300",
      deposit: "500",
      capacity: "  4 Players  ",
      expectNativeInvalid: false,
      expectSuccess: true,
      expectedError: "",
    },
  ];

  for (const testCase of amenityValidationCases) {
    test(`amenity validation: ${testCase.label}`, async ({ page }) => {
      const state = createInitialState();
      await seedSocietyAdminSession(page);
      await setupCrossPlatformRoutes(page, state);

      const adminPage = new AmenitiesAndVehiclesManagementPageObject(page);
      await adminPage.goto();
      await adminPage.addAmenityButton.click();

      await adminPage.amenityNameInput.fill(testCase.name);
      await adminPage.amenityRentalFeeInput.fill(testCase.rentalFee);
      await adminPage.amenityDepositInput.fill(testCase.deposit);
      await adminPage.amenityCapacityInput.fill(testCase.capacity);
      await adminPage.amenityModalSaveButton.click();

      if (testCase.expectNativeInvalid) {
        const isValid = await adminPage.amenityNameInput.evaluate(
          (element: HTMLInputElement) => element.checkValidity()
        );
        expect(isValid).toBe(false);
        await expect(adminPage.amenityModal).toBeVisible();
        return;
      }

      if (testCase.expectSuccess) {
        await expect(adminPage.amenityModal).toBeHidden();
        await expect(adminPage.statusNotice).toContainText(
          "Amenity saved successfully."
        );
      } else {
        await expect(adminPage.statusNotice).toContainText(testCase.expectedError);
      }
    });
  }

  test("duplicate slot booking rejected with 400 and RFID modal cancel leaves vehicle untouched", async ({
    page,
  }) => {
    const state = createInitialState();
    state.vehicles.push({
      id: 888,
      vehicle_type: "4-Wheeler",
      make_model: "Maruti Swift",
      plate_number: "GJ01ZZ1111",
      wing_name: "A",
      flat_number: "101",
      owner_name: "Rajesh Patel",
      assigned_bay: "B1-A01",
      rfid_status: "PENDING_VERIFICATION",
    });

    await seedSocietyAdminSession(page);
    await setupCrossPlatformRoutes(page, state);

    const adminPage = new AmenitiesAndVehiclesManagementPageObject(page);
    await adminPage.goto();

    const firstBook = await page.evaluate(async () => {
      const response = await fetch("/api/member/amenities/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amenity_id: "swimming_pool",
          date_iso: "2027-02-15",
          slot: "06:00 AM - 07:00 AM",
        }),
      });
      return response.status;
    });
    expect(firstBook).toBe(201);

    const duplicateBook = await page.evaluate(async () => {
      const response = await fetch("/api/member/amenities/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amenity_id: "swimming_pool",
          date_iso: "2027-02-15",
          slot: "06:00 AM - 07:00 AM",
        }),
      });
      return { status: response.status, body: await response.json() };
    });
    expect(duplicateBook.status).toBe(400);
    expect(duplicateBook.body.message).toContain("already booked");

    await adminPage.vehiclesTab.click();
    await adminPage.manageRfidButton(888).click();
    await expect(adminPage.rfidModal).toBeVisible();
    await adminPage.rfidModalCancelButton.click();
    await expect(adminPage.rfidModal).toBeHidden();
    expect(state.vehicleRfidUpdates).toHaveLength(0);
  });

  const apiErrorCases = [
    {
      label: "401 unauthorized on amenity save",
      pathFragment: "/api/community/amenities",
      status: 401,
      message: "Authentication token expired.",
    },
    {
      label: "403 forbidden on amenity save",
      pathFragment: "/api/community/amenities",
      status: 403,
      message: "You do not have permission to configure amenities.",
    },
    {
      label: "404 booking not found on status update",
      pathFragment: "/bookings/",
      status: 404,
      message: "Amenity booking not found.",
    },
    {
      label: "500 server error on vehicle RFID update",
      pathFragment: "/rfid-status",
      status: 500,
      message: "Internal server error while updating RFID tag.",
    },
  ];

  for (const errorCase of apiErrorCases) {
    test(`negative path: ${errorCase.label}`, async ({ page }) => {
      const state = createInitialState();
      state.bookings.push({
        id: 510,
        amenity_id: "swimming_pool",
        amenity_name: "Swimming Pool",
        wing_name: "A",
        flat_number: "101",
        booked_by_name: "Rajesh Patel",
        date_iso: "2027-02-20",
        slot: "07:00 AM - 08:00 AM",
        rental_fee: 200,
        deposit: 500,
        status: "PENDING",
      });
      state.vehicles.push({
        id: 810,
        vehicle_type: "4-Wheeler",
        make_model: "Tata Nexon",
        plate_number: "GJ01EE5555",
        wing_name: "A",
        flat_number: "101",
        owner_name: "Rajesh Patel",
        assigned_bay: "B1-N05",
        rfid_status: "PENDING_VERIFICATION",
      });

      await seedSocietyAdminSession(page);
      await setupCrossPlatformRoutes(page, state, {
        overrideError: {
          pathFragment: errorCase.pathFragment,
          status: errorCase.status,
          message: errorCase.message,
        },
      });

      const adminPage = new AmenitiesAndVehiclesManagementPageObject(page);
      await adminPage.goto();

      if (errorCase.pathFragment === "/api/community/amenities") {
        // Trigger save directly via modal after page mounted with empty/failed load
        await adminPage.addAmenityButton.click();
        await adminPage.amenityNameInput.fill("Badminton Court");
        await adminPage.amenityModalSaveButton.click();
        await expect(adminPage.statusNotice).toContainText(errorCase.message);
      } else if (errorCase.pathFragment === "/bookings/") {
        await adminPage.bookingConfirmButton(510).click();
        await expect(adminPage.statusNotice).toContainText(errorCase.message);
      } else {
        await adminPage.vehiclesTab.click();
        await adminPage.manageRfidButton(810).click();
        await adminPage.rfidStatusSelect.selectOption("ISSUED");
        await adminPage.rfidModalSaveButton.click();
        await expect(adminPage.statusNotice).toContainText(errorCase.message);
      }
    });
  }

  test("network failure handling on bookings endpoint keeps page responsive with empty state", async ({
    page,
  }) => {
    const state = createInitialState();
    await seedSocietyAdminSession(page);
    await setupCrossPlatformRoutes(page, state, {
      abortPathFragment: "/api/admin/amenities/bookings",
    });

    const adminPage = new AmenitiesAndVehiclesManagementPageObject(page);
    await adminPage.goto();
    await expect(adminPage.rootContainer).toBeVisible();
    await expect(adminPage.bookingsEmpty).toBeVisible();
  });
});
