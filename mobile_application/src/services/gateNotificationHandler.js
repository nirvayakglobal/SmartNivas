/**
 * Smart Nivas Gate Approval Push & Full-Screen Ring Handler
 * Handles high-priority data-only FCM messages when the app is in the foreground,
 * background, or completely closed/killed:
 * - Renders a rich notification with the visitor's photo and Allow / At Gate / Deny buttons
 * - Loops an incoming-call style ringtone and triggers Android Full-Screen Intent
 * - Executes Allow / At Gate / Deny API calls directly from the notification shade
 */

import { Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import Constants, { ExecutionEnvironment } from "expo-constants";
import { BASE_API_URL, mobileApiRequest } from "./apiClient";

export const GATE_RING_CHANNEL_ID = "visitor_gate_ring";
export const GATE_ACTION_ALLOW = "GATE_ALLOW";
export const GATE_ACTION_LEAVE_AT_GATE = "GATE_LEAVE_AT_GATE";
export const GATE_ACTION_DENY = "GATE_DENY";
const ACTIVE_GATE_CALL_STORAGE_KEY = "smartnivas_active_gate_call";

const isExpoGoRuntime =
  Constants.executionEnvironment === ExecutionEnvironment.StoreClient ||
  Constants.appOwnership === "expo";

const ACTION_TO_DECISION_MAP = {
  [GATE_ACTION_ALLOW]: "APPROVED",
  [GATE_ACTION_LEAVE_AT_GATE]: "LEAVE_AT_GATE",
  [GATE_ACTION_DENY]: "DENIED",
};

const gateCallListeners = new Set();
const gateDecisionListeners = new Set();

function getNotifeeModule() {
  if (Platform.OS === "web" || isExpoGoRuntime) {
    return null;
  }
  try {
    // eslint-disable-next-line global-require
    return require("@notifee/react-native");
  } catch (err) {
    return null;
  }
}

function getFirebaseMessaging() {
  if (Platform.OS === "web" || isExpoGoRuntime) {
    return null;
  }
  try {
    // eslint-disable-next-line global-require
    return require("@react-native-firebase/messaging").default;
  } catch (err) {
    return null;
  }
}

export function resolveVisitorPhotoUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== "string") {
    return null;
  }
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return null;
  }
  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }
  if (trimmed.startsWith("/")) {
    return `${BASE_API_URL}${trimmed}`;
  }
  return `${BASE_API_URL}/${trimmed}`;
}

export async function ensureGateRingChannel() {
  const notifeePkg = getNotifeeModule();
  if (!notifeePkg || Platform.OS !== "android") {
    return;
  }
  const notifee = notifeePkg.default;
  const { AndroidImportance, AndroidVisibility } = notifeePkg;

  await notifee.createChannel({
    id: GATE_RING_CHANNEL_ID,
    name: "Gate Approval Ringing",
    description: "Incoming-call style alerts for visitors waiting at the society gate.",
    importance: AndroidImportance.HIGH,
    visibility: AndroidVisibility.PUBLIC,
    sound: "default",
    vibration: true,
    vibrationPattern: [400, 800, 400, 800],
    bypassDnd: true,
    lights: true,
    lightColor: "#2563EB",
  });
}

export function subscribeToIncomingGateCall(listener) {
  gateCallListeners.add(listener);
  return () => {
    gateCallListeners.delete(listener);
  };
}

export function subscribeToGateDecisionSync(listener) {
  gateDecisionListeners.add(listener);
  return () => {
    gateDecisionListeners.delete(listener);
  };
}

function notifyIncomingGateCall(gatePayload) {
  gateCallListeners.forEach((listener) => {
    try {
      listener(gatePayload);
    } catch (err) {
      console.warn("Gate call listener error:", err);
    }
  });
}

function notifyGateDecisionSync(visitLogId, decision) {
  gateDecisionListeners.forEach((listener) => {
    try {
      listener(visitLogId, decision);
    } catch (err) {
      console.warn("Gate decision sync listener error:", err);
    }
  });
}

export async function getStoredActiveGateCall() {
  try {
    const raw = await AsyncStorage.getItem(ACTIVE_GATE_CALL_STORAGE_KEY);
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw);
    // Ignore stale ring requests older than 2 minutes
    if (parsed?.received_at && Date.now() - parsed.received_at > 120000) {
      await AsyncStorage.removeItem(ACTIVE_GATE_CALL_STORAGE_KEY);
      return null;
    }
    return parsed;
  } catch (err) {
    return null;
  }
}

