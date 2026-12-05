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
  SafeAreaView,
  Image,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Ionicons } from "@expo/vector-icons";
import { mobileApiRequest } from "../../services/apiClient";
import { COLORS, SHADOWS } from "../../theme/enterpriseTheme";

export default function MobileLoginPage({ onLoginSuccess }) {
  const [phoneNumber, setPhoneNumber] = useState("9800000001");
  const [password, setPassword] = useState("1234");
  const [societyCode, setSocietyCode] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const handleLogin = async () => {
    if (!phoneNumber.trim() || !password.trim()) {
      setErrorMessage("Please enter phone number and password.");
      return;
    }

    setErrorMessage("");
    setLoading(true);

    const res = await mobileApiRequest("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({
        phone_number: phoneNumber.trim(),
        password: password.trim(),
        society_code: societyCode.trim() || undefined,
      }),
    });

    setLoading(false);

    if (!res.ok || !res.data?.success) {
      setErrorMessage(res.data?.message || "Invalid phone number or password.");
      return;
    }

    const token = res.data.data.access_token || res.data.data.jwt_token;
    const user = res.data.data.user || res.data.data.authenticated_user;

    await AsyncStorage.setItem("smartnivas_mobile_token", token);
    await AsyncStorage.setItem("smartnivas_mobile_user", JSON.stringify(user));

    if (onLoginSuccess) {
      onLoginSuccess(user);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={styles.container}
      >
        <ScrollView contentContainerStyle={styles.scrollContent}>
          {/* Header */}
          <View style={styles.headerContainer}>
            <View style={styles.logoBadge}>
              <Image
                source={require("../../../assets/smartnivas_mark.png")}
                style={styles.logoImage}
                resizeMode="contain"
              />
            </View>
            <Text style={styles.appTitle}>Smart Nivas</Text>
            <Text style={styles.appSubtitle}>Guard & Resident Mobile App</Text>
          </View>

          {/* Form Card */}
          <View style={styles.card}>
            <Text style={styles.welcomeText}>Welcome Back</Text>
            <Text style={styles.instructionText}>
              Enter your registered mobile credentials
            </Text>

            {errorMessage ? (
              <View style={styles.errorBanner}>
                <Ionicons name="alert-circle" size={18} color="#b91c1c" />
                <Text style={styles.errorText}>{errorMessage}</Text>
              </View>
            ) : null}

            {/* Phone */}
            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Mobile Number</Text>
              <View style={styles.inputWrapper}>
                <Ionicons
                  name="call-outline"
                  size={18}
                  color="#94a3b8"
                  style={styles.inputIcon}
                />
                <TextInput
                  style={styles.textInput}
                  placeholder="10-digit phone number"
                  placeholderTextColor="#94a3b8"
                  keyboardType="phone-pad"
                  value={phoneNumber}
                  onChangeText={setPhoneNumber}
                />
              </View>
            </View>

            {/* Password */}
            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Password / PIN</Text>
              <View style={styles.inputWrapper}>
                <Ionicons
                  name="lock-closed-outline"
                  size={18}
                  color="#94a3b8"
                  style={styles.inputIcon}
                />
                <TextInput
                  style={styles.textInput}
                  placeholder="••••••••"
                  placeholderTextColor="#94a3b8"
                  secureTextEntry={!showPassword}
                  value={password}
                  onChangeText={setPassword}
                />
                <TouchableOpacity
                  onPress={() => setShowPassword(!showPassword)}
                  style={{ padding: 6 }}
                  activeOpacity={0.7}
                >
                  <Ionicons
                    name={showPassword ? "eye-off-outline" : "eye-outline"}
                    size={20}
                    color="#64748b"
                  />
                </TouchableOpacity>
              </View>
            </View>

            {/* Society Code */}
            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Society Code (Optional)</Text>
              <View style={styles.inputWrapper}>
                <Ionicons
                  name="business-outline"
                  size={18}
                  color="#94a3b8"
                  style={styles.inputIcon}
                />
                <TextInput
                  style={[styles.textInput, { textTransform: "uppercase" }]}
                  placeholder="e.g. SHILP01"
                  placeholderTextColor="#94a3b8"
                  autoCapitalize="characters"
                  value={societyCode}
                  onChangeText={setSocietyCode}
                />
              </View>
            </View>

            {/* Submit Button */}
            <TouchableOpacity
              style={styles.signInButton}
              onPress={handleLogin}
              disabled={loading}
              activeOpacity={0.8}
            >
              {loading ? (
                <ActivityIndicator color="#ffffff" />
              ) : (
                <View style={styles.buttonInner}>
                  <Text style={styles.signInButtonText}>Sign In to Smart Nivas</Text>
                  <Ionicons name="arrow-forward" size={18} color="#ffffff" />
                </View>
              )}
            </TouchableOpacity>

            {/* Role Helper badges */}
            <View style={styles.roleBadgesRow}>
              <View style={styles.roleBadge}>
                <Ionicons name="shield" size={14} color="#10b981" />
                <Text style={styles.roleBadgeText}>Security Guard</Text>
              </View>
              <Text style={styles.dotSeparator}>•</Text>
              <View style={styles.roleBadge}>
                <Ionicons name="home" size={14} color="#4f46e5" />
                <Text style={styles.roleBadgeText}>Resident Member</Text>
              </View>
            </View>
          </View>

          <Text style={styles.footerText}>Niravayak Global • Smart Nivas v1.0</Text>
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
    justifyContent: "space-between",
    padding: 24,
  },
  headerContainer: {
    alignItems: "center",
    marginTop: 24,
    marginBottom: 20,
  },
  logoBadge: {
    width: 64,
    height: 64,
    borderRadius: 16,
    backgroundColor: COLORS.surfaceCanvas,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
    ...SHADOWS.card,
  },
  logoImage: {
    width: 40,
    height: 40,
  },
  appTitle: {
    fontSize: 24,
    fontWeight: "800",
    color: COLORS.inkPrimary,
    letterSpacing: -0.5,
  },
  appSubtitle: {
    fontSize: 13,
    color: COLORS.inkMuted,
    marginTop: 2,
  },
  card: {
    backgroundColor: COLORS.surfaceCanvas,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    padding: 24,
    ...SHADOWS.floating,
  },
  welcomeText: {
    fontSize: 20,
    fontWeight: "700",
    color: "#0f172a",
  },
  instructionText: {
    fontSize: 12,
    color: "#64748b",
    marginTop: 2,
    marginBottom: 18,
  },
  errorBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#fef2f2",
    borderWidth: 1,
    borderColor: "#fecaca",
    borderRadius: 14,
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
    marginBottom: 14,
  },
  inputLabel: {
    fontSize: 12,
    fontWeight: "600",
    color: "#475569",
    marginBottom: 6,
  },
  inputWrapper: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#f8fafc",
    borderWidth: 1,
    borderColor: "#e2e8f0",
    borderRadius: 14,
    paddingHorizontal: 12,
  },
  inputIcon: {
    marginRight: 8,
  },
  textInput: {
    flex: 1,
    height: 46,
    fontSize: 14,
    color: "#0f172a",
    fontWeight: "500",
  },
  signInButton: {
    backgroundColor: COLORS.primary,
    borderRadius: 12,
    height: 48,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 10,
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 4,
  },
  buttonInner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  signInButtonText: {
    color: "#ffffff",
    fontSize: 15,
    fontWeight: "700",
  },
  roleBadgesRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    marginTop: 20,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: "#f1f5f9",
  },
  roleBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  roleBadgeText: {
    fontSize: 11,
    color: "#64748b",
    fontWeight: "600",
  },
  dotSeparator: {
    color: "#cbd5e1",
  },
  footerText: {
    textAlign: "center",
    fontSize: 11,
    color: COLORS.inkMuted,
    marginTop: 16,
  },
});
