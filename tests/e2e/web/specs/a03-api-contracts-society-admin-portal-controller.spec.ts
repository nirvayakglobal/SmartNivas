import { test, expect } from "../../../fixtures/baseFixtures";
import {
  authenticateGuardViaApi,
  authenticateMemberViaOtpApi,
  authenticateSocietyAdminViaApi,
  authenticateSuperAdminViaApi,
  resolveApiBaseUrl,
} from "../../shared/api-fixtures/apiClient";

type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

interface EndpointRouteSpec {
  routeName: string;
  method: HttpMethod;
  path: string;
}

const ALL_ADMIN_PORTAL_ROUTES: EndpointRouteSpec[] = [
  { routeName: "GET /api/admin/topology", method: "GET", path: "/api/admin/topology" },
  {
    routeName: "POST /api/admin/topology/bulk-generate",
    method: "POST",
    path: "/api/admin/topology/bulk-generate",
  },
  {
    routeName: "POST /api/admin/topology/flats",
    method: "POST",
    path: "/api/admin/topology/flats",
  },
  {
    routeName: "PATCH /api/admin/topology/flats/:id",
    method: "PATCH",
    path: "/api/admin/topology/flats/999999",
  },
  {
    routeName: "DELETE /api/admin/topology/flats/:id",
    method: "DELETE",
    path: "/api/admin/topology/flats/999999",
  },
  { routeName: "GET /api/admin/residents", method: "GET", path: "/api/admin/residents" },
  {
    routeName: "POST /api/admin/residents/import-csv",
    method: "POST",
    path: "/api/admin/residents/import-csv",
  },
  { routeName: "POST /api/admin/residents", method: "POST", path: "/api/admin/residents" },
  {
    routeName: "PATCH /api/admin/residents/:id",
    method: "PATCH",
    path: "/api/admin/residents/999999",
  },
  {
    routeName: "PATCH /api/admin/residents/:id/approval",
    method: "PATCH",
    path: "/api/admin/residents/999999/approval",
  },
  {
    routeName: "DELETE /api/admin/residents/:id",
    method: "DELETE",
    path: "/api/admin/residents/999999",
  },
  {
    routeName: "GET /api/admin/residents/:id/documents",
    method: "GET",
    path: "/api/admin/residents/999999/documents",
  },
  {
    routeName: "POST /api/admin/residents/:id/documents",
    method: "POST",
    path: "/api/admin/residents/999999/documents",
  },
  {
    routeName: "DELETE /api/admin/residents/documents/:id",
    method: "DELETE",
    path: "/api/admin/residents/documents/999999",
  },
  {
    routeName: "POST /api/admin/flats/:id/ownership-transfer",
    method: "POST",
    path: "/api/admin/flats/999999/ownership-transfer",
  },
  {
    routeName: "GET /api/admin/flats/:id/ownership-history",
    method: "GET",
    path: "/api/admin/flats/999999/ownership-history",
  },
  { routeName: "GET /api/admin/gates", method: "GET", path: "/api/admin/gates" },
  {
    routeName: "POST /api/admin/society-code/regenerate",
    method: "POST",
    path: "/api/admin/society-code/regenerate",
  },
  { routeName: "POST /api/admin/gates", method: "POST", path: "/api/admin/gates" },
  { routeName: "POST /api/admin/guards", method: "POST", path: "/api/admin/guards" },
  {
    routeName: "PATCH /api/admin/guards/:id/status",
    method: "PATCH",
    path: "/api/admin/guards/999999/status",
  },
  { routeName: "PUT /api/admin/guards/:id", method: "PUT", path: "/api/admin/guards/999999" },
  { routeName: "GET /api/admin/geofence", method: "GET", path: "/api/admin/geofence" },
  { routeName: "PUT /api/admin/geofence", method: "PUT", path: "/api/admin/geofence" },
  {
    routeName: "GET /api/admin/visitor-logs",
    method: "GET",
    path: "/api/admin/visitor-logs",
  },
  {
    routeName: "POST /api/admin/visitor-logs/:id/checkout",
    method: "POST",
    path: "/api/admin/visitor-logs/999999/checkout",
  },
  { routeName: "GET /api/admin/notices", method: "GET", path: "/api/admin/notices" },
  { routeName: "POST /api/admin/notices", method: "POST", path: "/api/admin/notices" },
  {
    routeName: "GET /api/admin/dashboard/metrics",
    method: "GET",
    path: "/api/admin/dashboard/metrics",
  },
  {
    routeName: "GET /api/admin/amenities/bookings",
    method: "GET",
    path: "/api/admin/amenities/bookings",
  },
  { routeName: "GET /api/admin/vehicles", method: "GET", path: "/api/admin/vehicles" },
  {
    routeName: "PATCH /api/admin/vehicles/:id/rfid-status",
    method: "PATCH",
    path: "/api/admin/vehicles/999999/rfid-status",
  },
];

interface AdminValidationCase {
  caseName: string;
  method: "POST" | "PUT" | "PATCH" | "DELETE" | "GET";
  endpointPath: string;
  payload?: Record<string, unknown> | null;
  sendRawInvalidJson?: boolean;
  expectedStatus: number;
  expectedErrorCode?: string;
  expectedMessageSubstring?: string;
}

