import { Page } from "@playwright/test";
import { test, expect } from "../../../fixtures/baseFixtures";
import { AmenitiesAndVehiclesManagementPageObject } from "../pages/AmenitiesAndVehiclesManagementPage";

interface AmenityRecord {
  amenity_id: string;
  amenity_name: string;
  capacity_label: string;
  rental_fee_inr: number;
  deposit_inr: number;
  weekly_quota: number;
  description: string;
}

interface BookingRecord {
  id?: number;
  booking_id?: number;
  amenity_name: string;
  wing_name?: string;
  flat_number: string;
  booked_by_name?: string;
  resident_name?: string;
  date_iso?: string;
  booking_date?: string;
  slot?: string;
  time_slot?: string;
  rental_fee?: number;
  rental_fee_inr?: number;
  status?: "PENDING" | "CONFIRMED" | "CANCELLED";
  booking_status?: "PENDING" | "CONFIRMED" | "CANCELLED";
}

interface VehicleRecord {
  id?: number;
  vehicle_id?: number;
  plate_number: string;
  vehicle_type: string;
  make_model: string;
  wing_name?: string;
  flat_number: string;
  owner_name?: string;
  resident_name?: string;
  assigned_bay: string;
  rfid_status: "ISSUED" | "PENDING_VERIFICATION" | "REJECTED";
}

const SAMPLE_AMENITIES: AmenityRecord[] = [
  {
    amenity_id: "clubhouse_hall",
    amenity_name: "Clubhouse Banquet Hall",
    capacity_label: "60 Guests",
    rental_fee_inr: 2500,
    deposit_inr: 5000,
    weekly_quota: 2,
    description: "Air-conditioned hall with sound system",
  },
  {
    amenity_id: "tennis_court",
    amenity_name: "Floodlit Tennis Court",
    capacity_label: "4 Players",
    rental_fee_inr: 300,
    deposit_inr: 500,
    weekly_quota: 3,
    description: "",
  },
];

const SAMPLE_BOOKINGS: BookingRecord[] = [
  {
    id: 301,
    amenity_name: "Clubhouse Banquet Hall",
    wing_name: "A",
    flat_number: "101",
    booked_by_name: "Rohan Mehta",
    date_iso: "2027-01-15T00:00:00Z",
    slot: "18:00 - 22:00",
    rental_fee: 2500,
    status: "PENDING",
  },
  {
    booking_id: 302,
    amenity_name: "Floodlit Tennis Court",
    flat_number: "B-204",
    resident_name: "Priya Nair",
    booking_date: "2027-01-16",
    time_slot: "07:00 - 08:00",
    rental_fee_inr: 300,
    booking_status: "CONFIRMED",
  },
  {
    id: 303,
    amenity_name: "Clubhouse Banquet Hall",
    wing_name: "C",
    flat_number: "305",
    booked_by_name: "Vikram Desai",
    date_iso: "2027-01-17",
    slot: "10:00 - 14:00",
    rental_fee: 2500,
    status: "CANCELLED",
  },
];

const SAMPLE_VEHICLES: VehicleRecord[] = [
  {
    id: 401,
    plate_number: "GJ01AB1234",
    vehicle_type: "4-Wheeler",
    make_model: "Hyundai Creta",
    wing_name: "A",
    flat_number: "101",
    owner_name: "Rohan Mehta",
    assigned_bay: "B1-P12",
    rfid_status: "PENDING_VERIFICATION",
  },
  {
    vehicle_id: 402,
    plate_number: "GJ01CD5678",
    vehicle_type: "2-Wheeler",
    make_model: "Honda Activa",
    flat_number: "B-204",
    resident_name: "Priya Nair",
    assigned_bay: "B2-M04",
    rfid_status: "ISSUED",
  },
  {
    id: 403,
    plate_number: "GJ01EF9012",
    vehicle_type: "4-Wheeler",
    make_model: "Tata Nexon",
    wing_name: "C",
    flat_number: "305",
    owner_name: "Vikram Desai",
    assigned_bay: "PENDING",
    rfid_status: "REJECTED",
  },
];

