/**
 * Smart Nivas Mobile FCM Push Notification Service
 * Configures Android notification channels, requests permissions,
 * retrieves native FCM registration tokens, and syncs them with backend_api.
 */

import { Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import Constants, { ExecutionEnvironment } from "expo-constants";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import { mobileApiRequest } from "./apiClient";
import {
  ensureGateRingChannel,
  checkAndPromptFullScreenIntentPermission,
} from "./gateNotificationHandler";
import {
  isSocietyNoticeNotificationData,
  extractNoticeNotificationPayload,
  createNotificationTapDeduplicator,
} from "./noticeNotificationDeepLink";

export {
  isSocietyNoticeNotificationData,
  extractNoticeNotificationPayload,
};

const isExpoGoRuntime =
  Constants.executionEnvironment === ExecutionEnvironment.StoreClient ||
  Constants.appOwnership === "expo";

export const VISITOR_ALERTS_ANDROID_CHANNEL_ID = "visitor_alerts";
export const SOCIETY_NOTICES_ANDROID_CHANNEL_ID = "society_notices";
const STORED_FCM_TOKEN_STORAGE_KEY = "smartnivas_fcm_device_token";

const noticeTapListeners = new Set();
const noticeTapDeduplicator = createNotificationTapDeduplicator();

function emitNoticeDeepLinkFromResponse(notificationResponse) {
  const request = notificationResponse?.notification?.request;
  const responseId = request?.identifier || null;
  const rawData = request?.content?.data;
  const parsedPayload = extractNoticeNotificationPayload(rawData);
  if (!parsedPayload) {
    return null;
  }
  if (!noticeTapDeduplicator.shouldHandle(responseId)) {
    return null;
  }
  const deepLinkEvent = {
    ...parsedPayload,
    identifier: responseId,
    signal: Date.now(),
  };
  noticeTapListeners.forEach((listenerFn) => {
    try {
      listenerFn(deepLinkEvent);
    } catch (listenerError) {
      console.warn("Notice deep-link listener error:", listenerError);
    }
  });
  return deepLinkEvent;
}

export function subscribeToNoticeNotificationTap(listenerFn) {
  if (typeof listenerFn !== "function") {
    return () => {};
  }
  noticeTapListeners.add(listenerFn);
  return () => {
    noticeTapListeners.delete(listenerFn);
  };
}

export async function checkInitialNoticeNotificationLaunch() {
  if (Platform.OS === "web" || isExpoGoRuntime) {
    return null;
  }
  try {
    const lastResponse = await Notifications.getLastNotificationResponseAsync();
    if (!lastResponse) {
      return null;
    }
    return emitNoticeDeepLinkFromResponse(lastResponse);
  } catch (launchCheckError) {
    console.warn("Initial notice notification check skipped:", launchCheckError);
    return null;
  }
}

export function registerNoticeNotificationResponseListener() {
  if (Platform.OS === "web" || isExpoGoRuntime) {
    return () => {};
  }
  try {
    const subscription = Notifications.addNotificationResponseReceivedListener(
      (notificationResponse) => {
        emitNoticeDeepLinkFromResponse(notificationResponse);
      }
    );
    return () => {
      subscription?.remove?.();
    };
  } catch (listenerError) {
    console.warn("Notice notification response listener skipped:", listenerError);
    return () => {};
  }
}

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

async function ensureAndroidVisitorAlertsChannel() {
  if (Platform.OS !== "android" || isExpoGoRuntime) {
    return;
  }

  await Notifications.setNotificationChannelAsync(
    VISITOR_ALERTS_ANDROID_CHANNEL_ID,
    {
      name: "Gate & Visitor Alerts",
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: "#2563EB",
      sound: "default",
      enableVibrate: true,
      showBadge: true,
    }
  );
}

async function ensureAndroidSocietyNoticesChannel() {
  if (Platform.OS !== "android" || isExpoGoRuntime) {
    return;
  }

  await Notifications.setNotificationChannelAsync(
    SOCIETY_NOTICES_ANDROID_CHANNEL_ID,
    {
      name: "Society Notices & Circulars",
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 200, 150, 200],
      lightColor: "#2563EB",
      sound: "default",
      enableVibrate: true,
      showBadge: true,
    }
  );
}