export async function clearStoredActiveGateCall() {
  try {
    await AsyncStorage.removeItem(ACTIVE_GATE_CALL_STORAGE_KEY);
  } catch (err) {
    // Ignore storage cleanup errors
  }
}

export async function dismissGateNotification(visitLogId, notificationId = null) {
  const notifeePkg = getNotifeeModule();
  if (notifeePkg) {
    const notifee = notifeePkg.default;
    const targetId =
      notificationId || (visitLogId ? `gate_visit_${visitLogId}` : null);
    if (targetId) {
      try {
        await notifee.cancelNotification(String(targetId));
      } catch (err) {
        console.warn("Failed to cancel gate notification:", err);
      }
    }
  }
  await clearStoredActiveGateCall();
}

export async function displayGateApprovalNotification(rawData) {
  if (!rawData || rawData.event_type !== "WALKIN_APPROVAL_REQUEST") {
    return;
  }

  const visitLogId = String(rawData.visit_log_id || "");
  if (!visitLogId) {
    return;
  }

  const visitorName = rawData.visitor_full_name || "Visitor";
  const visitorCategory = (rawData.visitor_category || "GUEST").toUpperCase();
  const flatLabel = rawData.flat_label || "Your Flat";
  const phone = rawData.visitor_phone_number || "";
  const company = rawData.company_brand_name || "";
  const vehicle = rawData.vehicle_registration_number || "";
  const resolvedPhotoUrl = resolveVisitorPhotoUrl(rawData.visitor_photo_url);

  const normalizedPayload = {
    ...rawData,
    visit_log_id: visitLogId,
    visitor_full_name: visitorName,
    visitor_category: visitorCategory,
    flat_label: flatLabel,
    visitor_phone_number: phone,
    visitor_photo_url: resolvedPhotoUrl,
    company_brand_name: company,
    vehicle_registration_number: vehicle,
    received_at: Date.now(),
  };

  await AsyncStorage.setItem(
    ACTIVE_GATE_CALL_STORAGE_KEY,
    JSON.stringify(normalizedPayload)
  ).catch(() => {});

  notifyIncomingGateCall(normalizedPayload);

  const notifeePkg = getNotifeeModule();
  if (!notifeePkg) {
    return;
  }

  const notifee = notifeePkg.default;
  const { AndroidCategory, AndroidImportance, AndroidStyle } = notifeePkg;
  await ensureGateRingChannel();

  const subtitleParts = [visitorCategory];
  if (company) subtitleParts.push(company);
  if (phone) subtitleParts.push(phone);
  const bodyLine = `${visitorName} (${subtitleParts.join(" • ")})`;

  const androidConfig = {
    channelId: GATE_RING_CHANNEL_ID,
    category: AndroidCategory.CALL,
    importance: AndroidImportance.HIGH,
    loopSound: true,
    ongoing: true,
    autoCancel: false,
    timeoutAfter: 60000,
    smallIcon: "ic_launcher",
    color: "#2563EB",
    pressAction: {
      id: "default",
      launchActivity: "default",
    },
    fullScreenAction: {
      id: "default",
      launchActivity: "default",
    },
    actions: [
      {
        title: "✓ Allow",
        pressAction: { id: GATE_ACTION_ALLOW },
      },
      {
        title: "At Gate",
        pressAction: { id: GATE_ACTION_LEAVE_AT_GATE },
      },
      {
        title: "✕ Deny",
        pressAction: { id: GATE_ACTION_DENY },
      },
    ],
  };

  if (resolvedPhotoUrl) {
    androidConfig.largeIcon = resolvedPhotoUrl;
    androidConfig.style = {
      type: AndroidStyle.BIGPICTURE,
      picture: resolvedPhotoUrl,
      largeIcon: resolvedPhotoUrl,
      title: `Visitor at Gate • ${flatLabel}`,
      summary: bodyLine,
    };
  }

  await notifee.displayNotification({
    id: `gate_visit_${visitLogId}`,
    title: `Visitor at Gate • ${flatLabel}`,
    body: bodyLine,
    data: normalizedPayload,
    android: androidConfig,
    ios: {
      sound: "default",
      interruptionLevel: "timeSensitive",
    },
  });
}

