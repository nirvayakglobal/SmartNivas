// Maestro runScript helper: creates a Member pre-approval via API and exposes output.passcode
var rawApiBase = typeof E2E_API_BASE_URL !== "undefined" ? String(E2E_API_BASE_URL).trim() : "";
var apiBase = /^https?:\/\//i.test(rawApiBase) ? rawApiBase.replace(/\/+$/, "") : "http://127.0.0.1:5002";

var loginRes = http.post(apiBase + "/api/auth/login", {
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    phone_number: E2E_RESIDENT_PHONE,
    password: E2E_RESIDENT_PASSWORD,
    society_code: E2E_SOCIETY_CODE
  })
});

var memberToken = "";
if (loginRes.ok) {
  memberToken = json(loginRes.body).data.access_token;
} else {
  var otpSendRes = http.post(apiBase + "/api/auth/otp/send", {
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ phone_number: E2E_RESIDENT_PHONE, purpose: "MEMBER_LOGIN" })
  });
  var debugOtp = json(otpSendRes.body).data.debug_otp;
  var otpVerifyRes = http.post(apiBase + "/api/auth/otp/verify", {
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      phone_number: E2E_RESIDENT_PHONE,
      otp_code: String(debugOtp),
      purpose: "MEMBER_LOGIN"
    })
  });
  memberToken = json(otpVerifyRes.body).data.access_token;
}

var preRes = http.post(apiBase + "/api/member/pre-approve-guest", {
  headers: {
    "Content-Type": "application/json",
    Authorization: "Bearer " + memberToken
  },
  body: JSON.stringify({
    guest_name: "Maestro PIN Guest",
    guest_phone: "9876540001",
    visitor_category: "GUEST"
  })
});

if (!preRes.ok) {
  throw new Error("Pre-approve failed: " + preRes.status + " " + preRes.body);
}

var preData = json(preRes.body).data || {};
output.passcode = String(preData.passcode || preData.entry_passcode || "");
if (!output.passcode) {
  throw new Error("No passcode returned from pre-approve-guest: " + preRes.body);
}