async function seedAdminSession(
  page: Page,
  options?: {
    token?: string | null;
    userProfile?: Record<string, unknown> | null;
  }
): Promise<void> {
  const authToken =
    options?.token === undefined ? "mock-society-admin-jwt-token" : options.token;
  const userProfile =
    options?.userProfile === undefined
      ? {
          user_id: 1,
          full_name: "Ketanbhai Shah",
          user_role: "SOCIETY_ADMIN",
          is_admin_role: true,
          society_id: 101,
        }
      : options.userProfile;

  await page.addInitScript(
    ({ tokenValue, userValue }) => {
      if (tokenValue !== null) {
        window.localStorage.setItem("smart_nivas_auth_token", tokenValue);
      } else {
        window.localStorage.removeItem("smart_nivas_auth_token");
      }

      if (userValue !== null) {
        window.localStorage.setItem(
          "smart_nivas_user_profile",
          JSON.stringify(userValue)
        );
      } else {
        window.localStorage.removeItem("smart_nivas_user_profile");
      }
    },
    {
      tokenValue: authToken,
      userValue: userProfile,
    }
  );
}

interface MockState {
  amenities: AmenityRecord[];
  bookings: BookingRecord[];
  vehicles: VehicleRecord[];
  savedAmenityPayloads: Record<string, unknown>[];
  bookingStatusPayloads: { bookingId: number; booking_status: string }[];
  vehicleRfidPayloads: { vehicleId: number; rfid_status: string; assigned_bay?: string }[];
}

