import React, { useState, useEffect } from "react";
import { StatusBar } from "expo-status-bar";
import { StyleSheet, View, ActivityIndicator } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";

import MobileLoginPage from "./src/screens/auth/MobileLoginPage";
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
  const [isInitializing, setIsInitializing] = useState(true);

  useEffect(() => {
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
      const userJson = await AsyncStorage.getItem("smartnivas_mobile_user");
      if (userJson) {
        setCurrentUser(JSON.parse(userJson));
      }
    } catch (loadError) {
      console.warn("Failed to load user session", loadError);
    } finally {
      setIsInitializing(false);
    }
  };

  const handleLogout = async () => {
    await unregisterDeviceFromFcmPushNotifications();
    await AsyncStorage.removeItem("smartnivas_mobile_token");
    await AsyncStorage.removeItem("smartnivas_mobile_user");
    setCurrentUser(null);
  };

  if (isInitializing) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <StatusBar style="dark" />
      {!currentUser ? (
        <MobileLoginPage onLoginSuccess={(user) => setCurrentUser(user)} />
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
