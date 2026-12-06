import React from "react";
import { View, Text, StyleSheet } from "react-native";
import { COLORS } from "../../theme/enterpriseTheme";

/**
 * Status color token map across Billing, Helpdesk Tickets, Amenities, Vehicles, Notices, and Staff.
 */
const STATUS_STYLES = {
  // Billing
  UNPAID: { bg: "#FEE2E2", text: "#DC2626", border: "#FECACA", label: "UNPAID" },
  PARTIALLY_PAID: { bg: "#FFEDD5", text: "#EA580C", border: "#FED7AA", label: "PARTIALLY PAID" },
  PAID: { bg: "#ECFDF5", text: "#059669", border: "#A7F3D0", label: "PAID" },
  OVERDUE: { bg: "#991B1B", text: "#FFFFFF", border: "#7F1D1D", label: "OVERDUE" },

  // Tickets
  OPEN: { bg: "#EFF6FF", text: "#2563EB", border: "#BFDBFE", label: "OPEN" },
  ASSIGNED: { bg: "#F3E8FF", text: "#7C3AED", border: "#DDD6FE", label: "ASSIGNED" },
  IN_PROGRESS: { bg: "#FFFBEB", text: "#D97706", border: "#FDE68A", label: "IN PROGRESS" },
  RESOLVED: { bg: "#ECFDF5", text: "#059669", border: "#A7F3D0", label: "RESOLVED" },
  CLOSED: { bg: "#F1F5F9", text: "#64748B", border: "#CBD5E1", label: "CLOSED" },

  // Amenities
  CONFIRMED: { bg: "#ECFDF5", text: "#059669", border: "#A7F3D0", label: "CONFIRMED" },
  PENDING_APPROVAL: { bg: "#FEFCE8", text: "#CA8A04", border: "#FEF08A", label: "PENDING APPROVAL" },
  CANCELLED: { bg: "#FEE2E2", text: "#DC2626", border: "#FECACA", label: "CANCELLED" },

  // Priorities
  CRITICAL: { bg: "#991B1B", text: "#FFFFFF", border: "#7F1D1D", label: "CRITICAL" },
  HIGH: { bg: "#FEE2E2", text: "#DC2626", border: "#FECACA", label: "HIGH" },
  NORMAL: { bg: "#F1F5F9", text: "#334155", border: "#CBD5E1", label: "NORMAL" },
  MEDIUM: { bg: "#FFFBEB", text: "#D97706", border: "#FDE68A", label: "MEDIUM" },
  LOW: { bg: "#F1F5F9", text: "#64748B", border: "#E2E8F0", label: "LOW" },

  // Vehicles / RFID
  ISSUED: { bg: "#ECFDF5", text: "#059669", border: "#A7F3D0", label: "RFID ISSUED" },
  PENDING_VERIFICATION: { bg: "#FEFCE8", text: "#CA8A04", border: "#FEF08A", label: "PENDING VERIFICATION" },

  // Notices & Documents
  AGM: { bg: "#EFF6FF", text: "#1D4ED8", border: "#BFDBFE", label: "AGM" },
  MAINTENANCE: { bg: "#FFFBEB", text: "#D97706", border: "#FDE68A", label: "MAINTENANCE" },
  EMERGENCY: { bg: "#FEE2E2", text: "#DC2626", border: "#FECACA", label: "EMERGENCY" },
  OWNER_ONLY: { bg: "#F3E8FF", text: "#7C3AED", border: "#DDD6FE", label: "Owner Only" },
  RESIDENT_TENANT: { bg: "#ECFDF5", text: "#059669", border: "#A7F3D0", label: "Resident / Tenant" },

  // Staff presence
  INSIDE: { bg: "#DCFCE7", text: "#15803D", border: "#86EFAC", label: "INSIDE" },
  OUTSIDE: { bg: "#F1F5F9", text: "#64748B", border: "#E2E8F0", label: "OUTSIDE" },
};

export function StatusBadge({ status, label, size = "sm", style }) {
  const key = String(status || "OPEN")
    .trim()
    .toUpperCase()
    .replace(/\s+/g, "_");
  const token = STATUS_STYLES[key] || {
    bg: COLORS.surfaceMuted,
    text: COLORS.inkSecondary,
    border: COLORS.borderSubtle,
    label: status || "UNKNOWN",
  };

  const displayLabel = label || token.label;
  const isMd = size === "md";

  return (
    <View
      style={[
        styles.badge,
        {
          backgroundColor: token.bg,
          borderColor: token.border,
          paddingHorizontal: isMd ? 12 : 8,
          paddingVertical: isMd ? 5 : 3,
        },
        style,
      ]}
    >
      <Text
        style={[
          styles.text,
          { color: token.text, fontSize: isMd ? 11 : 10 },
        ]}
        numberOfLines={1}
      >
        {displayLabel}
      </Text>
    </View>
  );
}

export const Chip = StatusBadge;
export default StatusBadge;

const styles = StyleSheet.create({
  badge: {
    borderRadius: 999,
    borderWidth: 1,
    alignSelf: "flex-start",
    alignItems: "center",
    justifyContent: "center",
  },
  text: {
    fontWeight: "800",
    letterSpacing: 0.3,
  },
});
