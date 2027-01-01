import React from "react";
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Linking,
  ActivityIndicator,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { COLORS, SHADOWS } from "../theme/enterpriseTheme";

export default function ForceUpdateModal({
  visible,
  isMandatory = true,
  currentVersion = "1.0.0",
  requiredVersion = "1.0.0",
  message = "A newer version of Smart Nivas is required to continue. Please update the app.",
  storeUrl = "",
  isChecking = false,
  onRetryCheck,
  onDismissOptional,
}) {
  const handleOpenStore = async () => {
    if (!storeUrl) {
      return;
    }
    try {
      const canOpen = await Linking.canOpenURL(storeUrl);
      if (canOpen) {
        await Linking.openURL(storeUrl);
      }
    } catch (error) {
      console.warn("Failed to open update URL:", error);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={() => {
        if (!isMandatory && onDismissOptional) {
          onDismissOptional();
        }
      }}
    >
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <View style={styles.iconBadge}>
            <Ionicons
              name={isMandatory ? "cloud-download" : "arrow-up-circle"}
              size={30}
              color={COLORS.primary}
            />
          </View>

          <Text style={styles.title}>
            {isMandatory ? "Update Required" : "Update Available"}
          </Text>

          <Text style={styles.message}>{message}</Text>

          <View style={styles.versionRow}>
            <View style={styles.versionPill}>
              <Text style={styles.versionLabel}>Installed</Text>
              <Text style={styles.versionValue}>v{currentVersion}</Text>
            </View>
            <Ionicons
              name="arrow-forward"
              size={16}
              color={COLORS.inkMuted}
            />
            <View style={[styles.versionPill, styles.versionPillTarget]}>
              <Text style={styles.versionLabel}>
                {isMandatory ? "Minimum" : "Latest"}
              </Text>
              <Text style={[styles.versionValue, styles.versionValueTarget]}>
                v{requiredVersion}
              </Text>
            </View>
          </View>

          <TouchableOpacity
            testID="force-update-now-btn"
            style={styles.primaryButton}
            onPress={handleOpenStore}
            activeOpacity={0.85}
          >
            <Ionicons name="open-outline" size={18} color="#FFFFFF" />
            <Text style={styles.primaryButtonText}>Update Now</Text>
          </TouchableOpacity>

          <TouchableOpacity
            testID="force-update-check-again-btn"
            style={styles.secondaryButton}
            onPress={onRetryCheck}
            disabled={isChecking}
            activeOpacity={0.75}
          >
            {isChecking ? (
              <ActivityIndicator size="small" color={COLORS.primary} />
            ) : (
              <Text style={styles.secondaryButtonText}>Check Again</Text>
            )}
          </TouchableOpacity>

          {!isMandatory && onDismissOptional ? (
            <TouchableOpacity
              testID="force-update-later-btn"
              style={styles.dismissButton}
              onPress={onDismissOptional}
              activeOpacity={0.7}
            >
              <Text style={styles.dismissButtonText}>Later</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.72)",
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  card: {
    width: "100%",
    maxWidth: 380,
    backgroundColor: COLORS.surfaceCanvas,
    borderRadius: 16,
    padding: 24,
    alignItems: "center",
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    ...SHADOWS.floating,
  },
  iconBadge: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: COLORS.primaryTint,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },
  title: {
    fontSize: 20,
    fontWeight: "700",
    color: COLORS.inkPrimary,
    marginBottom: 8,
    textAlign: "center",
  },
  message: {
    fontSize: 14,
    lineHeight: 20,
    color: COLORS.inkSecondary,
    textAlign: "center",
    marginBottom: 18,
  },
  versionRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    marginBottom: 22,
  },
  versionPill: {
    backgroundColor: COLORS.surfaceMuted,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    alignItems: "center",
  },
  versionPillTarget: {
    backgroundColor: COLORS.primaryTint,
  },
  versionLabel: {
    fontSize: 11,
    color: COLORS.inkMuted,
    fontWeight: "500",
  },
  versionValue: {
    fontSize: 13,
    color: COLORS.inkPrimary,
    fontWeight: "700",
  },
  versionValueTarget: {
    color: COLORS.primary,
  },
  primaryButton: {
    width: "100%",
    backgroundColor: COLORS.primary,
    paddingVertical: 13,
    borderRadius: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    marginBottom: 10,
  },
  primaryButtonText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "600",
  },
  secondaryButton: {
    width: "100%",
    paddingVertical: 11,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    alignItems: "center",
    justifyContent: "center",
  },
  secondaryButtonText: {
    color: COLORS.inkPrimary,
    fontSize: 14,
    fontWeight: "600",
  },
  dismissButton: {
    marginTop: 10,
    paddingVertical: 6,
    paddingHorizontal: 12,
  },
  dismissButtonText: {
    color: COLORS.inkMuted,
    fontSize: 13,
    fontWeight: "500",
  },
});
