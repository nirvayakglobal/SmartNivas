import React from "react";
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  ScrollView,
  Image,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { COLORS, SHADOWS } from "../../theme/enterpriseTheme";

export default function PortalSelectionScreen({ navigation, onSelectPortal }) {
  const handleChoosePortal = async (selectedMode) => {
    if (onSelectPortal) {
      await onSelectPortal(selectedMode);
    }
    if (selectedMode === "GUARD") {
      navigation.navigate("GuardSocietyCode");
    } else {
      navigation.navigate("MobileLogin");
    }
  };

  return (
    <SafeAreaView testID="portal-selection-screen" style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.headerBlock}>
          <Image
            testID="portal-selection-logo"
            accessibilityLabel="SmartNivas Logo"
            source={require("../../../assets/smartnivas_login_logo.png")}
            style={styles.logoImage}
            resizeMode="contain"
          />
          <Text testID="portal-selection-title" style={styles.titleText}>
            Configure Mobile Portal
          </Text>
          <Text testID="portal-selection-subtitle" style={styles.subtitleText}>
            Select the portal for this device. This setup is saved across sign-outs.
          </Text>
        </View>

        <TouchableOpacity
          testID="portal-select-guard-btn"
          accessibilityLabel="Security Guard Portal"
          style={styles.portalCard}
          onPress={() => handleChoosePortal("GUARD")}
          activeOpacity={0.85}
        >
          <View style={[styles.iconBadge, styles.guardIconBadge]}>
            <Ionicons name="shield-checkmark" size={28} color="#059669" />
          </View>
          <View style={styles.cardBody}>
            <Text style={styles.cardTitle}>Security Guard Portal</Text>
            <Text style={styles.cardDescription}>
              Gate checkpoint terminal for visitor check-in, passcode verification, and exit logs. Requires your Society Code.
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={22} color={COLORS.inkMuted} />
        </TouchableOpacity>

        <TouchableOpacity
          testID="portal-select-member-btn"
          accessibilityLabel="Member Portal"
          style={styles.portalCard}
          onPress={() => handleChoosePortal("MEMBER")}
          activeOpacity={0.85}
        >
          <View style={[styles.iconBadge, styles.memberIconBadge]}>
            <Ionicons name="home" size={28} color={COLORS.primary} />
          </View>
          <View style={styles.cardBody}>
            <Text style={styles.cardTitle}>Member Portal</Text>
            <Text style={styles.cardDescription}>
              For society flat owners and tenants. Register with mobile OTP &amp; KYC documents, approve visitors, and create guest passes.
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={22} color={COLORS.inkMuted} />
        </TouchableOpacity>

        <Text testID="portal-selection-footer" style={styles.footerText}>
          Niravayak Global • SmartNivas v1.0
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.surfaceBase,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: "center",
    padding: 20,
  },
  headerBlock: {
    alignItems: "center",
    marginBottom: 24,
  },
  logoImage: {
    width: 210,
    height: 80,
    marginBottom: 12,
  },
  titleText: {
    fontSize: 22,
    fontWeight: "700",
    color: COLORS.inkPrimary,
    textAlign: "center",
    marginBottom: 6,
  },
  subtitleText: {
    fontSize: 13,
    color: COLORS.inkMuted,
    textAlign: "center",
    lineHeight: 19,
    paddingHorizontal: 12,
  },
  portalCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.surfaceCanvas,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    padding: 18,
    marginBottom: 14,
    gap: 14,
    ...SHADOWS.card,
  },
  iconBadge: {
    width: 54,
    height: 54,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  guardIconBadge: {
    backgroundColor: COLORS.successBg,
    borderWidth: 1,
    borderColor: COLORS.successBorder,
  },
  memberIconBadge: {
    backgroundColor: COLORS.primaryTint,
    borderWidth: 1,
    borderColor: COLORS.borderFocus,
  },
  cardBody: {
    flex: 1,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: COLORS.inkPrimary,
    marginBottom: 4,
  },
  cardDescription: {
    fontSize: 12,
    color: COLORS.inkSecondary,
    lineHeight: 17,
  },
  footerText: {
    textAlign: "center",
    fontSize: 11,
    color: COLORS.inkMuted,
    marginTop: 18,
  },
});
