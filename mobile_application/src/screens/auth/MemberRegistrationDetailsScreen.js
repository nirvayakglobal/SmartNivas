import React, { useState, useEffect } from "react";
import {
  StyleSheet,
  Text,
  View,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Image,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import * as ImagePicker from "expo-image-picker";
import { Ionicons } from "@expo/vector-icons";
import { mobileApiRequest } from "../../services/apiClient";
import { COLORS, SHADOWS } from "../../theme/enterpriseTheme";

const OWNER_DOCUMENT_FIELDS = [
  {
    documentType: "AADHAAR_CARD",
    label: "Aadhaar Card",
    helperText: "Upload clear photo of Aadhaar Card",
  },
  {
    documentType: "FLAT_INDEX_COPY",
    label: "Index Copy",
    helperText: "Upload registered Flat Index-II copy",
  },
  {
    documentType: "OWNER_PHOTO",
    label: "Passport Photo",
    helperText: "Upload recent passport-size photo",
  },
];

const TENANT_DOCUMENT_FIELDS = [
  {
    documentType: "AADHAAR_CARD",
    label: "Aadhaar Card",
    helperText: "Upload clear photo of Aadhaar Card",
  },
  {
    documentType: "OWNER_PHOTO",
    label: "Passport Photo",
    helperText: "Upload recent passport-size photo",
  },
  {
    documentType: "RENT_AGREEMENT",
    label: "Rent Agreement",
    helperText: "Upload notarized / registered rent agreement",
  },
  {
    documentType: "POLICE_VERIFICATION",
    label: "Police Verification",
    helperText: "Upload police verification certificate",
  },
];

export default function MemberRegistrationDetailsScreen({ navigation, route }) {
  const {
    verifiedPhoneNumber = "",
    verifiedEmail = "",
    verificationToken = "",
    selectedSociety = null,
  } = route?.params || {};
  const [wingsList, setWingsList] = useState([]);
  const [flatsList, setFlatsList] = useState([]);
  const [selectedWingId, setSelectedWingId] = useState(null);
  const [selectedFlatId, setSelectedFlatId] = useState(null);
  const [isLoadingTopology, setIsLoadingTopology] = useState(true);

  const [fullName, setFullName] = useState("");
  const [residentType, setResidentType] = useState("OWNER");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [uploadedDocsByType, setUploadedDocsByType] = useState({});

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    fetchSocietyTopology();
  }, [selectedSociety?.society_id]);

  const fetchSocietyTopology = async () => {
    if (!selectedSociety?.society_id) return;
    setIsLoadingTopology(true);
    const apiResponse = await mobileApiRequest(
      `/api/auth/societies/${selectedSociety.society_id}/topology`,
      { method: "GET" }
    );
    setIsLoadingTopology(false);

    if (!apiResponse.ok || !apiResponse.data?.success) {
      setErrorMessage(
        apiResponse.data?.message || "Failed to load society wings and flats."
      );
      return;
    }

    const loadedWings = apiResponse.data.data?.wings || [];
    const loadedFlats = apiResponse.data.data?.flats || [];
    setWingsList(loadedWings);
    setFlatsList(loadedFlats);

    if (loadedWings.length > 0) {
      const firstWingId = loadedWings[0].wing_id;
      setSelectedWingId(firstWingId);
      const firstFlatInWing = loadedFlats.find(
        (flatItem) => flatItem.wing_id === firstWingId
      );
      if (firstFlatInWing) {
        setSelectedFlatId(firstFlatInWing.flat_id);
      }
    }
  };

  const handleSelectWing = (wingId) => {
    setSelectedWingId(wingId);
    const firstFlatInWing = flatsList.find(
      (flatItem) => flatItem.wing_id === wingId
    );
    setSelectedFlatId(firstFlatInWing ? firstFlatInWing.flat_id : null);
  };

  const handlePickDocumentImage = async (documentType, documentLabel) => {
    setErrorMessage("");
    const permissionResult =
      await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permissionResult.granted) {
      setErrorMessage(
        "Media library permission is required to upload KYC documents."
      );
      return;
    }

    const pickerResult = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: false,
      quality: 0.7,
      base64: true,
    });

    if (pickerResult.canceled || !pickerResult.assets?.length) {
      return;
    }

    const selectedAsset = pickerResult.assets[0];
    if (!selectedAsset.base64) {
      setErrorMessage(`Could not read image data for ${documentLabel}.`);
      return;
    }

    const mimeType = selectedAsset.mimeType || "image/jpeg";
    const fileExtension = mimeType.includes("png") ? "png" : "jpg";
    const fileName =
      selectedAsset.fileName ||
      `${documentType.toLowerCase()}.${fileExtension}`;

    setUploadedDocsByType((previousDocs) => ({
      ...previousDocs,
      [documentType]: {
        document_type: documentType,
        document_title: documentLabel,
        file_name: fileName,
        file_data_url: `data:${mimeType};base64,${selectedAsset.base64}`,
        preview_uri: selectedAsset.uri,
        file_size_bytes: selectedAsset.fileSize || null,
      },
    }));
  };

  const activeDocumentFields =
    residentType === "OWNER" ? OWNER_DOCUMENT_FIELDS : TENANT_DOCUMENT_FIELDS;

  const filteredFlats = flatsList.filter(
    (flatItem) => flatItem.wing_id === selectedWingId
  );

  const handleSubmitRegistration = async () => {
    if (!fullName.trim()) {
      setErrorMessage("Please enter your full name.");
      return;
    }
    if (!selectedFlatId) {
      setErrorMessage("Please select your Wing and Flat Number.");
      return;
    }
    if (!password.trim() || password.trim().length < 4) {
      setErrorMessage("Please set a login Password / PIN (at least 4 characters).");
      return;
    }

    const missingFields = activeDocumentFields.filter(
      (docField) => !uploadedDocsByType[docField.documentType]
    );
    if (missingFields.length > 0) {
      setErrorMessage(
        `Please upload all required documents: ${missingFields
          .map((docField) => docField.label)
          .join(", ")}.`
      );
      return;
    }

    setErrorMessage("");
    setIsSubmitting(true);

    const documentsPayload = activeDocumentFields.map((docField) => {
      const docEntry = uploadedDocsByType[docField.documentType];
      return {
        document_type: docEntry.document_type,
        document_title: docEntry.document_title,
        file_name: docEntry.file_name,
        file_data_url: docEntry.file_data_url,
        file_size_bytes: docEntry.file_size_bytes,
      };
    });

    const apiResponse = await mobileApiRequest("/api/auth/member/register", {
      method: "POST",
      body: JSON.stringify({
        phone_number: verifiedPhoneNumber,
        email: verifiedEmail,
        verification_token: verificationToken,
        society_id: selectedSociety.society_id,
        flat_id: selectedFlatId,
        full_name: fullName.trim(),
        resident_type: residentType,
        password: password.trim(),
        documents: documentsPayload,
      }),
    });

    setIsSubmitting(false);

    if (!apiResponse.ok || !apiResponse.data?.success) {
      setErrorMessage(
        apiResponse.data?.message || "Failed to submit registration."
      );
      return;
    }

    navigation.reset({
      index: 1,
      routes: [
        { name: "MobileLogin" },
        {
          name: "MemberApprovalPending",
          params: { registrationSummary: apiResponse.data.data },
        },
      ],
    });
  };

  return (
    <SafeAreaView testID="reg-details-screen" style={styles.safeArea}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={styles.container}
      >
        <View style={styles.topHeader}>
          <TouchableOpacity
            testID="reg-details-back-btn"
            style={styles.backButton}
            onPress={() => navigation.goBack()}
            activeOpacity={0.7}
            accessibilityLabel="Go back"
          >
            <Ionicons name="arrow-back" size={22} color={COLORS.inkPrimary} />
          </TouchableOpacity>
          <View style={styles.stepPill}>
            <Text testID="reg-details-step-pill" style={styles.stepPillText}>Step 3 of 3 • Member Details &amp; KYC</Text>
          </View>
          <Text testID="reg-details-society-title" style={styles.societyHeaderTitle}>
            {selectedSociety?.society_legal_name}
          </Text>
          <Text testID="reg-details-verified-phone" style={styles.verifiedPhoneSubtext}>
            Verified Mobile: {verifiedPhoneNumber}
          </Text>
        </View>

        <ScrollView contentContainerStyle={styles.scrollContent}>
          {errorMessage ? (
            <View testID="reg-details-error-banner" style={styles.errorBanner}>
              <Ionicons name="alert-circle" size={18} color="#b91c1c" />
              <Text testID="reg-details-error-text" style={styles.errorText}>{errorMessage}</Text>
            </View>
          ) : null}

          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Resident Profile</Text>

            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Full Name</Text>
              <TextInput
                testID="reg-details-fullname-input"
                style={styles.textInput}
                placeholder="Enter your full name"
                placeholderTextColor={COLORS.inkPlaceholder}
                value={fullName}
                onChangeText={setFullName}
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Resident Type</Text>
              <View style={styles.toggleRow}>
                <TouchableOpacity
                  testID="reg-details-type-owner-btn"
                  style={[
                    styles.toggleChip,
                    residentType === "OWNER" && styles.toggleChipActive,
                  ]}
                  onPress={() => setResidentType("OWNER")}
                >
                  <Text
                    style={[
                      styles.toggleChipText,
                      residentType === "OWNER" && styles.toggleChipTextActive,
                    ]}
                  >
                    Owner
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  testID="reg-details-type-tenant-btn"
                  style={[
                    styles.toggleChip,
                    residentType === "TENANT" && styles.toggleChipActive,
                  ]}
                  onPress={() => setResidentType("TENANT")}
                >
                  <Text
                    style={[
                      styles.toggleChipText,
                      residentType === "TENANT" && styles.toggleChipTextActive,
                    ]}
                  >
                    Tenant
                  </Text>
                </TouchableOpacity>
              </View>
            </View>

            {isLoadingTopology ? (
              <ActivityIndicator
                testID="reg-details-topology-loading"
                color={COLORS.primary}
                style={{ marginVertical: 16 }}
              />
            ) : (
              <>
                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>Select Wing</Text>
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.chipRow}
                  >
                    {wingsList.map((wingItem) => (
                      <TouchableOpacity
                        testID={`reg-details-wing-chip-${wingItem.wing_id}`}
                        key={wingItem.wing_id}
                        style={[
                          styles.selectorChip,
                          selectedWingId === wingItem.wing_id &&
                            styles.selectorChipActive,
                        ]}
                        onPress={() => handleSelectWing(wingItem.wing_id)}
                      >
                        <Text
                          style={[
                            styles.selectorChipText,
                            selectedWingId === wingItem.wing_id &&
                              styles.selectorChipTextActive,
                          ]}
                        >
                          {wingItem.wing_name}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </ScrollView>
                </View>

                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>Select Flat Number</Text>
                  <View style={styles.flatGrid}>
                    {filteredFlats.map((flatItem) => (
                      <TouchableOpacity
                        testID={`reg-details-flat-chip-${flatItem.flat_id}`}
                        key={flatItem.flat_id}
                        style={[
                          styles.flatChip,
                          selectedFlatId === flatItem.flat_id &&
                            styles.selectorChipActive,
                        ]}
                        onPress={() => setSelectedFlatId(flatItem.flat_id)}
                      >
                        <Text
                          style={[
                            styles.selectorChipText,
                            selectedFlatId === flatItem.flat_id &&
                              styles.selectorChipTextActive,
                          ]}
                        >
                          {flatItem.flat_number}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>
              </>
            )}

            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Create Login Password / PIN</Text>
              <View style={styles.passwordWrapper}>
                <TextInput
                  testID="reg-details-password-input"
                  style={styles.passwordInput}
                  placeholder="Min 4 characters"
                  placeholderTextColor={COLORS.inkPlaceholder}
                  secureTextEntry={!showPassword}
                  value={password}
                  onChangeText={setPassword}
                />
                <TouchableOpacity
                  testID="reg-details-password-toggle-btn"
                  accessibilityLabel={showPassword ? "Hide password" : "Show password"}
                  onPress={() => setShowPassword(!showPassword)}
                  style={{ padding: 6 }}
                >
                  <Ionicons
                    name={showPassword ? "eye-off-outline" : "eye-outline"}
                    size={20}
                    color={COLORS.inkMuted}
                  />
                </TouchableOpacity>
              </View>
            </View>
          </View>

          <View style={styles.card}>
            <Text testID="reg-details-kyc-section-title" style={styles.sectionTitle}>
              Required KYC Documents ({residentType === "OWNER" ? "Owner" : "Tenant"})
            </Text>
            <Text style={styles.sectionSubtitle}>
              Your Society Admin or Committee will verify these documents before enabling login.
            </Text>

            {activeDocumentFields.map((docField) => {
              const uploadedDoc = uploadedDocsByType[docField.documentType];
              return (
                <View key={docField.documentType} style={styles.docRow}>
                  <View style={styles.docInfo}>
                    <Text style={styles.docLabel}>{docField.label} *</Text>
                    <Text style={styles.docHelper}>
                      {uploadedDoc ? uploadedDoc.file_name : docField.helperText}
                    </Text>
                  </View>

                  {uploadedDoc?.preview_uri ? (
                    <Image
                      source={{ uri: uploadedDoc.preview_uri }}
                      style={styles.docThumb}
                    />
                  ) : null}

                  <TouchableOpacity
                    testID={`reg-details-kyc-upload-${docField.documentType}`}
                    style={[
                      styles.uploadButton,
                      uploadedDoc && styles.uploadButtonUploaded,
                    ]}
                    onPress={() =>
                      handlePickDocumentImage(
                        docField.documentType,
                        docField.label
                      )
                    }
                  >
                    <Ionicons
                      name={uploadedDoc ? "checkmark-circle" : "cloud-upload-outline"}
                      size={16}
                      color={uploadedDoc ? "#059669" : COLORS.primary}
                    />
                    <Text
                      style={[
                        styles.uploadButtonText,
                        uploadedDoc && styles.uploadButtonTextUploaded,
                      ]}
                    >
                      {uploadedDoc ? "Change" : "Upload"}
                    </Text>
                  </TouchableOpacity>
                </View>
              );
            })}
          </View>

          <TouchableOpacity
            testID="reg-details-submit-btn"
            style={styles.submitButton}
            onPress={handleSubmitRegistration}
            disabled={isSubmitting}
            activeOpacity={0.85}
          >
            {isSubmitting ? (
              <ActivityIndicator color="#ffffff" />
            ) : (
              <View style={styles.buttonInner}>
                <Text style={styles.submitButtonText}>Submit for Admin Approval</Text>
                <Ionicons name="checkmark-done" size={18} color="#ffffff" />
              </View>
            )}
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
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
    paddingTop: 12,
    paddingBottom: 14,
  },
  backButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 8,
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
    marginBottom: 6,
  },
  stepPillText: {
    fontSize: 11,
    fontWeight: "700",
    color: COLORS.primaryHover,
  },
  societyHeaderTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: COLORS.inkPrimary,
  },
  verifiedPhoneSubtext: {
    fontSize: 12,
    color: COLORS.success,
    fontWeight: "600",
    marginTop: 2,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 32,
    gap: 14,
  },
  errorBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: COLORS.dangerBg,
    borderWidth: 1,
    borderColor: COLORS.dangerBorder,
    borderRadius: 12,
    padding: 12,
  },
  errorText: {
    flex: 1,
    fontSize: 12,
    color: "#b91c1c",
    fontWeight: "500",
  },
  card: {
    backgroundColor: COLORS.surfaceCanvas,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    padding: 18,
    ...SHADOWS.card,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: COLORS.inkPrimary,
    marginBottom: 4,
  },
  sectionSubtitle: {
    fontSize: 12,
    color: COLORS.inkMuted,
    marginBottom: 12,
  },
  inputGroup: {
    marginTop: 12,
  },
  inputLabel: {
    fontSize: 11,
    fontWeight: "700",
    color: COLORS.inkSecondary,
    textTransform: "uppercase",
    letterSpacing: 0.6,
    marginBottom: 6,
  },
  textInput: {
    backgroundColor: COLORS.surfaceCanvas,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 11,
    fontSize: 14,
    color: COLORS.inkPrimary,
  },
  passwordWrapper: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.surfaceCanvas,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: 10,
    paddingHorizontal: 12,
  },
  passwordInput: {
    flex: 1,
    paddingVertical: 11,
    fontSize: 14,
    color: COLORS.inkPrimary,
  },
  toggleRow: {
    flexDirection: "row",
    gap: 10,
  },
  toggleChip: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    alignItems: "center",
    backgroundColor: COLORS.surfaceBase,
  },
  toggleChipActive: {
    backgroundColor: COLORS.primaryTint,
    borderColor: COLORS.primary,
  },
  toggleChipText: {
    fontSize: 13,
    fontWeight: "600",
    color: COLORS.inkSecondary,
  },
  toggleChipTextActive: {
    color: COLORS.primaryHover,
    fontWeight: "700",
  },
  chipRow: {
    gap: 8,
  },
  selectorChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surfaceBase,
  },
  flatGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  flatChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surfaceBase,
  },
  selectorChipActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  selectorChipText: {
    fontSize: 13,
    fontWeight: "600",
    color: COLORS.inkSecondary,
  },
  selectorChipTextActive: {
    color: "#ffffff",
  },
  docRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.borderSubtle,
  },
  docInfo: {
    flex: 1,
  },
  docLabel: {
    fontSize: 13,
    fontWeight: "700",
    color: COLORS.inkPrimary,
  },
  docHelper: {
    fontSize: 11,
    color: COLORS.inkMuted,
    marginTop: 2,
  },
  docThumb: {
    width: 38,
    height: 38,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
  },
  uploadButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: COLORS.primaryTint,
    borderWidth: 1,
    borderColor: COLORS.borderFocus,
  },
  uploadButtonUploaded: {
    backgroundColor: COLORS.successBg,
    borderColor: COLORS.successBorder,
  },
  uploadButtonText: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.primaryHover,
  },
  uploadButtonTextUploaded: {
    color: "#059669",
  },
  submitButton: {
    backgroundColor: COLORS.primary,
    borderRadius: 12,
    paddingVertical: 15,
    alignItems: "center",
    ...SHADOWS.card,
  },
  buttonInner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  submitButtonText: {
    color: "#ffffff",
    fontSize: 15,
    fontWeight: "700",
  },
});
