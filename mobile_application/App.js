import React, { useState, useEffect } from "react";
import { StatusBar } from "expo-status-bar";
import { StyleSheet, View, ActivityIndicator, Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";

import MobileLoginPage from "./src/screens/auth/MobileLoginPage";
import PortalSelectionScreen from "./src/screens/auth/PortalSelectionScreen";
import GuardSocietyCodeScreen from "./src/screens/auth/GuardSocietyCodeScreen";
import MemberPhoneOtpScreen from "./src/screens/auth/MemberPhoneOtpScreen";
import MemberExistingAccountScreen from "./src/screens/auth/MemberExistingAccountScreen";
import MemberSocietySelectionScreen from "./src/screens/auth/MemberSocietySelectionScreen";
import MemberRegistrationDetailsScreen from "./src/screens/auth/MemberRegistrationDetailsScreen";
import MemberApprovalPendingScreen from "./src/screens/auth/MemberApprovalPendingScreen";
import SecurityGuardMainScreen from "./src/screens/guard/SecurityGuardMainScreen";
import ResidentMemberHomeScreen from "./src/screens/member/ResidentMemberHomeScreen";
import { COLORS } from "./src/theme/enterpriseTheme";
import {
  registerDeviceForFcmPushNotifications,
  subscribeToFcmTokenRefresh,
  unregisterDeviceFromFcmPushNotifications,
} from "./src/services/pushNotificationService";

export default function App() {
  const [currentUser, setCurrentUser] = useState(null);
  const [portalMode, setPortalMode] = useState(null); // "GUARD" | "MEMBER" | null
  const [portalSetupLocked, setPortalSetupLocked] = useState(false);
  const [guardSocietyConfig, setGuardSocietyConfig] = useState(null);
  const [memberAuthStep, setMemberAuthStep] = useState("LOGIN"); // "LOGIN" | "OTP" | "EXISTING_ACCOUNT" | "SOCIETY" | "DETAILS" | "PENDING"
  const [verifiedOtpSession, setVerifiedOtpSession] = useState(null);
  const [selectedMemberSociety, setSelectedMemberSociety] = useState(null);
  const [selectedMemberLoginSociety, setSelectedMemberLoginSociety] = useState(null);
  const [pendingRegistrationSummary, setPendingRegistrationSummary] = useState(null);
  const [isInitializing, setIsInitializing] = useState(true);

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
    checkSavedUser();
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
          await AsyncStorage.setItem("smartnivas_portal_locked", "true");
          setPortalSetupLocked(true);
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
    setMemberAuthStep("LOGIN");
  };

  const handleChangePortal = async () => {
    await AsyncStorage.removeItem("smartnivas_portal_mode");
    setPortalMode(null);
    setMemberAuthStep("LOGIN");
    setVerifiedOtpSession(null);
    setSelectedMemberSociety(null);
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
    await AsyncStorage.setItem("smartnivas_portal_mode", resolvedPortalMode);
    await AsyncStorage.setItem("smartnivas_portal_locked", "true");
    setPortalMode(resolvedPortalMode);
    setPortalSetupLocked(true);
    setMemberAuthStep("LOGIN");
    setCurrentUser(authenticatedUser);
  };

  const handleLogout = async () => {
    if (currentUser?.user_role === "GUARD") {
      await unregisterDeviceFromFcmPushNotifications();
    }
    await AsyncStorage.removeItem("smartnivas_mobile_token");
    await AsyncStorage.removeItem("smartnivas_mobile_user");
    setMemberAuthStep("LOGIN");
    setCurrentUser(null);
  };

  if (isInitializing) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }

  const renderUnauthenticatedFlow = () => {
    if (!portalMode) {
      return <PortalSelectionScreen onSelectPortal={handleSelectPortal} />;
    }

    if (portalMode === "GUARD") {
      if (!guardSocietyConfig) {
        return (
          <GuardSocietyCodeScreen
            onSocietyVerified={handleGuardSocietyVerified}
            onChangePortal={handleChangePortal}
          />
        );
      }
      return (
        <MobileLoginPage
          portalMode="GUARD"
          guardSocietyConfig={guardSocietyConfig}
          onChangePortal={portalSetupLocked ? undefined : handleChangePortal}
          onChangeGuardSociety={portalSetupLocked ? undefined : handleResetGuardSociety}
          onLoginSuccess={handleLoginSuccess}
        />
      );
    }

    if (memberAuthStep === "OTP") {
      return (
        <MemberPhoneOtpScreen
          onOtpVerified={(otpData) => {
            setVerifiedOtpSession(otpData);
            if (otpData.existingMemberships && otpData.existingMemberships.length > 0) {
              setMemberAuthStep("EXISTING_ACCOUNT");
            } else {
              setMemberAuthStep("SOCIETY");
            }
          }}
          onBackToLogin={() => setMemberAuthStep("LOGIN")}
        />
      );
    }

    if (memberAuthStep === "EXISTING_ACCOUNT") {
      return (
        <MemberExistingAccountScreen
          verifiedPhoneNumber={verifiedOtpSession?.phoneNumber}
          existingMemberships={verifiedOtpSession?.existingMemberships || []}
          onProceedToLogin={(membershipItem) => {
            setSelectedMemberLoginSociety(membershipItem);
            setMemberAuthStep("LOGIN");
          }}
          onRegisterAnotherSociety={() => setMemberAuthStep("SOCIETY")}
          onBack={() => setMemberAuthStep("OTP")}
        />
      );
    }

    if (memberAuthStep === "SOCIETY") {
      return (
        <MemberSocietySelectionScreen
          existingMemberships={verifiedOtpSession?.existingMemberships || []}
          onSocietySelected={(societyItem) => {
            setSelectedMemberSociety(societyItem);
            setMemberAuthStep("DETAILS");
          }}
          onBack={() =>
            verifiedOtpSession?.existingMemberships?.length > 0
              ? setMemberAuthStep("EXISTING_ACCOUNT")
              : setMemberAuthStep("OTP")
          }
        />
      );
    }

    if (memberAuthStep === "DETAILS") {
      return (
        <MemberRegistrationDetailsScreen
          verifiedPhoneNumber={verifiedOtpSession?.phoneNumber}
          verificationToken={verifiedOtpSession?.verificationToken}
          selectedSociety={selectedMemberSociety}
          onRegistrationSubmitted={(registrationSummary) => {
            setPendingRegistrationSummary(registrationSummary);
            setMemberAuthStep("PENDING");
          }}
          onBack={() => setMemberAuthStep("SOCIETY")}
        />
      );
    }

    if (memberAuthStep === "PENDING") {
      return (
        <MemberApprovalPendingScreen
          registrationSummary={pendingRegistrationSummary}
          onGoToLogin={() => {
            setVerifiedOtpSession(null);
            setSelectedMemberSociety(null);
            setMemberAuthStep("LOGIN");
          }}
        />
      );
    }

    return (
      <MobileLoginPage
        portalMode="MEMBER"
        initialPhoneNumber={verifiedOtpSession?.phoneNumber || ""}
        selectedSocietyContext={selectedMemberLoginSociety}
        onChangePortal={portalSetupLocked ? undefined : handleChangePortal}
        onStartMemberRegistration={
          portalSetupLocked ? undefined : () => setMemberAuthStep("OTP")
        }
        onLoginSuccess={handleLoginSuccess}
      />
    );
  };

  return (
    <View style={styles.container}>
      <StatusBar style="dark" />
      {!currentUser ? (
        renderUnauthenticatedFlow()
      ) : currentUser.user_role === "GUARD" ? (
        <SecurityGuardMainScreen onLogout={handleLogout} currentUser={currentUser} />
      ) : (
        <ResidentMemberHomeScreen onLogout={handleLogout} currentUser={currentUser} />
      )}
    </View>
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
