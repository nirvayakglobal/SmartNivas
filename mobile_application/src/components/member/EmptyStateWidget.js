import React from "react";
import { View, Text, TouchableOpacity, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { COLORS } from "../../theme/enterpriseTheme";

/**
 * EmptyStateWidget
 * Standardized empty state with vector illustration badge, title, description, and CTA button.
 */
export default function EmptyStateWidget({
  icon = "document-text-outline",
  title = "Nothing here yet",
  description = "",
  actionLabel,
  onAction,
}) {
  return (
    <View style={styles.card}>
      <View style={styles.illustrationCircle}>
        <View style={styles.innerCircle}>
          <Ionicons name={icon} size={28} color={COLORS.primary} />
        </View>
      </View>
      <Text style={styles.title}>{title}</Text>
      {description ? <Text style={styles.description}>{description}</Text> : null}
      {actionLabel && onAction ? (
        <TouchableOpacity
          testID="empty-state-cta-btn"
          style={styles.ctaBtn}
          onPress={onAction}
          activeOpacity={0.8}
        >
          <Text style={styles.ctaText}>{actionLabel}</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.surfaceCanvas,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    padding: 24,
    alignItems: "center",
    justifyContent: "center",
  },
  illustrationCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: COLORS.primaryTint,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 14,
  },
  innerCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: "#DBEAFE",
    alignItems: "center",
    justifyContent: "center",
  },
  title: {
    fontSize: 15,
    fontWeight: "800",
    color: COLORS.inkPrimary,
    textAlign: "center",
  },
  description: {
    fontSize: 12,
    color: COLORS.inkMuted,
    textAlign: "center",
    marginTop: 4,
    lineHeight: 18,
    maxWidth: 260,
  },
  ctaBtn: {
    marginTop: 14,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
  },
  ctaText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "700",
  },
});
