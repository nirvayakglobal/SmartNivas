import React, { useState, useEffect } from "react";
import {
  StyleSheet,
  Text,
  View,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  ScrollView,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { mobileApiRequest } from "../../services/apiClient";
import { COLORS, SHADOWS } from "../../theme/enterpriseTheme";

export default function MemberSocietySelectionScreen({ navigation, route }) {
  const {
    verifiedPhoneNumber = "",
    verifiedEmail = "",
    verificationToken = "",
    existingMemberships = [],
  } = route?.params || {};
  const [societiesList, setSocietiesList] = useState([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    fetchActiveSocieties();
  }, []);

  const fetchActiveSocieties = async () => {
    setIsLoading(true);
    setErrorMessage("");
    const apiResponse = await mobileApiRequest("/api/auth/societies", {
      method: "GET",
    });
    setIsLoading(false);

    if (!apiResponse.ok || !apiResponse.data?.success) {
      setErrorMessage(
        apiResponse.data?.message || "Unable to load societies. Please try again."
      );
      return;
    }

    setSocietiesList(apiResponse.data.data?.societies || []);
  };

  const filteredSocieties = societiesList.filter((societyItem) => {
    const normalizedQuery = searchQuery.trim().toLowerCase();
    if (!normalizedQuery) return true;
    return (
      societyItem.society_legal_name?.toLowerCase().includes(normalizedQuery) ||
      societyItem.city_name?.toLowerCase().includes(normalizedQuery) ||
      societyItem.society_unique_code?.toLowerCase().includes(normalizedQuery)
    );
  });

  return (
    <SafeAreaView testID="member-society-selection-screen" style={styles.safeArea}>
      <View style={styles.container}>
        <View style={styles.topHeader}>
          <TouchableOpacity
            testID="society-selection-back-btn"
            style={styles.backButton}
            onPress={() => navigation.goBack()}
            activeOpacity={0.7}
            accessibilityLabel="Go back"
          >
            <Ionicons name="arrow-back" size={22} color={COLORS.inkPrimary} />
          </TouchableOpacity>
          <View testID="society-selection-step-pill" style={styles.stepPill}>
            <Text style={styles.stepPillText}>Step 2 of 3 • Select Society</Text>
          </View>
          <Text testID="society-selection-title" style={styles.titleText}>Choose Your Society</Text>
          <Text testID="society-selection-subtitle" style={styles.subtitleText}>
            Select the residential society you belong to.
          </Text>

          <View style={styles.searchWrapper}>
            <Ionicons name="search-outline" size={18} color={COLORS.inkPlaceholder} />
            <TextInput
              testID="society-selection-search-input"
              style={styles.searchInput}
              placeholder="Search by society name or city..."
              placeholderTextColor={COLORS.inkPlaceholder}
              value={searchQuery}
              onChangeText={setSearchQuery}
            />
          </View>
        </View>

        {isLoading ? (
          <View testID="society-selection-loading" style={styles.centerBox}>
            <ActivityIndicator size="large" color={COLORS.primary} />
            <Text testID="society-selection-loading-text" style={styles.loadingText}>Loading served societies...</Text>
          </View>
        ) : errorMessage ? (
          <View testID="society-selection-error" style={styles.centerBox}>
            <Text testID="society-selection-error-text" style={styles.errorText}>{errorMessage}</Text>
            <TouchableOpacity testID="society-selection-retry-btn" style={styles.retryButton} onPress={fetchActiveSocieties}>
              <Text style={styles.retryButtonText}>Retry</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <ScrollView testID="society-selection-list" contentContainerStyle={styles.listContent}>
            {filteredSocieties.length === 0 ? (
              <Text testID="society-selection-empty-text" style={styles.emptyText}>No matching societies found.</Text>
            ) : (
              filteredSocieties.map((societyItem) => {
                const existingMembership = existingMemberships.find(
                  (membershipRow) =>
                    Number(membershipRow.society_id) ===
                      Number(societyItem.society_id) &&
                    (membershipRow.approval_status === "APPROVED" ||
                      membershipRow.approval_status === "PENDING")
                );
                const isAlreadyEnrolled = Boolean(existingMembership);

                return (
                  <TouchableOpacity
                    testID={`society-card-${societyItem.society_id}`}
                    key={societyItem.society_id}
                    style={[
                      styles.societyCard,
                      isAlreadyEnrolled && styles.societyCardDisabled,
                    ]}
                    disabled={isAlreadyEnrolled}
                    onPress={() =>
                      navigation.navigate("MemberRegistrationDetails", {
                        verifiedPhoneNumber,
                        verifiedEmail,
                        verificationToken,
                        selectedSociety: societyItem,
                      })
                    }
                    activeOpacity={0.85}
                  >
                    <View style={styles.societyIconBox}>
                      <Ionicons name="business" size={22} color={COLORS.primary} />
                    </View>
                    <View style={styles.societyInfo}>
                      <Text testID={`society-name-${societyItem.society_id}`} style={styles.societyName}>
                        {societyItem.society_legal_name}
                      </Text>
                      <Text testID={`society-meta-${societyItem.society_id}`} style={styles.societyMeta}>
                        {societyItem.city_name}
                        {societyItem.state_name ? `, ${societyItem.state_name}` : ""}
                      </Text>
                      {isAlreadyEnrolled ? (
                        <Text testID={`society-enrolled-badge-${societyItem.society_id}`} style={styles.enrolledBadgeText}>
                          {existingMembership.approval_status === "APPROVED"
                            ? "Already Registered"
                            : "Approval Pending"}
                        </Text>
                      ) : null}
                    </View>
                    {!isAlreadyEnrolled ? (
                      <Ionicons
                        name="chevron-forward"
                        size={20}
                        color={COLORS.inkMuted}
                      />
                    ) : null}
                  </TouchableOpacity>
                );
              })
            )}
          </ScrollView>
        )}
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
  stepPill: {
    alignSelf: "flex-start",
    backgroundColor: COLORS.primaryTint,
    borderWidth: 1,
    borderColor: COLORS.borderFocus,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
    marginBottom: 8,
  },
  stepPillText: {
    fontSize: 11,
    fontWeight: "700",
    color: COLORS.primaryHover,
  },
  titleText: {
    fontSize: 20,
    fontWeight: "700",
    color: COLORS.inkPrimary,
  },
  subtitleText: {
    fontSize: 13,
    color: COLORS.inkMuted,
    marginTop: 2,
    marginBottom: 12,
  },
  searchWrapper: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: COLORS.surfaceBase,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: 10,
    paddingHorizontal: 12,
  },
  searchInput: {
    flex: 1,
    paddingVertical: 10,
    fontSize: 14,
    color: COLORS.inkPrimary,
  },
  listContent: {
    padding: 16,
    gap: 10,
  },
  societyCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.surfaceCanvas,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    padding: 14,
    gap: 12,
    ...SHADOWS.card,
  },
  societyCardDisabled: {
    opacity: 0.65,
    backgroundColor: COLORS.surfaceBase,
  },
  enrolledBadgeText: {
    fontSize: 11,
    fontWeight: "700",
    color: COLORS.success,
    marginTop: 3,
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
    color: COLORS.inkMuted,
  },
  centerBox: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  loadingText: {
    marginTop: 10,
    fontSize: 13,
    color: COLORS.inkMuted,
  },
  errorText: {
    fontSize: 13,
    color: COLORS.danger,
    textAlign: "center",
    marginBottom: 12,
  },
  retryButton: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 10,
  },
  retryButtonText: {
    color: "#ffffff",
    fontWeight: "700",
  },
  emptyText: {
    textAlign: "center",
    fontSize: 13,
    color: COLORS.inkMuted,
    marginTop: 24,
  },
});
