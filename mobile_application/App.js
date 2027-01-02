import React, { useState, useEffect } from "react";
import { StatusBar } from "expo-status-bar";
import { StyleSheet, View, ActivityIndicator, Platform, AppState } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import AsyncStorage from "@react-native-async-storage/async-storage";

import RootAppNavigator from "./src/navigation/RootAppNavigator";
import ForceUpdateModal from "./src/components/ForceUpdateModal";
import GateApprovalRingModal from "./src/components/member/GateApprovalRingModal";
import { COLORS } from "./src/theme/enterpriseTheme";
import { checkMobileAppUpdateStatus } from "./src/services/appVersionService";
import {
  requestNotificationPermissionsOnStartup,
  registerDeviceForFcmPushNotifications,
  subscribeToFcmTokenRefresh,
  unregisterDeviceFromFcmPushNotifications,
  checkInitialNoticeNotificationLaunch,
  registerNoticeNotificationResponseListener,
  subscribeToNoticeNotificationTap,
} from "./src/services/pushNotificationService";
import {
  checkInitialGateNotificationLaunch,
  registerForegroundGateNotificationListeners,
  subscribeToIncomingGateCall,
} from "./src/services/gateNotificationHandler";

export default function App() {
  const [currentUser, setCurrentUser] = useState(null);
  const [portalMode, setPortalMode] = useState(null); // "GUARD" | "MEMBER" | null
  const [portalSetupLocked, setPortalSetupLocked] = useState(false);
  const [guardSocietyConfig, setGuardSocietyConfig] = useState(null);
  const [isInitializing, setIsInitializing] = useState(true);
  const [updateStatus, setUpdateStatus] = useState(null);
  const [isCheckingUpdate, setIsCheckingUpdate] = useState(false);
  const [optionalUpdateDismissed, setOptionalUpdateDismissed] = useState(false);
  const [incomingGateCall, setIncomingGateCall] = useState(null);
  const [pendingNoticeDeepLink, setPendingNoticeDeepLink] = useState(null);

  const runAppVersionCheck = async () => {
    setIsCheckingUpdate(true);
    try {
      const status = await checkMobileAppUpdateStatus();
      setUpdateStatus(status);
    } finally {
      setIsCheckingUpdate(false);
    }
  };

  useEffect(() => {
    if (Platform.OS === "web" && typeof document !== "undefined") {
      const styleElementId = "smartnivas-autofill-fix";
      if (!document.getElementById(styleElementId)) {
        const styleElement = document.createElement("style");
        styleElement.id = styleElementId;
        styleElement.textContent = `
          input:-webkit-autofill,
          input:-webkit-autofill:hover,
          input:-webkit-autofill:focus,
          input:-webkit-autofill:active {
            -webkit-box-shadow: 0 0 0 1000px #F8FAFC inset !important;
            -webkit-text-fill-color: #0F172A !important;
            transition: background-color 5000s ease-in-out 0s;
          }
          input:focus {
            outline: none !important;
          }
        `;
        document.head.appendChild(styleElement);
      }
    }
    requestNotificationPermissionsOnStartup();
    checkSavedUser();
    runAppVersionCheck();

    const syncInitialGateCall = async () => {
      const pendingCall = await checkInitialGateNotificationLaunch();
      if (pendingCall) {
        setIncomingGateCall(pendingCall);
      }
    };
    syncInitialGateCall();

    const syncInitialNoticeTap = async () => {
      const pendingNotice = await checkInitialNoticeNotificationLaunch();
      if (pendingNotice) {
        setPendingNoticeDeepLink(pendingNotice);
      }
    };
    syncInitialNoticeTap();

    const unsubscribeGateCall = subscribeToIncomingGateCall((gatePayload) => {
      setIncomingGateCall(gatePayload);
    });
    const unsubscribeForegroundNotifications =
      registerForegroundGateNotificationListeners();
    const unsubscribeNoticeTap = subscribeToNoticeNotificationTap(
      (noticePayload) => {
        setPendingNoticeDeepLink(noticePayload);
      }
    );
    const unsubscribeNoticeResponses =
      registerNoticeNotificationResponseListener();

    const appStateSubscription = AppState.addEventListener("change", (nextState) => {
      if (nextState === "active") {
        runAppVersionCheck();
        syncInitialGateCall();
        syncInitialNoticeTap();
      }
    });

    return () => {
      appStateSubscription?.remove();
      unsubscribeGateCall?.();
      unsubscribeForegroundNotifications?.();
      unsubscribeNoticeTap?.();
      unsubscribeNoticeResponses?.();
    };
  }, []);

  useEffect(() => {
    if (!currentUser) {
      return undefined;
    }

    registerDeviceForFcmPushNotifications();
    const tokenRefreshSubscription = subscribeToFcmTokenRefresh();

    return () => {
      if (tokenRefreshSubscription && tokenRefreshSubscription.remove) {
        tokenRefreshSubscription.remove();
      }
    };
  }, [currentUser]);

  const checkSavedUser = async () => {
    try {
      const [userJson, savedPortalMode, savedGuardSocietyJson, savedPortalLocked] =
        await Promise.all([
          AsyncStorage.getItem("smartnivas_mobile_user"),
          AsyncStorage.getItem("smartnivas_portal_mode"),
          AsyncStorage.getItem("smartnivas_guard_society"),
          AsyncStorage.getItem("smartnivas_portal_locked"),
        ]);
      if (savedPortalMode === "GUARD" || savedPortalMode === "MEMBER") {
        setPortalMode(savedPortalMode);
      }
      if (savedPortalLocked === "true") {
        setPortalSetupLocked(true);
      }
      if (savedGuardSocietyJson) {
        setGuardSocietyConfig(JSON.parse(savedGuardSocietyJson));
      }
      if (userJson) {
        const parsedUser = JSON.parse(userJson);
        setCurrentUser(parsedUser);
        if (!savedPortalMode && parsedUser?.user_role) {
          const inferredPortal =
            parsedUser.user_role === "GUARD" ? "GUARD" : "MEMBER";
          await AsyncStorage.setItem("smartnivas_portal_mode", inferredPortal);
          setPortalMode(inferredPortal);
        }
        if (savedPortalLocked !== "true") {
          const isUnassignedAdmin =
            parsedUser?.user_role === "SOCIETY_ADMIN" && !parsedUser?.flat_id;
          if (!isUnassignedAdmin) {
            await AsyncStorage.setItem("smartnivas_portal_locked", "true");
            setPortalSetupLocked(true);
          }
        }
      }
    } catch (loadError) {
      console.warn("Failed to load user session", loadError);
    } finally {
      setIsInitializing(false);
    }
  };

  const handleSelectPortal = async (selectedMode) => {
    await AsyncStorage.setItem("smartnivas_portal_mode", selectedMode);
    setPortalMode(selectedMode);
  };

  const handleChangePortal = async () => {
    await AsyncStorage.removeItem("smartnivas_portal_mode");
    setPortalMode(null);
  };

  const handleGuardSocietyVerified = async (societyData) => {
    await AsyncStorage.setItem(
      "smartnivas_guard_society",
      JSON.stringify(societyData)
    );
    setGuardSocietyConfig(societyData);
  };

  const handleResetGuardSociety = async () => {
    await AsyncStorage.removeItem("smartnivas_guard_society");
    setGuardSocietyConfig(null);
  };

  const handleLoginSuccess = async (authenticatedUser) => {
    const resolvedPortalMode =
      authenticatedUser?.user_role === "GUARD" ? "GUARD" : "MEMBER";
    const isUnassignedAdmin =
      authenticatedUser?.user_role === "SOCIETY_ADMIN" &&
      !authenticatedUser?.flat_id;
    await AsyncStorage.setItem("smartnivas_portal_mode", resolvedPortalMode);
    if (!isUnassignedAdmin) {
      await AsyncStorage.setItem("smartnivas_portal_locked", "true");
      setPortalSetupLocked(true);
    }
    setPortalMode(resolvedPortalMode);
    setCurrentUser(authenticatedUser);
    registerDeviceForFcmPushNotifications();
  };

  const handleLogout = async () => {
    const wasUnassignedAdmin =
      currentUser?.user_role === "SOCIETY_ADMIN" && !currentUser?.flat_id;
    try {
      await unregisterDeviceFromFcmPushNotifications();
    } catch (unregisterError) {
      console.warn("FCM unregister on logout skipped:", unregisterError);
    }
    await AsyncStorage.removeItem("smartnivas_mobile_token");
    await AsyncStorage.removeItem("smartnivas_mobile_user");
    if (wasUnassignedAdmin) {
      await AsyncStorage.removeItem("smartnivas_portal_locked");
      setPortalSetupLocked(false);
    }
    setCurrentUser(null);
  };

  if (isInitializing) {
    return (
      <SafeAreaProvider>
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color={COLORS.primary} />
        </View>
      </SafeAreaProvider>
    );
  }

  return (
    <SafeAreaProvider>
      <View style={styles.container}>
        <StatusBar style="dark" />
        <RootAppNavigator
          currentUser={currentUser}
          portalMode={portalMode}
          portalSetupLocked={portalSetupLocked}
          guardSocietyConfig={guardSocietyConfig}
          pendingNoticeDeepLink={
            currentUser && currentUser.user_role !== "GUARD"
              ? pendingNoticeDeepLink
              : null
          }
          onConsumeNoticeDeepLink={() => setPendingNoticeDeepLink(null)}
          onSelectPortal={handleSelectPortal}
          onChangePortal={handleChangePortal}
          onGuardSocietyVerified={handleGuardSocietyVerified}
          onResetGuardSociety={handleResetGuardSociety}
          onLoginSuccess={handleLoginSuccess}
          onLogout={handleLogout}
        />
        <ForceUpdateModal
          visible={Boolean(
            updateStatus?.isForceUpdateRequired ||
              (updateStatus?.isOptionalUpdateAvailable && !optionalUpdateDismissed)
          )}
          isMandatory={Boolean(updateStatus?.isForceUpdateRequired)}
          currentVersion={updateStatus?.currentVersion}
          requiredVersion={
            updateStatus?.isForceUpdateRequired
              ? updateStatus?.minVersion
              : updateStatus?.latestVersion
          }
          message={updateStatus?.message}
          storeUrl={updateStatus?.storeUrl}
          isChecking={isCheckingUpdate}
          onRetryCheck={runAppVersionCheck}
          onDismissOptional={() => setOptionalUpdateDismissed(true)}
        />
        <GateApprovalRingModal
          visible={Boolean(incomingGateCall && currentUser && currentUser.user_role !== "GUARD")}
          gateCallData={incomingGateCall}
          onClose={() => setIncomingGateCall(null)}
        />
      </View>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.surfaceBase,
  },
  centerContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.surfaceBase,
  },
});
