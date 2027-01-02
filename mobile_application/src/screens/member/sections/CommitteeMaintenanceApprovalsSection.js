import React, { useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  Image,
  Modal,
  TextInput,
  StyleSheet,
  ActivityIndicator,
  Alert,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { COLORS, SHADOWS } from "../../../theme/enterpriseTheme";
import { mobileApiRequest } from "../../../services/apiClient";

export default function CommitteeMaintenanceApprovalsSection({
  submissions = [],
  loading = false,
  onRefresh,
  showToast,
}) {
  const [selectedIds, setSelectedIds] = useState([]);
  const [processing, setProcessing] = useState(false);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [rejectTarget, setRejectTarget] = useState(null);
  const [rejectReason, setRejectReason] = useState("");

  const pendingList = submissions.filter((s) => s.approval_status === "PENDING");

  const toggleSelect = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const toggleSelectAll = () => {
    if (selectedIds.length === pendingList.length && pendingList.length > 0) {
      setSelectedIds([]);
    } else {
      setSelectedIds(pendingList.map((s) => s.submission_id));
    }
  };

  const handleApproveSingle = async (submissionId) => {
    setProcessing(true);
    const res = await mobileApiRequest(
      `/api/member/committee/payment-submissions/${submissionId}/approve`,
      { method: "POST" }
    );
    setProcessing(false);
    if (res.ok && res.data?.success) {
      showToast?.({ type: "success", message: res.data.message || "Payment approved!" });
      setSelectedIds((prev) => prev.filter((id) => id !== submissionId));
      onRefresh?.();
    } else {
      Alert.alert("Approval Failed", res.data?.message || "Could not approve payment.");
    }
  };

  const handleBulkApprove = async (approveAll = false) => {
    setProcessing(true);
    const res = await mobileApiRequest(
      "/api/member/committee/payment-submissions/bulk-approve",
      {
        method: "POST",
        body: JSON.stringify({
          submission_ids: approveAll ? [] : selectedIds,
          approve_all_pending: approveAll,
        }),
      }
    );
    setProcessing(false);
    if (res.ok && res.data?.success) {
      showToast?.({ type: "success", message: res.data.message || "Approved all selected!" });
      setSelectedIds([]);
      onRefresh?.();
    } else {
      Alert.alert("Bulk Approval", res.data?.message || "Could not complete bulk approval.");
    }
  };

  const handleConfirmReject = async () => {
    if (!rejectTarget) return;
    setProcessing(true);
    const res = await mobileApiRequest(
      `/api/member/committee/payment-submissions/${rejectTarget.submission_id}/reject`,
      {
        method: "POST",
        body: JSON.stringify({ rejection_reason: rejectReason }),
      }
    );
    setProcessing(false);
    setRejectTarget(null);
    setRejectReason("");
    if (res.ok && res.data?.success) {
      showToast?.({ type: "info", message: "Payment proof rejected." });
      onRefresh?.();
    } else {
      Alert.alert("Error", res.data?.message || "Could not reject submission.");
    }
  };

  return (
    <View testID="committee-approvals-section" style={[styles.card, SHADOWS.card]}>
      <View style={styles.headerRow}>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>Maintenance Approvals</Text>
          <Text testID="committee-approvals-pending-count" style={styles.subtitle}>
            {pendingList.length} pending resident payment proof(s)
          </Text>
        </View>
        {pendingList.length > 0 && (
          <TouchableOpacity
            testID="committee-approvals-select-all-btn"
            style={styles.selectAllBtn}
            onPress={toggleSelectAll}
            disabled={processing}
          >
            <Ionicons
              name={
                selectedIds.length === pendingList.length
                  ? "checkbox"
                  : "square-outline"
              }
              size={16}
              color={COLORS.primary}
            />
            <Text style={styles.selectAllText}>Select All</Text>
          </TouchableOpacity>
        )}
      </View>

      {pendingList.length > 0 && (
        <View style={styles.bulkActionsRow}>
          {selectedIds.length > 0 && (
            <TouchableOpacity
              testID="committee-approvals-approve-selected-btn"
              style={[styles.bulkBtn, { backgroundColor: "#059669" }]}
              onPress={() => handleBulkApprove(false)}
              disabled={processing}
            >
              <Ionicons name="checkmark-done" size={15} color="#FFFFFF" />
              <Text style={styles.bulkBtnText}>
                Approve Selected ({selectedIds.length})
              </Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity
            testID="committee-approvals-approve-all-btn"
            style={[styles.bulkBtn, { backgroundColor: COLORS.primary }]}
            onPress={() => handleBulkApprove(true)}
            disabled={processing}
          >
            <Ionicons name="shield-checkmark" size={15} color="#FFFFFF" />
            <Text style={styles.bulkBtnText}>
              Approve All ({pendingList.length})
            </Text>
          </TouchableOpacity>
        </View>
      )}

      {loading || processing ? (
        <ActivityIndicator
          testID="committee-approvals-loading"
          size="small"
          color={COLORS.primary}
          style={{ marginVertical: 14 }}
        />
      ) : pendingList.length === 0 ? (
        <Text testID="committee-approvals-empty-text" style={styles.emptyText}>
          All maintenance payment proofs have been reviewed.
        </Text>
      ) : (
        pendingList.map((item) => {
          const isChecked = selectedIds.includes(item.submission_id);
          return (
            <View
              key={String(item.submission_id)}
              testID={`committee-approval-card-${item.submission_id}`}
              style={styles.itemCard}
            >
              <View style={styles.itemTopRow}>
                <TouchableOpacity
                  testID={`committee-approval-checkbox-${item.submission_id}`}
                  style={styles.checkWrap}
                  onPress={() => toggleSelect(item.submission_id)}
                >
                  <Ionicons
                    name={isChecked ? "checkbox" : "square-outline"}
                    size={20}
                    color={isChecked ? COLORS.primary : COLORS.inkMuted}
                  />
                </TouchableOpacity>
                <View style={{ flex: 1 }}>
                  <Text style={styles.flatTitle}>
                    {item.wing_name}-{item.flat_number} · {item.resident_name || "Resident"}
                  </Text>
                  <Text style={styles.metaText}>
                    {item.billing_period_label} ({item.invoice_number})
                  </Text>
                </View>
                <Text style={styles.amountText}>
                  ₹{Number(item.amount_paid_inr || 0).toLocaleString("en-IN")}
                </Text>
              </View>

              <View style={styles.refRow}>
                <Text style={styles.refText}>
                  {item.payment_mode} · UTR: {item.transaction_reference || "—"} · {item.payment_date}
                </Text>
                {item.screenshot_url ? (
                  <TouchableOpacity
                    testID={`committee-approval-view-proof-${item.submission_id}`}
                    onPress={() => setPreviewUrl(item.screenshot_url)}
                  >
                    <Text style={styles.proofLink}>View Proof</Text>
                  </TouchableOpacity>
                ) : null}
              </View>

              <View style={styles.actionRow}>
                <TouchableOpacity
                  testID={`committee-approval-approve-${item.submission_id}`}
                  style={[styles.actionBtn, styles.approveBtn]}
                  onPress={() => handleApproveSingle(item.submission_id)}
                >
                  <Ionicons name="checkmark" size={14} color="#FFFFFF" />
                  <Text style={styles.approveBtnText}>Approve &amp; Issue Receipt</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  testID={`committee-approval-reject-${item.submission_id}`}
                  style={[styles.actionBtn, styles.rejectBtn]}
                  onPress={() => setRejectTarget(item)}
                >
                  <Ionicons name="close" size={14} color="#B91C1C" />
                  <Text style={styles.rejectBtnText}>Reject</Text>
                </TouchableOpacity>
              </View>
            </View>
          );
        })
      )}

      {/* Screenshot Preview Modal */}
      <Modal
        visible={Boolean(previewUrl)}
        transparent
        animationType="fade"
        onRequestClose={() => setPreviewUrl(null)}
      >
        <View style={styles.modalBackdrop}>
          <View testID="committee-approval-preview-modal" style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Payment Screenshot</Text>
              <TouchableOpacity
                testID="committee-approval-preview-close-btn"
                onPress={() => setPreviewUrl(null)}
              >
                <Ionicons name="close" size={22} color={COLORS.inkMuted} />
              </TouchableOpacity>
            </View>
            {previewUrl && (
              <Image
                testID="committee-approval-preview-image"
                source={{ uri: previewUrl }}
                style={styles.previewImg}
                resizeMode="contain"
              />
            )}
          </View>
        </View>
      </Modal>

      {/* Reject Reason Modal */}
      <Modal
        visible={Boolean(rejectTarget)}
        transparent
        animationType="fade"
        onRequestClose={() => setRejectTarget(null)}
      >
        <View style={styles.modalBackdrop}>
          <View testID="committee-approval-reject-modal" style={styles.modalCard}>
            <Text style={styles.modalTitle}>
              Reject Proof ({rejectTarget?.wing_name}-{rejectTarget?.flat_number})
            </Text>
            <TextInput
              testID="committee-approval-reject-reason-input"
              style={styles.reasonInput}
              placeholder="Reason (e.g., UTR not matched in bank statement)"
              placeholderTextColor="#94A3B8"
              multiline
              value={rejectReason}
              onChangeText={setRejectReason}
            />
            <View style={styles.actionRow}>
              <TouchableOpacity
                testID="committee-approval-reject-cancel-btn"
                style={[styles.actionBtn, { backgroundColor: "#F1F5F9" }]}
                onPress={() => {
                  setRejectTarget(null);
                  setRejectReason("");
                }}
              >
                <Text style={{ color: "#334155", fontWeight: "700", fontSize: 12 }}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                testID="committee-approval-reject-confirm-btn"
                style={[styles.actionBtn, { backgroundColor: "#DC2626" }]}
                onPress={handleConfirmReject}
              >
                <Text style={{ color: "#FFFFFF", fontWeight: "700", fontSize: 12 }}>Confirm Reject</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    padding: 14,
    marginBottom: 12,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 10,
  },
  title: {
    fontSize: 15,
    fontWeight: "800",
    color: "#0F172A",
  },
  subtitle: {
    fontSize: 12,
    color: "#64748B",
    marginTop: 2,
  },
  selectAllBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: "#EFF6FF",
  },
  selectAllText: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.primary,
  },
  bulkActionsRow: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 10,
  },
  bulkBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 9,
    borderRadius: 10,
  },
  bulkBtnText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "800",
  },
  emptyText: {
    fontSize: 12,
    color: "#64748B",
    textAlign: "center",
    paddingVertical: 14,
  },
  itemCard: {
    borderWidth: 1,
    borderColor: "#E2E8F0",
    borderRadius: 12,
    padding: 11,
    marginBottom: 8,
    backgroundColor: "#F8FAFC",
  },
  itemTopRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  checkWrap: {
    padding: 2,
  },
  flatTitle: {
    fontSize: 13,
    fontWeight: "800",
    color: "#0F172A",
  },
  metaText: {
    fontSize: 11,
    color: "#64748B",
    marginTop: 1,
  },
  amountText: {
    fontSize: 14,
    fontWeight: "800",
    color: "#0F172A",
  },
  refRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 8,
    paddingTop: 7,
    borderTopWidth: 1,
    borderTopColor: "#E2E8F0",
  },
  refText: {
    fontSize: 11,
    color: "#334155",
    flex: 1,
  },
  proofLink: {
    fontSize: 11,
    fontWeight: "700",
    color: COLORS.primary,
    marginLeft: 8,
  },
  actionRow: {
    flexDirection: "row",
    gap: 8,
    marginTop: 9,
  },
  actionBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    paddingVertical: 8,
    borderRadius: 9,
  },
  approveBtn: {
    backgroundColor: "#059669",
  },
  approveBtnText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "700",
  },
  rejectBtn: {
    backgroundColor: "#FEF2F2",
    borderWidth: 1,
    borderColor: "#FECACA",
  },
  rejectBtnText: {
    color: "#B91C1C",
    fontSize: 12,
    fontWeight: "700",
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.65)",
    justifyContent: "center",
    padding: 18,
  },
  modalCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 16,
    gap: 10,
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  modalTitle: {
    fontSize: 15,
    fontWeight: "800",
    color: "#0F172A",
  },
  previewImg: {
    width: "100%",
    height: 360,
    borderRadius: 10,
    backgroundColor: "#F1F5F9",
  },
  reasonInput: {
    borderWidth: 1,
    borderColor: "#E2E8F0",
    borderRadius: 10,
    padding: 10,
    minHeight: 76,
    fontSize: 12,
    color: "#0F172A",
    textAlignVertical: "top",
  },
});
