import React, { useState, useEffect, useCallback } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  TextInput,
  Modal,
  Switch,
  StyleSheet,
  ActivityIndicator,
  Alert,
  Platform,
  ScrollView,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { mobileApiRequest } from "../../../services/apiClient";
import { COLORS, SHADOWS } from "../../../theme/enterpriseTheme";
import { EmptyStateWidget, StatusBadge } from "../../../components/member";

const RELATIONSHIP_OPTIONS = [
  { value: "SPOUSE", label: "Spouse" },
  { value: "SON", label: "Son" },
  { value: "DAUGHTER", label: "Daughter" },
  { value: "FATHER", label: "Father" },
  { value: "MOTHER", label: "Mother" },
  { value: "BROTHER", label: "Brother" },
  { value: "SISTER", label: "Sister" },
  { value: "OTHER", label: "Other" },
];

export default function FamilyMembersSection({
  activeFlat,
  showToast,
  onOpenChangePassword,
}) {
  const [membersList, setMembersList] = useState([]);
  const [canManageMembers, setCanManageMembers] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Add / Edit Modal state
  const [modalVisible, setModalVisible] = useState(false);
  const [editingMember, setEditingMember] = useState(null);
  const [fullNameInput, setFullNameInput] = useState("");
  const [hasMobileNumber, setHasMobileNumber] = useState(true);
  const [phoneNumberInput, setPhoneNumberInput] = useState("");
  const [emailInput, setEmailInput] = useState("");
  const [relationshipType, setRelationshipType] = useState("SON");
  const [staysRegularly, setStaysRegularly] = useState(true);
  const [receiveSecurityAlerts, setReceiveSecurityAlerts] = useState(true);

  const loadFamilyMembers = useCallback(async () => {
    setIsLoading(true);
    const apiResponse = await mobileApiRequest("/api/member/family-members");
    setIsLoading(false);

    if (apiResponse.ok && apiResponse.data?.success) {
      const responseData = apiResponse.data.data || {};
      setMembersList(responseData.members || []);
      setCanManageMembers(Boolean(responseData.can_manage_members));
    } else if (showToast) {
      showToast({
        type: "error",
        message: apiResponse.data?.message || "Could not load flat members.",
      });
    }
  }, [showToast]);

  useEffect(() => {
    loadFamilyMembers();
  }, [loadFamilyMembers, activeFlat?.flat_id]);

  const openAddMemberModal = () => {
    setEditingMember(null);
    setFullNameInput("");
    setHasMobileNumber(true);
    setPhoneNumberInput("");
    setEmailInput("");
    setRelationshipType("SON");
    setStaysRegularly(true);
    setReceiveSecurityAlerts(true);
    setModalVisible(true);
  };

  const openEditMemberModal = (memberRecord) => {
    setEditingMember(memberRecord);
    setFullNameInput(memberRecord.full_name || "");
    const memberHasPhone = Boolean(memberRecord.phone_number);
    setHasMobileNumber(memberHasPhone);
    setPhoneNumberInput(memberRecord.phone_number || "");
    setEmailInput(memberRecord.email || "");
    setRelationshipType(memberRecord.relationship_type || "OTHER");
    setStaysRegularly(Boolean(memberRecord.stays_regularly));
    setReceiveSecurityAlerts(
      memberHasPhone ? Boolean(memberRecord.receive_security_alerts) : false
    );
    setModalVisible(true);
  };

  const handleSaveMember = async () => {
    const trimmedName = fullNameInput.trim();
    const trimmedPhone = hasMobileNumber ? phoneNumberInput.trim() : "";
    const trimmedEmail = emailInput.trim().toLowerCase();

    if (trimmedName.length < 2) {
      Alert.alert("Invalid Name", "Please enter the member's full name.");
      return;
    }
    if (hasMobileNumber && trimmedPhone.length < 10) {
      Alert.alert(
        "Invalid Mobile Number",
        "Please enter a valid 10-digit mobile number or turn off 'Has mobile number'."
      );
      return;
    }
    if (trimmedEmail && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(trimmedEmail)) {
      Alert.alert(
        "Invalid Email Address",
        "Please enter a valid email address or leave it blank."
      );
      return;
    }

    setIsSubmitting(true);
    const requestPayload = {
      full_name: trimmedName,
      phone_number: hasMobileNumber ? trimmedPhone : null,
      email: trimmedEmail || null,
      relationship_type: relationshipType,
      stays_regularly: staysRegularly,
      receive_security_alerts: hasMobileNumber ? receiveSecurityAlerts : false,
    };

    const endpointUrl = editingMember
      ? `/api/member/family-members/${editingMember.user_id}`
      : "/api/member/family-members";
    const httpMethod = editingMember ? "PUT" : "POST";

    const apiResponse = await mobileApiRequest(endpointUrl, {
      method: httpMethod,
      body: JSON.stringify(requestPayload),
    });
    setIsSubmitting(false);

    if (!apiResponse.ok || !apiResponse.data?.success) {
      Alert.alert(
        "Unable to Save",
        apiResponse.data?.message || "Could not save family member."
      );
      return;
    }

    setModalVisible(false);
    if (showToast) {
      showToast({
        type: "success",
        message: apiResponse.data.message || "Family member saved.",
      });
    }
    await loadFamilyMembers();
  };

  const handleQuickToggleAlerts = async (memberRecord, nextAlertValue) => {
    if (!memberRecord.phone_number) return;

    const apiResponse = await mobileApiRequest(
      `/api/member/family-members/${memberRecord.user_id}`,
      {
        method: "PUT",
        body: JSON.stringify({
          full_name: memberRecord.full_name,
          phone_number: memberRecord.phone_number,
          email: memberRecord.email || null,
          relationship_type: memberRecord.relationship_type || "OTHER",
          stays_regularly: Boolean(memberRecord.stays_regularly),
          receive_security_alerts: nextAlertValue,
        }),
      }
    );

    if (apiResponse.ok && apiResponse.data?.success) {
      setMembersList((previousList) =>
        previousList.map((existingItem) =>
          existingItem.user_id === memberRecord.user_id
            ? { ...existingItem, receive_security_alerts: nextAlertValue }
            : existingItem
        )
      );
      if (showToast) {
        showToast({
          type: "success",
          message: `Security alerts ${nextAlertValue ? "enabled" : "paused"} for ${memberRecord.full_name}.`,
        });
      }
    } else if (showToast) {
      showToast({
        type: "error",
        message: apiResponse.data?.message || "Failed to update alert preference.",
      });
    }
  };

  const handleRemoveMember = async (memberRecord) => {
    const executeRemove = async () => {
      const apiResponse = await mobileApiRequest(
        `/api/member/family-members/${memberRecord.user_id}`,
        { method: "DELETE" }
      );
      if (apiResponse.ok && apiResponse.data?.success) {
        if (showToast) {
          showToast({
            type: "success",
            message: `${memberRecord.full_name} removed from flat.`,
          });
        }
        await loadFamilyMembers();
      } else if (showToast) {
        showToast({
          type: "error",
          message: apiResponse.data?.message || "Could not remove member.",
        });
      }
    };

    if (Platform.OS === "web") {
      if (
        window.confirm(
          `Remove ${memberRecord.full_name} from this flat? They will no longer be able to log in or receive gate alerts.`
        )
      ) {
        await executeRemove();
      }
      return;
    }

    Alert.alert(
      "Remove Family Member",
      `Remove ${memberRecord.full_name} from this flat? They will no longer be able to log in or receive gate alerts.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Remove",
          style: "destructive",
          onPress: executeRemove,
        },
      ]
    );
  };

  return (
    <View testID="family-members-section" style={styles.container}>
      {/* Action Toolbar */}
      <View style={[styles.toolbarCard, SHADOWS.card]}>
        <View style={{ flex: 1 }}>
          <Text style={styles.toolbarTitle}>Flat Family &amp; Alert Access</Text>
          <Text style={styles.toolbarSubtitle}>
            {canManageMembers
              ? "Add family members, mark who stays regularly, and control security gate alerts."
              : "View all members assigned to your flat. Only the primary Owner/Tenant can edit."}
          </Text>
        </View>
        {canManageMembers ? (
          <TouchableOpacity
            testID="family-add-member-btn"
            style={styles.addMemberButton}
            onPress={openAddMemberModal}
            activeOpacity={0.85}
          >
            <Ionicons name="person-add-outline" size={16} color="#ffffff" />
            <Text style={styles.addMemberButtonText}>Add</Text>
          </TouchableOpacity>
        ) : null}
      </View>

      {/* Account Password Shortcut */}
      {onOpenChangePassword ? (
        <TouchableOpacity
          testID="family-account-password-btn"
          style={[styles.passwordCard, SHADOWS.card]}
          onPress={onOpenChangePassword}
          activeOpacity={0.8}
        >
          <View style={styles.passwordIconBox}>
            <Ionicons name="key-outline" size={18} color={COLORS.primary} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.passwordCardTitle}>Account Password</Text>
            <Text style={styles.passwordCardSubtitle}>
              Set or update your login password
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={COLORS.inkMuted} />
        </TouchableOpacity>
      ) : null}

      {/* Members List */}
      {isLoading ? (
        <View testID="family-members-loading" style={styles.loadingBox}>
          <ActivityIndicator size="small" color={COLORS.primary} />
          <Text style={styles.loadingText}>Loading flat members...</Text>
        </View>
      ) : membersList.length === 0 ? (
        <EmptyStateWidget
          icon="people-outline"
          title="No Family Members Added"
          description="Add family members so they can log in via OTP and approve visitors."
        />
      ) : (
        <View style={styles.listWrapper}>
          {membersList.map((memberItem) => {
            const isPrimary = Boolean(memberItem.is_primary_member);
            const relationLabel = isPrimary
              ? memberItem.resident_type || "PRIMARY"
              : (memberItem.relationship_type || "FAMILY").replace(/_/g, " ");

            return (
              <View
                key={memberItem.user_id}
                testID={`family-member-card-${memberItem.user_id}`}
                style={[styles.memberCard, SHADOWS.card]}
              >
                <View style={styles.memberTopRow}>
                  <View style={styles.avatarCircle}>
                    <Text style={styles.avatarText}>
                      {(memberItem.full_name || "?").charAt(0).toUpperCase()}
                    </Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <View style={styles.nameBadgeRow}>
                      <Text style={styles.memberName}>{memberItem.full_name}</Text>
                      <StatusBadge
                        status={isPrimary ? "APPROVED" : "PENDING"}
                        label={relationLabel}
                      />
                    </View>
                    <Text style={styles.memberPhone}>
                      {memberItem.phone_number
                        ? `📱 ${memberItem.phone_number}`
                        : "No mobile number (Non-login member)"}
                    </Text>
                    {memberItem.email ? (
                      <Text style={styles.memberPhone}>{`✉️ ${memberItem.email}`}</Text>
                    ) : null}
                  </View>
                </View>

                {/* Status Pills */}
                <View style={styles.metaPillsRow}>
                  <View
                    style={[
                      styles.metaPill,
                      memberItem.stays_regularly
                        ? styles.metaPillGreen
                        : styles.metaPillAmber,
                    ]}
                  >
                    <Ionicons
                      name={memberItem.stays_regularly ? "home-outline" : "airplane-outline"}
                      size={12}
                      color={memberItem.stays_regularly ? "#047857" : "#b45309"}
                    />
                    <Text
                      style={[
                        styles.metaPillText,
                        { color: memberItem.stays_regularly ? "#047857" : "#b45309" },
                      ]}
                    >
                      {memberItem.stays_regularly ? "Stays Regularly" : "Visits Often"}
                    </Text>
                  </View>

                  {memberItem.phone_number ? (
                    <View
                      style={[
                        styles.metaPill,
                        memberItem.receive_security_alerts
                          ? styles.metaPillBlue
                          : styles.metaPillGray,
                      ]}
                    >
                      <Ionicons
                        name={
                          memberItem.receive_security_alerts
                            ? "notifications-outline"
                            : "notifications-off-outline"
                        }
                        size={12}
                        color={
                          memberItem.receive_security_alerts ? "#1d4ed8" : "#64748b"
                        }
                      />
                      <Text
                        style={[
                          styles.metaPillText,
                          {
                            color: memberItem.receive_security_alerts
                              ? "#1d4ed8"
                              : "#64748b",
                          },
                        ]}
                      >
                        {memberItem.receive_security_alerts
                          ? "Gate Alerts ON"
                          : "Gate Alerts OFF"}
                      </Text>
                    </View>
                  ) : null}
                </View>

                {/* Management Controls for Primary Owner / Tenant */}
                {canManageMembers ? (
                  <View style={styles.actionsFooter}>
                    {memberItem.phone_number ? (
                      <View style={styles.alertSwitchRow}>
                        <Text style={styles.alertSwitchLabel}>Security Alerts</Text>
                        <Switch
                          testID={`family-member-alert-switch-${memberItem.user_id}`}
                          value={Boolean(memberItem.receive_security_alerts)}
                          onValueChange={(nextValue) =>
                            handleQuickToggleAlerts(memberItem, nextValue)
                          }
                          trackColor={{ false: "#cbd5e1", true: "#93c5fd" }}
                          thumbColor={
                            memberItem.receive_security_alerts ? COLORS.primary : "#f8fafc"
                          }
                        />
                      </View>
                    ) : (
                      <View />
                    )}

                    <View style={styles.iconActionsRow}>
                      <TouchableOpacity
                        testID={`family-member-edit-btn-${memberItem.user_id}`}
                        style={styles.iconActionBtn}
                        onPress={() => openEditMemberModal(memberItem)}
                      >
                        <Ionicons name="create-outline" size={16} color={COLORS.primary} />
                        <Text style={styles.iconActionText}>Edit</Text>
                      </TouchableOpacity>

                      {!isPrimary ? (
                        <TouchableOpacity
                          testID={`family-member-remove-btn-${memberItem.user_id}`}
                          accessibilityLabel={`Remove ${memberItem.full_name}`}
                          style={[styles.iconActionBtn, styles.deleteActionBtn]}
                          onPress={() => handleRemoveMember(memberItem)}
                        >
                          <Ionicons name="trash-outline" size={16} color="#dc2626" />
                        </TouchableOpacity>
                      ) : null}
                    </View>
                  </View>
                ) : null}
              </View>
            );
          })}
        </View>
      )}

      {/* Add / Edit Member Modal */}
      <Modal
        visible={modalVisible}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {editingMember ? "Edit Flat Member" : "Add Family Member"}
              </Text>
              <TouchableOpacity
                testID="family-modal-close-btn"
                onPress={() => setModalVisible(false)}
              >
                <Ionicons name="close" size={22} color={COLORS.inkMuted} />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              <Text style={styles.fieldLabel}>Full Name *</Text>
              <TextInput
                testID="family-modal-fullname-input"
                style={styles.textInput}
                placeholder="e.g. Aarav Patel"
                placeholderTextColor={COLORS.inkPlaceholder}
                value={fullNameInput}
                onChangeText={setFullNameInput}
              />

              <Text style={styles.fieldLabel}>Email Address (for OTP Login &amp; Reset)</Text>
              <TextInput
                testID="family-modal-email-input"
                style={styles.textInput}
                placeholder="e.g. name@example.com"
                placeholderTextColor={COLORS.inkPlaceholder}
                keyboardType="email-address"
                autoCapitalize="none"
                value={emailInput}
                onChangeText={setEmailInput}
              />

              {!editingMember?.is_primary_member ? (
                <>
                  <Text style={styles.fieldLabel}>Relationship</Text>
                  <View style={styles.chipsGrid}>
                    {RELATIONSHIP_OPTIONS.map((relationOption) => {
                      const isSelected = relationshipType === relationOption.value;
                      return (
                        <TouchableOpacity
                          key={relationOption.value}
                          testID={`family-modal-relation-${relationOption.value.toLowerCase()}`}
                          style={[
                            styles.relationChip,
                            isSelected && styles.relationChipActive,
                          ]}
                          onPress={() => setRelationshipType(relationOption.value)}
                        >
                          <Text
                            style={[
                              styles.relationChipText,
                              isSelected && styles.relationChipTextActive,
                            ]}
                          >
                            {relationOption.label}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>

                  <View style={styles.switchRowCard}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.switchTitle}>Has Mobile Number</Text>
                      <Text style={styles.switchSub}>
                        Turn off for children or elderly members without a phone
                      </Text>
                    </View>
                    <Switch
                      testID="family-modal-has-mobile-switch"
                      value={hasMobileNumber}
                      onValueChange={(nextValue) => {
                        setHasMobileNumber(nextValue);
                        if (!nextValue) {
                          setReceiveSecurityAlerts(false);
                        }
                      }}
                      trackColor={{ false: "#cbd5e1", true: "#93c5fd" }}
                      thumbColor={hasMobileNumber ? COLORS.primary : "#f8fafc"}
                    />
                  </View>

                  {hasMobileNumber ? (
                    <>
                      <Text style={styles.fieldLabel}>Mobile Number *</Text>
                      <TextInput
                        testID="family-modal-phone-input"
                        style={styles.textInput}
                        placeholder="10-digit mobile number"
                        placeholderTextColor={COLORS.inkPlaceholder}
                        keyboardType="phone-pad"
                        maxLength={15}
                        value={phoneNumberInput}
                        onChangeText={setPhoneNumberInput}
                      />
                    </>
                  ) : null}
                </>
              ) : null}

              <View style={styles.switchRowCard}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.switchTitle}>Stays Regularly in This Flat</Text>
                  <Text style={styles.switchSub}>
                    Turn off if they live elsewhere and visit occasionally
                  </Text>
                </View>
                <Switch
                  testID="family-modal-stays-regularly-switch"
                  value={staysRegularly}
                  onValueChange={setStaysRegularly}
                  trackColor={{ false: "#cbd5e1", true: "#93c5fd" }}
                  thumbColor={staysRegularly ? COLORS.primary : "#f8fafc"}
                />
              </View>

              <View
                style={[
                  styles.switchRowCard,
                  !hasMobileNumber && { opacity: 0.5 },
                ]}
              >
                <View style={{ flex: 1 }}>
                  <Text style={styles.switchTitle}>Receive Security Gate Alerts</Text>
                  <Text style={styles.switchSub}>
                    {hasMobileNumber
                      ? "Receives visitor notifications and can approve entries"
                      : "Requires a mobile number to receive alerts"}
                  </Text>
                </View>
                <Switch
                  testID="family-modal-alerts-switch"
                  value={hasMobileNumber && receiveSecurityAlerts}
                  disabled={!hasMobileNumber}
                  onValueChange={setReceiveSecurityAlerts}
                  trackColor={{ false: "#cbd5e1", true: "#93c5fd" }}
                  thumbColor={
                    hasMobileNumber && receiveSecurityAlerts
                      ? COLORS.primary
                      : "#f8fafc"
                  }
                />
              </View>

              <TouchableOpacity
                testID="family-modal-save-btn"
                style={styles.saveButton}
                onPress={handleSaveMember}
                disabled={isSubmitting}
                activeOpacity={0.85}
              >
                {isSubmitting ? (
                  <ActivityIndicator color="#ffffff" />
                ) : (
                  <Text style={styles.saveButtonText}>
                    {editingMember ? "Save Changes" : "Add Member to Flat"}
                  </Text>
                )}
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 12,
  },
  toolbarCard: {
    backgroundColor: COLORS.surfaceCanvas,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    padding: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  toolbarTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: COLORS.inkPrimary,
  },
  toolbarSubtitle: {
    fontSize: 12,
    color: COLORS.inkMuted,
    marginTop: 2,
    lineHeight: 17,
  },
  addMemberButton: {
    backgroundColor: COLORS.primary,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  addMemberButtonText: {
    color: "#ffffff",
    fontWeight: "700",
    fontSize: 13,
  },
  passwordCard: {
    backgroundColor: COLORS.surfaceCanvas,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    padding: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  passwordIconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: COLORS.primaryTint,
    alignItems: "center",
    justifyContent: "center",
  },
  passwordCardTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: COLORS.inkPrimary,
  },
  passwordCardSubtitle: {
    fontSize: 12,
    color: COLORS.inkMuted,
  },
  loadingBox: {
    padding: 28,
    alignItems: "center",
    gap: 8,
  },
  loadingText: {
    fontSize: 13,
    color: COLORS.inkMuted,
  },
  listWrapper: {
    gap: 10,
  },
  memberCard: {
    backgroundColor: COLORS.surfaceCanvas,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    padding: 14,
    gap: 10,
  },
  memberTopRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  avatarCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.primaryTint,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "#bfdbfe",
  },
  avatarText: {
    fontSize: 16,
    fontWeight: "700",
    color: COLORS.primary,
  },
  nameBadgeRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 8,
  },
  memberName: {
    fontSize: 15,
    fontWeight: "700",
    color: COLORS.inkPrimary,
  },
  memberPhone: {
    fontSize: 12,
    color: COLORS.inkMuted,
    marginTop: 2,
  },
  metaPillsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  metaPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
  },
  metaPillGreen: {
    backgroundColor: "#ecfdf5",
  },
  metaPillAmber: {
    backgroundColor: "#fffbeb",
  },
  metaPillBlue: {
    backgroundColor: "#eff6ff",
  },
  metaPillGray: {
    backgroundColor: "#f1f5f9",
  },
  metaPillText: {
    fontSize: 11,
    fontWeight: "600",
  },
  actionsFooter: {
    borderTopWidth: 1,
    borderTopColor: COLORS.borderSubtle,
    paddingTop: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  alertSwitchRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  alertSwitchLabel: {
    fontSize: 12,
    fontWeight: "600",
    color: COLORS.inkSecondary,
  },
  iconActionsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  iconActionBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: COLORS.primaryTint,
  },
  iconActionText: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.primary,
  },
  deleteActionBtn: {
    backgroundColor: "#fef2f2",
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.45)",
    justifyContent: "flex-end",
  },
  modalSheet: {
    backgroundColor: COLORS.surfaceCanvas,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    maxHeight: "88%",
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 14,
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: "700",
    color: COLORS.inkPrimary,
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.inkSecondary,
    marginBottom: 6,
    marginTop: 10,
  },
  textInput: {
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: COLORS.inkPrimary,
    backgroundColor: COLORS.surfaceCanvas,
  },
  chipsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 4,
  },
  relationChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surfaceBase,
  },
  relationChipActive: {
    backgroundColor: COLORS.primaryTint,
    borderColor: COLORS.primary,
  },
  relationChipText: {
    fontSize: 12,
    fontWeight: "600",
    color: COLORS.inkSecondary,
  },
  relationChipTextActive: {
    color: COLORS.primary,
  },
  switchRowCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 10,
    backgroundColor: COLORS.surfaceBase,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    marginTop: 10,
  },
  switchTitle: {
    fontSize: 13,
    fontWeight: "700",
    color: COLORS.inkPrimary,
  },
  switchSub: {
    fontSize: 11,
    color: COLORS.inkMuted,
    marginTop: 2,
  },
  saveButton: {
    backgroundColor: COLORS.primary,
    borderRadius: 10,
    paddingVertical: 13,
    alignItems: "center",
    marginTop: 18,
    marginBottom: 12,
  },
  saveButtonText: {
    color: "#ffffff",
    fontSize: 14,
    fontWeight: "700",
  },
});
