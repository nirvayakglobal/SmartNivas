import React, { useEffect } from "react";
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  BackHandler,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { COLORS, SHADOWS } from "../../theme/enterpriseTheme";

export default function MemberApprovalPendingScreen({ navigation, route }) {
  const registrationSummary = route?.params?.registrationSummary || null;

  const handleGoToLogin = () => {
    navigation.reset({
      index: 0,
      routes: [{ name: "MobileLogin" }],
    });
  };

  useEffect(() => {
    const backSubscription = BackHandler.addEventListener(
      "hardwareBackPress",
      () => {
        handleGoToLogin();
        return true;
      }
    );
    return () => backSubscription.remove();
  }, []);
  return (
    <SafeAreaView testID="member-approval-pending-screen" style={styles.safeArea}>
      <View style={styles.container}>
        <View testID="approval-pending-card" style={styles.card}>
          <View testID="approval-pending-icon" style={styles.iconCircle}>
            <Ionicons name="time-outline" size={34} color={COLORS.warning} />
          </View>
          <Text testID="approval-pending-title" style={styles.titleText}>
            Approval Request Submitted
          </Text>
          <Text testID="approval-pending-subtitle" style={styles.subtitleText}>
            Your profile and KYC documents have been sent to{" "}
            <Text testID="approval-pending-society-name" style={styles.boldText}>
              {registrationSummary?.society_legal_name || "your Society"}
            </Text>{" "}
            for verification.
          </Text>

          {registrationSummary?.wing_name || registrationSummary?.flat_number ? (
            <View testID="approval-pending-unit-badge" style={styles.unitBadge}>
              <Text testID="approval-pending-unit-text" style={styles.unitBadgeText}>
                Unit: {registrationSummary.wing_name} -{" "}
                {registrationSummary.flat_number}
              </Text>
            </View>
          ) : null}

          {registrationSummary?.username ? (
            <View testID="approval-pending-username-badge" style={styles.unitBadge}>
              <Text testID="approval-pending-username-text" style={styles.unitBadgeText}>
                Username: {registrationSummary.username}
                {registrationSummary?.email ? ` • ${registrationSummary.email}` : ""}
              </Text>
            </View>
          ) : null}

          <View testID="approval-pending-info-box" style={styles.infoBox}>
            <Ionicons name="information-circle-outline" size={18} color={COLORS.primary} />
            <Text testID="approval-pending-info-text" style={styles.infoText}>
              You will be able to sign in to the Member Portal once the Society Admin or Committee approves your request.
            </Text>
          </View>

          <TouchableOpacity
            testID="approval-pending-go-to-login-btn"
            style={styles.loginButton}
            onPress={handleGoToLogin}
            activeOpacity={0.85}
          >
            <Text testID="approval-pending-go-to-login-text" style={styles.loginButtonText}>
              Go to Member Sign In
            </Text>
            <Ionicons name="arrow-forward" size={18} color="#ffffff" />
          </TouchableOpacity>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.surfaceBase,
  },
  container: {
    flex: 1,
    justifyContent: "center",
    padding: 20,
  },
  card: {
    backgroundColor: COLORS.surfaceCanvas,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    padding: 24,
    alignItems: "center",
    ...SHADOWS.floating,
  },
  iconCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: COLORS.warningBg,
    borderWidth: 1,
    borderColor: COLORS.warningBorder,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },
  titleText: {
    fontSize: 20,
    fontWeight: "700",
    color: COLORS.inkPrimary,
    textAlign: "center",
    marginBottom: 8,
  },
  subtitleText: {
    fontSize: 13,
    color: COLORS.inkSecondary,
    textAlign: "center",
    lineHeight: 20,
    marginBottom: 14,
  },
  boldText: {
    fontWeight: "700",
    color: COLORS.inkPrimary,
  },
  unitBadge: {
    backgroundColor: COLORS.primaryTint,
    borderWidth: 1,
    borderColor: COLORS.borderFocus,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 6,
    marginBottom: 16,
  },
  unitBadgeText: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.primaryHover,
  },
  infoBox: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    backgroundColor: COLORS.surfaceBase,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    borderRadius: 12,
    padding: 12,
    marginBottom: 20,
  },
  infoText: {
    flex: 1,
    fontSize: 12,
    color: COLORS.inkSecondary,
    lineHeight: 17,
  },
  loginButton: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: COLORS.primary,
    borderRadius: 12,
    paddingVertical: 14,
  },
  loginButtonText: {
    color: "#ffffff",
    fontSize: 15,
    fontWeight: "700",
  },
});
