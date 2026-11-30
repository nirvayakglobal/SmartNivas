/**
 * Smart Nivas React Native API Client
 * Centralized fetch client for Android & iOS communicating with Flask backend.
 */

import AsyncStorage from "@react-native-async-storage/async-storage";

// Default production host
export const BASE_API_URL = "https://smartnivas.nirvayakglobal.com";

export async function mobileApiRequest(endpoint, options = {}) {
  try {
    const token = await AsyncStorage.getItem("smartnivas_mobile_token");
    const url = endpoint.startsWith("http") ? endpoint : `${BASE_API_URL}${endpoint}`;

    const headers = {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    };

    const response = await fetch(url, {
      ...options,
      headers,
    });

    const data = await response.json().catch(() => null);
    return { ok: response.ok, status: response.status, data };
  } catch (err) {
    console.error("API Request Error:", err);
    return { ok: false, status: 0, data: null, error: err.message };
  }
}
