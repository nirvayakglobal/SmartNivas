import React, { useMemo, useRef, useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  Modal,
  Image,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  Alert,
  Linking,
  Platform,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as Sharing from "expo-sharing";
import { File, Paths } from "expo-file-system";
import { captureRef } from "react-native-view-shot";
import { COLORS, SHADOWS } from "../../../theme/enterpriseTheme";
import {
  StatusBadge,
  MediaAttachmentPicker,
  EmptyStateWidget,
} from "../../../components/member";

function normalizeWhatsAppPhone(rawPhone) {
  const digits = String(rawPhone || "").replace(/\D/g, "");
  if (!digits) return "";
  if (digits.length === 10) return `91${digits}`;
  return digits;
}

export default function DailyStaffHelpersSection({
  dailyStaff = [],
  liveStaffMap = {},
  attendanceLogs = [],
  linkedStaffIds = [],
  activeFlatLabel = "A-101",
  loading = false,
  onLinkHelperToFlat,
  onUnlinkHelperFromFlat,
  onAddNewStaff,
}) {
  const [searchQuery, setSearchQuery] = useState("");
  const [registerModalOpen, setRegisterModalOpen] = useState(false);
  const [historyHelper, setHistoryHelper] = useState(null);
  const [passModalStaff, setPassModalStaff] = useState(null);
  const [sharingPass, setSharingPass] = useState(false);
  const staffPassRef = useRef(null);

  const [newName, setNewName] = useState("");
  const [newPhone, setNewPhone] = useState("");
  const [newCategory, setNewCategory] = useState("Maid");
  const [idProofDocs, setIdProofDocs] = useState([]);
  const [submitting, setSubmitting] = useState(false);

  // Staff linked to this flat (either via backend assigned_flats or local linkedStaffIds)
  const myFlatStaff = useMemo(() => {
    const idSet = new Set(linkedStaffIds.map(String));
    const normalizedFlat = String(activeFlatLabel || "").trim().toLowerCase();
    return dailyStaff.filter((s) => {
      const sid = String(s.staff_id || s.id);
      const assignedMatch = (s.assigned_flats || []).some(
        (f) => String(f.flat_number || "").trim().toLowerCase() === normalizedFlat
      );
      return assignedMatch || idSet.has(sid);
    });
  }, [dailyStaff, linkedStaffIds, activeFlatLabel]);

  // Search across all society staff by Flat Number, Name, Mobile, or 4-digit Code
  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return dailyStaff.filter((s) => {
      const name = String(s.full_name || s.name || "").toLowerCase();
      const phone = String(s.phone_number || s.phone || "").toLowerCase();
      const code = String(s.pass_code || "").toLowerCase();
      const flatsText = (s.assigned_flats || [])
        .map((f) => String(f.flat_number || "").toLowerCase())
        .join(" ");
      return (
        name.includes(q) ||
        phone.includes(q) ||
        code.includes(q) ||
        flatsText.includes(q)
      );
    });
  }, [dailyStaff, searchQuery]);

  const helperLogs = useMemo(() => {
    if (!historyHelper) return [];
    const targetId = String(historyHelper.staff_id || historyHelper.id);
    return attendanceLogs.filter(
      (log) => String(log.staff_id || log.id) === targetId
    );
  }, [historyHelper, attendanceLogs]);

  const handleRegisterNew = async () => {
    if (!newName.trim() || !newPhone.trim()) {
      Alert.alert("Required", "Please enter staff name and mobile number.");
      return;
    }
    if (idProofDocs.length === 0) {
      Alert.alert(
        "Document Required",
        "Please upload Aadhaar card, photo, or identity proof for Admin approval."
      );
      return;
    }
    setSubmitting(true);
    const firstDoc = idProofDocs[0]?.dataUrl || idProofDocs[0]?.uri || "";
    const secondDoc = idProofDocs[1]?.dataUrl || idProofDocs[1]?.uri || firstDoc;

    const ok = await onAddNewStaff?.({
      full_name: newName.trim(),
      phone_number: newPhone.trim(),
      role_category: newCategory,
      category: newCategory,
      id_proof_type: "Aadhaar / ID Proof",
      photo_url: firstDoc,
      id_proof_document_url: secondDoc,
    });
    setSubmitting(false);
    if (ok) {
      setNewName("");
      setNewPhone("");
      setIdProofDocs([]);
      setRegisterModalOpen(false);
    }
  };

  const handleSharePassImage = async (staff) => {
    if (!staff?.pass_code || sharingPass) return;
    setSharingPass(true);
    const qrPayload = `SN-STAFF:${staff.pass_code}`;
    const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=360x360&format=png&data=${encodeURIComponent(
      qrPayload
    )}`;

    try {
      if (Platform.OS === "web") {
        handleOpenWhatsAppChat(staff);
        return;
      }
      let fileUri = null;
      if (staffPassRef.current) {
        try {
          fileUri = await captureRef(staffPassRef, {
            format: "png",
            quality: 1.0,
            result: "tmpfile",
          });
        } catch (err) {
          console.log("ViewShot fallback:", err);
        }
      }
      if (!fileUri) {
        const target = new File(Paths.cache, `staff_pass_${staff.pass_code}.png`);
        const dl = await File.downloadFileAsync(qrUrl, target, { idempotent: true });
        fileUri = dl.uri;
      }
      if (fileUri && !fileUri.startsWith("file://")) {
        fileUri = `file://${fileUri}`;
      }
      const canShare = await Sharing.isAvailableAsync();
      if (canShare && fileUri) {
        await Sharing.shareAsync(fileUri, {
          mimeType: "image/png",
          UTI: "public.png",
          dialogTitle: `Share Gate Pass with ${staff.full_name}`,
        });
      } else {
        handleOpenWhatsAppChat(staff);
      }
    } catch (err) {
      handleOpenWhatsAppChat(staff);
    } finally {
      setSharingPass(false);
    }
  };

  const handleOpenWhatsAppChat = (staff) => {
    const phone = normalizeWhatsAppPhone(staff.phone_number || staff.phone);
    const barcodeUrl = `https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=${encodeURIComponent(
      `SN-STAFF:${staff.pass_code}`
    )}`;
    const text = `Hello ${staff.full_name}, your Smart Nivas Daily Staff Gate Code for Flat ${activeFlatLabel} is *${staff.pass_code}*.\nShow this 4-digit code or barcode at the security gate for daily entry/exit:\n${barcodeUrl}`;
    const url = phone
      ? `https://wa.me/${phone}?text=${encodeURIComponent(text)}`
      : `https://wa.me/?text=${encodeURIComponent(text)}`;
    Linking.openURL(url).catch(() => {
      Alert.alert("WhatsApp", `Share 4-digit code: ${staff.pass_code}`);
    });
  };

  const isLinkedToMyFlat = (staff) => {
    const sid = String(staff.staff_id || staff.id);
    const normalizedFlat = String(activeFlatLabel || "").trim().toLowerCase();
    return (
      linkedStaffIds.map(String).includes(sid) ||
      (staff.assigned_flats || []).some(
        (f) => String(f.flat_number || "").trim().toLowerCase() === normalizedFlat
      )
    );
  };

  return (
    <View testID="member-staff-section">
      {/* Header + Register Button */}
      <View style={styles.headerActionRow}>
        <Text style={styles.sectionTitle}>Daily Staff & Helpers</Text>
        <TouchableOpacity
          testID="member-staff-register-open-btn"
          style={styles.registerBtn}
          onPress={() => setRegisterModalOpen(true)}
        >
          <Ionicons name="person-add-outline" size={15} color="#FFFFFF" />
          <Text style={styles.registerBtnText}>Register Staff</Text>
        </TouchableOpacity>
      </View>

      {/* Search Existing Society Staff by Flat Number / Name / Mobile */}
      <View style={[styles.searchCard, SHADOWS.card]}>
        <Text style={styles.fieldLabel}>
          Search Existing Staff (by Flat Number, Name, or Mobile)
        </Text>
        <View style={styles.searchInputRow}>
          <Ionicons name="search-outline" size={16} color={COLORS.inkMuted} />
          <TextInput
            testID="member-staff-search-input"
            style={styles.searchInputInline}
            placeholder="e.g. A-101, Sunita, or 98250..."
            placeholderTextColor={COLORS.inkPlaceholder}
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
          {searchQuery ? (
            <TouchableOpacity
              testID="member-staff-search-clear-btn"
              onPress={() => setSearchQuery("")}
            >
              <Ionicons name="close-circle" size={16} color={COLORS.inkMuted} />
            </TouchableOpacity>
          ) : null}
        </View>

        {searchQuery.trim().length > 0 && (
          <View style={styles.searchResultsBox}>
            {searchResults.length === 0 ? (
              <Text style={styles.noMatchText}>
                No existing staff matched "{searchQuery}". Tap "Register Staff" to add new.
              </Text>
            ) : (
              searchResults.map((s, idx) => {
                const sid = s.staff_id || s.id || idx;
                const linked = isLinkedToMyFlat(s);
                const flatList = (s.assigned_flats || [])
                  .map((f) => f.flat_number)
                  .filter(Boolean)
                  .join(", ");
                return (
                  <View key={String(sid)} style={styles.searchResultRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.helperName}>{s.full_name || s.name}</Text>
                      <Text style={styles.helperSub}>
                        {s.role_category || "Helper"} · {s.phone_number}
                        {flatList ? ` · Flats: ${flatList}` : ""}
                      </Text>
                    </View>
                    <TouchableOpacity
                      testID={`member-staff-search-link-btn-${sid}`}
                      style={[styles.linkPill, linked && styles.linkPillActive]}
                      onPress={() => !linked && onLinkHelperToFlat?.(sid)}
                    >
                      <Text
                        style={[
                          styles.linkPillText,
                          linked && { color: COLORS.success },
                        ]}
                      >
                        {linked ? "Approved ✓" : "+ Grant Access"}
                      </Text>
                    </TouchableOpacity>
                  </View>
                );
              })
            )}
          </View>
        )}
      </View>

      {/* My Flat's Approved & Pending Daily Staff */}
      <Text style={styles.subSectionTitle}>
        My Flat Staff ({activeFlatLabel})
      </Text>

      {loading ? (
        <ActivityIndicator
          size="small"
          color={COLORS.primary}
          style={{ marginVertical: 20 }}
        />
      ) : myFlatStaff.length === 0 ? (
        <EmptyStateWidget
          icon="people-outline"
          title="No Daily Staff Linked"
          description="Search existing staff by flat number above or register a new maid, cook, or helper for Admin approval."
          actionLabel="Register New Staff"
          onAction={() => setRegisterModalOpen(true)}
        />
      ) : (
        myFlatStaff.map((s, idx) => {
          const sid = s.staff_id || s.id || idx;
          const liveEntry = liveStaffMap[sid];
          const isInside = Boolean(liveEntry);
          const isPending = s.status === "Pending_KYC";
          const isActive = s.status === "Active";

          return (
            <View
              key={String(sid)}
              testID={`member-staff-card-${sid}`}
              style={[styles.helperCard, SHADOWS.card]}
            >
              <View style={styles.helperTopRow}>
                {s.photo_url ? (
                  <Image source={{ uri: s.photo_url }} style={styles.avatarImg} />
                ) : (
                  <View style={styles.avatarCircle}>
                    <Text style={styles.avatarInitial}>
                      {String(s.full_name || s.name || "H")
                        .charAt(0)
                        .toUpperCase()}
                    </Text>
                  </View>
                )}
                <View style={{ flex: 1 }}>
                  <Text style={styles.helperName}>{s.full_name || s.name}</Text>
                  <Text style={styles.helperSub}>
                    {s.role_category || "Helper"} · {s.phone_number}
                  </Text>
                  <View style={{ flexDirection: "row", gap: 6, marginTop: 6, flexWrap: "wrap" }}>
                    {isPending ? (
                      <StatusBadge
                        status="PENDING_APPROVAL"
                        label="Pending Admin Approval"
                      />
                    ) : isActive && s.pass_code ? (
                      <View style={styles.codeBadge}>
                        <Ionicons name="keypad" size={12} color={COLORS.primary} />
                        <Text style={styles.codeBadgeText}>
                          Gate Code: {s.pass_code}
                        </Text>
                      </View>
                    ) : (
                      <StatusBadge status={s.status || "INACTIVE"} />
                    )}
                    {isActive && (
                      <StatusBadge
                        status={isInside ? "INSIDE" : "OUTSIDE"}
                        label={isInside ? "Inside Campus" : "Outside"}
                      />
                    )}
                  </View>
                </View>
              </View>

              <View style={styles.helperFooter}>
                {isActive && s.pass_code ? (
                  <TouchableOpacity
                    testID={`member-staff-pass-btn-${sid}`}
                    style={styles.whatsappPassBtn}
                    onPress={() => setPassModalStaff(s)}
                  >
                    <Ionicons name="logo-whatsapp" size={14} color="#FFFFFF" />
                    <Text style={styles.whatsappPassBtnText}>
                      Code & Barcode Pass
                    </Text>
                  </TouchableOpacity>
                ) : (
                  <View />
                )}

                <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
                  <TouchableOpacity
                    testID={`member-staff-logs-btn-${sid}`}
                    style={styles.attendanceBtn}
                    onPress={() => setHistoryHelper(s)}
                  >
                    <Ionicons name="calendar-outline" size={14} color={COLORS.primary} />
                    <Text style={styles.attendanceBtnText}>Logs</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    testID={`member-staff-remove-btn-${sid}`}
                    onPress={() => onUnlinkHelperFromFlat?.(sid)}
                  >
                    <Text style={styles.unlinkBtnText}>Remove</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          );
        })
      )}

      {/* Shareable 4-Digit Code & Barcode Pass Modal */}
      <Modal
        visible={Boolean(passModalStaff)}
        transparent
        animationType="slide"
        onRequestClose={() => setPassModalStaff(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.bottomSheet}>
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>Daily Staff Gate Pass</Text>
              <TouchableOpacity
                testID="member-staff-pass-modal-close-btn"
                onPress={() => setPassModalStaff(null)}
              >
                <Ionicons name="close" size={22} color={COLORS.inkMuted} />
              </TouchableOpacity>
            </View>

            {passModalStaff && (
              <View>
                <View
                  ref={staffPassRef}
                  collapsable={false}
                  style={styles.shareablePassCard}
                >
                  <Text style={styles.passBrandTag}>SMART NIVAS · DAILY STAFF PASS</Text>
                  <Text style={styles.passStaffName}>
                    {passModalStaff.full_name}
                  </Text>
                  <Text style={styles.passStaffMeta}>
                    {passModalStaff.role_category || "Helper"} · Flat {activeFlatLabel}
                  </Text>

                  <View style={styles.qrBox}>
                    <Image
                      source={{
                        uri: `https://api.qrserver.com/v1/create-qr-code/?size=280x280&format=png&data=${encodeURIComponent(
                          `SN-STAFF:${passModalStaff.pass_code}`
                        )}`,
                      }}
                      style={{ width: 150, height: 150 }}
                      resizeMode="contain"
                    />
                  </View>

                  <Text style={styles.passCodeLabel}>4-DIGIT GATE CODE</Text>
                  <Text style={styles.passCodeBig}>{passModalStaff.pass_code}</Text>
                  <Text style={styles.passHint}>
                    Show this code or barcode to the Security Guard for daily entry & exit
                  </Text>
                </View>

                <TouchableOpacity
                  testID="member-staff-pass-whatsapp-btn"
                  style={styles.waSharePrimaryBtn}
                  onPress={() => handleOpenWhatsAppChat(passModalStaff)}
                >
                  <Ionicons name="logo-whatsapp" size={18} color="#FFFFFF" />
                  <Text style={styles.waShareBtnText}>
                    Send Code to {passModalStaff.phone_number} on WhatsApp
                  </Text>
                </TouchableOpacity>

                {Platform.OS !== "web" && (
                  <TouchableOpacity
                    testID="member-staff-pass-share-image-btn"
                    style={styles.waImageShareBtn}
                    onPress={() => handleSharePassImage(passModalStaff)}
                    disabled={sharingPass}
                  >
                    <Ionicons name="share-social-outline" size={16} color={COLORS.primary} />
                    <Text style={styles.waImageShareText}>
                      {sharingPass ? "Preparing Pass Image..." : "Share Pass Barcode Image"}
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
            )}
          </View>
        </View>
      </Modal>

      {/* Register New Daily Staff Modal */}
      <Modal
        visible={registerModalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setRegisterModalOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.bottomSheet}>
            <View style={styles.sheetHeader}>
              <View>
                <Text style={styles.sheetTitle}>Register New Daily Staff</Text>
                <Text style={styles.sheetSub}>
                  Sent to Society Admin for approval & 4-digit code generation
                </Text>
              </View>
              <TouchableOpacity
                testID="member-staff-reg-close-btn"
                onPress={() => setRegisterModalOpen(false)}
              >
                <Ionicons name="close" size={22} color={COLORS.inkMuted} />
              </TouchableOpacity>
            </View>

            <ScrollView style={{ maxHeight: 460 }}>
              <Text style={styles.fieldLabel}>Full Name *</Text>
              <TextInput
                testID="member-staff-reg-name-input"
                style={styles.input}
                placeholder="e.g. Sunita Devi"
                placeholderTextColor={COLORS.inkPlaceholder}
                value={newName}
                onChangeText={setNewName}
              />

              <Text style={styles.fieldLabel}>Mobile Number *</Text>
              <TextInput
                testID="member-staff-reg-phone-input"
                style={styles.input}
                placeholder="e.g. 9825012345"
                placeholderTextColor={COLORS.inkPlaceholder}
                keyboardType="phone-pad"
                value={newPhone}
                onChangeText={setNewPhone}
              />

              <Text style={styles.fieldLabel}>Role Category</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={{ marginBottom: 12 }}
              >
                {["Maid", "Cook", "Driver", "Cleaner", "Other"].map((cat) => {
                  const active = cat === newCategory;
                  return (
                    <TouchableOpacity
                      key={cat}
                      testID={`member-staff-reg-category-${cat.toLowerCase()}`}
                      style={[styles.catChip, active && styles.catChipActive]}
                      onPress={() => setNewCategory(cat)}
                    >
                      <Text
                        style={[
                          styles.catChipText,
                          active && { color: "#FFFFFF" },
                        ]}
                      >
                        {cat}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>

              <MediaAttachmentPicker
                attachments={idProofDocs}
                onChange={setIdProofDocs}
                maxCount={2}
                label="Documents (Aadhaar Card / Photo / ID Proof) *"
              />

              <TouchableOpacity
                testID="member-staff-reg-submit-btn"
                style={styles.primarySubmitBtn}
                onPress={handleRegisterNew}
                disabled={submitting}
              >
                <Text style={styles.primarySubmitText}>
                  {submitting ? "Submitting for Approval..." : "Submit for Admin Approval"}
                </Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Attendance History Modal */}
      <Modal
        visible={Boolean(historyHelper)}
        transparent
        animationType="slide"
        onRequestClose={() => setHistoryHelper(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.bottomSheet}>
            <View style={styles.sheetHeader}>
              <View>
                <Text style={styles.sheetTitle}>
                  {historyHelper?.full_name || historyHelper?.name} · Gate Logs
                </Text>
                <Text style={styles.sheetSub}>
                  Daily entry & exit timestamps recorded by security
                </Text>
              </View>
              <TouchableOpacity
                testID="member-staff-logs-modal-close-btn"
                onPress={() => setHistoryHelper(null)}
              >
                <Ionicons name="close" size={22} color={COLORS.inkMuted} />
              </TouchableOpacity>
            </View>

            <ScrollView style={{ maxHeight: 360 }}>
              {helperLogs.length === 0 ? (
                <View style={styles.emptyLogBox}>
                  <Text style={styles.emptyLogText}>
                    No recent gate attendance entries found.
                  </Text>
                </View>
              ) : (
                helperLogs.map((log, lIdx) => {
                  const entryDate = log.entry_timestamp
                    ? new Date(log.entry_timestamp)
                    : null;
                  const exitDate = log.exit_timestamp
                    ? new Date(log.exit_timestamp)
                    : null;
                  return (
                    <View key={String(log.log_id || lIdx)} style={styles.logRow}>
                      <View style={styles.dateBadge}>
                        <Text style={styles.dateBadgeDay}>
                          {entryDate ? entryDate.getDate() : "--"}
                        </Text>
                        <Text style={styles.dateBadgeMonth}>
                          {entryDate
                            ? entryDate.toLocaleString("en-US", { month: "short" })
                            : "LOG"}
                        </Text>
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.logEntryText}>
                          In:{" "}
                          {entryDate
                            ? entryDate.toLocaleTimeString([], {
                                hour: "2-digit",
                                minute: "2-digit",
                              })
                            : "—"}
                          {"  "}·{"  "}Out:{" "}
                          {exitDate
                            ? exitDate.toLocaleTimeString([], {
                                hour: "2-digit",
                                minute: "2-digit",
                              })
                            : "Still Inside"}
                        </Text>
                        {log.remarks ? (
                          <Text style={styles.logRemarks}>{log.remarks}</Text>
                        ) : null}
                      </View>
                    </View>
                  );
                })
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  headerActionRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: COLORS.inkPrimary,
    flex: 1,
  },
  subSectionTitle: {
    fontSize: 13,
    fontWeight: "800",
    color: COLORS.inkSecondary,
    marginBottom: 10,
  },
  registerBtn: {
    backgroundColor: COLORS.primary,
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  registerBtnText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "700",
  },
  searchCard: {
    backgroundColor: COLORS.surfaceCanvas,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    marginBottom: 14,
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.inkSecondary,
    marginBottom: 6,
  },
  searchInputRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: COLORS.surfaceBase,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 42,
  },
  searchInputInline: {
    flex: 1,
    fontSize: 13,
    color: COLORS.inkPrimary,
  },
  searchResultsBox: {
    marginTop: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.surfaceMuted,
    paddingTop: 8,
  },
  noMatchText: {
    fontSize: 12,
    color: COLORS.inkMuted,
    paddingVertical: 6,
  },
  searchResultRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.surfaceMuted,
    gap: 8,
  },
  linkPill: {
    backgroundColor: COLORS.primaryTint,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  linkPillActive: {
    backgroundColor: COLORS.successBg,
  },
  linkPillText: {
    fontSize: 11,
    fontWeight: "800",
    color: COLORS.primary,
  },
  helperCard: {
    backgroundColor: COLORS.surfaceCanvas,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    marginBottom: 10,
  },
  helperTopRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
  },
  avatarImg: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
  },
  avatarCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: COLORS.primaryTint,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarInitial: {
    fontSize: 18,
    fontWeight: "800",
    color: COLORS.primary,
  },
  helperName: {
    fontSize: 14,
    fontWeight: "800",
    color: COLORS.inkPrimary,
  },
  helperSub: {
    fontSize: 12,
    color: COLORS.inkMuted,
    marginTop: 2,
  },
  codeBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: COLORS.primaryTint,
    borderWidth: 1,
    borderColor: "#BFDBFE",
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
  },
  codeBadgeText: {
    fontSize: 11,
    fontWeight: "800",
    color: COLORS.primary,
  },
  helperFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.surfaceMuted,
  },
  whatsappPassBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#16A34A",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 9,
  },
  whatsappPassBtnText: {
    fontSize: 11,
    fontWeight: "800",
    color: "#FFFFFF",
  },
  attendanceBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  attendanceBtnText: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.primary,
  },
  unlinkBtnText: {
    fontSize: 11,
    fontWeight: "700",
    color: COLORS.danger,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.5)",
    justifyContent: "flex-end",
  },
  bottomSheet: {
    backgroundColor: COLORS.surfaceCanvas,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    padding: 20,
    maxHeight: "90%",
  },
  sheetHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 14,
  },
  sheetTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: COLORS.inkPrimary,
  },
  sheetSub: {
    fontSize: 11,
    color: COLORS.inkMuted,
    marginTop: 2,
  },
  shareablePassCard: {
    backgroundColor: COLORS.primary,
    borderRadius: 18,
    padding: 18,
    alignItems: "center",
    marginBottom: 14,
  },
  passBrandTag: {
    color: "#BFDBFE",
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 1,
    marginBottom: 4,
  },
  passStaffName: {
    color: "#FFFFFF",
    fontSize: 18,
    fontWeight: "800",
  },
  passStaffMeta: {
    color: "#DBEAFE",
    fontSize: 12,
    fontWeight: "600",
    marginTop: 2,
  },
  qrBox: {
    backgroundColor: "#FFFFFF",
    padding: 10,
    borderRadius: 14,
    marginVertical: 12,
  },
  passCodeLabel: {
    color: "#BFDBFE",
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.8,
  },
  passCodeBig: {
    color: "#FCD34D",
    fontSize: 34,
    fontWeight: "900",
    letterSpacing: 8,
    marginTop: 2,
  },
  passHint: {
    color: "#DBEAFE",
    fontSize: 11,
    textAlign: "center",
    marginTop: 6,
  },
  waSharePrimaryBtn: {
    backgroundColor: "#25D366",
    height: 46,
    borderRadius: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    marginBottom: 8,
  },
  waShareBtnText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "800",
  },
  waImageShareBtn: {
    backgroundColor: COLORS.primaryTint,
    borderWidth: 1,
    borderColor: "#BFDBFE",
    height: 42,
    borderRadius: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  waImageShareText: {
    color: COLORS.primary,
    fontSize: 12,
    fontWeight: "800",
  },
  input: {
    backgroundColor: COLORS.surfaceBase,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    borderRadius: 12,
    height: 44,
    paddingHorizontal: 12,
    fontSize: 13,
    color: COLORS.inkPrimary,
    marginBottom: 12,
  },
  catChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: COLORS.surfaceMuted,
    marginRight: 8,
  },
  catChipActive: {
    backgroundColor: COLORS.primary,
  },
  catChipText: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.inkSecondary,
  },
  primarySubmitBtn: {
    backgroundColor: COLORS.primary,
    height: 46,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 4,
  },
  primarySubmitText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "800",
  },
  emptyLogBox: {
    padding: 20,
    alignItems: "center",
  },
  emptyLogText: {
    fontSize: 12,
    color: COLORS.inkMuted,
    textAlign: "center",
  },
  logRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.surfaceMuted,
  },
  dateBadge: {
    width: 42,
    height: 42,
    borderRadius: 10,
    backgroundColor: COLORS.primaryTint,
    alignItems: "center",
    justifyContent: "center",
  },
  dateBadgeDay: {
    fontSize: 14,
    fontWeight: "900",
    color: COLORS.primary,
  },
  dateBadgeMonth: {
    fontSize: 9,
    fontWeight: "800",
    color: COLORS.primary,
    textTransform: "uppercase",
  },
  logEntryText: {
    fontSize: 13,
    fontWeight: "700",
    color: COLORS.inkPrimary,
  },
  logRemarks: {
    fontSize: 11,
    color: COLORS.inkMuted,
    marginTop: 2,
  },
});
