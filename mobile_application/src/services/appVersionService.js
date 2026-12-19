/**
 * Mobile App Version & Force Update Check Service for Smart Nivas.
 * Queries GET /api/mobile/app-version and compares semantic versions.
 */

import { Platform } from "react-native";
import { mobileApiRequest } from "./apiClient";
import appConfig from "../../app.json";

export function getInstalledAppVersion() {
  return String(appConfig?.expo?.version || "1.0.0").trim();
}

export function compareSemanticVersions(leftVersion, rightVersion) {
  const normalize = (raw) => {
    const cleaned = String(raw || "0.0.0")
      .trim()
      .replace(/^v/i, "");
    const segments = cleaned.split(".").slice(0, 3).map((part) => {
      const digits = part.replace(/\D/g, "");
      return digits ? parseInt(digits, 10) : 0;
    });
    while (segments.length < 3) {
      segments.push(0);
    }
    return segments;
  };

  const left = normalize(leftVersion);
  const right = normalize(rightVersion);

  for (let i = 0; i < 3; i += 1) {
    if (left[i] < right[i]) return -1;
    if (left[i] > right[i]) return 1;
  }
  return 0;
}

export async function checkMobileAppUpdateStatus() {
  const currentVersion = getInstalledAppVersion();

  if (Platform.OS === "web") {
    return {
      currentVersion,
      minVersion: currentVersion,
      latestVersion: currentVersion,
      storeUrl: "",
      message: "",
      isForceUpdateRequired: false,
      isOptionalUpdateAvailable: false,
    };
  }

  try {
    const platformName = Platform.OS === "ios" ? "ios" : "android";
    const endpoint = `/api/mobile/app-version?platform=${encodeURIComponent(
      platformName
    )}&current_version=${encodeURIComponent(currentVersion)}`;

    const response = await mobileApiRequest(endpoint, { method: "GET" });
    if (!response.ok || !response.data?.success || !response.data?.data) {
      return {
        currentVersion,
        minVersion: currentVersion,
        latestVersion: currentVersion,
        storeUrl: "",
        message: "",
        isForceUpdateRequired: false,
        isOptionalUpdateAvailable: false,
      };
    }

    const policy = response.data.data;
    const minVersion = String(policy.min_version || currentVersion);
    const latestVersion = String(policy.latest_version || minVersion);

    const isBelowMin = compareSemanticVersions(currentVersion, minVersion) < 0;
    const isBelowLatest =
      compareSemanticVersions(currentVersion, latestVersion) < 0;

    return {
      currentVersion,
      minVersion,
      latestVersion,
      storeUrl: String(policy.store_url || ""),
      message: String(
        policy.message ||
          "A newer version of Smart Nivas is required to continue. Please update the app."
      ),
      isForceUpdateRequired: Boolean(
        policy.force_update_required || isBelowMin
      ),
      isOptionalUpdateAvailable: Boolean(
        !policy.force_update_required &&
          !isBelowMin &&
          (policy.update_available || isBelowLatest)
      ),
    };
  } catch (error) {
    console.warn("App version check failed (failing open):", error);
    return {
      currentVersion,
      minVersion: currentVersion,
      latestVersion: currentVersion,
      storeUrl: "",
      message: "",
      isForceUpdateRequired: false,
      isOptionalUpdateAvailable: false,
    };
  }
}