export async function handleGateNotificationAction(
  actionId,
  notificationData,
  notificationId = null
) {
  const decision = ACTION_TO_DECISION_MAP[actionId];
  const visitLogId = notificationData?.visit_log_id;
  if (!decision || !visitLogId) {
    return { ok: false, error: "Invalid gate action or visit_log_id." };
  }

  const response = await mobileApiRequest("/api/member/decide-visitor", {
    method: "POST",
    body: JSON.stringify({
      visit_log_id: Number(visitLogId),
      decision,
    }),
  });

  await dismissGateNotification(visitLogId, notificationId);
  if (response.ok) {
    notifyGateDecisionSync(Number(visitLogId), decision);
  }
  return response;
}

export async function checkInitialGateNotificationLaunch() {
  const notifeePkg = getNotifeeModule();
  if (notifeePkg) {
    try {
      const initialNotification = await notifeePkg.default.getInitialNotification();
      const data = initialNotification?.notification?.data;
      if (data?.event_type === "WALKIN_APPROVAL_REQUEST") {
        return {
          ...data,
          visitor_photo_url: resolveVisitorPhotoUrl(data.visitor_photo_url),
        };
      }
    } catch (err) {
      console.warn("Initial gate notification check failed:", err);
    }
  }
  return getStoredActiveGateCall();
}

export async function checkAndPromptFullScreenIntentPermission() {
  const notifeePkg = getNotifeeModule();
  if (!notifeePkg || Platform.OS !== "android") {
    return true;
  }
  try {
    const settings = await notifeePkg.default.getNotificationSettings();
    // Android 14+ exposes android.fullScreenIntent (0 = DENIED, 1 = GRANTED)
    if (settings?.android?.fullScreenIntent === 0) {
      await notifeePkg.default.openFullScreenIntentSettings();
      return false;
    }
    return true;
  } catch (err) {
    return true;
  }
}

export function registerForegroundGateNotificationListeners() {
  const messaging = getFirebaseMessaging();
  const notifeePkg = getNotifeeModule();
  const unsubscribers = [];

  if (messaging) {
    const unsubscribeOnMessage = messaging().onMessage(async (remoteMessage) => {
      if (remoteMessage?.data?.event_type === "WALKIN_APPROVAL_REQUEST") {
        await displayGateApprovalNotification(remoteMessage.data);
      }
    });
    unsubscribers.push(unsubscribeOnMessage);
  }

  if (notifeePkg) {
    const { EventType } = notifeePkg;
    const unsubscribeForegroundEvent = notifeePkg.default.onForegroundEvent(
      async ({ type, detail }) => {
        const data = detail?.notification?.data;
        if (data?.event_type !== "WALKIN_APPROVAL_REQUEST") {
          return;
        }
        if (type === EventType.ACTION_PRESS) {
          await handleGateNotificationAction(
            detail?.pressAction?.id,
            data,
            detail?.notification?.id
          );
        } else if (type === EventType.PRESS) {
          notifyIncomingGateCall({
            ...data,
            visitor_photo_url: resolveVisitorPhotoUrl(data.visitor_photo_url),
          });
        } else if (type === EventType.DISMISSED) {
          await clearStoredActiveGateCall();
        }
      }
    );
    unsubscribers.push(unsubscribeForegroundEvent);
  }

  return () => {
    unsubscribers.forEach((unsub) => {
      if (typeof unsub === "function") unsub();
    });
  };
}

/**
 * Must be called at the top level of mobile_application/index.js
 * so Android wakes and runs this even when the app is killed/closed.
 */
export function registerHeadlessGateNotificationHandlers() {
  const messaging = getFirebaseMessaging();
  const notifeePkg = getNotifeeModule();

  if (messaging) {
    messaging().setBackgroundMessageHandler(async (remoteMessage) => {
      if (remoteMessage?.data?.event_type === "WALKIN_APPROVAL_REQUEST") {
        await displayGateApprovalNotification(remoteMessage.data);
      }
    });
  }

  if (notifeePkg) {
    const { EventType } = notifeePkg;
    notifeePkg.default.onBackgroundEvent(async ({ type, detail }) => {
      const data = detail?.notification?.data;
      if (data?.event_type !== "WALKIN_APPROVAL_REQUEST") {
        return;
      }

      if (type === EventType.ACTION_PRESS) {
        await handleGateNotificationAction(
          detail?.pressAction?.id,
          data,
          detail?.notification?.id
        );
      } else if (type === EventType.DISMISSED) {
        await clearStoredActiveGateCall();
      }
    });
  }
}
