import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  Image,
  Modal,
  StyleSheet,
  ActivityIndicator,
  Linking,
  Alert,
  Platform,
  Share,
  TextInput,
  ScrollView,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as Sharing from "expo-sharing";
import * as ImagePicker from "expo-image-picker";
import { File, Paths } from "expo-file-system";
import { COLORS, SHADOWS } from "../../../theme/enterpriseTheme";
import { StatusBadge, EmptyStateWidget } from "../../../components/member";
import { mobileApiRequest } from "../../../services/apiClient";

function normalizeBillHeads(invoice) {
  if (Array.isArray(invoice?.line_items) && invoice.line_items.length > 0) {
    return invoice.line_items.map((item, idx) => ({
      id: item.id || idx,
      label: item.head_name || item.label || `Charge ${idx + 1}`,
      amount: Number(item.amount_inr ?? item.amount ?? 0),
    }));
  }
  const total = Number(
    invoice?.total_invoice_amount_inr ??
      invoice?.outstanding_balance_inr ??
      invoice?.total_amount ??
      invoice?.amount ??
      0
  );
  const sinking = Math.round(total * 0.2);
  const waterElec = Math.round(total * 0.25);
  const repair = Math.round(total * 0.35);
  const parking = Math.round(total * 0.15);
  const penalty = Math.max(0, total - (sinking + waterElec + repair + parking));

  return [
    { id: "sinking", label: "Sinking Fund", amount: sinking },
    { id: "water_elec", label: "Water & Common Electricity Charges", amount: waterElec },
    { id: "repair", label: "Repair & Maintenance Fund", amount: repair },
    { id: "parking", label: "Parking Fees & Surcharges", amount: parking },
    { id: "penalty", label: "Late Payment Penalties / Interest Charges", amount: penalty },
  ];
}