const VALIDATION_CASES: AdminValidationCase[] = [
  // Topology Bulk Generate
  {
    caseName: "POST /topology/bulk-generate rejects invalid JSON body with 400",
    method: "POST",
    endpointPath: "/api/admin/topology/bulk-generate",
    payload: null,
    sendRawInvalidJson: true,
    expectedStatus: 400,
    expectedMessageSubstring: "Invalid JSON body",
  },
  {
    caseName: "POST /topology/bulk-generate rejects non-numeric floor range with 400",
    method: "POST",
    endpointPath: "/api/admin/topology/bulk-generate",
    payload: {
      wing_names: ["Z"],
      start_floor_number: "not-a-number",
      end_floor_number: 2,
      flats_per_floor_count: 2,
    },
    expectedStatus: 400,
    expectedMessageSubstring: "Invalid numeric value",
  },
  {
    caseName: "POST /topology/bulk-generate rejects empty wing_names list with 400",
    method: "POST",
    endpointPath: "/api/admin/topology/bulk-generate",
    payload: {
      wing_names: [],
      start_floor_number: 1,
      end_floor_number: 2,
      flats_per_floor_count: 2,
    },
    expectedStatus: 400,
    expectedMessageSubstring: "At least one wing name",
  },
  {
    caseName: "POST /topology/bulk-generate rejects start_floor > end_floor with 400",
    method: "POST",
    endpointPath: "/api/admin/topology/bulk-generate",
    payload: {
      wing_names: ["Z"],
      start_floor_number: 5,
      end_floor_number: 2,
      flats_per_floor_count: 2,
    },
    expectedStatus: 400,
    expectedMessageSubstring: "Invalid floor range",
  },
  {
    caseName: "POST /topology/bulk-generate rejects flats_per_floor_count <= 0 with 400",
    method: "POST",
    endpointPath: "/api/admin/topology/bulk-generate",
    payload: {
      wing_names: ["Z"],
      start_floor_number: 1,
      end_floor_number: 2,
      flats_per_floor_count: 0,
    },
    expectedStatus: 400,
    expectedMessageSubstring: "Invalid floor range or flats per floor count",
  },
  {
    caseName: "POST /topology/bulk-generate rejects topology_config with empty flats per floor (>50) with 400",
    method: "POST",
    endpointPath: "/api/admin/topology/bulk-generate",
    payload: {
      topology_config: {
        wings_config: [
          {
            wing_name: "Z",
            start_floor_number: 1,
            end_floor_number: 1,
            flats_per_floor_count: 51,
          },
        ],
      },
    },
    expectedStatus: 400,
    expectedErrorCode: "FLAT_LIMIT_OR_VALIDATION_ERROR",
    expectedMessageSubstring: "cannot exceed 50",
  },
  {
    caseName: "POST /topology/bulk-generate rejects empty wings_config in topology_config with 400",
    method: "POST",
    endpointPath: "/api/admin/topology/bulk-generate",
    payload: {
      topology_config: {
        wings_config: [{ wing_name: "   " }],
      },
    },
    expectedStatus: 400,
    expectedErrorCode: "FLAT_LIMIT_OR_VALIDATION_ERROR",
    expectedMessageSubstring: "At least one wing",
  },

  // Single Flat Create / Update / Delete
  {
    caseName: "POST /topology/flats rejects invalid JSON body with 400",
    method: "POST",
    endpointPath: "/api/admin/topology/flats",
    payload: null,
    sendRawInvalidJson: true,
    expectedStatus: 400,
    expectedMessageSubstring: "Invalid JSON body",
  },
  {
    caseName: "POST /topology/flats rejects non-numeric floor_number with 400",
    method: "POST",
    endpointPath: "/api/admin/topology/flats",
    payload: { wing_name: "A", floor_number: "abc", flat_number: "999" },
    expectedStatus: 400,
    expectedMessageSubstring: "Invalid numeric value",
  },
  {
    caseName: "POST /topology/flats rejects empty wing_name with 400",
    method: "POST",
    endpointPath: "/api/admin/topology/flats",
    payload: { wing_name: "   ", floor_number: 1, flat_number: "999" },
    expectedStatus: 400,
    expectedErrorCode: "FLAT_LIMIT_OR_VALIDATION_ERROR",
    expectedMessageSubstring: "cannot be empty",
  },
  {
    caseName: "POST /topology/flats rejects empty flat_number with 400",
    method: "POST",
    endpointPath: "/api/admin/topology/flats",
    payload: { wing_name: "A", floor_number: 1, flat_number: "   " },
    expectedStatus: 400,
    expectedErrorCode: "FLAT_LIMIT_OR_VALIDATION_ERROR",
    expectedMessageSubstring: "cannot be empty",
  },
  {
    caseName: "PATCH /topology/flats/:id rejects invalid JSON body with 400",
    method: "PATCH",
    endpointPath: "/api/admin/topology/flats/999999",
    payload: null,
    sendRawInvalidJson: true,
    expectedStatus: 400,
    expectedMessageSubstring: "Invalid JSON body",
  },
  {
    caseName: "PATCH /topology/flats/:id rejects non-numeric floor_number with 400",
    method: "PATCH",
    endpointPath: "/api/admin/topology/flats/999999",
    payload: { flat_number: "101", floor_number: "xyz" },
    expectedStatus: 400,
    expectedMessageSubstring: "Invalid numeric value",
  },
  {
    caseName: "PATCH /topology/flats/:id rejects empty flat_number with 400",
    method: "PATCH",
    endpointPath: "/api/admin/topology/flats/999999",
    payload: { flat_number: "  ", floor_number: 1 },
    expectedStatus: 400,
    expectedMessageSubstring: "cannot be empty",
  },
  {
    caseName: "PATCH /topology/flats/:id rejects unknown flat_id with 400",
    method: "PATCH",
    endpointPath: "/api/admin/topology/flats/99999999",
    payload: { flat_number: "909", floor_number: 9, occupancy_status: "VACANT" },
    expectedStatus: 400,
    expectedMessageSubstring: "Target flat not found",
  },
  {
    caseName: "DELETE /topology/flats/:id rejects unknown flat_id with 400",
    method: "DELETE",
    endpointPath: "/api/admin/topology/flats/99999999",
    expectedStatus: 400,
    expectedMessageSubstring: "Flat not found",
  },

  // Residents CSV Import, Create, Update, Approval, Delete
  {
    caseName: "POST /residents/import-csv rejects missing csv_content with 400",
    method: "POST",
    endpointPath: "/api/admin/residents/import-csv",
    payload: {},
    expectedStatus: 400,
    expectedMessageSubstring: "csv_content",
  },
  {
    caseName: "POST /residents/import-csv rejects missing required CSV columns with 400",
    method: "POST",
    endpointPath: "/api/admin/residents/import-csv",
    payload: {
      csv_content: "wing_name,flat_number,full_name,phone_number\nA,101,Test User,",
    },
    expectedStatus: 400,
    expectedErrorCode: "CSV_IMPORT_ERROR",
    expectedMessageSubstring: "Missing required fields",
  },
  {
    caseName: "POST /residents/import-csv rejects duplicate phone inside CSV with 400",
    method: "POST",
    endpointPath: "/api/admin/residents/import-csv",
    payload: {
      csv_content: [
        "wing_name,flat_number,full_name,phone_number,resident_type",
        "NONEXIST_W,999,User One,9888877771,OWNER",
        "NONEXIST_W,998,User Two,9888877771,OWNER",
      ].join("\n"),
    },
    expectedStatus: 400,
    expectedErrorCode: "CSV_IMPORT_ERROR",
    expectedMessageSubstring: "Duplicate phone number",
  },
  {
    caseName: "POST /residents/import-csv rejects unknown wing with 400",
    method: "POST",
    endpointPath: "/api/admin/residents/import-csv",
    payload: {
      csv_content: [
        "wing_name,flat_number,full_name,phone_number,resident_type",
        "NONEXISTENT_WING_E2E,999,User One,9888877772,OWNER",
      ].join("\n"),
    },
    expectedStatus: 400,
    expectedErrorCode: "CSV_IMPORT_ERROR",
    expectedMessageSubstring: "does not exist in this society",
  },
  {
    caseName: "POST /residents rejects invalid JSON body with 400",
    method: "POST",
    endpointPath: "/api/admin/residents",
    payload: null,
    sendRawInvalidJson: true,
    expectedStatus: 400,
    expectedMessageSubstring: "Invalid JSON body",
  },
  {
    caseName: "POST /residents rejects empty full_name with 400",
    method: "POST",
    endpointPath: "/api/admin/residents",
    payload: {
      wing_name: "A",
      flat_number: "101",
      full_name: "   ",
      phone_number: "9888877773",
    },
    expectedStatus: 400,
    expectedMessageSubstring: "Full name and phone number are required",
  },
  {
    caseName: "POST /residents rejects empty phone_number with 400",
    method: "POST",
    endpointPath: "/api/admin/residents",
    payload: {
      wing_name: "A",
      flat_number: "101",
      full_name: "Valid Name",
      phone_number: "  ",
    },
    expectedStatus: 400,
    expectedMessageSubstring: "Full name and phone number are required",
  },
  {
    caseName: "POST /residents rejects non-existent flat with 400",
    method: "POST",
    endpointPath: "/api/admin/residents",
    payload: {
      wing_name: "NO_SUCH_WING",
      flat_number: "9999",
      full_name: "Valid Name",
      phone_number: "9888877774",
    },
    expectedStatus: 400,
    expectedMessageSubstring: "does not exist",
  },
  {
    caseName: "PATCH /residents/:id rejects invalid JSON body with 400",
    method: "PATCH",
    endpointPath: "/api/admin/residents/99999999",
    payload: null,
    sendRawInvalidJson: true,
    expectedStatus: 400,
    expectedMessageSubstring: "Invalid JSON body",
  },
  {
    caseName: "PATCH /residents/:id rejects empty full_name with 400",
    method: "PATCH",
    endpointPath: "/api/admin/residents/99999999",
    payload: {
      full_name: "  ",
      phone_number: "9888877775",
      wing_name: "A",
      flat_number: "101",
    },
    expectedStatus: 400,
    expectedErrorCode: "UPDATE_RESIDENT_ERROR",
    expectedMessageSubstring: "cannot be empty",
  },
  {
    caseName: "PATCH /residents/:id rejects unknown resident_user_id with 400",
    method: "PATCH",
    endpointPath: "/api/admin/residents/99999999",
    payload: {
      full_name: "Updated Name",
      phone_number: "9888877775",
      wing_name: "A",
      flat_number: "101",
    },
    expectedStatus: 400,
    expectedErrorCode: "UPDATE_RESIDENT_ERROR",
    expectedMessageSubstring: "Target resident not found",
  },
  {
    caseName: "PATCH /residents/:id/approval rejects missing approval_status with 400",
    method: "PATCH",
    endpointPath: "/api/admin/residents/99999999/approval",
    payload: {},
    expectedStatus: 400,
    expectedMessageSubstring: "approval_status",
  },
  {
    caseName: "PATCH /residents/:id/approval rejects invalid approval_status enum with 400",
    method: "PATCH",
    endpointPath: "/api/admin/residents/99999999/approval",
    payload: { approval_status: "INVALID_ENUM" },
    expectedStatus: 400,
    expectedErrorCode: "APPROVAL_STATUS_ERROR",
    expectedMessageSubstring: "PENDING, APPROVED, or REJECTED",
  },
  {
    caseName: "PATCH /residents/:id/approval rejects unknown resident_user_id with 400",
    method: "PATCH",
    endpointPath: "/api/admin/residents/99999999/approval",
    payload: { approval_status: "APPROVED" },
    expectedStatus: 400,
    expectedErrorCode: "APPROVAL_STATUS_ERROR",
    expectedMessageSubstring: "Target resident not found",
  },
  {
    caseName: "DELETE /residents/:id rejects unknown resident_user_id with 400",
    method: "DELETE",
    endpointPath: "/api/admin/residents/99999999",
    expectedStatus: 400,
    expectedErrorCode: "DELETE_RESIDENT_ERROR",
    expectedMessageSubstring: "Target resident not found",
  },

  // Resident Documents
  {
    caseName: "GET /residents/:id/documents returns 404 for unknown resident_user_id",
    method: "GET",
    endpointPath: "/api/admin/residents/99999999/documents",
    expectedStatus: 404,
    expectedMessageSubstring: "Target resident not found",
  },
  {
    caseName: "POST /residents/:id/documents rejects invalid JSON body with 400",
    method: "POST",
    endpointPath: "/api/admin/residents/99999999/documents",
    payload: null,
    sendRawInvalidJson: true,
    expectedStatus: 400,
    expectedMessageSubstring: "Invalid JSON body",
  },
  {
    caseName: "POST /residents/:id/documents rejects missing file_path_or_url with 400",
    method: "POST",
    endpointPath: "/api/admin/residents/99999999/documents",
    payload: { document_type: "AADHAAR_CARD", file_name: "id.pdf" },
    expectedStatus: 400,
    expectedMessageSubstring: "file_path_or_url",
  },
  {
    caseName: "POST /residents/:id/documents rejects invalid document_type with 400",
    method: "POST",
    endpointPath: "/api/admin/residents/99999999/documents",
    payload: {
      document_type: "UNKNOWN_DOC_TYPE",
      file_name: "id.pdf",
      file_path_or_url: "https://example.com/id.pdf",
    },
    expectedStatus: 400,
    expectedMessageSubstring: "Invalid document type",
  },

  // Ownership Transfer
  {
    caseName: "POST /flats/:id/ownership-transfer rejects invalid JSON body with 400",
    method: "POST",
    endpointPath: "/api/admin/flats/99999999/ownership-transfer",
    payload: null,
    sendRawInvalidJson: true,
    expectedStatus: 400,
    expectedMessageSubstring: "Invalid JSON body",
  },
  {
    caseName: "POST /flats/:id/ownership-transfer rejects missing required fields with 400",
    method: "POST",
    endpointPath: "/api/admin/flats/99999999/ownership-transfer",
    payload: { new_owner_name: "New Owner" },
    expectedStatus: 400,
    expectedMessageSubstring: "required",
  },
  {
    caseName: "POST /flats/:id/ownership-transfer rejects unknown flat_id with 400",
    method: "POST",
    endpointPath: "/api/admin/flats/99999999/ownership-transfer",
    payload: {
      new_owner_name: "New Owner",
      new_owner_phone: "9888877776",
      transfer_sale_date: "2026-01-15",
    },
    expectedStatus: 400,
    expectedMessageSubstring: "not found",
  },

  // Gates & Guards
  {
    caseName: "POST /gates rejects missing gate_name with 400",
    method: "POST",
    endpointPath: "/api/admin/gates",
    payload: {},
    expectedStatus: 400,
    expectedMessageSubstring: "gate_name",
  },
  {
    caseName: "POST /guards rejects invalid JSON body with 400",
    method: "POST",
    endpointPath: "/api/admin/guards",
    payload: null,
    sendRawInvalidJson: true,
    expectedStatus: 400,
    expectedMessageSubstring: "Invalid JSON body",
  },
  {
    caseName: "POST /guards rejects missing required fields with 400",
    method: "POST",
    endpointPath: "/api/admin/guards",
    payload: { full_name: "Guard One" },
    expectedStatus: 400,
    expectedMessageSubstring: "required",
  },
  {
    caseName: "POST /guards rejects 3-digit PIN (min - 1) with 400",
    method: "POST",
    endpointPath: "/api/admin/guards",
    payload: { full_name: "Guard One", phone_number: "9888877777", pin: "123" },
    expectedStatus: 400,
    expectedMessageSubstring: "4-digit numeric PIN",
  },
  {
    caseName: "POST /guards rejects 5-digit PIN (max + 1) with 400",
    method: "POST",
    endpointPath: "/api/admin/guards",
    payload: { full_name: "Guard One", phone_number: "9888877777", pin: "12345" },
    expectedStatus: 400,
    expectedMessageSubstring: "4-digit numeric PIN",
  },
  {
    caseName: "POST /guards rejects non-numeric PIN with 400",
    method: "POST",
    endpointPath: "/api/admin/guards",
    payload: { full_name: "Guard One", phone_number: "9888877777", pin: "abcd" },
    expectedStatus: 400,
    expectedMessageSubstring: "4-digit numeric PIN",
  },
  {
    caseName: "PATCH /guards/:id/status rejects missing is_active with 400",
    method: "PATCH",
    endpointPath: "/api/admin/guards/99999999/status",
    payload: {},
    expectedStatus: 400,
    expectedMessageSubstring: "is_active",
  },
  {
    caseName: "PUT /guards/:id rejects invalid JSON body with 400",
    method: "PUT",
    endpointPath: "/api/admin/guards/99999999",
    payload: null,
    sendRawInvalidJson: true,
    expectedStatus: 400,
    expectedMessageSubstring: "Invalid JSON body",
  },
  {
    caseName: "PUT /guards/:id rejects missing full_name or phone_number with 400",
    method: "PUT",
    endpointPath: "/api/admin/guards/99999999",
    payload: { full_name: "  ", phone_number: "9888877778" },
    expectedStatus: 400,
    expectedMessageSubstring: "required",
  },
  {
    caseName: "PUT /guards/:id rejects invalid 3-digit PIN with 400",
    method: "PUT",
    endpointPath: "/api/admin/guards/99999999",
    payload: { full_name: "Guard One", phone_number: "9888877778", pin: "123" },
    expectedStatus: 400,
    expectedMessageSubstring: "4-digit numeric PIN",
  },

  // Geofence
  {
    caseName: "PUT /geofence rejects invalid JSON body with 400",
    method: "PUT",
    endpointPath: "/api/admin/geofence",
    payload: null,
    sendRawInvalidJson: true,
    expectedStatus: 400,
    expectedMessageSubstring: "Invalid JSON body",
  },
  {
    caseName: "PUT /geofence rejects non-numeric coordinates with 400",
    method: "PUT",
    endpointPath: "/api/admin/geofence",
    payload: {
      geofence_center_latitude: "invalid-lat",
      geofence_center_longitude: "72.8",
      geofence_radius_meters: 100,
    },
    expectedStatus: 400,
    expectedMessageSubstring: "Invalid numeric",
  },
  {
    caseName: "PUT /geofence rejects radius below min (19m) with 400",
    method: "PUT",
    endpointPath: "/api/admin/geofence",
    payload: {
      geofence_center_latitude: 19.076,
      geofence_center_longitude: 72.877,
      geofence_radius_meters: 19,
      geofence_tracking_enabled: false,
    },
    expectedStatus: 400,
    expectedMessageSubstring: "between 20 and 5000",
  },
  {
    caseName: "PUT /geofence rejects radius above max (5001m) with 400",
    method: "PUT",
    endpointPath: "/api/admin/geofence",
    payload: {
      geofence_center_latitude: 19.076,
      geofence_center_longitude: 72.877,
      geofence_radius_meters: 5001,
      geofence_tracking_enabled: false,
    },
    expectedStatus: 400,
    expectedMessageSubstring: "between 20 and 5000",
  },
  {
    caseName: "PUT /geofence rejects tracking_enabled=true without coordinates with 400",
    method: "PUT",
    endpointPath: "/api/admin/geofence",
    payload: {
      geofence_center_latitude: null,
      geofence_center_longitude: null,
      geofence_radius_meters: 100,
      geofence_tracking_enabled: true,
    },
    expectedStatus: 400,
    expectedMessageSubstring: "latitude and longitude are required",
  },
  {
    caseName: "PUT /geofence rejects latitude out of range (-90.1) with 400",
    method: "PUT",
    endpointPath: "/api/admin/geofence",
    payload: {
      geofence_center_latitude: -90.1,
      geofence_center_longitude: 72.877,
      geofence_radius_meters: 100,
      geofence_tracking_enabled: true,
    },
    expectedStatus: 400,
    expectedMessageSubstring: "between -90 and 90",
  },
  {
    caseName: "PUT /geofence rejects longitude out of range (180.1) with 400",
    method: "PUT",
    endpointPath: "/api/admin/geofence",
    payload: {
      geofence_center_latitude: 19.076,
      geofence_center_longitude: 180.1,
      geofence_radius_meters: 100,
      geofence_tracking_enabled: true,
    },
    expectedStatus: 400,
    expectedMessageSubstring: "between -180 and 180",
  },

  // Notices
  {
    caseName: "POST /notices rejects invalid JSON body with 400",
    method: "POST",
    endpointPath: "/api/admin/notices",
    payload: null,
    sendRawInvalidJson: true,
    expectedStatus: 400,
    expectedMessageSubstring: "Invalid JSON body",
  },
  {
    caseName: "POST /notices rejects missing notice_title or notice_body_content with 400",
    method: "POST",
    endpointPath: "/api/admin/notices",
    payload: { notice_title: "Only Title" },
    expectedStatus: 400,
    expectedMessageSubstring: "required",
  },
  {
    caseName: "POST /notices rejects whitespace-only notice_title with 400",
    method: "POST",
    endpointPath: "/api/admin/notices",
    payload: { notice_title: "   ", notice_body_content: "Valid content" },
    expectedStatus: 400,
    expectedMessageSubstring: "cannot be blank",
  },
  {
    caseName: "POST /notices rejects non-list attachments with 400",
    method: "POST",
    endpointPath: "/api/admin/notices",
    payload: {
      notice_title: "Notice Title",
      notice_body_content: "Notice Body",
      attachments: "not-a-list",
    },
    expectedStatus: 400,
    expectedMessageSubstring: "must be a list",
  },
  {
    caseName: "POST /notices rejects unsupported attachment extension (.exe) with 400",
    method: "POST",
    endpointPath: "/api/admin/notices",
    payload: {
      notice_title: "Notice Title",
      notice_body_content: "Notice Body",
      attachments: [
        {
          file_name: "malware.exe",
          file_path_or_url: "https://example.com/malware.exe",
          file_mime_type: "application/octet-stream",
        },
      ],
    },
    expectedStatus: 400,
    expectedMessageSubstring: "Unsupported attachment",
  },

  // Vehicles RFID
  {
    caseName: "PATCH /vehicles/:id/rfid-status rejects invalid rfid_status with 400",
    method: "PATCH",
    endpointPath: "/api/admin/vehicles/99999999/rfid-status",
    payload: { rfid_status: "INVALID_RFID_STATUS" },
    expectedStatus: 400,
    expectedMessageSubstring: "Invalid RFID status",
  },
  {
    caseName: "PATCH /vehicles/:id/rfid-status rejects unknown vehicle_id with 400",
    method: "PATCH",
    endpointPath: "/api/admin/vehicles/99999999/rfid-status",
    payload: { rfid_status: "VERIFIED" },
    expectedStatus: 400,
    expectedMessageSubstring: "Vehicle not found",
  },
];

