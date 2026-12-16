/**
 * Security Guard Geofence Service for Smart Nivas Mobile App
 * Handles society geofence configuration fetch, GPS watching via expo-location,
 * Haversine distance evaluation, and throttled backend location pings.
 */

import * as Location from "expo-location";
import { mobileApiRequest } from "./apiClient";

const EARTH_RADIUS_METERS = 6371000;
const MINIMUM_PING_INTERVAL_MS = 25000;

export function calculateHaversineDistanceMeters(
  firstLatitude,
  firstLongitude,
  secondLatitude,
  secondLongitude
) {
  const toRadians = (degrees) => (degrees * Math.PI) / 180;
  const firstLatRad = toRadians(firstLatitude);
  const secondLatRad = toRadians(secondLatitude);
  const deltaLatRad = toRadians(secondLatitude - firstLatitude);
  const deltaLonRad = toRadians(secondLongitude - firstLongitude);

  const haversineTerm =
    Math.sin(deltaLatRad / 2) ** 2 +
    Math.cos(firstLatRad) *
      Math.cos(secondLatRad) *
      Math.sin(deltaLonRad / 2) ** 2;

  const centralAngle =
    2 * Math.atan2(Math.sqrt(haversineTerm), Math.sqrt(Math.max(0, 1 - haversineTerm)));

  return Math.round(EARTH_RADIUS_METERS * centralAngle);
}

export async function fetchGuardGeofenceConfig() {
  const apiResponse = await mobileApiRequest("/api/guard/geofence-config");
  if (!apiResponse?.ok || !apiResponse.data?.success) {
    return null;
  }
  return apiResponse.data.data || null;
}

export async function sendGuardLocationPing({
  latitude,
  longitude,
  accuracyMeters,
}) {
  const apiResponse = await mobileApiRequest("/api/guard/location-ping", {
    method: "POST",
    body: JSON.stringify({
      latitude,
      longitude,
      accuracy_meters: accuracyMeters ?? null,
    }),
  });
  if (!apiResponse?.ok || !apiResponse.data?.success) {
    return null;
  }
  return apiResponse.data.data || null;
}

export async function requestGuardLocationPermission() {
  const existingPermission = await Location.getForegroundPermissionsAsync();
  if (existingPermission.status === "granted") {
    return true;
  }
  const requestedPermission = await Location.requestForegroundPermissionsAsync();
  return requestedPermission.status === "granted";
}

export async function startGuardGeofenceWatcher({
  geofenceConfig,
  onStatusChange,
  onPermissionDenied,
}) {
  const hasPermission = await requestGuardLocationPermission();
  if (!hasPermission) {
    if (onPermissionDenied) {
      onPermissionDenied();
    }
    return null;
  }

  let lastPingTimestampMs = 0;
  let lastKnownInsideState = null;

  const processPosition = async (locationObject) => {
    const coords = locationObject?.coords;
    if (!coords) {
      return;
    }

    const currentLatitude = coords.latitude;
    const currentLongitude = coords.longitude;
    const currentAccuracy = coords.accuracy;

    let localDistanceMeters = null;
    let localIsInside = true;

    if (
      geofenceConfig?.geofence_center_latitude != null &&
      geofenceConfig?.geofence_center_longitude != null
    ) {
      localDistanceMeters = calculateHaversineDistanceMeters(
        geofenceConfig.geofence_center_latitude,
        geofenceConfig.geofence_center_longitude,
        currentLatitude,
        currentLongitude
      );
      const allowedRadius = Number(geofenceConfig.geofence_radius_meters || 100);
      localIsInside = localDistanceMeters <= allowedRadius;
    }

    if (onStatusChange) {
      onStatusChange({
        status: localIsInside ? "INSIDE" : "OUTSIDE",
        isInside: localIsInside,
        distanceMeters: localDistanceMeters,
        radiusMeters: Number(geofenceConfig?.geofence_radius_meters || 100),
      });
    }

    const currentTimestampMs = Date.now();
    const stateTransitioned =
      lastKnownInsideState !== null && lastKnownInsideState !== localIsInside;
    const intervalElapsed =
      currentTimestampMs - lastPingTimestampMs >= MINIMUM_PING_INTERVAL_MS;

    if (stateTransitioned || intervalElapsed || lastPingTimestampMs === 0) {
      lastPingTimestampMs = currentTimestampMs;
      lastKnownInsideState = localIsInside;

      const serverPingResult = await sendGuardLocationPing({
        latitude: currentLatitude,
        longitude: currentLongitude,
        accuracyMeters: currentAccuracy,
      });

      if (serverPingResult && onStatusChange) {
        onStatusChange({
          status: serverPingResult.geofence_status,
          isInside: serverPingResult.is_inside_geofence,
          distanceMeters:
            serverPingResult.distance_from_center_meters != null
              ? Math.round(serverPingResult.distance_from_center_meters)
              : localDistanceMeters,
          radiusMeters: Number(
            serverPingResult.geofence_radius_meters ||
              geofenceConfig?.geofence_radius_meters ||
              100
          ),
        });
      }
    }
  };

  try {
    const initialPosition = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.Balanced,
    });
    await processPosition(initialPosition);
  } catch (initialError) {
    // Watch subscription below will still deliver updates once GPS locks
  }

  const locationSubscription = await Location.watchPositionAsync(
    {
      accuracy: Location.Accuracy.High,
      timeInterval: MINIMUM_PING_INTERVAL_MS,
      distanceInterval: 15,
    },
    (updatedLocation) => {
      processPosition(updatedLocation);
    }
  );

  return locationSubscription;
}
