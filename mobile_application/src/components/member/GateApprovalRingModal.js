/**
 * Smart Nivas Full-Screen Gate Approval Ring Modal
 * Incoming-call style overlay shown when a visitor arrives at the gate
 * (triggered from foreground, background, or locked/closed state via Full-Screen Intent).
 */

import React, { useState } from "react";
import {
  Modal,
  View,
  Text,
  Image,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { COLORS, SHADOWS } from "../../theme/enterpriseTheme";
import {
  GATE_ACTION_ALLOW,
  GATE_ACTION_LEAVE_AT_GATE,
  GATE_ACTION_DENY,
  handleGateNotificationAction,
  dismissGateNotification,
} from "../../services/gateNotificationHandler";

export default function GateApprovalRingModal({
  visible,
  gateCallData,
  onClose,
}) {
  const [submittingAction, setSubmittingAction] = useState(null);

  if (!visible || !gateCallData) {
    return null;
  }

  const visitorName = gateCallData.visitor_full_name || "Visitor";
  const category = (gateCallData.visitor_category || "GUEST").toUpperCase();
  const flatLabel = gateCallData.flat_label || "Flat";
  const phone = gateCallData.visitor_phone_number || "";
  const company = gateCallData.company_brand_name || "";
  const vehicle = gateCallData.vehicle_registration_number || "";
  const photoUrl = gateCallData.visitor_photo_url || null;

  const submitDecision = async (actionId) => {
    if (submittingAction) {
      return;
    }
    setSubmittingAction(actionId);
    try {
      const result = await handleGateNotificationAction(actionId, gateCallData);
      if (!result.ok) {
        Alert.alert(
          "Action Failed",
          result?.data?.message || result?.error || "Could not submit gate decision."
        );
      }
      onClose?.();
    } finally {
      setSubmittingAction(null);
    }
  };

  const handleMuteAndMinimize = async () => {
    await dismissGateNotification(gateCallData.visit_log_id);
    onClose?.();
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
      statusBarTranslucent
      onRequestClose={handleMuteAndMinimize}
    >
      <SafeAreaView style={styles.container}>
        {/* Top Banner */}
        <View style={styles.topHeader}>
          <View style={styles.liveRow}>
            <View style={styles.liveDot} />
            <Text style={styles.brandTag}>SMARTNIVAS GATE CALL</Text>
          </View>
          <View style={styles.flatPill}>
            <Text style={styles.flatPillText}>{flatLabel}</Text>
          </View>
        </View>

        <Text style={styles.subtitleText}>
          Security Guard Request • Waiting at Gate
        </Text>

        {/* Center Visitor Card */}
        <View style={styles.centerContent}>
          <View style={[styles.avatarFrame, SHADOWS.floating]}>
            {photoUrl ? (
              <Image source={{ uri: photoUrl }} style={styles.avatarImage} />
            ) : (
              <View style={styles.avatarPlaceholder}>
                <Ionicons name="person" size={64} color={COLORS.inkPlaceholder} />
              </View>
            )}
          </View>

          <Text style={styles.visitorName}>{visitorName}</Text>

          <View style={styles.metaRow}>
            <View style={styles.categoryBadge}>
              <Text style={styles.categoryBadgeText}>{category}</Text>
            </View>
            {phone ? (
              <View style={styles.phoneRow}>
                <Ionicons name="call-outline" size={15} color={COLORS.inkMuted} />
                <Text style={styles.phoneText}>{phone}</Text>
              </View>
            ) : null}
          </View>

          {company || vehicle ? (
            <View style={[styles.detailsCard, SHADOWS.card]}>
              {company ? (
                <Text style={styles.detailItem}>Company: {company}</Text>
              ) : null}
              {vehicle ? (
                <Text style={styles.detailItem}>Vehicle: {vehicle}</Text>
              ) : null}
            </View>
          ) : null}
        </View>

        {/* Bottom Action Buttons */}
        <View style={styles.actionsSection}>
          <View style={styles.actionsRow}>
            <TouchableOpacity
              testID="gate-ring-allow-btn"
              style={[styles.actionBtn, styles.allowBtn]}
              onPress={() => submitDecision(GATE_ACTION_ALLOW)}
              disabled={Boolean(submittingAction)}
              activeOpacity={0.85}
            >
              {submittingAction === GATE_ACTION_ALLOW ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <>
                  <Ionicons name="checkmark-circle" size={24} color="#FFFFFF" />
                  <Text style={styles.allowBtnText}>Allow</Text>
                </>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              testID="gate-ring-at-gate-btn"
              style={[styles.actionBtn, styles.atGateBtn]}
              onPress={() => submitDecision(GATE_ACTION_LEAVE_AT_GATE)}
              disabled={Boolean(submittingAction)}
              activeOpacity={0.85}
            >
              {submittingAction === GATE_ACTION_LEAVE_AT_GATE ? (
                <ActivityIndicator color={COLORS.inkPrimary} />
              ) : (
                <>
                  <Ionicons name="cube-outline" size={22} color={COLORS.inkPrimary} />
                  <Text style={styles.atGateBtnText}>At Gate</Text>
                </>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              testID="gate-ring-deny-btn"
              style={[styles.actionBtn, styles.denyBtn]}
              onPress={() => submitDecision(GATE_ACTION_DENY)}
              disabled={Boolean(submittingAction)}
              activeOpacity={0.85}
            >
              {submittingAction === GATE_ACTION_DENY ? (
                <ActivityIndicator color="#DC2626" />
              ) : (
                <>
                  <Ionicons name="close-circle" size={24} color="#DC2626" />
                  <Text style={styles.denyBtnText}>Deny</Text>
                </>
              )}
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            testID="gate-ring-minimize-btn"
            style={styles.minimizeBtn}
            onPress={handleMuteAndMinimize}
            disabled={Boolean(submittingAction)}
          >
            <Text style={styles.minimizeBtnText}>Mute & Minimize</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F7F9FB",
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 24,
    justifyContent: "space-between",
  },
  topHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  liveRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  liveDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: "#16A34A",
    marginRight: 8,
  },
  brandTag: {
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 1,
    color: "#2563EB",
  },
  flatPill: {
    backgroundColor: "#EFF6FF",
    borderColor: "#BFDBFE",
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
  },
  flatPillText: {
    fontSize: 13,
    fontWeight: "700",
    color: "#1D4ED8",
  },
  subtitleText: {
    marginTop: 6,
    fontSize: 13,
    color: "#64748B",
  },
  centerContent: {
    alignItems: "center",
    justifyContent: "center",
    flex: 1,
    paddingVertical: 16,
  },
  avatarFrame: {
    width: 148,
    height: 148,
    borderRadius: 28,
    backgroundColor: "#FFFFFF",
    padding: 4,
    borderWidth: 2,
    borderColor: "#E2E8F0",
    marginBottom: 20,
  },
  avatarImage: {
    width: "100%",
    height: "100%",
    borderRadius: 22,
  },
  avatarPlaceholder: {
    flex: 1,
    borderRadius: 22,
    backgroundColor: "#F1F5F9",
    alignItems: "center",
    justifyContent: "center",
  },
  visitorName: {
    fontSize: 26,
    fontWeight: "700",
    color: "#0F172A",
    textAlign: "center",
  },
  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 10,
    gap: 10,
  },
  categoryBadge: {
    backgroundColor: "#EFF6FF",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#DBEAFE",
  },
  categoryBadgeText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#2563EB",
  },
  phoneRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  phoneText: {
    fontSize: 15,
    fontWeight: "500",
    color: "#334155",
  },
  detailsCard: {
    marginTop: 16,
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    paddingHorizontal: 16,
    paddingVertical: 10,
    minWidth: "70%",
    alignItems: "center",
  },
  detailItem: {
    fontSize: 13,
    color: "#475569",
    fontWeight: "500",
    marginVertical: 2,
  },
  actionsSection: {
    gap: 14,
  },
  actionsRow: {
    flexDirection: "row",
    gap: 10,
  },
  actionBtn: {
    flex: 1,
    borderRadius: 16,
    paddingVertical: 16,
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  allowBtn: {
    backgroundColor: "#16A34A",
  },
  allowBtnText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "700",
  },
  atGateBtn: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#CBD5E1",
  },
  atGateBtnText: {
    color: "#0F172A",
    fontSize: 14,
    fontWeight: "600",
  },
  denyBtn: {
    backgroundColor: "#FEF2F2",
    borderWidth: 1,
    borderColor: "#FECACA",
  },
  denyBtnText: {
    color: "#DC2626",
    fontSize: 15,
    fontWeight: "700",
  },
  minimizeBtn: {
    alignItems: "center",
    paddingVertical: 8,
  },
  minimizeBtnText: {
    fontSize: 14,
    fontWeight: "500",
    color: "#64748B",
  },
});
