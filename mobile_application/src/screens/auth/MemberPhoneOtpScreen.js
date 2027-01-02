import React, { useState } from "react";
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
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { mobileApiRequest } from "../../services/apiClient";
import { COLORS, SHADOWS } from "../../theme/enterpriseTheme";

export default function MemberPhoneOtpScreen({ navigation }) {
  const [phoneNumber, setPhoneNumber] = useState("");
  const [emailAddress, setEmailAddress] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [debugOtpHint, setDebugOtpHint] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [infoMessage, setInfoMessage] = useState("");

  const handleSendOtp = async () => {
    const trimmedPhone = phoneNumber.trim();
    const trimmedEmail = emailAddress.trim().toLowerCase();
    if (!trimmedPhone || trimmedPhone.length < 10) {
      setErrorMessage("Please enter a valid 10-digit mobile number.");
      return;
    }
    if (!trimmedEmail || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(trimmedEmail)) {
      setErrorMessage("Please enter a valid email address.");
      return;
    }

    setErrorMessage("");
    setInfoMessage("");
    setIsLoading(true);

    const apiResponse = await mobileApiRequest("/api/auth/otp/send", {
      method: "POST",
      body: JSON.stringify({
        phone_number: trimmedPhone,
        email: trimmedEmail,
        purpose: "MEMBER_REGISTRATION",
      }),
    });

    setIsLoading(false);

    if (!apiResponse.ok || !apiResponse.data?.success) {
      setErrorMessage(apiResponse.data?.message || "Failed to send OTP.");
      return;
    }

    setOtpSent(true);
    setInfoMessage(
      apiResponse.data?.message ||
        `A 6-digit OTP has been sent to ${trimmedEmail}.`
    );
    if (apiResponse.data.data?.debug_otp) {
      setDebugOtpHint(String(apiResponse.data.data.debug_otp));
    }
  };

  const handleVerifyOtp = async () => {
    const trimmedPhone = phoneNumber.trim();
    const trimmedEmail = emailAddress.trim().toLowerCase();
    const trimmedOtp = otpCode.trim();
    if (trimmedOtp.length !== 6) {
      setErrorMessage("Please enter the 6-digit OTP.");
      return;
    }

    setErrorMessage("");
    setIsLoading(true);

    const apiResponse = await mobileApiRequest("/api/auth/otp/verify", {
      method: "POST",
      body: JSON.stringify({
        phone_number: trimmedPhone,
        email: trimmedEmail,
        otp_code: trimmedOtp,
      }),
    });

    setIsLoading(false);

    if (!apiResponse.ok || !apiResponse.data?.success) {
      setErrorMessage(apiResponse.data?.message || "Invalid or expired OTP.");
      return;
    }

    const verificationData = apiResponse.data.data;
    const existingMemberships = verificationData.existing_memberships || [];
    const verifiedEmail = verificationData.email || trimmedEmail;
    if (existingMemberships.length > 0) {
      navigation.navigate("MemberExistingAccount", {
        verifiedPhoneNumber: verificationData.phone_number,
        verifiedEmail,
        verificationToken: verificationData.verification_token,
        existingMemberships,
      });
    } else {
      navigation.navigate("MemberSocietySelection", {
        verifiedPhoneNumber: verificationData.phone_number,
        verifiedEmail,
        verificationToken: verificationData.verification_token,
        existingMemberships: [],
      });
    }
  };

  return (
    <SafeAreaView testID="member-phone-otp-screen" style={styles.safeArea}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={styles.container}
      >
        <ScrollView contentContainerStyle={styles.scrollContent}>
          <TouchableOpacity
            testID="member-reg-back-btn"
            style={styles.backButton}
            onPress={() => navigation.goBack()}
            activeOpacity={0.7}
            accessibilityLabel="Go back"
          >
            <Ionicons name="arrow-back" size={22} color={COLORS.inkPrimary} />
          </TouchableOpacity>

          <View style={styles.card}>
            <View style={styles.stepPill}>
              <Text style={styles.stepPillText}>Step 1 of 3 • Email Verification</Text>
            </View>
            <Text style={styles.titleText}>Member Registration</Text>
            <Text style={styles.subtitleText}>
              Enter your mobile number (username) and email address to receive a 6-digit verification OTP on your email.
            </Text>

            {errorMessage ? (
              <View testID="member-otp-error-banner" style={styles.errorBanner}>
                <Ionicons name="alert-circle" size={18} color="#b91c1c" />
                <Text testID="member-otp-error-text" style={styles.errorText}>{errorMessage}</Text>
              </View>
            ) : null}

            {infoMessage ? (
              <View testID="member-otp-info-banner" style={styles.infoBanner}>
                <Ionicons name="checkmark-circle" size={18} color="#059669" />
                <Text testID="member-otp-info-text" style={styles.infoText}>
                  {infoMessage}
                  {debugOtpHint ? ` (Test OTP: ${debugOtpHint})` : ""}
                </Text>
              </View>
            ) : null}

            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Mobile Number (Username)</Text>
              <View style={styles.inputWrapper}>
                <Ionicons
                  name="call-outline"
                  size={18}
                  color={COLORS.inkPlaceholder}
                  style={styles.inputIcon}
                />
                <TextInput
                  testID="member-reg-phone-input"
                  style={styles.textInput}
                  placeholder="10-digit mobile number"
                  placeholderTextColor={COLORS.inkPlaceholder}
                  keyboardType="phone-pad"
                  editable={!otpSent}
                  value={phoneNumber}
                  onChangeText={setPhoneNumber}
                />
                {otpSent ? (
                  <TouchableOpacity
                    testID="member-reg-edit-phone-btn"
                    onPress={() => {
                      setOtpSent(false);
                      setOtpCode("");
                      setDebugOtpHint("");
                      setInfoMessage("");
                    }}
                  >
                    <Text style={styles.editPhoneText}>Edit</Text>
                  </TouchableOpacity>
                ) : null}
              </View>
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Email Address</Text>
              <View style={styles.inputWrapper}>
                <Ionicons
                  name="mail-outline"
                  size={18}
                  color={COLORS.inkPlaceholder}
                  style={styles.inputIcon}
                />
                <TextInput
                  testID="member-reg-email-input"
                  style={styles.textInput}
                  placeholder="you@example.com"
                  placeholderTextColor={COLORS.inkPlaceholder}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                  editable={!otpSent}
                  value={emailAddress}
                  onChangeText={setEmailAddress}
                />
              </View>
            </View>

            {otpSent ? (
              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>6-Digit OTP</Text>
                <View style={styles.inputWrapper}>
                  <Ionicons
                    name="shield-checkmark-outline"
                    size={18}
                    color={COLORS.inkPlaceholder}
                    style={styles.inputIcon}
                  />
                  <TextInput
                    testID="member-reg-otp-input"
                    style={styles.textInput}
                    placeholder="Enter 6-digit OTP"
                    placeholderTextColor={COLORS.inkPlaceholder}
                    keyboardType="number-pad"
                    maxLength={6}
                    value={otpCode}
                    onChangeText={setOtpCode}
                  />
                </View>
              </View>
            ) : null}

            <TouchableOpacity
              testID="member-reg-otp-submit-btn"
              style={styles.primaryButton}
              onPress={otpSent ? handleVerifyOtp : handleSendOtp}
              disabled={isLoading}
              activeOpacity={0.85}
            >
              {isLoading ? (
                <ActivityIndicator color="#ffffff" />
              ) : (
                <View style={styles.buttonInner}>
                  <Text style={styles.primaryButtonText}>
                    {otpSent ? "Verify OTP & Continue" : "Send OTP"}
                  </Text>
                  <Ionicons name="arrow-forward" size={18} color="#ffffff" />
                </View>
              )}
            </TouchableOpacity>

            {otpSent ? (
              <TouchableOpacity
                testID="member-reg-resend-otp-btn"
                style={styles.resendButton}
                onPress={handleSendOtp}
                disabled={isLoading}
              >
                <Text style={styles.resendText}>Didn&apos;t receive OTP? Resend</Text>
              </TouchableOpacity>
            ) : null}
          </View>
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
  scrollContent: {
    flexGrow: 1,
    justifyContent: "center",
    padding: 20,
  },
  backButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 14,
    alignSelf: "flex-start",
    paddingVertical: 6,
  },
  backButtonText: {
    fontSize: 13,
    fontWeight: "600",
    color: COLORS.primary,
  },
  card: {
    backgroundColor: COLORS.surfaceCanvas,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    padding: 24,
    ...SHADOWS.floating,
  },
  stepPill: {
    alignSelf: "flex-start",
    backgroundColor: COLORS.primaryTint,
    borderWidth: 1,
    borderColor: COLORS.borderFocus,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
    marginBottom: 10,
  },
  stepPillText: {
    fontSize: 11,
    fontWeight: "700",
    color: COLORS.primaryHover,
  },
  titleText: {
    fontSize: 21,
    fontWeight: "700",
    color: COLORS.inkPrimary,
    marginBottom: 4,
  },
  subtitleText: {
    fontSize: 13,
    color: COLORS.inkMuted,
    marginBottom: 18,
    lineHeight: 18,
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
    marginBottom: 14,
  },
  errorText: {
    flex: 1,
    fontSize: 12,
    color: "#b91c1c",
    fontWeight: "500",
  },
  infoBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: COLORS.successBg,
    borderWidth: 1,
    borderColor: COLORS.successBorder,
    borderRadius: 12,
    padding: 12,
    marginBottom: 14,
  },
  infoText: {
    flex: 1,
    fontSize: 12,
    color: "#065f46",
    fontWeight: "500",
  },
  inputGroup: {
    marginBottom: 16,
  },
  inputLabel: {
    fontSize: 11,
    fontWeight: "700",
    color: COLORS.inkSecondary,
    textTransform: "uppercase",
    letterSpacing: 0.6,
    marginBottom: 6,
  },
  inputWrapper: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F8FAFC",
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: 12,
    paddingHorizontal: 14,
    minHeight: 48,
    overflow: "hidden",
  },
  inputIcon: {
    marginRight: 10,
  },
  textInput: {
    flex: 1,
    paddingVertical: 12,
    fontSize: 15,
    fontWeight: "500",
    color: COLORS.inkPrimary,
    backgroundColor: "transparent",
    ...(Platform.OS === "web" ? { outlineStyle: "none" } : {}),
  },
  editPhoneText: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.primary,
    paddingLeft: 8,
  },
  primaryButton: {
    backgroundColor: COLORS.primary,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: "center",
    marginTop: 4,
  },
  buttonInner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  primaryButtonText: {
    color: "#ffffff",
    fontSize: 15,
    fontWeight: "700",
  },
  resendButton: {
    marginTop: 14,
    alignItems: "center",
  },
  resendText: {
    fontSize: 13,
    fontWeight: "600",
    color: COLORS.primary,
  },
});