test.describe("A-03: Society Admin Portal Controller API Contracts", () => {
  test.describe("Authentication & Privacy-Wall RBAC Guards", () => {
    for (const routeSpec of ALL_ADMIN_PORTAL_ROUTES) {
      test(`${routeSpec.routeName} rejects unauthenticated request with 401 MISSING_AUTH_TOKEN`, async ({
        request,
      }) => {
        const apiBaseUrl = resolveApiBaseUrl();
        const response = await request.fetch(`${apiBaseUrl}${routeSpec.path}`, {
          method: routeSpec.method,
        });
        expect(response.status()).toBe(401);
        const body = await response.json();
        expect(body.success).toBe(false);
        expect(body.error_code).toBe("MISSING_AUTH_TOKEN");
      });
    }

    test("rejects malformed/invalid JWT token with 401 INVALID_OR_EXPIRED_TOKEN", async ({
      request,
    }) => {
      const apiBaseUrl = resolveApiBaseUrl();
      const response = await request.get(`${apiBaseUrl}/api/admin/topology`, {
        headers: { Authorization: "Bearer malformed.jwt.token" },
      });
      expect(response.status()).toBe(401);
      const body = await response.json();
      expect(body.success).toBe(false);
      expect(body.error_code).toBe("INVALID_OR_EXPIRED_TOKEN");
    });

    test("enforces strict privacy wall (403 PRIVACY_WALL_RESTRICTION) for SUPER_ADMIN across admin endpoints", async ({
      request,
    }) => {
      const apiBaseUrl = resolveApiBaseUrl();
      const superAdminSession = await authenticateSuperAdminViaApi(request);
      const sampleRoutes: EndpointRouteSpec[] = [
        { routeName: "GET /topology", method: "GET", path: "/api/admin/topology" },
        { routeName: "GET /residents", method: "GET", path: "/api/admin/residents" },
        { routeName: "GET /gates", method: "GET", path: "/api/admin/gates" },
        { routeName: "GET /visitor-logs", method: "GET", path: "/api/admin/visitor-logs" },
        { routeName: "GET /notices", method: "GET", path: "/api/admin/notices" },
        {
          routeName: "GET /dashboard/metrics",
          method: "GET",
          path: "/api/admin/dashboard/metrics",
        },
        { routeName: "GET /vehicles", method: "GET", path: "/api/admin/vehicles" },
      ];

      for (const routeSpec of sampleRoutes) {
        const response = await request.fetch(`${apiBaseUrl}${routeSpec.path}`, {
          method: routeSpec.method,
          headers: { Authorization: `Bearer ${superAdminSession.accessToken}` },
        });
        expect(response.status(), `${routeSpec.routeName} must block SUPER_ADMIN`).toBe(403);
        const body = await response.json();
        expect(body.success).toBe(false);
        expect(body.error_code).toBe("PRIVACY_WALL_RESTRICTION");
      }
    });

    test("enforces role restriction (403 UNAUTHORIZED_ROLE_ACCESS) for SECURITY_GUARD", async ({
      request,
    }) => {
      const apiBaseUrl = resolveApiBaseUrl();
      const guardSession = await authenticateGuardViaApi(request);
      const guardForbiddenPaths = [
        "/api/admin/topology",
        "/api/admin/residents",
        "/api/admin/gates",
        "/api/admin/geofence",
        "/api/admin/visitor-logs",
        "/api/admin/notices",
        "/api/admin/dashboard/metrics",
        "/api/admin/amenities/bookings",
        "/api/admin/vehicles",
      ];

      for (const endpointPath of guardForbiddenPaths) {
        const response = await request.get(`${apiBaseUrl}${endpointPath}`, {
          headers: { Authorization: `Bearer ${guardSession.accessToken}` },
        });
        expect(response.status(), `${endpointPath} must block SECURITY_GUARD`).toBe(403);
        const body = await response.json();
        expect(body.success).toBe(false);
        expect(body.error_code).toBe("UNAUTHORIZED_ROLE_ACCESS");
      }
    });

    test("enforces committee RBAC check for RESIDENT accounts", async ({ request }) => {
      const apiBaseUrl = resolveApiBaseUrl();
      const memberSession = await authenticateMemberViaOtpApi(request);
      const response = await request.get(`${apiBaseUrl}/api/admin/gates`, {
        headers: { Authorization: `Bearer ${memberSession.accessToken}` },
      });
      // Non-committee residents receive 403 UNAUTHORIZED_ROLE_ACCESS; committee residents with 'gates' permission receive 200
      expect([200, 403]).toContain(response.status());
      const body = await response.json();
      if (response.status() === 403) {
        expect(body.success).toBe(false);
        expect(body.error_code).toBe("UNAUTHORIZED_ROLE_ACCESS");
      } else {
        expect(body.success).toBe(true);
      }
    });
  });

  test.describe("Parameterized Field & Payload Validation Matrix", () => {
    for (const testCase of VALIDATION_CASES) {
      test(testCase.caseName, async ({ request }) => {
        const apiBaseUrl = resolveApiBaseUrl();
        const adminSession = await authenticateSocietyAdminViaApi(request);
        const targetUrl = `${apiBaseUrl}${testCase.endpointPath}`;

        const response = testCase.sendRawInvalidJson
          ? await request.fetch(targetUrl, {
              method: testCase.method,
              headers: {
                Authorization: `Bearer ${adminSession.accessToken}`,
                "Content-Type": "application/json",
              },
              data: "{invalid-json",
            })
          : await request.fetch(targetUrl, {
              method: testCase.method,
              headers: {
                Authorization: `Bearer ${adminSession.accessToken}`,
              },
              data: testCase.payload ?? undefined,
            });

        expect(response.status()).toBe(testCase.expectedStatus);
        const body = await response.json();
        expect(body.success).toBe(false);
        if (testCase.expectedErrorCode) {
          expect(body.error_code).toBe(testCase.expectedErrorCode);
        }
        if (testCase.expectedMessageSubstring) {
          expect(String(body.message || "")).toContain(testCase.expectedMessageSubstring);
        }
      });
    }
  });

  test.describe("Read Endpoints & Contract Shapes", () => {
    test("GET /api/admin/topology returns wings, flats, and flat quota metadata", async ({
      request,
    }) => {
      const apiBaseUrl = resolveApiBaseUrl();
      const adminSession = await authenticateSocietyAdminViaApi(request);
      const response = await request.get(`${apiBaseUrl}/api/admin/topology`, {
        headers: { Authorization: `Bearer ${adminSession.accessToken}` },
      });
      expect(response.status()).toBe(200);
      const body = await response.json();
      expect(body.success).toBe(true);
      expect(Array.isArray(body.data.wings)).toBe(true);
      expect(Array.isArray(body.data.flats)).toBe(true);
      expect(typeof body.data.max_flats_allowed).toBe("number");
      expect(typeof body.data.billable_flats_count).toBe("number");
    });

    test("GET /api/admin/residents returns resident list with attached documents array", async ({
      request,
    }) => {
      const apiBaseUrl = resolveApiBaseUrl();
      const adminSession = await authenticateSocietyAdminViaApi(request);
      const response = await request.get(`${apiBaseUrl}/api/admin/residents`, {
        headers: { Authorization: `Bearer ${adminSession.accessToken}` },
      });
      expect(response.status()).toBe(200);
      const body = await response.json();
      expect(body.success).toBe(true);
      expect(Array.isArray(body.data)).toBe(true);
    });

    test("GET /api/admin/gates returns society_unique_code, gates, and guards", async ({
      request,
    }) => {
      const apiBaseUrl = resolveApiBaseUrl();
      const adminSession = await authenticateSocietyAdminViaApi(request);
      const response = await request.get(`${apiBaseUrl}/api/admin/gates`, {
        headers: { Authorization: `Bearer ${adminSession.accessToken}` },
      });
      expect(response.status()).toBe(200);
      const body = await response.json();
      expect(body.success).toBe(true);
      expect(Array.isArray(body.data.gates)).toBe(true);
      expect(Array.isArray(body.data.guards)).toBe(true);
      expect(typeof body.data.max_gates_allowed).toBe("number");
    });

    test("GET /api/admin/visitor-logs, /notices, /dashboard/metrics, /amenities/bookings, /vehicles return 200", async ({
      request,
    }) => {
      const apiBaseUrl = resolveApiBaseUrl();
      const adminSession = await authenticateSocietyAdminViaApi(request);
      const headers = { Authorization: `Bearer ${adminSession.accessToken}` };

      const [visitorLogsResp, noticesResp, metricsResp, bookingsResp, vehiclesResp] =
        await Promise.all([
          request.get(`${apiBaseUrl}/api/admin/visitor-logs`, { headers }),
          request.get(`${apiBaseUrl}/api/admin/notices`, { headers }),
          request.get(`${apiBaseUrl}/api/admin/dashboard/metrics`, { headers }),
          request.get(`${apiBaseUrl}/api/admin/amenities/bookings`, { headers }),
          request.get(`${apiBaseUrl}/api/admin/vehicles`, { headers }),
        ]);

      expect(visitorLogsResp.status()).toBe(200);
      expect(noticesResp.status()).toBe(200);
      expect(metricsResp.status()).toBe(200);
      expect(bookingsResp.status()).toBe(200);
      expect(vehiclesResp.status()).toBe(200);

      expect(Array.isArray((await visitorLogsResp.json()).data)).toBe(true);
      expect(Array.isArray((await noticesResp.json()).data)).toBe(true);
      expect(typeof (await metricsResp.json()).data).toBe("object");
      expect(Array.isArray((await bookingsResp.json()).data)).toBe(true);
      expect(Array.isArray((await vehiclesResp.json()).data)).toBe(true);
    });
  });

  test.describe("CRUD Lifecycle, Persistence & State Transitions", () => {
    test("Flat Create -> Update -> Ownership History -> Delete lifecycle", async ({
      request,
    }) => {
      const apiBaseUrl = resolveApiBaseUrl();
      const adminSession = await authenticateSocietyAdminViaApi(request);
      const headers = { Authorization: `Bearer ${adminSession.accessToken}` };

      const topologyResp = await request.get(`${apiBaseUrl}/api/admin/topology`, { headers });
      expect(topologyResp.status()).toBe(200);
      const topologyBody = await topologyResp.json();
      const currentFlatsCount = (topologyBody.data.flats as unknown[]).length;
      const maxFlatsAllowed = Number(topologyBody.data.max_flats_allowed || 0);

      if (maxFlatsAllowed > 0 && currentFlatsCount < maxFlatsAllowed) {
        const uniqueFlatNumber = `E2E-${String(Date.now()).slice(-5)}`;
        const createFlatResp = await request.post(`${apiBaseUrl}/api/admin/topology/flats`, {
          headers,
          data: {
            wing_name: "A",
            floor_number: 9,
            flat_number: uniqueFlatNumber,
            occupancy_status: "VACANT",
          },
        });
        expect(createFlatResp.status()).toBe(201);
        const createFlatBody = await createFlatResp.json();
        const createdFlatId = createFlatBody.data.flat_id as number;
        expect(typeof createdFlatId).toBe("number");

        try {
          const updateFlatResp = await request.patch(
            `${apiBaseUrl}/api/admin/topology/flats/${createdFlatId}`,
            {
              headers,
              data: {
                flat_number: `${uniqueFlatNumber}-U`,
                floor_number: 10,
                occupancy_status: "OWNER_OCCUPIED",
              },
            }
          );
          expect(updateFlatResp.status()).toBe(200);

          const historyResp = await request.get(
            `${apiBaseUrl}/api/admin/flats/${createdFlatId}/ownership-history`,
            { headers }
          );
          expect(historyResp.status()).toBe(200);
          const historyBody = await historyResp.json();
          expect(Array.isArray(historyBody.data)).toBe(true);
        } finally {
          const deleteFlatResp = await request.delete(
            `${apiBaseUrl}/api/admin/topology/flats/${createdFlatId}`,
            { headers }
          );
          expect(deleteFlatResp.status()).toBe(200);
        }
      } else {
        // When at quota, verify flat creation is blocked by quota guard
        const quotaBlockedResp = await request.post(`${apiBaseUrl}/api/admin/topology/flats`, {
          headers,
          data: {
            wing_name: "A",
            floor_number: 9,
            flat_number: `QUOTA-${String(Date.now()).slice(-4)}`,
            occupancy_status: "VACANT",
          },
        });
        expect(quotaBlockedResp.status()).toBe(400);
        const quotaBody = await quotaBlockedResp.json();
        expect(quotaBody.error_code).toBe("FLAT_LIMIT_OR_VALIDATION_ERROR");
      }
    });

    test("Resident Create -> Approval Toggle -> Document Upload/Delete -> Update -> Delete lifecycle", async ({
      request,
    }) => {
      const apiBaseUrl = resolveApiBaseUrl();
      const adminSession = await authenticateSocietyAdminViaApi(request);
      const headers = { Authorization: `Bearer ${adminSession.accessToken}` };

      const topologyResp = await request.get(`${apiBaseUrl}/api/admin/topology`, { headers });
      expect(topologyResp.status()).toBe(200);
      const topologyBody = await topologyResp.json();
      const flats = topologyBody.data.flats as Array<{
        wing_name: string;
        flat_number: string;
      }>;
      expect(flats.length).toBeGreaterThan(0);

      const targetFlat = flats[0];
      const uniquePhone = `97${String(Date.now()).slice(-8)}`;
      const createResidentResp = await request.post(`${apiBaseUrl}/api/admin/residents`, {
        headers,
        data: {
          wing_name: targetFlat.wing_name,
          flat_number: targetFlat.flat_number,
          full_name: "E2E Contract Resident",
          phone_number: uniquePhone,
          resident_type: "OWNER",
          approval_status: "PENDING",
        },
      });
      expect(createResidentResp.status()).toBe(201);
      const createBody = await createResidentResp.json();
      const createdUserId = createBody.data.user_id as number;
      expect(typeof createdUserId).toBe("number");

      try {
        // Toggle approval status to APPROVED
        const approveResp = await request.patch(
          `${apiBaseUrl}/api/admin/residents/${createdUserId}/approval`,
          {
            headers,
            data: { approval_status: "APPROVED" },
          }
        );
        expect(approveResp.status()).toBe(200);

        // Attach a resident verification document
        const uploadDocResp = await request.post(
          `${apiBaseUrl}/api/admin/residents/${createdUserId}/documents`,
          {
            headers,
            data: {
              document_type: "AADHAAR_CARD",
              document_title: "E2E Aadhaar",
              file_name: "aadhaar_e2e.pdf",
              file_path_or_url: "https://example.com/aadhaar_e2e.pdf",
              file_size_bytes: 1024,
            },
          }
        );
        expect(uploadDocResp.status()).toBe(201);
        const docId = (await uploadDocResp.json()).data.document_id as number;

        // List documents
        const listDocsResp = await request.get(
          `${apiBaseUrl}/api/admin/residents/${createdUserId}/documents`,
          { headers }
        );
        expect(listDocsResp.status()).toBe(200);
        const docsList = (await listDocsResp.json()).data as Array<{ document_id: number }>;
        expect(docsList.some((doc) => doc.document_id === docId)).toBe(true);

        // Delete document
        const deleteDocResp = await request.delete(
          `${apiBaseUrl}/api/admin/residents/documents/${docId}`,
          { headers }
        );
        expect(deleteDocResp.status()).toBe(200);

        // Update resident details
        const updateResidentResp = await request.patch(
          `${apiBaseUrl}/api/admin/residents/${createdUserId}`,
          {
            headers,
            data: {
              full_name: "E2E Contract Resident Updated",
              phone_number: uniquePhone,
              wing_name: targetFlat.wing_name,
              flat_number: targetFlat.flat_number,
              resident_type: "TENANT",
              approval_status: "APPROVED",
            },
          }
        );
        expect(updateResidentResp.status()).toBe(200);
      } finally {
        const deleteResidentResp = await request.delete(
          `${apiBaseUrl}/api/admin/residents/${createdUserId}`,
          { headers }
        );
        expect(deleteResidentResp.status()).toBe(200);
      }
    });

    test("Guard Create -> Update -> Toggle Status lifecycle", async ({ request }) => {
      const apiBaseUrl = resolveApiBaseUrl();
      const adminSession = await authenticateSocietyAdminViaApi(request);
      const headers = { Authorization: `Bearer ${adminSession.accessToken}` };

      const uniquePhone = `96${String(Date.now()).slice(-8)}`;
      const uniquePin = String(1000 + (Date.now() % 8999));

      const createGuardResp = await request.post(`${apiBaseUrl}/api/admin/guards`, {
        headers,
        data: {
          full_name: "E2E Contract Guard",
          phone_number: uniquePhone,
          pin: uniquePin,
        },
      });
      expect(createGuardResp.status()).toBe(201);
      const guardUserId = (await createGuardResp.json()).data.user_id as number;
      expect(typeof guardUserId).toBe("number");

      try {
        // Duplicate phone must be rejected
        const duplicatePhoneResp = await request.post(`${apiBaseUrl}/api/admin/guards`, {
          headers,
          data: {
            full_name: "Duplicate Guard",
            phone_number: uniquePhone,
            pin: "9988",
          },
        });
        expect(duplicatePhoneResp.status()).toBe(400);

        // Update guard details
        const updateGuardResp = await request.put(`${apiBaseUrl}/api/admin/guards/${guardUserId}`, {
          headers,
          data: {
            full_name: "E2E Contract Guard Updated",
            phone_number: uniquePhone,
          },
        });
        expect(updateGuardResp.status()).toBe(200);
      } finally {
        // Deactivate guard so it does not pollute active guard PIN pool
        const deactivateResp = await request.patch(
          `${apiBaseUrl}/api/admin/guards/${guardUserId}/status`,
          {
            headers,
            data: { is_active: false },
          }
        );
        expect(deactivateResp.status()).toBe(200);
      }
    });

    test("Geofence GET -> PUT -> Restore original configuration", async ({ request }) => {
      const apiBaseUrl = resolveApiBaseUrl();
      const adminSession = await authenticateSocietyAdminViaApi(request);
      const headers = { Authorization: `Bearer ${adminSession.accessToken}` };

      const getResp = await request.get(`${apiBaseUrl}/api/admin/geofence`, { headers });
      expect(getResp.status()).toBe(200);
      const originalConfig = (await getResp.json()).data;

      try {
        const updateResp = await request.put(`${apiBaseUrl}/api/admin/geofence`, {
          headers,
          data: {
            geofence_center_latitude: 19.076,
            geofence_center_longitude: 72.8777,
            geofence_radius_meters: 250,
            geofence_tracking_enabled: true,
          },
        });
        expect(updateResp.status()).toBe(200);
        const updateBody = await updateResp.json();
        expect(updateBody.success).toBe(true);
      } finally {
        await request.put(`${apiBaseUrl}/api/admin/geofence`, {
          headers,
          data: {
            geofence_center_latitude: originalConfig.geofence_center_latitude ?? null,
            geofence_center_longitude: originalConfig.geofence_center_longitude ?? null,
            geofence_radius_meters: originalConfig.geofence_radius_meters ?? 100,
            geofence_tracking_enabled: Boolean(originalConfig.geofence_tracking_enabled),
          },
        });
      }
    });

    test("POST /api/admin/notices publishes notice and persists in GET /api/admin/notices", async ({
      request,
    }) => {
      const apiBaseUrl = resolveApiBaseUrl();
      const adminSession = await authenticateSocietyAdminViaApi(request);
      const headers = { Authorization: `Bearer ${adminSession.accessToken}` };

      const noticeTitle = `E2E Contract Notice ${Date.now()}`;
      const publishResp = await request.post(`${apiBaseUrl}/api/admin/notices`, {
        headers,
        data: {
          notice_title: noticeTitle,
          notice_body_content: "Automated contract verification notice body.",
          attachments: [
            {
              file_name: "circular.pdf",
              file_path_or_url: "https://example.com/circular.pdf",
              file_mime_type: "application/pdf",
              file_size_bytes: 2048,
            },
          ],
        },
      });
      expect(publishResp.status()).toBe(201);
      const publishBody = await publishResp.json();
      expect(typeof publishBody.data.notice_id).toBe("number");

      const listResp = await request.get(`${apiBaseUrl}/api/admin/notices`, { headers });
      expect(listResp.status()).toBe(200);
      const notices = (await listResp.json()).data as Array<{ notice_title: string }>;
      expect(notices.some((notice) => notice.notice_title === noticeTitle)).toBe(true);
    });
  });
});
