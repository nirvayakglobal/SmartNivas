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
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Ionicons } from "@expo/vector-icons";
import { mobileApiRequest } from "../../services/apiClient";
import { COLORS, SHADOWS } from "../../theme/enterpriseTheme";

export default function MobileLoginPage({
  navigation,
  route,
  onLoginSuccess,
  portalMode = "MEMBER",
  portalSetupLocked = false,
  guardSocietyConfig = null,
  onChangePortal,
  onChangeGuardSociety,
}) {
  const routeInitialPhone = route?.params?.initialPhoneNumber || "";
  const routeSelectedSociety = route?.params?.selectedSocietyContext || null;

  // Member login mode: "PASSWORD" | "OTP"
  const [memberLoginMethod, setMemberLoginMethod] = useState("PASSWORD");
  const [phoneNumber, setPhoneNumber] = useState(routeInitialPhone);
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [selectedSocietyContext, setSelectedSocietyContext] = useState(
    routeSelectedSociety
  );
  const [availableSocieties, setAvailableSocieties] = useState([]);
  const [allowAdminRegisterFallback, setAllowAdminRegisterFallback] =
    useState(false);

  useEffect(() => {
    if (routeInitialPhone) {
      setPhoneNumber(routeInitialPhone);
    }
  }, [routeInitialPhone]);

  useEffect(() => {
    if (routeSelectedSociety) {
      setSelectedSocietyContext(routeSelectedSociety);
      setAvailableSocieties([]);
    }
  }, [routeSelectedSociety]);

  // Member OTP login state
  const [loginOtpCode, setLoginOtpCode] = useState("");
  const [loginOtpSent, setLoginOtpSent] = useState(false);
  const [debugOtpHint, setDebugOtpHint] = useState("");
  const [infoMessage, setInfoMessage] = useState("");

  // Guard passcode-only state
  const [guardPasscode, setGuardPasscode] = useState("");
  const [showGuardPasscode, setShowGuardPasscode] = useState(false);

  // Member Forgot / Change Password state
  const [isPasswordResetMode, setIsPasswordResetMode] = useState(false);
  const [resetOtpCode, setResetOtpCode] = useState("");
  const [resetOtpSent, setResetOtpSent] = useState(false);
  const [resetNewPassword, setResetNewPassword] = useState("");
  const [resetConfirmPassword, setResetConfirmPassword] = useState("");
  const [showResetPassword, setShowResetPassword] = useState(false);

  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const isGuardPortal = portalMode === "GUARD";

  const completeAuthenticatedSession = async (apiResponse) => {
    const token =
      apiResponse.data.data.access_token || apiResponse.data.data.jwt_token;
    const authenticatedUser =
      apiResponse.data.data.user || apiResponse.data.data.authenticated_user;

    if (isGuardPortal && authenticatedUser?.user_role !== "GUARD") {
      setErrorMessage(
        "This device is configured for Security Guard Portal. Please sign in with a Guard passcode."
      );
      return;
    }

    if (!isGuardPortal && authenticatedUser?.user_role !== "RESIDENT") {
      if (
        authenticatedUser?.user_role === "SOCIETY_ADMIN" &&
        !authenticatedUser?.flat_id
      ) {
        setAllowAdminRegisterFallback(true);
      }
      setErrorMessage(
        "This portal is for Residents only. Please register as a Resident or use the Web Admin Portal."
      );
      return;
    }

    if (
      !isGuardPortal &&
      (!authenticatedUser?.flat_id || !authenticatedUser?.resident_type)
    ) {
      setErrorMessage(
        "Please complete your Resident registration in the Member Portal and wait for approval before signing in."
      );
      return;
    }

    await AsyncStorage.setItem("smartnivas_mobile_token", token);
    await AsyncStorage.setItem(
      "smartnivas_mobile_user",
      JSON.stringify(authenticatedUser)
    );

    if (onLoginSuccess) {
      onLoginSuccess(authenticatedUser);
    }
  };

  const handleGuardPasscodeLogin = async () => {
    const trimmedPasscode = guardPasscode.trim();
    if (!trimmedPasscode || trimmedPasscode.length < 4) {
      setErrorMessage("Please enter the 4-digit passcode provided by your Society Admin.");
      return;
    }

    setErrorMessage("");
    setLoading(true);

    const apiResponse = await mobileApiRequest("/api/auth/guard/login-passcode", {
      method: "POST",
      body: JSON.stringify({
        society_code: guardSocietyConfig?.society_unique_code || "",
        passcode: trimmedPasscode,
      }),
    });

    setLoading(false);

    if (!apiResponse.ok || !apiResponse.data?.success) {
      setErrorMessage(
        apiResponse.data?.message || "Invalid guard passcode."
      );
      return;
    }

    await completeAuthenticatedSession(apiResponse);
  };

  const handleSendPasswordResetOtp = async () => {
    const trimmedPhone = phoneNumber.trim();
    if (!trimmedPhone || trimmedPhone.length < 10) {
      setErrorMessage("Please enter your registered 10-digit mobile number.");
      return;
    }

    setErrorMessage("");
    setInfoMessage("");
    setLoading(true);

    const apiResponse = await mobileApiRequest("/api/auth/otp/send", {
      method: "POST",
      body: JSON.stringify({
        phone_number: trimmedPhone,
        purpose: "PASSWORD_RESET",
      }),
    });

    setLoading(false);

    if (!apiResponse.ok || !apiResponse.data?.success) {
      setErrorMessage(
        apiResponse.data?.message || "Failed to send password reset OTP."
      );
      return;
    }

    setResetOtpSent(true);
    setInfoMessage(
      apiResponse.data.message ||
        "A 6-digit password reset OTP has been sent to your registered email address."
    );
    if (apiResponse.data.data?.debug_otp) {
      setDebugOtpHint(String(apiResponse.data.data.debug_otp));
    }
  };

  const handleSubmitPasswordReset = async () => {
    const trimmedPhone = phoneNumber.trim();
    const trimmedOtp = resetOtpCode.trim();
    const trimmedNewPassword = resetNewPassword.trim();
    const trimmedConfirmPassword = resetConfirmPassword.trim();

    if (!trimmedPhone || trimmedOtp.length !== 6) {
      setErrorMessage("Please enter your mobile number and 6-digit OTP.");
      return;
    }
    if (trimmedNewPassword.length < 6) {
      setErrorMessage("New password must be at least 6 characters long.");
      return;
    }
    if (trimmedNewPassword !== trimmedConfirmPassword) {
      setErrorMessage("New password and confirm password do not match.");
      return;
    }

    setErrorMessage("");
    setInfoMessage("");
    setLoading(true);

    const apiResponse = await mobileApiRequest("/api/auth/member/reset-password", {
      method: "POST",
      body: JSON.stringify({
        phone_number: trimmedPhone,
        otp_code: trimmedOtp,
        new_password: trimmedNewPassword,
      }),
    });

    setLoading(false);

    if (!apiResponse.ok || !apiResponse.data?.success) {
      setErrorMessage(
        apiResponse.data?.message || "Failed to reset password."
      );
      return;
    }

    setIsPasswordResetMode(false);
    setResetOtpSent(false);
    setResetOtpCode("");
    setResetNewPassword("");
    setResetConfirmPassword("");
    setDebugOtpHint("");
    setMemberLoginMethod("PASSWORD");
    setPassword("");
    setInfoMessage(
      apiResponse.data?.message ||
        "Password updated successfully. Please sign in with your new password."
    );
  };

  const handleMemberPasswordLogin = async (overrideSociety = null) => {
    if (!phoneNumber.trim() || !password.trim()) {
      setErrorMessage("Please enter mobile number and password / PIN.");
      return;
    }

    const activeSocietyContext = overrideSociety || selectedSocietyContext;
    setErrorMessage("");
    setLoading(true);

    const requestBody = {
      phone_number: phoneNumber.trim(),
      password: password.trim(),
      require_society_selection: !activeSocietyContext?.society_unique_code,
      portal_mode: isGuardPortal ? "GUARD" : "MEMBER",
    };
    if (activeSocietyContext?.society_unique_code) {
      requestBody.society_code = activeSocietyContext.society_unique_code;
    }

    const apiResponse = await mobileApiRequest("/api/auth/login", {
      method: "POST",
      body: JSON.stringify(requestBody),
    });

    setLoading(false);

    if (!apiResponse.ok || !apiResponse.data?.success) {
      const serverMsg =
        apiResponse.data?.message || "Invalid mobile number or password.";
      if (
        !isGuardPortal &&
        /Society Admin accounts can only access the Web Admin Portal/i.test(
          serverMsg
        )
      ) {
        setAllowAdminRegisterFallback(true);
      }
      setErrorMessage(serverMsg);
      return;
    }

    if (apiResponse.data.data?.requires_society_selection) {
      setAvailableSocieties(apiResponse.data.data.available_societies || []);
      return;
    }

    await completeAuthenticatedSession(apiResponse);
  };

  const handleSendMemberLoginOtp = async () => {
    const trimmedPhone = phoneNumber.trim();
    if (!trimmedPhone || trimmedPhone.length < 10) {
      setErrorMessage("Please enter your registered 10-digit mobile number.");
      return;
    }

    setErrorMessage("");
    setInfoMessage("");
    setLoading(true);

    const apiResponse = await mobileApiRequest("/api/auth/otp/send", {
      method: "POST",
      body: JSON.stringify({
        phone_number: trimmedPhone,
        purpose: "MEMBER_LOGIN",
      }),
    });

    setLoading(false);

    if (!apiResponse.ok || !apiResponse.data?.success) {
      setErrorMessage(apiResponse.data?.message || "Failed to send login OTP.");
      return;
    }

    setLoginOtpSent(true);
    setInfoMessage(
      apiResponse.data.message ||
        "A 6-digit login OTP has been sent to your registered email address."
    );
    if (apiResponse.data.data?.debug_otp) {
      setDebugOtpHint(String(apiResponse.data.data.debug_otp));
    }
  };

  const handleMemberOtpLogin = async (overrideSociety = null) => {
    const trimmedPhone = phoneNumber.trim();
    const trimmedOtp = loginOtpCode.trim();
    if (!trimmedPhone || trimmedOtp.length !== 6) {
      setErrorMessage("Please enter your mobile number and 6-digit OTP.");
      return;
    }

    const activeSocietyContext = overrideSociety || selectedSocietyContext;
    setErrorMessage("");
    setLoading(true);

    const otpLoginPayload = {
      phone_number: trimmedPhone,
      otp_code: trimmedOtp,
      require_society_selection: !activeSocietyContext?.society_id,
    };
    if (activeSocietyContext?.society_id) {
      otpLoginPayload.society_id = activeSocietyContext.society_id;
    }

    const apiResponse = await mobileApiRequest("/api/auth/member/login-otp", {
      method: "POST",
      body: JSON.stringify(otpLoginPayload),
    });

    setLoading(false);

    if (!apiResponse.ok || !apiResponse.data?.success) {
      setErrorMessage(apiResponse.data?.message || "Invalid or expired OTP.");
      return;
    }

    if (apiResponse.data.data?.requires_society_selection) {
      setAvailableSocieties(apiResponse.data.data.available_societies || []);
      return;
    }

    await completeAuthenticatedSession(apiResponse);
  };

  const handleSelectLoginSociety = async (chosenSociety) => {
    setSelectedSocietyContext(chosenSociety);
    setAvailableSocieties([]);
    if (memberLoginMethod === "OTP") {
      await handleMemberOtpLogin(chosenSociety);
    } else {
      await handleMemberPasswordLogin(chosenSociety);
    }
  };

  const handleSwitchMemberLoginMethod = (nextMethod) => {
    setMemberLoginMethod(nextMethod);
    setAvailableSocieties([]);
    setErrorMessage("");
    setInfoMessage("");
    setDebugOtpHint("");
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={styles.container}
      >
        <ScrollView contentContainerStyle={styles.scrollContent}>
          <View style={styles.card}>
            {/* Logo & Active Portal Banner */}
            <View style={styles.cardHeader}>
              <Image
                source={require("../../../assets/smartnivas_login_logo.png")}
                style={styles.loginLogo}
                resizeMode="contain"
              />
              <View
                style={[
                  styles.portalBadge,
                  isGuardPortal ? styles.guardPortalBadge : styles.memberPortalBadge,
                ]}
              >
                <Ionicons
                  name={isGuardPortal ? "shield-checkmark" : "home"}
                  size={14}
                  color={isGuardPortal ? "#059669" : COLORS.primary}
                />
                <Text
                  style={[
                    styles.portalBadgeText,
                    { color: isGuardPortal ? "#065f46" : COLORS.primaryHover },
                  ]}
                >
                  {isGuardPortal ? "Security Guard Portal" : "Member Portal"}
                </Text>
              </View>

              {isGuardPortal && guardSocietyConfig ? (
                <View style={styles.guardSocietyBox}>
                  <Text style={styles.guardSocietyName}>
                    {guardSocietyConfig.society_legal_name}
                  </Text>
                  <View style={styles.guardSocietyRow}>
                    <Text style={styles.guardSocietyCode}>
                      Code: {guardSocietyConfig.society_unique_code}
                    </Text>
                    {onChangeGuardSociety ? (
                      <TouchableOpacity
                        testID="guard-change-society-btn"
                        onPress={async () => {
                          await onChangeGuardSociety();
                          navigation.navigate("GuardSocietyCode");
                        }}
                      >
                        <Text style={styles.linkText}>Change</Text>
                      </TouchableOpacity>
                    ) : null}
                  </View>
                </View>
              ) : null}
            </View>

            {errorMessage ? (
              <View testID="mobile-login-error-banner" style={styles.errorBanner}>
                <Ionicons name="alert-circle" size={18} color="#b91c1c" />
                <Text testID="mobile-login-error-text" style={styles.errorText}>{errorMessage}</Text>
              </View>
            ) : null}

            {infoMessage ? (
              <View testID="mobile-login-info-banner" style={styles.infoBanner}>
                <Ionicons name="checkmark-circle" size={18} color="#059669" />
                <Text testID="mobile-login-info-text" style={styles.infoText}>
                  {infoMessage}
                  {debugOtpHint ? ` (Test OTP: ${debugOtpHint})` : ""}
                </Text>
              </View>
            ) : null}

            {isGuardPortal ? (
              /* SECURITY GUARD: PASSCODE-ONLY LOGIN */
              <>
                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>Guard Passcode</Text>
                  <View style={styles.inputWrapper}>
                    <Ionicons
                      name="keypad-outline"
                      size={18}
                      color="#94a3b8"
                      style={styles.inputIcon}
                    />
                    <TextInput
                      testID="guard-passcode-input"
                      style={styles.textInput}
                      placeholder="Enter 4-digit passcode from Admin"
                      placeholderTextColor="#94a3b8"
                      keyboardType="number-pad"
                      maxLength={4}
                      secureTextEntry={!showGuardPasscode}
                      value={guardPasscode}
                      onChangeText={(textValue) =>
                        setGuardPasscode(textValue.replace(/\D/g, ""))
                      }
                    />
                    <TouchableOpacity
                      testID="guard-passcode-toggle-btn"
                      accessibilityLabel={showGuardPasscode ? "Hide guard passcode" : "Show guard passcode"}
                      onPress={() => setShowGuardPasscode(!showGuardPasscode)}
                      style={{ padding: 6 }}
                      activeOpacity={0.7}
                    >
                      <Ionicons
                        name={showGuardPasscode ? "eye-off-outline" : "eye-outline"}
                        size={20}
                        color="#64748b"
                      />
                    </TouchableOpacity>
                  </View>
                </View>

                <TouchableOpacity
                  testID="guard-unlock-terminal-btn"
                  style={styles.guardSignInButton}
                  onPress={handleGuardPasscodeLogin}
                  disabled={loading}
                  activeOpacity={0.8}
                >
                  {loading ? (
                    <ActivityIndicator color="#ffffff" />
                  ) : (
                    <View style={styles.buttonInner}>
                      <Text style={styles.signInButtonText}>Unlock Gate Terminal</Text>
                      <Ionicons name="arrow-forward" size={18} color="#ffffff" />
                    </View>
                  )}
                </TouchableOpacity>
              </>
            ) : availableSocieties.length > 0 ? (
              /* MULTI-SOCIETY SELECTION STEP */
              <View style={styles.societySelectionContainer}>
                <Text style={styles.societyPickerTitle}>Select Your Society</Text>
                <Text style={styles.societyPickerSubtitle}>
                  Your mobile number is linked to multiple societies. Choose which society to sign into:
                </Text>

                {availableSocieties.map((societyItem) => (
                  <TouchableOpacity
                    key={String(societyItem.society_id)}
                    testID={`society-option-${societyItem.society_id}`}
                    style={styles.societyOptionCard}
                    onPress={() => handleSelectLoginSociety(societyItem)}
                    disabled={loading}
                    activeOpacity={0.85}
                  >
                    <View style={styles.societyOptionIcon}>
                      <Ionicons name="business" size={20} color={COLORS.primary} />
                    </View>
                    <View style={styles.societyOptionInfo}>
                      <Text style={styles.societyOptionName}>
                        {societyItem.society_legal_name}
                      </Text>
                      <Text style={styles.societyOptionMeta}>
                        {societyItem.city_name || ""}
                        {societyItem.wing_name && societyItem.flat_number
                          ? ` • ${societyItem.wing_name}-${societyItem.flat_number}`
                          : ""}
                      </Text>
                    </View>
                    <Ionicons
                      name="chevron-forward"
                      size={18}
                      color={COLORS.inkMuted}
                    />
                  </TouchableOpacity>
                ))}

                <TouchableOpacity
                  testID="society-picker-back-btn"
                  style={styles.societyPickerBackButton}
                  onPress={() => setAvailableSocieties([])}
                  disabled={loading}
                >
                  <Ionicons name="arrow-back" size={15} color={COLORS.inkMuted} />
                  <Text style={styles.switchPortalText}>Back to Sign In</Text>
                </TouchableOpacity>
              </View>
            ) : isPasswordResetMode ? (
              /* MEMBER PORTAL: FORGOT / CHANGE PASSWORD VIA OTP */
              <>
                <View style={styles.societySelectionContainer}>
                  <Text style={styles.societyPickerTitle}>Reset / Change Password</Text>
                  <Text style={styles.societyPickerSubtitle}>
                    Enter your registered mobile number to receive a 6-digit OTP on your registered email address.
                  </Text>
                </View>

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
                      testID="member-login-phone-input"
                      style={styles.textInput}
                      placeholder="10-digit mobile number"
                      placeholderTextColor="#94a3b8"
                      keyboardType="phone-pad"
                      editable={!resetOtpSent}
                      value={phoneNumber}
                      onChangeText={setPhoneNumber}
                    />
                    {resetOtpSent ? (
                      <TouchableOpacity
                        testID="reset-edit-phone-btn"
                        onPress={() => {
                          setResetOtpSent(false);
                          setResetOtpCode("");
                          setDebugOtpHint("");
                          setInfoMessage("");
                        }}
                      >
                        <Text style={styles.linkText}>Edit</Text>
                      </TouchableOpacity>
                    ) : null}
                  </View>
                </View>

                {resetOtpSent ? (
                  <>
                    <View style={styles.inputGroup}>
                      <Text style={styles.inputLabel}>6-Digit OTP</Text>
                      <View style={styles.inputWrapper}>
                        <Ionicons
                          name="shield-checkmark-outline"
                          size={18}
                          color="#94a3b8"
                          style={styles.inputIcon}
                        />
                        <TextInput
                          testID="reset-otp-input"
                          style={styles.textInput}
                          placeholder="Enter 6-digit OTP"
                          placeholderTextColor="#94a3b8"
                          keyboardType="number-pad"
                          maxLength={6}
                          value={resetOtpCode}
                          onChangeText={setResetOtpCode}
                        />
                      </View>
                    </View>

                    <View style={styles.inputGroup}>
                      <Text style={styles.inputLabel}>New Password</Text>
                      <View style={styles.inputWrapper}>
                        <Ionicons
                          name="lock-closed-outline"
                          size={18}
                          color="#94a3b8"
                          style={styles.inputIcon}
                        />
                        <TextInput
                          testID="reset-new-password-input"
                          style={styles.textInput}
                          placeholder="Minimum 6 characters"
                          placeholderTextColor="#94a3b8"
                          secureTextEntry={!showResetPassword}
                          value={resetNewPassword}
                          onChangeText={setResetNewPassword}
                        />
                        <TouchableOpacity
                          testID="reset-password-toggle-btn"
                          accessibilityLabel={showResetPassword ? "Hide new password" : "Show new password"}
                          onPress={() => setShowResetPassword(!showResetPassword)}
                          style={{ padding: 6 }}
                          activeOpacity={0.7}
                        >
                          <Ionicons
                            name={showResetPassword ? "eye-off-outline" : "eye-outline"}
                            size={20}
                            color="#64748b"
                          />
                        </TouchableOpacity>
                      </View>
                    </View>

                    <View style={styles.inputGroup}>
                      <Text style={styles.inputLabel}>Confirm New Password</Text>
                      <View style={styles.inputWrapper}>
                        <Ionicons
                          name="lock-closed-outline"
                          size={18}
                          color="#94a3b8"
                          style={styles.inputIcon}
                        />
                        <TextInput
                          testID="reset-confirm-password-input"
                          style={styles.textInput}
                          placeholder="Re-enter new password"
                          placeholderTextColor="#94a3b8"
                          secureTextEntry={!showResetPassword}
                          value={resetConfirmPassword}
                          onChangeText={setResetConfirmPassword}
                        />
                      </View>
                    </View>
                  </>
                ) : null}

                <TouchableOpacity
                  testID="reset-password-submit-btn"
                  style={styles.signInButton}
                  onPress={
                    resetOtpSent
                      ? handleSubmitPasswordReset
                      : handleSendPasswordResetOtp
                  }
                  disabled={loading}
                  activeOpacity={0.8}
                >
                  {loading ? (
                    <ActivityIndicator color="#ffffff" />
                  ) : (
                    <View style={styles.buttonInner}>
                      <Text style={styles.signInButtonText}>
                        {resetOtpSent ? "Update Password" : "Send Reset OTP"}
                      </Text>
                      <Ionicons name="arrow-forward" size={18} color="#ffffff" />
                    </View>
                  )}
                </TouchableOpacity>

                {resetOtpSent ? (
                  <TouchableOpacity
                    testID="reset-resend-otp-btn"
                    style={styles.resendOtpButton}
                    onPress={handleSendPasswordResetOtp}
                    disabled={loading}
                  >
                    <Text style={styles.linkText}>Resend OTP</Text>
                  </TouchableOpacity>
                ) : null}

                <TouchableOpacity
                  testID="reset-back-to-signin-btn"
                  style={styles.societyPickerBackButton}
                  onPress={() => {
                    setIsPasswordResetMode(false);
                    setResetOtpSent(false);
                    setResetOtpCode("");
                    setDebugOtpHint("");
                    setErrorMessage("");
                    setInfoMessage("");
                  }}
                  disabled={loading}
                >
                  <Ionicons name="arrow-back" size={15} color={COLORS.inkMuted} />
                  <Text style={styles.switchPortalText}>Back to Sign In</Text>
                </TouchableOpacity>
              </>
            ) : (
              /* MEMBER PORTAL: USERNAME (MOBILE NUMBER) + PASSWORD OR OTP LOGIN */
              <>
                <View style={{ flexDirection: "row", backgroundColor: "#F1F5F9", borderRadius: 10, padding: 3, marginBottom: 14 }}>
                  <TouchableOpacity
                    testID="member-login-tab-password"
                    style={{ flex: 1, paddingVertical: 8, borderRadius: 8, alignItems: "center", backgroundColor: memberLoginMethod === "PASSWORD" ? "#FFFFFF" : "transparent" }}
                    onPress={() => { setMemberLoginMethod("PASSWORD"); setErrorMessage(""); }}
                  >
                    <Text style={{ fontSize: 12, fontWeight: "700", color: memberLoginMethod === "PASSWORD" ? COLORS.primary : COLORS.inkMuted }}>
                      Password
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    testID="member-login-tab-otp"
                    style={{ flex: 1, paddingVertical: 8, borderRadius: 8, alignItems: "center", backgroundColor: memberLoginMethod === "OTP" ? "#FFFFFF" : "transparent" }}
                    onPress={() => { setMemberLoginMethod("OTP"); setErrorMessage(""); }}
                  >
                    <Text style={{ fontSize: 12, fontWeight: "700", color: memberLoginMethod === "OTP" ? COLORS.primary : COLORS.inkMuted }}>
                      OTP Login
                    </Text>
                  </TouchableOpacity>
                </View>

                {selectedSocietyContext?.society_legal_name ? (
                  <View style={styles.selectedSocietyChip}>
                    <Ionicons name="business" size={14} color={COLORS.primary} />
                    <Text style={styles.selectedSocietyChipText} numberOfLines={1}>
                      {selectedSocietyContext.society_legal_name}
                    </Text>
                    <TouchableOpacity
                      testID="selected-society-change-btn"
                      onPress={() => setSelectedSocietyContext(null)}
                    >
                      <Text style={styles.linkText}>Change</Text>
                    </TouchableOpacity>
                  </View>
                ) : null}

                {/* Username / Mobile Number */}
                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>Mobile Number (Username)</Text>
                  <View style={styles.inputWrapper}>
                    <Ionicons
                      name="call-outline"
                      size={18}
                      color="#94a3b8"
                      style={styles.inputIcon}
                    />
                    <TextInput
                      testID="member-login-phone-input"
                      style={styles.textInput}
                      placeholder="10-digit mobile number"
                      placeholderTextColor="#94a3b8"
                      keyboardType="phone-pad"
                      value={phoneNumber}
                      onChangeText={setPhoneNumber}
                    />
                  </View>
                </View>

                {memberLoginMethod === "OTP" ? (
                  <>
                    {loginOtpSent ? (
                      <View style={styles.inputGroup}>
                        <Text style={styles.inputLabel}>6-Digit Login OTP</Text>
                        <View style={styles.inputWrapper}>
                          <Ionicons name="key-outline" size={18} color="#94a3b8" style={styles.inputIcon} />
                          <TextInput
                            testID="member-login-otp-input"
                            style={styles.textInput}
                            placeholder="Enter 6-digit OTP"
                            placeholderTextColor="#94a3b8"
                            keyboardType="number-pad"
                            maxLength={6}
                            value={loginOtpCode}
                            onChangeText={setLoginOtpCode}
                          />
                        </View>
                      </View>
                    ) : null}

                    <TouchableOpacity
                      testID="member-login-otp-submit-btn"
                      style={styles.signInButton}
                      onPress={() => (loginOtpSent ? handleMemberOtpLogin() : handleSendMemberLoginOtp())}
                      disabled={loading}
                      activeOpacity={0.8}
                    >
                      {loading ? (
                        <ActivityIndicator color="#fff" />
                      ) : (
                        <Text style={styles.signInButtonText}>
                          {loginOtpSent ? "Verify OTP & Sign In" : "Send Login OTP"}
                        </Text>
                      )}
                    </TouchableOpacity>
                  </>
                ) : (
                  <>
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
                      testID="member-password-input"
                      accessibilityLabel="Password"
                      style={styles.textInput}
                      placeholder="••••••••"
                      placeholderTextColor="#94a3b8"
                      secureTextEntry={!showPassword}
                      value={password}
                      onChangeText={setPassword}
                    />
                    <TouchableOpacity
                      testID="member-password-toggle-btn"
                      accessibilityLabel={showPassword ? "Hide password" : "Show password"}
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

                <View style={{ flexDirection: "row", justifyContent: "flex-end", marginBottom: 14, marginTop: -4 }}>
                  <TouchableOpacity
                    testID="member-forgot-password-btn"
                    onPress={() => {
                      setIsPasswordResetMode(true);
                      setResetOtpSent(false);
                      setResetOtpCode("");
                      setResetNewPassword("");
                      setResetConfirmPassword("");
                      setDebugOtpHint("");
                      setErrorMessage("");
                      setInfoMessage("");
                    }}
                  >
                    <Text style={styles.linkText}>Forgot / Change Password?</Text>
                  </TouchableOpacity>
                </View>

                <TouchableOpacity
                  testID="member-signin-submit-btn"
                  style={styles.signInButton}
                  onPress={() => handleMemberPasswordLogin()}
                  disabled={loading}
                  activeOpacity={0.8}
                >
                  {loading ? (
                    <ActivityIndicator color="#ffffff" />
                  ) : (
                    <View style={styles.buttonInner}>
                      <Text style={styles.signInButtonText}>Sign In</Text>
                      <Ionicons name="arrow-forward" size={18} color="#ffffff" />
                    </View>
                  )}
                </TouchableOpacity>
                  </>
                )}

                {!portalSetupLocked || allowAdminRegisterFallback ? (
                  <TouchableOpacity
                    testID="member-register-link-btn"
                    style={styles.registerButton}
                    onPress={() => navigation.navigate("MemberPhoneOtp")}
                    activeOpacity={0.8}
                  >
                    <Ionicons
                      name="person-add-outline"
                      size={17}
                      color={COLORS.primary}
                    />
                    <Text style={styles.registerButtonText}>
                      New Member? Register &amp; Verify Email
                    </Text>
                  </TouchableOpacity>
                ) : null}
              </>
            )}

            {onChangePortal ? (
              <TouchableOpacity
                testID="switch-portal-btn"
                style={styles.switchPortalButton}
                onPress={async () => {
                  await onChangePortal();
                  navigation.reset({
                    index: 0,
                    routes: [{ name: "PortalSelection" }],
                  });
                }}
                activeOpacity={0.7}
              >
                <Ionicons
                  name="swap-horizontal-outline"
                  size={15}
                  color={COLORS.inkMuted}
                />
                <Text style={styles.switchPortalText}>
                  Switch Portal (Guard / Member)
                </Text>
              </TouchableOpacity>
            ) : null}
          </View>

          <Text style={styles.footerText}>Niravayak Global • SmartNivas v1.0</Text>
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
  cardHeader: {
    alignItems: "center",
    marginBottom: 20,
  },
  loginLogo: {
    width: 220,
    height: 84,
    marginBottom: 8,
  },
  card: {
    backgroundColor: COLORS.surfaceCanvas,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    padding: 24,
    ...SHADOWS.floating,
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
  infoBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: COLORS.successBg,
    borderWidth: 1,
    borderColor: COLORS.successBorder,
    borderRadius: 14,
    padding: 12,
    marginBottom: 16,
  },
  infoText: {
    flex: 1,
    fontSize: 12,
    color: "#065f46",
    fontWeight: "500",
  },
  methodToggleRow: {
    flexDirection: "row",
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: 12,
    padding: 4,
    marginBottom: 16,
    gap: 4,
  },
  methodTab: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 9,
    borderRadius: 9,
  },
  methodTabActive: {
    backgroundColor: COLORS.surfaceCanvas,
    ...SHADOWS.card,
  },
  methodTabText: {
    fontSize: 13,
    fontWeight: "600",
    color: COLORS.inkMuted,
  },
  methodTabTextActive: {
    color: COLORS.primaryHover,
    fontWeight: "700",
  },
  inputGroup: {
    marginBottom: 14,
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
    height: 46,
    fontSize: 14,
    color: COLORS.inkPrimary,
    fontWeight: "500",
    backgroundColor: "transparent",
    ...(Platform.OS === "web" ? { outlineStyle: "none" } : {}),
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
  guardSignInButton: {
    backgroundColor: "#059669",
    borderRadius: 12,
    height: 48,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 10,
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
  resendOtpButton: {
    marginTop: 12,
    alignItems: "center",
  },
  footerText: {
    textAlign: "center",
    fontSize: 11,
    color: COLORS.inkMuted,
    marginTop: 16,
  },
  portalBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
    marginTop: 6,
  },
  guardPortalBadge: {
    backgroundColor: COLORS.successBg,
    borderColor: COLORS.successBorder,
  },
  memberPortalBadge: {
    backgroundColor: COLORS.primaryTint,
    borderColor: COLORS.borderFocus,
  },
  portalBadgeText: {
    fontSize: 12,
    fontWeight: "700",
  },
  guardSocietyBox: {
    marginTop: 10,
    width: "100%",
    backgroundColor: COLORS.surfaceBase,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    borderRadius: 10,
    padding: 10,
    alignItems: "center",
  },
  guardSocietyName: {
    fontSize: 13,
    fontWeight: "700",
    color: COLORS.inkPrimary,
  },
  guardSocietyRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginTop: 3,
  },
  guardSocietyCode: {
    fontSize: 12,
    fontWeight: "600",
    color: COLORS.inkMuted,
  },
  linkText: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.primary,
  },
  registerButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    marginTop: 12,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: COLORS.primaryTint,
    borderWidth: 1,
    borderColor: COLORS.borderFocus,
  },
  registerButtonText: {
    fontSize: 13,
    fontWeight: "700",
    color: COLORS.primaryHover,
  },
  switchPortalButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: COLORS.borderSubtle,
  },
  switchPortalText: {
    fontSize: 12,
    fontWeight: "600",
    color: COLORS.inkMuted,
  },
  selectedSocietyChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: COLORS.surfaceBase,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: 14,
  },
  selectedSocietyChipText: {
    flex: 1,
    fontSize: 12,
    fontWeight: "600",
    color: COLORS.inkPrimary,
  },
  societySelectionContainer: {
    marginTop: 4,
  },
  societyPickerTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: COLORS.inkPrimary,
    marginBottom: 4,
  },
  societyPickerSubtitle: {
    fontSize: 12,
    color: COLORS.inkSecondary,
    lineHeight: 18,
    marginBottom: 14,
  },
  societyOptionCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: COLORS.surfaceBase,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    borderRadius: 12,
    padding: 12,
    marginBottom: 10,
  },
  societyOptionIcon: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: COLORS.primaryTint,
    alignItems: "center",
    justifyContent: "center",
  },
  societyOptionInfo: {
    flex: 1,
  },
  societyOptionName: {
    fontSize: 14,
    fontWeight: "700",
    color: COLORS.inkPrimary,
  },
  societyOptionMeta: {
    fontSize: 12,
    color: COLORS.inkMuted,
    marginTop: 2,
  },
  societyPickerBackButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    marginTop: 8,
    paddingVertical: 10,
  },
});
