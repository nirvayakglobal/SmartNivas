import React, { useEffect } from "react";
import { View, Text, TouchableOpacity, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { COLORS, SHADOWS } from "../../theme/enterpriseTheme";

/**
 * Lightweight non-blocking toast banner for optimistic rollbacks, payment updates, and confirmations.
 */
export default function ToastBanner({ toast, onDismiss }) {
  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => {
      onDismiss?.();
    }, toast.duration || 3600);
    return () => clearTimeout(timer);
  }, [toast, onDismiss]);

  if (!toast) return null;

  const isError = toast.type === "error";
  const isWarning = toast.type === "warning";
  const bg = isError ? "#991B1B" : isWarning ? "#92400E" : "#0F172A";
  const iconName = isError
    ? "alert-circle"
    : isWarning
    ? "warning"
    : "checkmark-circle";

  return (
    <View style={[styles.container, SHADOWS.floating, { backgroundColor: bg }]}>
      <Ionicons name={iconName} size={18} color="#FFFFFF" />
      <Text style={styles.message} numberOfLines={2}>
        {toast.message}
      </Text>
      <TouchableOpacity testID="toast-dismiss-btn" accessibilityLabel="Dismiss notification" onPress={onDismiss} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
        <Ionicons name="close" size={16} color="#CBD5E1" />
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: "absolute",
    top: 64,
    left: 16,
    right: 16,
    zIndex: 999,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  message: {
    flex: 1,
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "600",
    lineHeight: 18,
  },
});
