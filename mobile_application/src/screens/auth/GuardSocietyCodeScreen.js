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

export default function GuardSocietyCodeScreen({
  navigation,
  portalSetupLocked = false,
  onSocietyVerified,
  onChangePortal,
}) {
  const [societyCode, setSocietyCode] = useState("");
  const [isVerifying, setIsVerifying] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const handleVerifySocietyCode = async () => {
    const trimmedCode = societyCode.trim().toUpperCase();
    if (!trimmedCode) {
      setErrorMessage("Please enter the Society Code provided by your Society Admin.");
      return;
    }

    setErrorMessage("");
    setIsVerifying(true);

    const apiResponse = await mobileApiRequest("/api/auth/guard/verify-society-code", {
      method: "POST",
      body: JSON.stringify({
        society_code: trimmedCode,
      }),
    });

    setIsVerifying(false);

    if (!apiResponse.ok || !apiResponse.data?.success) {
      setErrorMessage(
        apiResponse.data?.message ||
          "Invalid Society Code. Please check with your Society Admin."
      );
      return;
    }

    if (onSocietyVerified) {
      await onSocietyVerified(apiResponse.data.data);
    }
    navigation.navigate("MobileLogin");
  };

  const handleBackPress = async () => {
    if (navigation.canGoBack()) {
      navigation.goBack();
      return;
    }
    if (onChangePortal) {
      await onChangePortal();
    }
    navigation.reset({
      index: 0,
      routes: [{ name: "PortalSelection" }],
    });
  };

  return (
    <SafeAreaView testID="guard-society-code-screen" style={styles.safeArea}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={styles.container}
      >
        <ScrollView contentContainerStyle={styles.scrollContent}>
          {!portalSetupLocked ? (
            <TouchableOpacity
              testID="guard-society-code-back-btn"
              style={styles.backButton}
              onPress={handleBackPress}
              activeOpacity={0.7}
              accessibilityLabel="Go back"
            >
              <Ionicons name="arrow-back" size={22} color={COLORS.inkPrimary} />
            </TouchableOpacity>
          ) : null}

          <View style={styles.card}>
            <View style={styles.iconHeader}>
              <View style={styles.iconCircle}>
                <Ionicons name="key-outline" size={28} color="#059669" />
              </View>
              <Text testID="guard-society-code-title" style={styles.titleText}>Security Guard Setup</Text>
              <Text testID="guard-society-code-subtitle" style={styles.subtitleText}>
                Enter the Society Code generated in the Society Admin Portal to link this gate device.
              </Text>
            </View>

            {errorMessage ? (
              <View testID="guard-society-code-error" style={styles.errorBanner}>
                <Ionicons name="alert-circle" size={18} color="#b91c1c" />
                <Text testID="guard-society-code-error-text" style={styles.errorText}>{errorMessage}</Text>
              </View>
            ) : null}

            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Society Code</Text>
              <View style={styles.inputWrapper}>
                <Ionicons
                  name="business-outline"
                  size={18}
                  color={COLORS.inkPlaceholder}
                  style={styles.inputIcon}
                />
                <TextInput
                  testID="guard-society-code-input"
                  accessibilityLabel="Society Code"
                  style={styles.textInput}
                  placeholder="e.g. SHILP-SERENITY"
                  placeholderTextColor={COLORS.inkPlaceholder}
                  autoCapitalize="characters"
                  autoCorrect={false}
                  value={societyCode}
                  onChangeText={setSocietyCode}
                />
              </View>
            </View>

            <TouchableOpacity
              testID="guard-verify-society-code-btn"
              accessibilityLabel="Verify and Continue"
              style={styles.verifyButton}
              onPress={handleVerifySocietyCode}
              disabled={isVerifying}
              activeOpacity={0.85}
            >
              {isVerifying ? (
                <ActivityIndicator testID="guard-verify-society-code-loading" color="#ffffff" />
              ) : (
                <View style={styles.buttonInner}>
                  <Text testID="guard-verify-society-code-text" style={styles.verifyButtonText}>Verify &amp; Continue</Text>
                  <Ionicons name="arrow-forward" size={18} color="#ffffff" />
                </View>
              )}
            </TouchableOpacity>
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
    paddingHorizontal: 4,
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
  iconHeader: {
    alignItems: "center",
    marginBottom: 20,
  },
  iconCircle: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: COLORS.successBg,
    borderWidth: 1,
    borderColor: COLORS.successBorder,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },
  titleText: {
    fontSize: 20,
    fontWeight: "700",
    color: COLORS.inkPrimary,
    marginBottom: 6,
  },
  subtitleText: {
    fontSize: 13,
    color: COLORS.inkMuted,
    textAlign: "center",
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
    marginBottom: 16,
  },
  errorText: {
    flex: 1,
    fontSize: 12,
    color: "#b91c1c",
    fontWeight: "500",
  },
  inputGroup: {
    marginBottom: 18,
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
    fontWeight: "600",
    color: COLORS.inkPrimary,
    backgroundColor: "transparent",
    ...(Platform.OS === "web" ? { outlineStyle: "none" } : {}),
  },
  verifyButton: {
    backgroundColor: "#059669",
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: "center",
  },
  buttonInner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  verifyButtonText: {
    color: "#ffffff",
    fontSize: 15,
    fontWeight: "700",
  },
});
