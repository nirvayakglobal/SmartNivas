import { Locator, Page } from "@playwright/test";

export class AmenitiesAndVehiclesManagementPageObject {
  readonly page: Page;
  readonly rootContainer: Locator;

  // Navigation Tabs & Primary Actions
  readonly amenitiesTab: Locator;
  readonly vehiclesTab: Locator;
  readonly addAmenityButton: Locator;
  readonly statusNotice: Locator;

  // Amenities Catalog
  readonly catalogGrid: Locator;

  // Bookings Table
  readonly bookingsTable: Locator;
  readonly bookingsLoading: Locator;
  readonly bookingsEmpty: Locator;

  // Vehicles Table
  readonly vehiclesTable: Locator;
  readonly vehiclesEmpty: Locator;

  // Configure Amenity Modal
  readonly amenityModal: Locator;
  readonly amenityNameInput: Locator;
  readonly amenityRentalFeeInput: Locator;
  readonly amenityDepositInput: Locator;
  readonly amenityCapacityInput: Locator;
  readonly amenityDescriptionTextarea: Locator;
  readonly amenityModalCancelButton: Locator;
  readonly amenityModalSaveButton: Locator;

  // RFID Tag Modal
  readonly rfidModal: Locator;
  readonly rfidStatusSelect: Locator;
  readonly rfidAssignedBayInput: Locator;
  readonly rfidModalCancelButton: Locator;
  readonly rfidModalSaveButton: Locator;

  constructor(page: Page) {
    this.page = page;
    this.rootContainer = page.getByTestId("amenities-vehicles-page");

    this.amenitiesTab = page.getByTestId("tab-amenities-bookings");
    this.vehiclesTab = page.getByTestId("tab-vehicles-rfid");
    this.addAmenityButton = page.getByTestId("add-amenity-btn");
    this.statusNotice = page.getByTestId("amenities-status-notice");

    this.catalogGrid = page.getByTestId("amenities-catalog-grid");

    this.bookingsTable = page.getByTestId("bookings-table");
    this.bookingsLoading = page.getByTestId("bookings-loading");
    this.bookingsEmpty = page.getByTestId("bookings-empty");

    this.vehiclesTable = page.getByTestId("vehicles-table");
    this.vehiclesEmpty = page.getByTestId("vehicles-empty");

    this.amenityModal = page.getByTestId("amenity-modal");
    this.amenityNameInput = page.getByTestId("amenity-name-input");
    this.amenityRentalFeeInput = page.getByTestId("amenity-rental-fee-input");
    this.amenityDepositInput = page.getByTestId("amenity-deposit-input");
    this.amenityCapacityInput = page.getByTestId("amenity-capacity-input");
    this.amenityDescriptionTextarea = page.getByTestId("amenity-description-textarea");
    this.amenityModalCancelButton = page.getByTestId("amenity-modal-cancel-btn");
    this.amenityModalSaveButton = page.getByTestId("amenity-modal-save-btn");

    this.rfidModal = page.getByTestId("rfid-modal");
    this.rfidStatusSelect = page.getByTestId("rfid-status-select");
    this.rfidAssignedBayInput = page.getByTestId("rfid-assigned-bay-input");
    this.rfidModalCancelButton = page.getByTestId("rfid-modal-cancel-btn");
    this.rfidModalSaveButton = page.getByTestId("rfid-modal-save-btn");
  }

  async goto(): Promise<void> {
    await this.page.goto("/Society/Admin/amenities-vehicles");
  }

  amenityCard(amenityId: string): Locator {
    return this.page.getByTestId(`amenity-card-${amenityId}`);
  }

  bookingRow(bookingId: number | string): Locator {
    return this.page.getByTestId(`booking-row-${bookingId}`);
  }

  bookingStatusBadge(bookingId: number | string): Locator {
    return this.page.getByTestId(`booking-status-${bookingId}`);
  }

  bookingConfirmButton(bookingId: number | string): Locator {
    return this.page.getByTestId(`booking-confirm-btn-${bookingId}`);
  }

  bookingCancelButton(bookingId: number | string): Locator {
    return this.page.getByTestId(`booking-cancel-btn-${bookingId}`);
  }

  vehicleRow(vehicleId: number | string): Locator {
    return this.page.getByTestId(`vehicle-row-${vehicleId}`);
  }

  vehicleRfidStatusBadge(vehicleId: number | string): Locator {
    return this.page.getByTestId(`vehicle-rfid-status-${vehicleId}`);
  }

  manageRfidButton(vehicleId: number | string): Locator {
    return this.page.getByTestId(`manage-rfid-${vehicleId}`);
  }
}
