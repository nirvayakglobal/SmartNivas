import React, { useMemo, useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  Modal,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  Alert,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { COLORS, SHADOWS } from "../../../theme/enterpriseTheme";
import { StatusBadge, EmptyStateWidget } from "../../../components/member";

export default function DailyStaffHelpersSection({
  dailyStaff = [],
  liveStaffMap = {},
  attendanceLogs = [],
  linkedStaffIds = [],
  loading = false,
  onLinkHelperToFlat,
  onUnlinkHelperFromFlat,
  onAddNewStaff,
}) {
  const [linkModalOpen, setLinkModalOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [historyHelper, setHistoryHelper] = useState(null);
  const [showRegisterForm, setShowRegisterForm] = useState(false);
  const [newName, setNewName] = useState("");
  const [newPhone, setNewPhone] = useState("");
  const [newCategory, setNewCategory] = useState("Maid");
  const [submitting, setSubmitting] = useState(false);

  const flatHelpers = useMemo(() => {
    if (!linkedStaffIds || linkedStaffIds.length === 0) {
      return dailyStaff;
    }
    const idSet = new Set(linkedStaffIds.map(String));
    const filtered = dailyStaff.filter((s) => idSet.has(String(s.staff_id || s.id)));
    return filtered.length > 0 ? filtered : dailyStaff;
  }, [dailyStaff, linkedStaffIds]);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return dailyStaff;
    return dailyStaff.filter((s) => {
      const name = String(s.full_name || s.name || "").toLowerCase();
      const phone = String(s.phone_number || s.phone || "").toLowerCase();
      const passId = String(s.pass_code || s.pass_id || s.staff_id || s.id || "").toLowerCase();
      return name.includes(q) || phone.includes(q) || passId.includes(q);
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
      Alert.alert("Required", "Please enter helper name and phone number.");
      return;
    }
    setSubmitting(true);
    const ok = await onAddNewStaff?.({
      full_name: newName.trim(),
      phone_number: newPhone.trim(),
      role_category: newCategory,
      category: newCategory,
    });
    setSubmitting(false);
    if (ok) {
      setNewName("");
      setNewPhone("");
      setShowRegisterForm(false);
    }
  };

  return (
    <View>
      <View style={styles.headerActionRow}>
        <Text style={styles.sectionTitle}>Daily Staff & Domestic Helpers</Text>
        <TouchableOpacity
          style={styles.linkBtn}
          onPress={() => setLinkModalOpen(true)}
        >
          <Ionicons name="person-add-outline" size={15} color="#FFFFFF" />
          <Text style={styles.linkBtnText}>Link Helper</Text>
        </TouchableOpacity>
      </View>

      {loading ? (
        <ActivityIndicator size="small" color={COLORS.primary} style={{ marginVertical: 20 }} />
      ) : flatHelpers.length === 0 ? (
        <EmptyStateWidget
          icon="people-outline"
          title="No Helpers Linked to Flat"
          description="Search society daily staff by pass ID or phone number and link them to your flat."
          actionLabel="Link a Helper"
          onAction={() => setLinkModalOpen(true)}
        />
      ) : (
        flatHelpers.map((s, idx) => {
          const sid = s.staff_id || s.id || idx;
          const liveEntry = liveStaffMap[sid];
          const isInside = Boolean(liveEntry);
          const passId = s.pass_code || s.pass_id || `TAG-${sid}`;
          const checkTime = isInside
            ? liveEntry.entry_timestamp
              ? new Date(liveEntry.entry_timestamp).toLocaleTimeString([], {
                  hour: "2-digit",
                  minute: "2-digit",
                })
              : "08:35 AM"
            : s.last_checkout_time || "11:20 AM";

          return (
            <View key={String(sid)} style={[styles.helperCard, SHADOWS.card]}>
              <View style={styles.helperTopRow}>
                <View style={styles.avatarCircle}>
                  <Text style={styles.avatarInitial}>
                    {String(s.full_name || s.name || "H")
                      .charAt(0)
                      .toUpperCase()}
                  </Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.helperName}>{s.full_name || s.name}</Text>
                  <Text style={styles.helperSub}>
                    {s.role_category || s.category || s.role || "Helper"} · Pass #{passId}
                  </Text>
                  {s.phone_number || s.phone ? (
                    <Text style={styles.helperPhone}>
                      {s.phone_number || s.phone}
                    </Text>
                  ) : null}
                </View>
                <StatusBadge
                  status={isInside ? "INSIDE" : "OUTSIDE"}
                  label={
                    isInside
                      ? `Inside Society since ${checkTime}`
                      : `Checked Out at ${checkTime}`
                  }
                />
              </View>

              <View style={styles.helperFooter}>
                <TouchableOpacity
                  style={styles.attendanceBtn}
                  onPress={() => setHistoryHelper(s)}
                >
                  <Ionicons name="calendar-outline" size={14} color={COLORS.primary} />
                  <Text style={styles.attendanceBtnText}>Attendance History</Text>
                </TouchableOpacity>

                {linkedStaffIds.includes(sid) && (
                  <TouchableOpacity
                    style={styles.unlinkBtn}
                    onPress={() => onUnlinkHelperFromFlat?.(sid)}
                  >
                    <Text style={styles.unlinkBtnText}>Unlink</Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>
          );
        })
      )}

      {/* Attendance History Modal Sheet */}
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
                  {historyHelper?.full_name || historyHelper?.name} · Attendance Log
                </Text>
                <Text style={styles.sheetSub}>
                  Gate entry & exit timestamps recorded by security
                </Text>
              </View>
              <TouchableOpacity onPress={() => setHistoryHelper(null)}>
                <Ionicons name="close" size={22} color={COLORS.inkMuted} />
              </TouchableOpacity>
            </View>

            <ScrollView style={{ maxHeight: 360 }}>
              {helperLogs.length === 0 ? (
                <View style={styles.emptyLogBox}>
                  <Text style={styles.emptyLogText}>
                    No recent gate attendance entries found for this helper.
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

      {/* Helper Linking Modal */}
      <Modal
        visible={linkModalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setLinkModalOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.bottomSheet}>
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>Link Helper to Flat</Text>
              <TouchableOpacity onPress={() => setLinkModalOpen(false)}>
                <Ionicons name="close" size={22} color={COLORS.inkMuted} />
              </TouchableOpacity>
            </View>

            <TextInput
              style={styles.searchInput}
              placeholder="Search by Pass ID, Name, or Phone..."
              placeholderTextColor={COLORS.inkPlaceholder}
              value={searchQuery}
              onChangeText={setSearchQuery}
            />

            <ScrollView style={{ maxHeight: 240, marginBottom: 12 }}>
              {searchResults.map((s, idx) => {
                const sid = s.staff_id || s.id || idx;
                const alreadyLinked = linkedStaffIds.includes(sid);
                return (
                  <View key={String(sid)} style={styles.searchResultRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.helperName}>{s.full_name || s.name}</Text>
                      <Text style={styles.helperSub}>
                        {s.role_category || s.category || "Helper"} ·{" "}
                        {s.phone_number || s.phone || `Pass #${sid}`}
                      </Text>
                    </View>
                    <TouchableOpacity
                      style={[
                        styles.addFlatBtn,
                        alreadyLinked && styles.addFlatBtnLinked,
                      ]}
                      onPress={() => {
                        onLinkHelperToFlat?.(sid);
                        setLinkModalOpen(false);
                      }}
                    >
                      <Text
                        style={[
                          styles.addFlatBtnText,
                          alreadyLinked && { color: COLORS.success },
                        ]}
                      >
                        {alreadyLinked ? "Linked ✓" : "+ Link"}
                      </Text>
                    </TouchableOpacity>
                  </View>
                );
              })}
            </ScrollView>

            <TouchableOpacity
              style={styles.toggleRegisterBtn}
              onPress={() => setShowRegisterForm((v) => !v)}
            >
              <Text style={styles.toggleRegisterText}>
                {showRegisterForm
                  ? "Hide New Helper Registration"
                  : "+ Register New Society Helper"}
              </Text>
            </TouchableOpacity>

            {showRegisterForm && (
              <View style={styles.registerBox}>
                <TextInput
                  style={styles.searchInput}
                  placeholder="Full Name (e.g. Sunita Devi)"
                  placeholderTextColor={COLORS.inkPlaceholder}
                  value={newName}
                  onChangeText={setNewName}
                />
                <TextInput
                  style={styles.searchInput}
                  placeholder="Phone Number"
                  placeholderTextColor={COLORS.inkPlaceholder}
                  keyboardType="phone-pad"
                  value={newPhone}
                  onChangeText={setNewPhone}
                />
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  style={{ marginBottom: 10 }}
                >
                  {["Maid", "Cook", "Driver", "Cleaner"].map((cat) => {
                    const active = cat === newCategory;
                    return (
                      <TouchableOpacity
                        key={cat}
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
                <TouchableOpacity
                  style={styles.primarySubmitBtn}
                  onPress={handleRegisterNew}
                  disabled={submitting}
                >
                  <Text style={styles.primarySubmitText}>
                    {submitting ? "Registering..." : "Register & Link Helper"}
                  </Text>
                </TouchableOpacity>
              </View>
            )}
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
  linkBtn: {
    backgroundColor: COLORS.primary,
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  linkBtnText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "700",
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
  helperPhone: {
    fontSize: 11,
    color: COLORS.inkSecondary,
    marginTop: 2,
    fontWeight: "600",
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
  attendanceBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  attendanceBtnText: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.primary,
  },
  unlinkBtn: {
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  unlinkBtnText: {
    fontSize: 11,
    fontWeight: "700",
    color: COLORS.danger,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.55)",
    justifyContent: "flex-end",
  },
  bottomSheet: {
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
    fontSize: 16,
    fontWeight: "800",
    color: COLORS.inkPrimary,
  },
  sheetSub: {
    fontSize: 11,
    color: COLORS.inkMuted,
    marginTop: 2,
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
  searchInput: {
    backgroundColor: COLORS.surfaceBase,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    borderRadius: 12,
    height: 42,
    paddingHorizontal: 12,
    fontSize: 13,
    color: COLORS.inkPrimary,
    marginBottom: 10,
  },
  searchResultRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.surfaceMuted,
  },
  addFlatBtn: {
    backgroundColor: COLORS.primaryTint,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  addFlatBtnLinked: {
    backgroundColor: COLORS.successBg,
  },
  addFlatBtnText: {
    fontSize: 12,
    fontWeight: "800",
    color: COLORS.primary,
  },
  toggleRegisterBtn: {
    paddingVertical: 8,
    alignItems: "center",
  },
  toggleRegisterText: {
    fontSize: 12,
    fontWeight: "800",
    color: COLORS.primary,
  },
  registerBox: {
    marginTop: 8,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.surfaceMuted,
  },
  catChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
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
    height: 44,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  primarySubmitText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "800",
  },
});
