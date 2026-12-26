// Maestro runScript helper: verifies /api/mobile/app-version force_update_required policy for Android
var rawApiBase = typeof E2E_API_BASE_URL !== "undefined" ? String(E2E_API_BASE_URL).trim() : "";
var apiBase = /^https?:\/\//i.test(rawApiBase) ? rawApiBase.replace(/\/+$/, "") : "http://127.0.0.1:5002";

var outdatedRes = http.get(apiBase + "/api/mobile/app-version?platform=android&current_version=0.1.0");
if (!outdatedRes.ok) {
  throw new Error("app-version outdated check failed: " + outdatedRes.status);
}
var outdatedJson = json(outdatedRes.body);
if (!outdatedJson.data || outdatedJson.data.force_update_required !== true) {
  throw new Error("Expected force_update_required=true for 0.1.0, got: " + outdatedRes.body);
}

var currentRes = http.get(apiBase + "/api/mobile/app-version?platform=android&current_version=1.0.0");
if (!currentRes.ok) {
  throw new Error("app-version current check failed: " + currentRes.status);
}
var currentJson = json(currentRes.body);
if (!currentJson.data || currentJson.data.force_update_required !== false) {
  throw new Error("Expected force_update_required=false for 1.0.0, got: " + currentRes.body);
}