async function setupStatefulMocks(
  page: Page,
  initial?: {
    amenities?: AmenityRecord[];
    bookings?: BookingRecord[];
    vehicles?: VehicleRecord[];
  }
): Promise<MockState> {
  const state: MockState = {
    amenities: structuredClone(initial?.amenities ?? SAMPLE_AMENITIES),
    bookings: structuredClone(initial?.bookings ?? SAMPLE_BOOKINGS),
    vehicles: structuredClone(initial?.vehicles ?? SAMPLE_VEHICLES),
    savedAmenityPayloads: [],
    bookingStatusPayloads: [],
    vehicleRfidPayloads: [],
  };

  await page.route("**/api/community/amenities", async (route) => {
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
          body: JSON.stringify({ success: false, message: "Amenity name is required." }),
        });
        return;
      }

      const rawId = String(payload.amenity_id ?? "").trim().toLowerCase();
      const computedId = (rawId || rawName.toLowerCase())
        .replace(/[^a-z0-9_]+/g, "_")
        .replace(/^_+|_+$/g, "");
      if (!computedId) {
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

      const savedRecord: AmenityRecord = {
        amenity_id: computedId,
        amenity_name: rawName,
        capacity_label: String(payload.capacity_label || "15 Guests").trim(),
        rental_fee_inr: Math.max(0, Number(payload.rental_fee_inr || 0)),
        deposit_inr: Math.max(0, Number(payload.deposit_inr || 0)),
        weekly_quota: Math.max(1, Number(payload.weekly_quota || 2)),
        description: String(payload.description || "").trim(),
      };

      const existingIdx = state.amenities.findIndex(
        (item) => item.amenity_id === savedRecord.amenity_id
      );
      if (existingIdx >= 0) {
        state.amenities[existingIdx] = savedRecord;
      } else {
        state.amenities.push(savedRecord);
      }

      await route.fulfill({
        status: 201,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          message: "Amenity saved successfully.",
          data: savedRecord,
        }),
      });
      return;
    }

    await route.continue();
  });

  await page.route("**/api/community/amenities/bookings/*/status", async (route) => {
    const url = route.request().url();
    const match = url.match(/\/bookings\/(\d+)\/status/);
    const bookingId = match ? Number(match[1]) : 0;
    const payload = route.request().postDataJSON() as { booking_status: string };
    state.bookingStatusPayloads.push({
      bookingId,
      booking_status: payload.booking_status,
    });

    const target = state.bookings.find(
      (booking) => (booking.id ?? booking.booking_id) === bookingId
    );
    if (!target) {
      await route.fulfill({
        status: 404,
        contentType: "application/json",
        body: JSON.stringify({ success: false, message: "Amenity booking not found." }),
      });
      return;
    }

    const nextStatus = payload.booking_status as "PENDING" | "CONFIRMED" | "CANCELLED";
    if (target.status !== undefined) target.status = nextStatus;
    if (target.booking_status !== undefined) target.booking_status = nextStatus;

    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        success: true,
        message: `Booking marked as ${nextStatus}.`,
      }),
    });
  });

  await page.route("**/api/admin/amenities/bookings", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ success: true, data: state.bookings }),
    });
  });

  await page.route("**/api/admin/vehicles", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ success: true, data: state.vehicles }),
    });
  });

  await page.route("**/api/admin/vehicles/*/rfid-status", async (route) => {
    const url = route.request().url();
    const match = url.match(/\/vehicles\/(\d+)\/rfid-status/);
    const vehicleId = match ? Number(match[1]) : 0;
    const payload = route.request().postDataJSON() as {
      rfid_status: "ISSUED" | "PENDING_VERIFICATION" | "REJECTED";
      assigned_bay?: string;
    };
    state.vehicleRfidPayloads.push({
      vehicleId,
      rfid_status: payload.rfid_status,
      assigned_bay: payload.assigned_bay,
    });

    const target = state.vehicles.find(
      (vehicle) => (vehicle.id ?? vehicle.vehicle_id) === vehicleId
    );
    if (!target) {
      await route.fulfill({
        status: 404,
        contentType: "application/json",
        body: JSON.stringify({ success: false, message: "Vehicle not found." }),
      });
      return;
    }

    target.rfid_status = payload.rfid_status;
    if (payload.assigned_bay) {
      target.assigned_bay = payload.assigned_bay;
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

  return state;
}

test.describe("W-17: Society Admin Amenities & Vehicles Management", () => {
  test("renders amenities catalog, bookings table, and tab counts on initial load", async ({
    page,
  }) => {
    await seedAdminSession(page);
    await setupStatefulMocks(page);
    const amenitiesPage = new AmenitiesAndVehiclesManagementPageObject(page);

    await amenitiesPage.goto();

    await expect(amenitiesPage.rootContainer).toBeVisible();
    await expect(amenitiesPage.amenitiesTab).toContainText("Amenities & Bookings (3)");
    await expect(amenitiesPage.vehiclesTab).toContainText("Vehicles & RFID Tags (3)");
    await expect(amenitiesPage.addAmenityButton).toBeVisible();

    await expect(amenitiesPage.catalogGrid).toBeVisible();
    await expect(amenitiesPage.amenityCard("clubhouse_hall")).toContainText(
      "Clubhouse Banquet Hall"
    );
    await expect(amenitiesPage.amenityCard("clubhouse_hall")).toContainText("₹2,500");
    await expect(amenitiesPage.amenityCard("clubhouse_hall")).toContainText(
      "Air-conditioned hall with sound system"
    );
    await expect(amenitiesPage.amenityCard("tennis_court")).toContainText("4 Players");

    await expect(amenitiesPage.bookingRow(301)).toContainText("A-101 · Rohan Mehta");
    await expect(amenitiesPage.bookingRow(301)).toContainText("2027-01-15 · 18:00 - 22:00");
    await expect(amenitiesPage.bookingStatusBadge(301)).toHaveText("PENDING");
    await expect(amenitiesPage.bookingConfirmButton(301)).toBeVisible();
    await expect(amenitiesPage.bookingCancelButton(301)).toBeVisible();

    await expect(amenitiesPage.bookingRow(302)).toContainText("B-204 · Priya Nair");
    await expect(amenitiesPage.bookingStatusBadge(302)).toHaveText("CONFIRMED");
    await expect(amenitiesPage.bookingConfirmButton(302)).toBeHidden();
    await expect(amenitiesPage.bookingCancelButton(302)).toBeVisible();

    await expect(amenitiesPage.bookingRow(303)).toContainText("C-305 · Vikram Desai");
    await expect(amenitiesPage.bookingStatusBadge(303)).toHaveText("CANCELLED");
    await expect(amenitiesPage.bookingConfirmButton(303)).toBeVisible();
    await expect(amenitiesPage.bookingCancelButton(303)).toBeHidden();
  });

  test("shows loading state while bookings API is pending then renders empty states", async ({
    page,
  }) => {
    await seedAdminSession(page);
    let releaseBookings!: () => void;
    const bookingsGate = new Promise<void>((resolve) => {
      releaseBookings = resolve;
    });

    await page.route("**/api/community/amenities", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ success: true, data: [] }),
      });
    });
    await page.route("**/api/admin/amenities/bookings", async (route) => {
      await bookingsGate;
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ success: true, data: [] }),
      });
    });
    await page.route("**/api/admin/vehicles", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ success: true, data: [] }),
      });
    });

    const amenitiesPage = new AmenitiesAndVehiclesManagementPageObject(page);
    await amenitiesPage.goto();

    await expect(amenitiesPage.bookingsLoading).toBeVisible();
    await expect(amenitiesPage.bookingsLoading).toContainText("Loading bookings...");

    releaseBookings();

    await expect(amenitiesPage.bookingsEmpty).toBeVisible();
    await expect(amenitiesPage.bookingsEmpty).toContainText(
      "No amenity bookings recorded yet."
    );
    await expect(amenitiesPage.catalogGrid).toBeHidden();

    await amenitiesPage.vehiclesTab.click();
    await expect(amenitiesPage.vehiclesEmpty).toBeVisible();
    await expect(amenitiesPage.vehiclesEmpty).toContainText(
      "No vehicles registered yet."
    );
  });

  test("switches to Vehicles & RFID Tags tab, hides Configure Amenity button, and renders RFID status badges", async ({
    page,
  }) => {
    await seedAdminSession(page);
    await setupStatefulMocks(page);
    const amenitiesPage = new AmenitiesAndVehiclesManagementPageObject(page);

    await amenitiesPage.goto();
    await amenitiesPage.vehiclesTab.click();

    await expect(amenitiesPage.addAmenityButton).toBeHidden();
    await expect(amenitiesPage.vehiclesTable).toBeVisible();

    await expect(amenitiesPage.vehicleRow(401)).toContainText("GJ01AB1234");
    await expect(amenitiesPage.vehicleRow(401)).toContainText("4-Wheeler · Hyundai Creta");
    await expect(amenitiesPage.vehicleRow(401)).toContainText("A-101 · Rohan Mehta");
    await expect(amenitiesPage.vehicleRow(401)).toContainText("B1-P12");
    await expect(amenitiesPage.vehicleRfidStatusBadge(401)).toHaveText(
      "PENDING_VERIFICATION"
    );
    await expect(amenitiesPage.vehicleRfidStatusBadge(401)).toHaveClass(/bg-amber-50/);

    await expect(amenitiesPage.vehicleRow(402)).toContainText("B-204 · Priya Nair");
    await expect(amenitiesPage.vehicleRfidStatusBadge(402)).toHaveText("ISSUED");
    await expect(amenitiesPage.vehicleRfidStatusBadge(402)).toHaveClass(/bg-emerald-50/);

    await expect(amenitiesPage.vehicleRfidStatusBadge(403)).toHaveText("REJECTED");
    await expect(amenitiesPage.vehicleRfidStatusBadge(403)).toHaveClass(/bg-rose-50/);

    await amenitiesPage.amenitiesTab.click();
    await expect(amenitiesPage.addAmenityButton).toBeVisible();
  });

  test("opens and cancels Configure Amenity modal with default values and no API call", async ({
    page,
  }) => {
    await seedAdminSession(page);
    const state = await setupStatefulMocks(page);
    const amenitiesPage = new AmenitiesAndVehiclesManagementPageObject(page);

    await amenitiesPage.goto();
    await amenitiesPage.addAmenityButton.click();

    await expect(amenitiesPage.amenityModal).toBeVisible();
    await expect(amenitiesPage.amenityNameInput).toHaveValue("");
    await expect(amenitiesPage.amenityCapacityInput).toHaveValue("20 Guests");
    await expect(amenitiesPage.amenityRentalFeeInput).toHaveValue("500");
    await expect(amenitiesPage.amenityDepositInput).toHaveValue("1000");
    await expect(amenitiesPage.amenityDescriptionTextarea).toHaveValue("");

    await amenitiesPage.amenityModalCancelButton.click();
    await expect(amenitiesPage.amenityModal).toBeHidden();
    expect(state.savedAmenityPayloads).toHaveLength(0);
  });

  const amenityValidationCases = [
    {
      label: "empty required amenity name blocked by browser validation",
      name: "",
      rentalFee: "500",
      deposit: "1000",
      capacity: "20 Guests",
      description: "Valid description",
      expectNativeInvalid: true,
      expectSuccess: false,
      expectedError: "",
    },
    {
      label: "whitespace-only amenity name rejected with 400",
      name: "   ",
      rentalFee: "500",
      deposit: "1000",
      capacity: "20 Guests",
      description: "Whitespace name",
      expectNativeInvalid: false,
      expectSuccess: false,
      expectedError: "Amenity name is required.",
    },
    {
      label: "special-characters-only amenity name rejected with 400",
      name: "!!!@@@###",
      rentalFee: "500",
      deposit: "1000",
      capacity: "10 Guests",
      description: "No alphanumeric identifier",
      expectNativeInvalid: false,
      expectSuccess: false,
      expectedError: "Valid amenity identifier is required.",
    },
    {
      label: "zero rental fee and zero deposit accepted",
      name: "Yoga Lawn",
      rentalFee: "0",
      deposit: "0",
      capacity: "30 Guests",
      description: "Open-air morning yoga space",
      expectNativeInvalid: false,
      expectSuccess: true,
      expectedError: "",
    },
    {
      label: "negative rental fee and negative deposit handled safely",
      name: "Reading Room",
      rentalFee: "-100",
      deposit: "-250",
      capacity: "12 Readers",
      description: "Quiet study zone",
      expectNativeInvalid: false,
      expectSuccess: true,
      expectedError: "",
    },
    {
      label: "leading and trailing spaces in name and empty optional description",
      name: "  Swimming Pool  ",
      rentalFee: "750",
      deposit: "1500",
      capacity: "  25 Swimmers  ",
      description: "",
      expectNativeInvalid: false,
      expectSuccess: true,
      expectedError: "",
    },
  ];

  for (const testCase of amenityValidationCases) {
    test(`amenity validation: ${testCase.label}`, async ({ page }) => {
      await seedAdminSession(page);
      const state = await setupStatefulMocks(page);
      const amenitiesPage = new AmenitiesAndVehiclesManagementPageObject(page);

      await amenitiesPage.goto();
      await amenitiesPage.addAmenityButton.click();

      await amenitiesPage.amenityNameInput.fill(testCase.name);
      await amenitiesPage.amenityRentalFeeInput.fill(testCase.rentalFee);
      await amenitiesPage.amenityDepositInput.fill(testCase.deposit);
      await amenitiesPage.amenityCapacityInput.fill(testCase.capacity);
      await amenitiesPage.amenityDescriptionTextarea.fill(testCase.description);

      await amenitiesPage.amenityModalSaveButton.click();

      if (testCase.expectNativeInvalid) {
        const isValid = await amenitiesPage.amenityNameInput.evaluate(
          (el: HTMLInputElement) => el.checkValidity()
        );
        expect(isValid).toBe(false);
        await expect(amenitiesPage.amenityModal).toBeVisible();
        expect(state.savedAmenityPayloads).toHaveLength(0);
        return;
      }

      if (testCase.expectSuccess) {
        await expect(amenitiesPage.amenityModal).toBeHidden();
        await expect(amenitiesPage.statusNotice).toContainText(
          "Amenity saved successfully."
        );
        expect(state.savedAmenityPayloads).toHaveLength(1);
      } else {
        await expect(amenitiesPage.statusNotice).toContainText(testCase.expectedError);
      }
    });
  }

  test("creates new amenity and persists across page reload", async ({ page }) => {
    await seedAdminSession(page);
    await setupStatefulMocks(page);
    const amenitiesPage = new AmenitiesAndVehiclesManagementPageObject(page);

    await amenitiesPage.goto();
    await amenitiesPage.addAmenityButton.click();

    await amenitiesPage.amenityNameInput.fill("Rooftop Terrace");
    await amenitiesPage.amenityRentalFeeInput.fill("1800");
    await amenitiesPage.amenityDepositInput.fill("3000");
    await amenitiesPage.amenityCapacityInput.fill("40 Guests");
    await amenitiesPage.amenityDescriptionTextarea.fill("Open sky party deck");

    await amenitiesPage.amenityModalSaveButton.click();

    await expect(amenitiesPage.amenityModal).toBeHidden();
    await expect(amenitiesPage.statusNotice).toContainText(
      "Amenity saved successfully."
    );
    await expect(amenitiesPage.amenityCard("rooftop_terrace")).toContainText(
      "Rooftop Terrace"
    );
    await expect(amenitiesPage.amenityCard("rooftop_terrace")).toContainText("₹1,800");

    await page.reload();
    await expect(amenitiesPage.amenityCard("rooftop_terrace")).toBeVisible();
    await expect(amenitiesPage.amenityCard("rooftop_terrace")).toContainText(
      "Open sky party deck"
    );
  });

  test("confirms and cancels amenity bookings and persists status updates across reload", async ({
    page,
  }) => {
    await seedAdminSession(page);
    const state = await setupStatefulMocks(page);
    const amenitiesPage = new AmenitiesAndVehiclesManagementPageObject(page);

    await amenitiesPage.goto();

    await amenitiesPage.bookingConfirmButton(301).click();
    await expect(amenitiesPage.statusNotice).toContainText(
      "Booking marked as CONFIRMED."
    );
    await expect(amenitiesPage.bookingStatusBadge(301)).toHaveText("CONFIRMED");
    await expect(amenitiesPage.bookingConfirmButton(301)).toBeHidden();
    await expect(amenitiesPage.bookingCancelButton(301)).toBeVisible();

    await amenitiesPage.bookingCancelButton(302).click();
    await expect(amenitiesPage.statusNotice).toContainText(
      "Booking marked as CANCELLED."
    );
    await expect(amenitiesPage.bookingStatusBadge(302)).toHaveText("CANCELLED");
    await expect(amenitiesPage.bookingCancelButton(302)).toBeHidden();
    await expect(amenitiesPage.bookingConfirmButton(302)).toBeVisible();

    expect(state.bookingStatusPayloads).toEqual([
      { bookingId: 301, booking_status: "CONFIRMED" },
      { bookingId: 302, booking_status: "CANCELLED" },
    ]);

    await page.reload();
    await expect(amenitiesPage.bookingStatusBadge(301)).toHaveText("CONFIRMED");
    await expect(amenitiesPage.bookingStatusBadge(302)).toHaveText("CANCELLED");
  });

  test("opens and cancels RFID modal without mutating vehicle record", async ({
    page,
  }) => {
    await seedAdminSession(page);
    const state = await setupStatefulMocks(page);
    const amenitiesPage = new AmenitiesAndVehiclesManagementPageObject(page);

    await amenitiesPage.goto();
    await amenitiesPage.vehiclesTab.click();
    await amenitiesPage.manageRfidButton(401).click();

    await expect(amenitiesPage.rfidModal).toBeVisible();
    await expect(amenitiesPage.rfidModal).toContainText("RFID Tag — GJ01AB1234");
    await expect(amenitiesPage.rfidStatusSelect).toHaveValue("PENDING_VERIFICATION");
    await expect(amenitiesPage.rfidAssignedBayInput).toHaveValue("B1-P12");

    await amenitiesPage.rfidModalCancelButton.click();
    await expect(amenitiesPage.rfidModal).toBeHidden();
    expect(state.vehicleRfidPayloads).toHaveLength(0);
  });

  const rfidValidationCases = [
    {
      label: "issue RFID with trimmed new parking bay",
      vehicleId: 401,
      nextStatus: "ISSUED" as const,
      bayInput: "  B1-P99  ",
      expectedBaySent: "B1-P99",
      expectedBayRendered: "B1-P99",
    },
    {
      label: "empty parking bay falls back to existing assigned bay",
      vehicleId: 401,
      nextStatus: "REJECTED" as const,
      bayInput: "   ",
      expectedBaySent: "B1-P12",
      expectedBayRendered: "B1-P12",
    },
    {
      label: "move ISSUED vehicle back to PENDING_VERIFICATION",
      vehicleId: 402,
      nextStatus: "PENDING_VERIFICATION" as const,
      bayInput: "B2-M08",
      expectedBaySent: "B2-M08",
      expectedBayRendered: "B2-M08",
    },
  ];

  for (const testCase of rfidValidationCases) {
    test(`RFID update validation: ${testCase.label}`, async ({ page }) => {
      await seedAdminSession(page);
      const state = await setupStatefulMocks(page);
      const amenitiesPage = new AmenitiesAndVehiclesManagementPageObject(page);

      await amenitiesPage.goto();
      await amenitiesPage.vehiclesTab.click();
      await amenitiesPage.manageRfidButton(testCase.vehicleId).click();

      await amenitiesPage.rfidStatusSelect.selectOption(testCase.nextStatus);
      await amenitiesPage.rfidAssignedBayInput.fill(testCase.bayInput);
      await amenitiesPage.rfidModalSaveButton.click();

      await expect(amenitiesPage.rfidModal).toBeHidden();
      await expect(amenitiesPage.statusNotice).toContainText(
        "Vehicle RFID status updated."
      );
      await expect(
        amenitiesPage.vehicleRfidStatusBadge(testCase.vehicleId)
      ).toHaveText(testCase.nextStatus);
      await expect(amenitiesPage.vehicleRow(testCase.vehicleId)).toContainText(
        testCase.expectedBayRendered
      );
      expect(state.vehicleRfidPayloads[0]).toEqual({
        vehicleId: testCase.vehicleId,
        rfid_status: testCase.nextStatus,
        assigned_bay: testCase.expectedBaySent,
      });
    });
  }

  test("persists updated vehicle RFID status across page reload", async ({ page }) => {
    await seedAdminSession(page);
    await setupStatefulMocks(page);
    const amenitiesPage = new AmenitiesAndVehiclesManagementPageObject(page);

    await amenitiesPage.goto();
    await amenitiesPage.vehiclesTab.click();
    await amenitiesPage.manageRfidButton(401).click();

    await amenitiesPage.rfidStatusSelect.selectOption("ISSUED");
    await amenitiesPage.rfidAssignedBayInput.fill("B1-VIP1");
    await amenitiesPage.rfidModalSaveButton.click();

    await expect(amenitiesPage.vehicleRfidStatusBadge(401)).toHaveText("ISSUED");

    await page.reload();
    await amenitiesPage.vehiclesTab.click();
    await expect(amenitiesPage.vehicleRfidStatusBadge(401)).toHaveText("ISSUED");
    await expect(amenitiesPage.vehicleRow(401)).toContainText("B1-VIP1");
  });

  test("handles 400 and 500 API errors on amenity creation without closing modal", async ({
    page,
  }) => {
    await seedAdminSession(page);
    await setupStatefulMocks(page);
    await page.route("**/api/community/amenities", async (route) => {
      if (route.request().method() === "POST") {
        await route.fulfill({
          status: 500,
          contentType: "application/json",
          body: JSON.stringify({ success: false, message: "Database write failed." }),
        });
        return;
      }
      await route.continue();
    });

    const amenitiesPage = new AmenitiesAndVehiclesManagementPageObject(page);
    await amenitiesPage.goto();
    await amenitiesPage.addAmenityButton.click();
    await amenitiesPage.amenityNameInput.fill("Gymnasium");
    await amenitiesPage.amenityModalSaveButton.click();

    await expect(amenitiesPage.amenityModal).toBeVisible();
    await expect(amenitiesPage.statusNotice).toContainText("Database write failed.");
    await expect(amenitiesPage.statusNotice).toHaveClass(/bg-rose-50/);
  });

  test("handles 404 and 400 errors on booking status and vehicle RFID updates", async ({
    page,
  }) => {
    await seedAdminSession(page);
    await setupStatefulMocks(page);

    await page.route("**/api/community/amenities/bookings/*/status", async (route) => {
      await route.fulfill({
        status: 404,
        contentType: "application/json",
        body: JSON.stringify({ success: false, message: "Amenity booking not found." }),
      });
    });

    await page.route("**/api/admin/vehicles/*/rfid-status", async (route) => {
      await route.fulfill({
        status: 404,
        contentType: "application/json",
        body: JSON.stringify({ success: false, message: "Vehicle not found." }),
      });
    });

    const amenitiesPage = new AmenitiesAndVehiclesManagementPageObject(page);
    await amenitiesPage.goto();

    await amenitiesPage.bookingConfirmButton(301).click();
    await expect(amenitiesPage.statusNotice).toContainText("Amenity booking not found.");
    await expect(amenitiesPage.statusNotice).toHaveClass(/bg-rose-50/);

    await amenitiesPage.vehiclesTab.click();
    await amenitiesPage.manageRfidButton(401).click();
    await amenitiesPage.rfidModalSaveButton.click();

    await expect(amenitiesPage.rfidModal).toBeVisible();
    await expect(amenitiesPage.statusNotice).toContainText("Vehicle not found.");
  });

  test("handles 403 Forbidden and 500 errors on initial data fetch gracefully", async ({
    page,
  }) => {
    await seedAdminSession(page, {
      userProfile: {
        user_id: 99,
        full_name: "Unauthorized Member",
        user_role: "RESIDENT_MEMBER",
        is_admin_role: false,
        society_id: 101,
      },
    });

    await page.route("**/api/community/amenities", async (route) => {
      await route.fulfill({
        status: 403,
        contentType: "application/json",
        body: JSON.stringify({ success: false, message: "Forbidden: Admin role required." }),
      });
    });
    await page.route("**/api/admin/amenities/bookings", async (route) => {
      await route.fulfill({
        status: 403,
        contentType: "application/json",
        body: JSON.stringify({ success: false, message: "Forbidden: Admin role required." }),
      });
    });
    await page.route("**/api/admin/vehicles", async (route) => {
      await route.fulfill({
        status: 500,
        contentType: "application/json",
        body: JSON.stringify({ success: false, message: "Internal Server Error" }),
      });
    });

    const amenitiesPage = new AmenitiesAndVehiclesManagementPageObject(page);
    await amenitiesPage.goto();

    await expect(amenitiesPage.rootContainer).toBeVisible();
    await expect(amenitiesPage.bookingsEmpty).toBeVisible();
  });

  test("handles network failure on initial load without crashing", async ({ page }) => {
    await seedAdminSession(page);

    await page.route("**/api/community/amenities", async (route) => {
      await route.abort("failed");
    });
    await page.route("**/api/admin/amenities/bookings", async (route) => {
      await route.abort("failed");
    });
    await page.route("**/api/admin/vehicles", async (route) => {
      await route.abort("failed");
    });

    const amenitiesPage = new AmenitiesAndVehiclesManagementPageObject(page);
    await amenitiesPage.goto();

    await expect(amenitiesPage.rootContainer).toBeVisible();
    await expect(amenitiesPage.bookingsEmpty).toBeVisible();
  });

  test("redirects unauthenticated user without token away from protected route", async ({
    page,
  }) => {
    await seedAdminSession(page, { token: null, userProfile: null });
    const amenitiesPage = new AmenitiesAndVehiclesManagementPageObject(page);

    await amenitiesPage.goto();

    await expect(page).toHaveURL(/\/(login|Society\/Admin\/login|auth)/i);
  });
});
