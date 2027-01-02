import { Locator, Page } from "../../../e2e/node_modules/@playwright/test";

export class WingAndFlatBulkGeneratorPageObject {
  readonly page: Page;
  readonly routePath = "/Society/Admin/topology";

  // Summary Metric Cards
  readonly statTotalWings: Locator;
  readonly statTotalWingsValue: Locator;
  readonly statTotalFlats: Locator;
  readonly statTotalFlatsValue: Locator;
  readonly statOccupiedFlats: Locator;
  readonly statOccupiedFlatsValue: Locator;
  readonly statVacantFlats: Locator;
  readonly statVacantFlatsValue: Locator;

  // Filter & Search Bar
  readonly searchInput: Locator;
  readonly filterWingAllButton: Locator;
  readonly showingCountText: Locator;
  readonly refreshButton: Locator;
  readonly residentDirectoryLink: Locator;

  // Matrix States
  readonly loadingState: Locator;
  readonly emptyState: Locator;
  readonly matrixContainer: Locator;

  // Slide-Out Drawer
  readonly drawerBackdrop: Locator;
  readonly drawer: Locator;
  readonly drawerTitle: Locator;
  readonly drawerOccupancyBadge: Locator;
  readonly drawerCloseXButton: Locator;
  readonly drawerEmptyMembers: Locator;
  readonly drawerOnboardLink: Locator;
  readonly drawerTenantsSection: Locator;
  readonly drawerOwnersSection: Locator;
  readonly drawerFamilySection: Locator;
  readonly drawerCloseButton: Locator;

  constructor(page: Page) {
    this.page = page;

    this.statTotalWings = page.getByTestId("bulk-gen-stat-total-wings");
    this.statTotalWingsValue = page.getByTestId("bulk-gen-stat-total-wings-value");
    this.statTotalFlats = page.getByTestId("bulk-gen-stat-total-flats");
    this.statTotalFlatsValue = page.getByTestId("bulk-gen-stat-total-flats-value");
    this.statOccupiedFlats = page.getByTestId("bulk-gen-stat-occupied-flats");
    this.statOccupiedFlatsValue = page.getByTestId("bulk-gen-stat-occupied-flats-value");
    this.statVacantFlats = page.getByTestId("bulk-gen-stat-vacant-flats");
    this.statVacantFlatsValue = page.getByTestId("bulk-gen-stat-vacant-flats-value");

    this.searchInput = page.getByTestId("bulk-gen-search-input");
    this.filterWingAllButton = page.getByTestId("bulk-gen-filter-wing-all");
    this.showingCountText = page.getByTestId("bulk-gen-showing-count");
    this.refreshButton = page.getByTestId("bulk-gen-refresh-btn");
    this.residentDirectoryLink = page.getByTestId("bulk-gen-resident-directory-link");

    this.loadingState = page.getByTestId("bulk-gen-loading-state");
    this.emptyState = page.getByTestId("bulk-gen-empty-state");
    this.matrixContainer = page.getByTestId("bulk-gen-matrix-container");

    this.drawerBackdrop = page.getByTestId("bulk-gen-flat-drawer-backdrop");
    this.drawer = page.getByTestId("bulk-gen-flat-drawer");
    this.drawerTitle = page.getByTestId("bulk-gen-flat-drawer-title");
    this.drawerOccupancyBadge = page.getByTestId("bulk-gen-flat-drawer-occupancy");
    this.drawerCloseXButton = page.getByTestId("bulk-gen-flat-drawer-close-x-btn");
    this.drawerEmptyMembers = page.getByTestId("bulk-gen-flat-drawer-empty-members");
    this.drawerOnboardLink = page.getByTestId("bulk-gen-flat-drawer-onboard-link");
    this.drawerTenantsSection = page.getByTestId("bulk-gen-flat-drawer-tenants-section");
    this.drawerOwnersSection = page.getByTestId("bulk-gen-flat-drawer-owners-section");
    this.drawerFamilySection = page.getByTestId("bulk-gen-flat-drawer-family-section");
    this.drawerCloseButton = page.getByTestId("bulk-gen-flat-drawer-close-btn");
  }

  wingFilterButton(wingName: string): Locator {
    return this.page.getByTestId(`bulk-gen-filter-wing-${wingName}`);
  }

  wingCard(wingName: string): Locator {
    return this.page.getByTestId(`bulk-gen-wing-card-${wingName}`);
  }

  floorRow(wingName: string, floorNumber: number): Locator {
    return this.page.getByTestId(`bulk-gen-wing-${wingName}-floor-${floorNumber}`);
  }

  flatButton(flatId: number): Locator {
    return this.page.getByTestId(`bulk-gen-flat-btn-${flatId}`);
  }

  memberCard(userId: number): Locator {
    return this.page.getByTestId(`bulk-gen-member-card-${userId}`);
  }

  copyPhoneButton(userId: number): Locator {
    return this.page.getByTestId(`bulk-gen-copy-phone-btn-${userId}`);
  }
}
