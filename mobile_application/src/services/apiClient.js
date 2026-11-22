/**
 * Smart Nivas Mobile API Client
 * Centralized fetch wrapper handling JWT authentication and error states.
 */

const getAuthToken = () => localStorage.getItem("smartnivas_mobile_token");

export async function mobileApiRequest(endpoint, options = {}) {
  const token = getAuthToken();
  const headers = {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...options.headers,
  };

  const response = await fetch(endpoint, {
    ...options,
    headers,
  });

  const data = await response.json().catch(() => null);

  if (response.status === 401) {
    localStorage.removeItem("smartnivas_mobile_token");
    localStorage.removeItem("smartnivas_mobile_user");
    window.location.href = "/login";
  }

  return { ok: response.ok, status: response.status, data };
}