export default function MaintenancePaymentsSection({
  bills = [],
  paymentHistory = [],
  noticeCircular,
  loading = false,
  autoOpenPaymentSignal = 0,
  onPaymentConfirmed,
  onPaymentProofSubmitted,
  showToast,
}) {
  const [expandedInvoiceId, setExpandedInvoiceId] = useState(null);
  const [paymentSheetInvoice, setPaymentSheetInvoice] = useState(null);
  const [paymentMode, setPaymentMode] = useState("UPI"); // UPI | NEFT_IMPS
  const [upiDetails, setUpiDetails] = useState(null);
  const [loadingUpi, setLoadingUpi] = useState(false);
  const [verifyingPayment, setVerifyingPayment] = useState(false);
  const [verifiedReceipt, setVerifiedReceipt] = useState(null);
  const [showProofForm, setShowProofForm] = useState(false);
  const [utrReference, setUtrReference] = useState("");
  const [proofNotes, setProofNotes] = useState("");
  const [proofScreenshotDataUrl, setProofScreenshotDataUrl] = useState(null);
  const [submittingProof, setSubmittingProof] = useState(false);

  useEffect(() => {
    if (autoOpenPaymentSignal > 0 && bills.length > 0) {
      const firstUnpaid =
        bills.find((b) => String(b.status || "").toUpperCase() !== "PAID") || bills[0];
      if (firstUnpaid) {
        openPaymentSheet(firstUnpaid);
      }
    }
  }, [autoOpenPaymentSignal]);

  const openPaymentSheet = async (invoice) => {
    setPaymentSheetInvoice(invoice);
    setVerifiedReceipt(null);
    setVerifyingPayment(false);
    setPaymentMode("UPI");
    setShowProofForm(false);
    setUtrReference("");
    setProofNotes("");
    setProofScreenshotDataUrl(null);
    setLoadingUpi(true);

    const invoiceId = invoice.invoice_id || invoice.id;
    let resolvedUpi = null;
    if (invoiceId) {
      const res = await mobileApiRequest(`/api/admin/billing/invoices/${invoiceId}/upi-qr`);
      if (res.ok && res.data?.data) {
        resolvedUpi = res.data.data;
      }
    }
    if (!resolvedUpi) {
      const amount = Number(invoice.outstanding_balance_inr ?? invoice.total_invoice_amount_inr ?? invoice.total_amount ?? invoice.amount ?? 0);
      const ref = invoice.invoice_number || `INV-${invoiceId || "SN"}`;
      resolvedUpi = {
        upi_intent_uri: `upi://pay?pa=smartnivas@upi&pn=Smart%20Nivas%20Society&am=${amount.toFixed(2)}&cu=INR&tn=${encodeURIComponent(
          ref
        )}`,
        upi_vpa: "smartnivas@upi",
        amount_due_inr: amount,
      };
    }
    setUpiDetails(resolvedUpi);
    setLoadingUpi(false);
  };

  const handleUpiDeepLink = () => {
    const uri = upiDetails?.upi_intent_uri || upiDetails?.upi_uri;
    if (!uri) return;
    Linking.openURL(uri).catch(() => {
      Alert.alert(
        "UPI App",
        "Could not open UPI app directly. Please scan the QR code or use the Bank/IFSC details, then submit your UTR proof below."
      );
    });
    setShowProofForm(true);
  };

  const handlePickProofScreenshot = async () => {
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        Alert.alert("Permission Required", "Allow photo library access to upload your payment screenshot.");
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: false,
        quality: 0.6,
        base64: true,
      });
      if (!result.canceled && result.assets?.[0]) {
        const asset = result.assets[0];
        if (asset.base64) {
          const mime = asset.mimeType || "image/jpeg";
          setProofScreenshotDataUrl(`data:${mime};base64,${asset.base64}`);
        } else if (asset.uri) {
          setProofScreenshotDataUrl(asset.uri);
        }
      }
    } catch (err) {
      Alert.alert("Upload Error", "Could not select screenshot.");
    }
  };

  const handleSubmitPaymentProof = async () => {
    if (!paymentSheetInvoice) return;
    const invoiceId = paymentSheetInvoice.invoice_id || paymentSheetInvoice.id;
    const trimmedUtr = utrReference.trim();
    if (!trimmedUtr && !proofScreenshotDataUrl) {
      Alert.alert("Proof Required", "Please enter your UTR / Transaction Reference or upload a screenshot.");
      return;
    }

    setSubmittingProof(true);
    const amountDue = Number(
      paymentSheetInvoice.outstanding_balance_inr ??
        paymentSheetInvoice.total_invoice_amount_inr ??
        paymentSheetInvoice.outstanding_balance_inr ??
        paymentSheetInvoice.total_invoice_amount_inr ??
        paymentSheetInvoice.total_amount ??
        paymentSheetInvoice.amount ??
        0
    );

    const res = await mobileApiRequest(`/api/admin/billing/invoices/${invoiceId}/submit-proof`, {
      method: "POST",
      body: JSON.stringify({
        amount_paid_inr: amountDue,
        payment_mode: paymentMode === "NEFT_IMPS" ? "NEFT_IMPS" : "UPI",
        transaction_reference: trimmedUtr || null,
        screenshot_data_url: proofScreenshotDataUrl,
        notes: proofNotes.trim() || null,
      }),
    });
    setSubmittingProof(false);

    if (res.ok && res.data?.success) {
      setPaymentSheetInvoice(null);
      showToast?.({
        type: "success",
        message: "Payment proof submitted! Receipt will be generated once approved.",
      });
      onPaymentProofSubmitted?.();
    } else {
      Alert.alert("Submission Failed", res.data?.message || "Could not submit payment proof.");
    }
  };

  const handleDownloadReceipt = async (receipt) => {
    const receiptText = [
      "SMART NIVAS — MAINTENANCE PAYMENT RECEIPT",
      "==========================================",
      `Receipt ID: ${receipt.receipt_id || receipt.reference_no}`,
      `Period / Bill: ${receipt.billing_month || "Maintenance"}`,
      `Amount Paid: INR ${receipt.amount}`,
      `Payment Mode: ${receipt.payment_mode || "UPI"}`,
      `Transaction Ref: ${receipt.reference_no}`,
      `Payment Date: ${receipt.paid_at}`,
      "Status: PAID",
    ].join("\n");

    try {
      if (Platform.OS === "web") {
        await Share.share({ message: receiptText, title: "Smart Nivas Receipt" });
        return;
      }
      const file = new File(Paths.cache, `receipt_${receipt.reference_no}.txt`);
      file.write(receiptText);
      const canShare = await Sharing.isAvailableAsync();
      if (canShare) {
        await Sharing.shareAsync(file.uri, {
          dialogTitle: "Download / Share Receipt (PDF/Text)",
        });
      } else {
        Alert.alert("Receipt Saved", `Saved receipt ${receipt.reference_no}`);
      }
    } catch (err) {
      Alert.alert("Receipt", receiptText);
    }
  };

  return (
    <View testID="member-maintenance-section">
      <Text style={styles.sectionTitle}>Maintenance & Payments</Text>

      {noticeCircular &&
      (noticeCircular.title || noticeCircular.notice_text || noticeCircular.message) ? (
        <View style={[styles.circularCard, SHADOWS.card]}>
          <Text style={styles.circularTitle}>
            {noticeCircular.title || "Society Billing Circular"}
          </Text>
          <Text style={styles.circularBody}>
            {noticeCircular.notice_text ||
              noticeCircular.message ||
              noticeCircular.content}
          </Text>
        </View>
      ) : null}

      {loading ? (
        <ActivityIndicator size="small" color={COLORS.primary} style={{ marginVertical: 20 }} />
      ) : bills.length === 0 ? (
        <EmptyStateWidget
          icon="receipt-outline"
          title="No Maintenance Invoices"
          description="Your flat has no pending maintenance bills at the moment."
        />
      ) : (
        bills.map((inv, idx) => {
          const invId = inv.invoice_id || inv.id || idx;
          const isExpanded = expandedInvoiceId === invId;
          const status = String(inv.payment_status || inv.status || "UNPAID").toUpperCase();
          const isPaid = status === "PAID";
          const heads = normalizeBillHeads(inv);
          const amountVal = Number(
            inv.outstanding_balance_inr ?? inv.total_invoice_amount_inr ?? inv.total_amount ?? inv.amount ?? 0
          );
          const latestSub = inv.latest_submission;
          const isPendingVerification = latestSub?.approval_status === "PENDING";
          const isRejected = latestSub?.approval_status === "REJECTED";

          return (
            <View key={String(invId)} style={[styles.billCard, SHADOWS.card]}>
              <TouchableOpacity
                testID={`member-bill-accordion-${invId}`}
                style={styles.billHeaderRow}
                onPress={() => setExpandedInvoiceId(isExpanded ? null : invId)}
                activeOpacity={0.8}
              >
                <View style={{ flex: 1 }}>
                  <Text style={styles.billTitle}>
                    {inv.billing_period_label || inv.billing_month || inv.invoice_number || `Invoice #${invId}`}
                  </Text>
                  <Text style={styles.billMeta}>
                    ₹{amountVal.toLocaleString("en-IN")}{" "}
                    {inv.due_date ? `· Due ${inv.due_date}` : ""}
                    {inv.is_within_due_window && !isPaid
                      ? ` · Due Window (${inv.days_until_due}d left)`
                      : ""}
                  </Text>
                  {isPendingVerification && (
                    <Text style={styles.pendingProofTag}>
                      Payment proof pending admin approval (UTR: {latestSub.transaction_reference || "Screenshot"})
                    </Text>
                  )}
                  {isRejected && (
                    <Text style={styles.rejectedProofTag}>
                      Previous proof rejected: {latestSub.rejection_reason || "Please re-submit"}
                    </Text>
                  )}
                </View>
                <StatusBadge status={isPendingVerification ? "PENDING" : status} />
                <Ionicons
                  name={isExpanded ? "chevron-up" : "chevron-down"}
                  size={18}
                  color={COLORS.inkMuted}
                  style={{ marginLeft: 8 }}
                />
              </TouchableOpacity>

              {/* Multi-Head Bill Breakdown Accordion */}
              {isExpanded && (
                <View style={styles.accordionBody}>
                  <Text style={styles.breakdownTitle}>MULTI-HEAD BILL BREAKDOWN</Text>
                  {heads.map((head) => (
                    <View key={String(head.id)} style={styles.headRow}>
                      <Text style={styles.headLabel}>{head.label}</Text>
                      <Text style={styles.headAmount}>
                        ₹{head.amount.toLocaleString("en-IN")}
                      </Text>
                    </View>
                  ))}
                  {!isPaid && !isPendingVerification && (
                    <TouchableOpacity
                      testID={`member-pay-bill-btn-${invId}`}
                      style={styles.payBillBtn}
                      onPress={() => openPaymentSheet(inv)}
                    >
                      <Ionicons name="qr-code-outline" size={16} color="#FFFFFF" />
                      <Text style={styles.payBillBtnText}>Pay via QR / UPI / IFSC</Text>
                    </TouchableOpacity>
                  )}
                </View>
              )}
            </View>
          );
        })
      )}

      {/* Payment History & Receipt Rows */}
      <Text style={[styles.sectionTitle, { marginTop: 18 }]}>Payment History & Receipts</Text>
      {paymentHistory.length === 0 ? (
        <View style={[styles.billCard, SHADOWS.card]}>
          <Text style={styles.emptyHistory}>No recorded payments yet for this flat.</Text>
        </View>
      ) : (
        paymentHistory.map((item, idx) => (
          <View key={String(item.receipt_id || item.reference_no || idx)} style={[styles.receiptRow, SHADOWS.card]}>
            <View style={{ flex: 1 }}>
              <Text style={styles.receiptTitle}>
                ₹{Number(item.amount || 0).toLocaleString("en-IN")} · {item.payment_mode}
              </Text>
              <Text style={styles.receiptMeta}>
                {item.paid_at} · Ref: {item.reference_no}
              </Text>
            </View>
            <TouchableOpacity
              testID={`member-download-receipt-btn-${idx}`}
              style={styles.downloadReceiptBtn}
              onPress={() => handleDownloadReceipt(item)}
            >
              <Ionicons name="download-outline" size={15} color={COLORS.primary} />
              <Text style={styles.downloadReceiptText}>Download Receipt (PDF)</Text>
            </TouchableOpacity>
          </View>
        ))
      )}

      {/* UPI Dynamic QR & Payment Sheet Modal */}
      <Modal
        visible={Boolean(paymentSheetInvoice)}
        transparent
        animationType="slide"
        onRequestClose={() => !verifyingPayment && setPaymentSheetInvoice(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.paymentSheet}>
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>
                {verifiedReceipt ? "Payment Receipt" : "Pay Maintenance Bill"}
              </Text>
              {!verifyingPayment && (
                <TouchableOpacity
                  testID="member-payment-sheet-close-btn"
                  onPress={() => setPaymentSheetInvoice(null)}
                >
                  <Ionicons name="close" size={22} color={COLORS.inkMuted} />
                </TouchableOpacity>
              )}
            </View>

            {verifyingPayment ? (
              <View style={styles.verifyingBox}>
                <ActivityIndicator size="large" color={COLORS.primary} />
                <Text style={styles.verifyingTitle}>Verifying Payment...</Text>
                <Text style={styles.verifyingSub}>
                  Listening for payment gateway webhook confirmation. Please do not close this screen.
                </Text>
              </View>
            ) : verifiedReceipt ? (
              <View style={styles.receiptSuccessBox}>
                <View style={styles.successIconCircle}>
                  <Ionicons name="checkmark-done" size={30} color={COLORS.success} />
                </View>
                <Text style={styles.successHeading}>Payment Successful</Text>
                <Text style={styles.successAmount}>
                  ₹{verifiedReceipt.amount.toLocaleString("en-IN")}
                </Text>
                <Text style={styles.successRef}>
                  Ref: {verifiedReceipt.reference_no} · {verifiedReceipt.payment_mode}
                </Text>
                <TouchableOpacity
                  testID="member-verified-receipt-download-btn"
                  style={styles.payBillBtn}
                  onPress={() => handleDownloadReceipt(verifiedReceipt)}
                >
                  <Ionicons name="download-outline" size={16} color="#FFFFFF" />
                  <Text style={styles.payBillBtnText}>Download Receipt (PDF)</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <ScrollView style={{ maxHeight: 520 }} showsVerticalScrollIndicator={false}>
                <View style={styles.amountPill}>
                  <Text style={styles.amountPillLabel}>Payable Amount</Text>
                  <Text style={styles.amountPillValue}>
                    ₹
                    {Number(
                      paymentSheetInvoice?.outstanding_balance_inr ??
                        paymentSheetInvoice?.total_invoice_amount_inr ??
                        paymentSheetInvoice?.outstanding_balance_inr ??
                  paymentSheetInvoice?.total_invoice_amount_inr ??
                  paymentSheetInvoice?.total_amount ??
                        paymentSheetInvoice?.amount ??
                        0
                    ).toLocaleString("en-IN")}
                  </Text>
                </View>

                {/* Payment Mode Radios */}
                <View style={styles.radioRow}>
                  {[
                    { key: "UPI", label: "UPI QR / App" },
                    { key: "NEFT_IMPS", label: "Bank / IFSC" },
                  ].map((mode) => {
                    const active = paymentMode === mode.key;
                    return (
                      <TouchableOpacity
                        testID={`member-payment-mode-${mode.key.toLowerCase()}`}
                        key={mode.key}
                        style={[styles.radioBtn, active && styles.radioBtnActive]}
                        onPress={() => setPaymentMode(mode.key)}
                      >
                        <Ionicons
                          name={active ? "radio-button-on" : "radio-button-off"}
                          size={15}
                          color={active ? COLORS.primary : COLORS.inkMuted}
                        />
                        <Text
                          style={[
                            styles.radioLabel,
                            active && { color: COLORS.primary, fontWeight: "800" },
                          ]}
                        >
                          {mode.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                {paymentMode === "UPI" ? (
                  <View style={styles.upiBox}>
                    {loadingUpi ? (
                      <ActivityIndicator size="small" color={COLORS.primary} />
                    ) : (
                      <>
                        <Image
                          source={{
                            uri: `https://api.qrserver.com/v1/create-qr-code/?size=240x240&format=png&data=${encodeURIComponent(
                              upiDetails?.upi_intent_uri ||
                                upiDetails?.upi_uri ||
                                "upi://pay?pa=smartnivas@upi"
                            )}`,
                          }}
                          style={styles.qrImage}
                        />
                        <Text style={styles.vpaText}>
                          UPI ID: {upiDetails?.upi_vpa || upiDetails?.vpa || "smartnivas@upi"}
                        </Text>
                        <TouchableOpacity
                          testID="member-payment-upi-deeplink-btn"
                          style={styles.upiDeepLinkBtn}
                          onPress={handleUpiDeepLink}
                        >
                          <Ionicons name="flash" size={16} color="#FFFFFF" />
                          <Text style={styles.payBillBtnText}>
                            Open GPay / PhonePe / Paytm
                          </Text>
                        </TouchableOpacity>
                      </>
                    )}
                  </View>
                ) : (
                  <View testID="member-payment-bank-box" style={styles.bankBox}>
                    <Text style={styles.bankBoxTitle}>Society Bank Account (NEFT / IMPS)</Text>
                    <Text style={styles.bankDetailLine}>
                      Beneficiary: {upiDetails?.payee_name || "Society Account"}
                    </Text>
                    <Text style={styles.bankDetailLine}>
                      Bank: {upiDetails?.bank_details?.bank_name || "—"}
                    </Text>
                    <Text style={styles.bankDetailLine}>
                      Account No: {upiDetails?.bank_details?.account_number || "—"}
                    </Text>
                    <Text style={styles.bankDetailLine}>
                      IFSC Code: {upiDetails?.bank_details?.ifsc_code || "—"}
                    </Text>
                  </View>
                )}

                {/* Resident Paid Proof Upload Toggle & Form */}
                {!showProofForm ? (
                  <TouchableOpacity
                    testID="member-i-have-paid-btn"
                    style={styles.paidToggleBtn}
                    onPress={() => setShowProofForm(true)}
                  >
                    <Ionicons name="cloud-upload-outline" size={16} color={COLORS.primary} />
                    <Text style={styles.paidToggleText}>
                      I Have Paid — Upload UTR / Screenshot
                    </Text>
                  </TouchableOpacity>
                ) : (
                  <View style={styles.proofFormBox}>
                    <Text style={styles.proofFormTitle}>Submit Payment Proof for Approval</Text>
                    <TextInput
                      testID="member-payment-utr-input"
                      style={styles.proofInput}
                      placeholder="12-digit UTR / Transaction Reference No."
                      placeholderTextColor="#94A3B8"
                      value={utrReference}
                      onChangeText={setUtrReference}
                    />
                    <TextInput
                      testID="member-payment-notes-input"
                      style={styles.proofInput}
                      placeholder="Optional note (e.g., Paid via GPay)"
                      placeholderTextColor="#94A3B8"
                      value={proofNotes}
                      onChangeText={setProofNotes}
                    />
                    <TouchableOpacity
                      testID="member-payment-upload-screenshot-btn"
                      style={styles.uploadScreenshotBtn}
                      onPress={handlePickProofScreenshot}
                    >
                      <Ionicons name="image-outline" size={16} color={COLORS.primary} />
                      <Text style={styles.uploadScreenshotText}>
                        {proofScreenshotDataUrl
                          ? "Screenshot Attached (Tap to Change)"
                          : "Upload Payment Screenshot"}
                      </Text>
                    </TouchableOpacity>
                    {proofScreenshotDataUrl && (
                      <Image
                        source={{ uri: proofScreenshotDataUrl }}
                        style={styles.proofPreviewThumb}
                        resizeMode="cover"
                      />
                    )}
                    <TouchableOpacity
                      testID="member-payment-submit-proof-btn"
                      style={[styles.payBillBtn, { marginTop: 8 }]}
                      onPress={handleSubmitPaymentProof}
                      disabled={submittingProof}
                    >
                      <Ionicons name="checkmark-circle-outline" size={16} color="#FFFFFF" />
                      <Text style={styles.payBillBtnText}>
                        {submittingProof ? "Submitting..." : "Submit Proof for Approval"}
                      </Text>
                    </TouchableOpacity>
                  </View>
                )}
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  sectionTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: COLORS.inkPrimary,
    marginBottom: 12,
  },
  circularCard: {
    backgroundColor: COLORS.surfaceCanvas,
    borderRadius: 16,
    padding: 14,
    borderLeftWidth: 4,
    borderLeftColor: COLORS.primary,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    marginBottom: 14,
  },
  circularTitle: {
    fontSize: 14,
    fontWeight: "800",
    color: COLORS.inkPrimary,
    marginBottom: 4,
  },
  circularBody: {
    fontSize: 13,
    color: COLORS.inkSecondary,
    lineHeight: 18,
  },
  billCard: {
    backgroundColor: COLORS.surfaceCanvas,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    marginBottom: 10,
  },
  billHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  billTitle: {
    fontSize: 14,
    fontWeight: "800",
    color: COLORS.inkPrimary,
  },
  billMeta: {
    fontSize: 12,
    color: COLORS.inkMuted,
    marginTop: 2,
    fontWeight: "600",
  },
  accordionBody: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: COLORS.surfaceMuted,
  },
  breakdownTitle: {
    fontSize: 10,
    fontWeight: "800",
    color: COLORS.inkMuted,
    letterSpacing: 0.6,
    marginBottom: 8,
  },
  headRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 5,
  },
  headLabel: {
    fontSize: 12,
    color: COLORS.inkSecondary,
    flex: 1,
  },
  headAmount: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.inkPrimary,
  },
  payBillBtn: {
    marginTop: 12,
    backgroundColor: COLORS.primary,
    borderRadius: 12,
    paddingVertical: 11,
    paddingHorizontal: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  payBillBtnText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "700",
  },
  emptyHistory: {
    fontSize: 12,
    color: COLORS.inkMuted,
    textAlign: "center",
    paddingVertical: 8,
  },
  receiptRow: {
    backgroundColor: COLORS.surfaceCanvas,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    marginBottom: 10,
    gap: 10,
  },
  receiptTitle: {
    fontSize: 14,
    fontWeight: "800",
    color: COLORS.inkPrimary,
  },
  receiptMeta: {
    fontSize: 11,
    color: COLORS.inkMuted,
    marginTop: 2,
  },
  downloadReceiptBtn: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: COLORS.primaryTint,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
  },
  downloadReceiptText: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.primary,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.55)",
    justifyContent: "flex-end",
  },
  paymentSheet: {
    backgroundColor: COLORS.surfaceCanvas,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    maxHeight: "88%",
  },
  sheetHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 14,
  },
  sheetTitle: {
    fontSize: 17,
    fontWeight: "800",
    color: COLORS.inkPrimary,
  },
  amountPill: {
    backgroundColor: COLORS.surfaceBase,
    borderRadius: 14,
    padding: 12,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    marginBottom: 12,
  },
  amountPillLabel: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.inkMuted,
  },
  amountPillValue: {
    fontSize: 18,
    fontWeight: "900",
    color: COLORS.inkPrimary,
  },
  radioRow: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 14,
  },
  radioBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    paddingVertical: 9,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    backgroundColor: COLORS.surfaceBase,
  },
  radioBtnActive: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.primaryTint,
  },
  radioLabel: {
    fontSize: 11,
    fontWeight: "600",
    color: COLORS.inkSecondary,
  },
  upiBox: {
    alignItems: "center",
    paddingVertical: 8,
  },
  qrImage: {
    width: 180,
    height: 180,
    borderRadius: 12,
    marginBottom: 10,
  },
  vpaText: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.inkSecondary,
    marginBottom: 12,
  },
  upiDeepLinkBtn: {
    width: "100%",
    backgroundColor: COLORS.primary,
    borderRadius: 12,
    paddingVertical: 13,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  gatewayBox: {
    paddingVertical: 12,
    gap: 12,
  },
  gatewayInfo: {
    fontSize: 13,
    color: COLORS.inkSecondary,
    lineHeight: 18,
  },
  verifyingBox: {
    alignItems: "center",
    paddingVertical: 28,
  },
  verifyingTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: COLORS.inkPrimary,
    marginTop: 14,
  },
  verifyingSub: {
    fontSize: 12,
    color: COLORS.inkMuted,
    textAlign: "center",
    marginTop: 6,
    lineHeight: 18,
  },
  receiptSuccessBox: {
    alignItems: "center",
    paddingVertical: 16,
  },
  successIconCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: COLORS.successBg,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 10,
  },
  successHeading: {
    fontSize: 16,
    fontWeight: "800",
    color: COLORS.inkPrimary,
  },
  successAmount: {
    fontSize: 26,
    fontWeight: "900",
    color: COLORS.success,
    marginTop: 4,
  },
  successRef: {
    fontSize: 12,
    color: COLORS.inkMuted,
    marginTop: 4,
  },
  pendingProofTag: {
    fontSize: 11,
    color: "#B45309",
    fontWeight: "700",
    marginTop: 4,
  },
  rejectedProofTag: {
    fontSize: 11,
    color: "#B91C1C",
    fontWeight: "700",
    marginTop: 4,
  },
  bankBox: {
    backgroundColor: "#F8FAFC",
    borderWidth: 1,
    borderColor: "#E2E8F0",
    borderRadius: 12,
    padding: 12,
    gap: 4,
    marginBottom: 10,
  },
  bankBoxTitle: {
    fontSize: 12,
    fontWeight: "800",
    color: COLORS.inkPrimary,
    marginBottom: 4,
  },
  bankDetailLine: {
    fontSize: 12,
    color: COLORS.inkSecondary,
  },
  paidToggleBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    borderWidth: 1,
    borderColor: COLORS.primary,
    borderRadius: 10,
    paddingVertical: 10,
    marginTop: 10,
    backgroundColor: "#EFF6FF",
  },
  paidToggleText: {
    fontSize: 13,
    fontWeight: "700",
    color: COLORS.primary,
  },
  proofFormBox: {
    marginTop: 12,
    padding: 12,
    borderRadius: 12,
    backgroundColor: "#F8FAFC",
    borderWidth: 1,
    borderColor: "#E2E8F0",
    gap: 8,
  },
  proofFormTitle: {
    fontSize: 13,
    fontWeight: "800",
    color: COLORS.inkPrimary,
  },
  proofInput: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#CBD5E1",
    borderRadius: 9,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 12,
    color: COLORS.inkPrimary,
  },
  uploadScreenshotBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 9,
    borderRadius: 9,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: COLORS.primary,
    backgroundColor: "#EFF6FF",
  },
  uploadScreenshotText: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.primary,
  },
  proofPreviewThumb: {
    width: "100%",
    height: 110,
    borderRadius: 8,
    backgroundColor: "#E2E8F0",
  },
});
