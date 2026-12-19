/**
 * Smart Nivas React Native API Client
 * Centralized fetch client for Android & iOS communicating with Flask backend.
 */

import { Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";

// Use local dev Flask server (port 5001) when running Expo Web on localhost;
// otherwise use the production host.
const isLocalWebDev =
  Platform.OS === "web" &&
  typeof window !== "undefined" &&
  (window.location.hostname === "localhost" ||
    window.location.hostname === "127.0.0.1");

const envApiUrl =
  typeof process !== "undefined" && process.env?.EXPO_PUBLIC_API_URL
    ? process.env.EXPO_PUBLIC_API_URL.trim().replace(/\/+$/, "")
    : "";

export const BASE_API_URL =
  envApiUrl ||
  (isLocalWebDev
    ? "http://127.0.0.1:5001"
    : "https://smartnivas.nirvayakglobal.com");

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