async function persistAndUploadDeviceToken(rawDeviceToken) {
  if (!rawDeviceToken) {
    return null;
  }

  const normalizedDeviceToken = String(rawDeviceToken).trim();
  if (!normalizedDeviceToken) {
    return null;
  }

  const devicePlatform = Platform.OS === "ios" ? "IOS" : "ANDROID";
  const apiResponse = await mobileApiRequest("/api/notifications/register-token", {
    method: "POST",
    body: JSON.stringify({
      device_token: normalizedDeviceToken,
      platform: devicePlatform,
    }),
  });

  if (apiResponse.ok) {
    await AsyncStorage.setItem(STORED_FCM_TOKEN_STORAGE_KEY, normalizedDeviceToken);
  }

  return normalizedDeviceToken;
}

export async function requestNotificationPermissionsOnStartup() {
  if (Platform.OS === "web" || !Device.isDevice) {
    return null;
  }

  try {
    await ensureAndroidVisitorAlertsChannel();
    await ensureAndroidSocietyNoticesChannel();
    await ensureGateRingChannel();

    const existingPermissionStatus = await Notifications.getPermissionsAsync();
    let finalPermissionStatus = existingPermissionStatus.status;

    if (finalPermissionStatus !== "granted") {
      const requestedPermissionResult =
        await Notifications.requestPermissionsAsync();
      finalPermissionStatus = requestedPermissionResult.status;
    }

    return finalPermissionStatus;
  } catch (permissionError) {
    console.warn("Startup notification permission request failed:", permissionError);
    return null;
  }
}

export async function registerDeviceForFcmPushNotifications() {
  if (Platform.OS === "web" || isExpoGoRuntime || !Device.isDevice) {
    return null;
  }

  try {
    const finalPermissionStatus = await requestNotificationPermissionsOnStartup();
    if (finalPermissionStatus !== "granted") {
      return null;
    }

    await checkAndPromptFullScreenIntentPermission();

    // On native iOS builds with @react-native-firebase/messaging installed, fetch FCM token;
    // in Expo Go manual testing or Android, fall back to Notifications.getDevicePushTokenAsync().
    if (Platform.OS === "ios") {
      try {
        // eslint-disable-next-line global-require
        const firebaseMessaging = require("@react-native-firebase/messaging").default;
        if (firebaseMessaging) {
          await firebaseMessaging().registerDeviceForRemoteMessages();
          const iosFcmToken = await firebaseMessaging().getToken();
          if (iosFcmToken) {
            return await persistAndUploadDeviceToken(iosFcmToken);
          }
        }
      } catch (firebaseLoadErr) {
        console.warn("Firebase iOS messaging SDK unavailable in current runtime:", firebaseLoadErr);
      }
    }

    const nativeDeviceTokenResponse =
      await Notifications.getDevicePushTokenAsync();
    const nativeDeviceToken = nativeDeviceTokenResponse?.data;
    return await persistAndUploadDeviceToken(nativeDeviceToken);
  } catch (registrationError) {
    console.warn("FCM device token registration skipped:", registrationError);
    return null;
  }
}

export function subscribeToFcmTokenRefresh() {
  if (Platform.OS === "web" || isExpoGoRuntime) {
    return { remove: () => {} };
  }

  try {
    return Notifications.addPushTokenListener(async (updatedTokenEvent) => {
      try {
        await persistAndUploadDeviceToken(updatedTokenEvent?.data);
      } catch (refreshError) {
        console.warn("Failed to sync refreshed FCM token:", refreshError);
      }
    });
  } catch (listenerError) {
    console.warn("FCM token refresh listener skipped:", listenerError);
    return { remove: () => {} };
  }
}

export async function unregisterDeviceFromFcmPushNotifications() {
  try {
    const storedDeviceToken = await AsyncStorage.getItem(
      STORED_FCM_TOKEN_STORAGE_KEY
    );
    if (storedDeviceToken) {
      await mobileApiRequest("/api/notifications/unregister-token", {
        method: "POST",
        body: JSON.stringify({
          device_token: storedDeviceToken,
        }),
      });
    }
    await AsyncStorage.removeItem(STORED_FCM_TOKEN_STORAGE_KEY);
  } catch (unregisterError) {
    console.warn("Failed to unregister FCM token on logout:", unregisterError);
  }
}
