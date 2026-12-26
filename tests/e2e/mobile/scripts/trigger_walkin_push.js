// Maestro runScript helper: authenticates as Guard and submits a walk-in visitor
// for the E2E resident's flat to trigger a real Gate Push Notification & Ring Modal.
var rawApiBase = typeof E2E_API_BASE_URL !== "undefined" ? String(E2E_API_BASE_URL).trim() : "";
var apiBase = /^https?:\/\//i.test(rawApiBase) ? rawApiBase.replace(/\/+$/, "") : "http://127.0.0.1:5002";

var loginRes = http.post(apiBase + "/api/auth/guard/login-passcode", {
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    society_code: E2E_SOCIETY_CODE,
    passcode: E2E_GUARD_PASSCODE
  })
});

if (!loginRes.ok) {
  throw new Error("Guard login failed in trigger_walkin_push.js: " + loginRes.status + " " + loginRes.body);
}

var loginJson = json(loginRes.body);
var guardToken = loginJson.data.access_token;

var targetFlatId = E2E_FLAT_ID ? parseInt(E2E_FLAT_ID, 10) : 0;
if (!targetFlatId) {
  var flatsRes = http.get(apiBase + "/api/guard/flats", {
    headers: { Authorization: "Bearer " + guardToken }
  });
  var flatsJson = json(flatsRes.body);
  var flatsList = flatsJson.data || [];
  if (flatsList.length > 0) {
    targetFlatId = flatsList[0].flat_id;
  }
}

if (!targetFlatId) {
  throw new Error("No target flat_id available for walk-in push trigger.");
}

var walkinRes = http.post(apiBase + "/api/guard/walkin-entry", {
  headers: {
    "Content-Type": "application/json",
    Authorization: "Bearer " + guardToken
  },
  body: JSON.stringify({
    flat_id: targetFlatId,
    visitor_full_name: "Maestro Push Visitor",
    visitor_phone_number: "9876543219",
    visitor_category: "DELIVERY",
    company_brand_name: "Swiggy",
    vehicle_registration_number: "GJ01AB1234"
  })
});

if (!walkinRes.ok) {
  throw new Error("Walk-in entry failed in trigger_walkin_push.js: " + walkinRes.status + " " + walkinRes.body);
}
