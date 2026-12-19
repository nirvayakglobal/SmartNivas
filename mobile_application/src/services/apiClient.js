/**
 * Smart Nivas React Native API Client
 * Centralized fetch client for Android & iOS communicating with Flask backend.
 * Includes:
 * - 15s AbortController timeout
 * - Active X-Flat-Id multi-flat context header
 * - Global 401 session-expired handler
 */

import { Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";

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

const DEFAULT_TIMEOUT_MS = 15000;
let activeFlatIdContext = null;
let onUnauthorizedCallback = null;

export function setMobileActiveFlatId(flatId) {
  activeFlatIdContext = flatId != null ? String(flatId) : null;
}

export function registerUnauthorizedHandler(handler) {
  onUnauthorizedCallback = typeof handler === "function" ? handler : null;
}

export async function mobileApiRequest(endpoint, options = {}) {
  const controller = new AbortController();
  const timeoutHandle = setTimeout(() => controller.abort(), options.timeoutMs || DEFAULT_TIMEOUT_MS);

  try {
    const token = await AsyncStorage.getItem("smartnivas_mobile_token");
    const url = endpoint.startsWith("http") ? endpoint : `${BASE_API_URL}${endpoint}`;

    const headers = {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(activeFlatIdContext ? { "X-Flat-Id": activeFlatIdContext } : {}),
      ...options.headers,
    };

    const response = await fetch(url, {
      ...options,
      headers,
      signal: options.signal || controller.signal,
    });

    const data = await response.json().catch(() => null);
    if (
      response.status === 401 &&
      !endpoint.includes("/api/auth/") &&
      onUnauthorizedCallback
    ) {
      onUnauthorizedCallback(data);
    }
    return { ok: response.ok, status: response.status, data };
  } catch (err) {
    const isTimeout = err?.name === "AbortError";
    console.error("API Request Error:", err);
    return {
      ok: false,
      status: 0,
      data: null,
      error: isTimeout ? "Request timed out. Please check your connection." : err.message,
    };
  } finally {
    clearTimeout(timeoutHandle);
  }
}
