import React from "react";
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  ScrollView,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { COLORS, SHADOWS } from "../../theme/enterpriseTheme";

export default function MemberExistingAccountScreen({ navigation, route }) {
  const {
    verifiedPhoneNumber = "",
    verifiedEmail = "",
    verificationToken = "",
    existingMemberships = [],
  } = route?.params || {};
  const getStatusStyle = (approvalStatus) => {
    if (approvalStatus === "APPROVED") {
      return {
        badgeBg: COLORS.successBg,
        badgeBorder: COLORS.successBorder,
        badgeText: "#065f46",
        label: "Approved",
      };
    }
    if (approvalStatus === "PENDING") {
      return {
        badgeBg: COLORS.warningBg,
        badgeBorder: COLORS.warningBorder,
        badgeText: "#92400e",
        label: "Pending Approval",
      };
    }
    return {
      badgeBg: COLORS.dangerBg,
      badgeBorder: COLORS.dangerBorder,
      badgeText: "#b91c1c",
      label: approvalStatus || "Declined",
    };
  };

  return (
    <SafeAreaView testID="member-existing-account-screen" style={styles.safeArea}>
      <View style={styles.container}>
        <View style={styles.topHeader}>
          <TouchableOpacity
            testID="existing-account-back-btn"
            style={styles.backButton}
            onPress={() => navigation.goBack()}
            activeOpacity={0.7}
            accessibilityLabel="Go back"
          >
            <Ionicons name="arrow-back" size={22} color={COLORS.inkPrimary} />
          </TouchableOpacity>
          <View testID="existing-account-verified-pill" style={styles.verifiedPill}>
            <Ionicons name="checkmark-circle" size={14} color="#059669" />
            <Text testID="existing-account-verified-phone" style={styles.verifiedPillText}>
              Verified: {verifiedPhoneNumber}
            </Text>
          </View>
          <Text testID="existing-account-title" style={styles.titleText}>Existing Society Account Found</Text>
          <Text testID="existing-account-subtitle" style={styles.subtitleText}>
            This mobile number is already registered. Proceed to sign in to your society, or register with another society.
          </Text>
        </View>

        <ScrollView contentContainerStyle={styles.scrollContent}>
          {existingMemberships.map((membershipItem) => {
            const statusMeta = getStatusStyle(membershipItem.approval_status);
            const isApproved = membershipItem.approval_status === "APPROVED";
            const isPending = membershipItem.approval_status === "PENDING";

            return (
              <View
                key={`${membershipItem.society_id}_${membershipItem.user_id}`}
                testID={`existing-account-card-${membershipItem.society_id}`}
                style={styles.membershipCard}
              >
                <View style={styles.cardTopRow}>
                  <View style={styles.societyIconBox}>
                    <Ionicons name="business" size={22} color={COLORS.primary} />
                  </View>
                  <View style={styles.societyInfo}>
                    <Text
                      testID={`existing-account-society-name-${membershipItem.society_id}`}
                      style={styles.societyName}
                    >
                      {membershipItem.society_legal_name}
                    </Text>
                    <Text style={styles.societyMeta}>
                      {membershipItem.city_name}
                      {membershipItem.wing_name && membershipItem.flat_number
                        ? ` • ${membershipItem.wing_name}-${membershipItem.flat_number}`
                        : ""}
                    </Text>
                    <Text
                      testID={`existing-account-role-${membershipItem.society_id}`}
                      style={styles.roleMeta}
                    >
                      {membershipItem.user_role === "SOCIETY_ADMIN"
                        ? "Committee / Society Admin"
                        : membershipItem.resident_type || "Resident Member"}
                    </Text>
                  </View>
                  <View
                    testID={`existing-account-status-badge-${membershipItem.society_id}`}
                    style={[
                      styles.statusBadge,
                      {
                        backgroundColor: statusMeta.badgeBg,
                        borderColor: statusMeta.badgeBorder,
                      },
                    ]}
                  >
                    <Text
                      testID={`existing-account-status-text-${membershipItem.society_id}`}
                      style={[
                        styles.statusBadgeText,
                        { color: statusMeta.badgeText },
                      ]}
                    >
                      {statusMeta.label}
                    </Text>
                  </View>
                </View>

                {isApproved ? (
                  <TouchableOpacity
                    testID={`existing-account-proceed-btn-${membershipItem.society_id}`}
                    style={styles.proceedButton}
                    onPress={() =>
                      navigation.navigate("MobileLogin", {
                        initialPhoneNumber: verifiedPhoneNumber,
                        selectedSocietyContext: membershipItem,
                      })
                    }
                    activeOpacity={0.85}
                  >
                    <Text style={styles.proceedButtonText}>
                      Proceed to Sign In
                    </Text>
                    <Ionicons name="arrow-forward" size={17} color="#ffffff" />
                  </TouchableOpacity>
                ) : isPending ? (
                  <View
                    testID={`existing-account-pending-info-${membershipItem.society_id}`}
                    style={styles.pendingInfoBox}
                  >
                    <Ionicons
                      name="time-outline"
                      size={16}
                      color={COLORS.warning}
                    />
                    <Text style={styles.pendingInfoText}>
                      Your registration is awaiting Society Admin approval. Sign-in will be enabled once approved.
                    </Text>
                  </View>
                ) : null}
              </View>
            );
          })}

          <TouchableOpacity
            testID="existing-account-another-society-btn"
            style={styles.anotherSocietyButton}
            onPress={() =>
              navigation.navigate("MemberSocietySelection", {
                verifiedPhoneNumber,
                verifiedEmail,
                verificationToken,
                existingMemberships,
              })
            }
            activeOpacity={0.85}
          >
            <Ionicons
              name="add-circle-outline"
              size={18}
              color={COLORS.primary}
            />
            <Text style={styles.anotherSocietyButtonText}>
              Register with Another Society
            </Text>
          </TouchableOpacity>
        </ScrollView>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.surfaceBase,
  },
  container: {
    flex: 1,
  },
  topHeader: {
    backgroundColor: COLORS.surfaceCanvas,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderSubtle,
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 16,
  },
  backButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 10,
    alignSelf: "flex-start",
  },
  backButtonText: {
    fontSize: 13,
    fontWeight: "600",
    color: COLORS.primary,
  },
  verifiedPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    alignSelf: "flex-start",
    backgroundColor: COLORS.successBg,
    borderWidth: 1,
    borderColor: COLORS.successBorder,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
    marginBottom: 8,
  },
  verifiedPillText: {
    fontSize: 11,
    fontWeight: "700",
    color: "#065f46",
  },
  titleText: {
    fontSize: 20,
    fontWeight: "700",
    color: COLORS.inkPrimary,
    marginBottom: 4,
  },
  subtitleText: {
    fontSize: 13,
    color: COLORS.inkMuted,
    lineHeight: 18,
  },
  scrollContent: {
    padding: 16,
    gap: 12,
  },
  membershipCard: {
    backgroundColor: COLORS.surfaceCanvas,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    padding: 16,
    gap: 12,
    ...SHADOWS.card,
  },
  cardTopRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
  },
  societyIconBox: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: COLORS.primaryTint,
    alignItems: "center",
    justifyContent: "center",
  },
  societyInfo: {
    flex: 1,
  },
  societyName: {
    fontSize: 15,
    fontWeight: "700",
    color: COLORS.inkPrimary,
    marginBottom: 2,
  },
  societyMeta: {
    fontSize: 12,
    color: COLORS.inkSecondary,
  },
  roleMeta: {
    fontSize: 11,
    fontWeight: "600",
    color: COLORS.inkMuted,
    marginTop: 2,
  },
  statusBadge: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  statusBadgeText: {
    fontSize: 11,
    fontWeight: "700",
  },
  proceedButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: COLORS.primary,
    borderRadius: 10,
    paddingVertical: 12,
  },
  proceedButtonText: {
    color: "#ffffff",
    fontSize: 14,
    fontWeight: "700",
  },
  pendingInfoBox: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    backgroundColor: COLORS.warningBg,
    borderWidth: 1,
    borderColor: COLORS.warningBorder,
    borderRadius: 10,
    padding: 10,
  },
  pendingInfoText: {
    flex: 1,
    fontSize: 12,
    color: "#92400e",
    lineHeight: 17,
  },
  anotherSocietyButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: COLORS.surfaceCanvas,
    borderWidth: 1,
    borderColor: COLORS.borderFocus,
    borderRadius: 12,
    paddingVertical: 14,
    marginTop: 4,
  },
  anotherSocietyButtonText: {
    fontSize: 14,
    fontWeight: "700",
    color: COLORS.primaryHover,
  },
});
