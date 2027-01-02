import React, { useState, useEffect } from "react";
import {
  StyleSheet,
  Text,
  View,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Image,
  Modal,
  FlatList,
  Alert,
  ActivityIndicator,
  AppState,
  Platform,
  BackHandler,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as ImagePicker from "expo-image-picker";
import * as Notifications from "expo-notifications";
import { CameraView, useCameraPermissions } from "expo-camera";
import { Ionicons } from "@expo/vector-icons";
import { mobileApiRequest, BASE_API_URL } from "../../services/apiClient";
import {
  fetchGuardGeofenceConfig,
  startGuardGeofenceWatcher,
} from "../../services/guardGeofenceService";
import { GUARD_LANGUAGES, getGuardTranslation } from "../../i18n";
import { COLORS, SHADOWS } from "../../theme/enterpriseTheme";

const GUARD_LANG_STORAGE_KEY = "smartnivas_guard_lang";

export default function SecurityGuardMainScreen({ currentUser, onLogout }) {
  const [guardLang, setGuardLang] = useState("en");
  const t = (key) => getGuardTranslation(guardLang, key);
  const resolveMediaUrl = (rawUrl) => {
    if (!rawUrl) return rawUrl;
    return String(rawUrl).startsWith("/") ? `${BASE_API_URL}${rawUrl}` : rawUrl;
  };
  const [showPasscodeText, setShowPasscodeText] = useState(false);
  const [activeTab, setActiveTab] = useState("walkin"); // walkin | passcode | active | staff
  const [flats, setFlats] = useState([]);
  const [activeVisitors, setActiveVisitors] = useState([]);
  const [dailyStaff, setDailyStaff] = useState([]);
  const [liveStaffMap, setLiveStaffMap] = useState({});
  const [staffSearch, setStaffSearch] = useState("");
  const [staffCodeInput, setStaffCodeInput] = useState("");
  const [staffLoading, setStaffLoading] = useState(false);
  const [pendingCheckinStaff, setPendingCheckinStaff] = useState(null);
  const [loading, setLoading] = useState(false);
  const [statusMessage, setStatusMessage] = useState({ text: "", type: "" });

  // Form state
  const [selectedFlat, setSelectedFlat] = useState(null);
  const [flatPastVisitors, setFlatPastVisitors] = useState([]);
  const [isFlatModalOpen, setIsFlatModalOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [visitorName, setVisitorName] = useState("");
  const [visitorPhone, setVisitorPhone] = useState("");
  const [visitorCategory, setVisitorCategory] = useState("GUEST");
  const [companyBrand, setCompanyBrand] = useState("");
  const [vehicleReg, setVehicleReg] = useState("");
  const [photoBase64, setPhotoBase64] = useState(null);

  // Passcode & Scanner state
  const [passcodeInput, setPasscodeInput] = useState("");
  const [isScannerModalOpen, setIsScannerModalOpen] = useState(false);
  const [cameraPermission, requestCameraPermission] = useCameraPermissions();
  const [isScannedLocked, setIsScannedLocked] = useState(false);

  // Polling tracker for last pending visit
  const [lastLoggedVisit, setLastLoggedVisit] = useState(null);

  // Geofence tracking state
  const [geofenceConfig, setGeofenceConfig] = useState(null);
  const [geofenceState, setGeofenceState] = useState({
    status: "IDLE", // IDLE | CHECKING | INSIDE | OUTSIDE | PERMISSION_DENIED
    isInside: true,
    distanceMeters: null,
    radiusMeters: 100,
  });
  const [geofenceRetryCount, setGeofenceRetryCount] = useState(0);

  useEffect(() => {
    const hardwareBackSubscription = BackHandler.addEventListener(
      "hardwareBackPress",
      () => {
        if (isFlatModalOpen) {
          setIsFlatModalOpen(false);
          return true;
        }
        if (isScannerModalOpen) {
          setIsScannerModalOpen(false);
          return true;
        }
        if (activeTab !== "walkin") {
          setActiveTab("walkin");
          return true;
        }
        return false;
      }
    );
    return () => hardwareBackSubscription.remove();
  }, [isFlatModalOpen, isScannerModalOpen, activeTab]);

  useEffect(() => {
    AsyncStorage.getItem(GUARD_LANG_STORAGE_KEY).then((saved) => {
      if (saved && ["en", "hi", "gu"].includes(saved)) {
        setGuardLang(saved);
      }
    }).catch(() => {});
    fetchFlats();
    fetchActiveVisitors();
    fetchDailyStaff();
  }, []);

  useEffect(() => {
    let isMounted = true;
    let activeLocationSubscription = null;

    const initializeGeofence = async () => {
      const config = await fetchGuardGeofenceConfig();
      if (!isMounted) {
        return;
      }
      setGeofenceConfig(config);

      if (
        !config ||
        !config.geofence_tracking_enabled ||
        config.geofence_center_latitude == null ||
        config.geofence_center_longitude == null
      ) {
        setGeofenceState({
          status: "IDLE",
          isInside: true,
          distanceMeters: null,
          radiusMeters: Number(config?.geofence_radius_meters || 100),
        });
        return;
      }

      setGeofenceState((previousState) => ({
        ...previousState,
        status: "CHECKING",
        radiusMeters: Number(config.geofence_radius_meters || 100),
      }));

      activeLocationSubscription = await startGuardGeofenceWatcher({
        geofenceConfig: config,
        onStatusChange: (nextStatus) => {
          if (isMounted) {
            setGeofenceState(nextStatus);
          }
        },
        onPermissionDenied: () => {
          if (isMounted) {
            setGeofenceState((previousState) => ({
              ...previousState,
              status: "PERMISSION_DENIED",
            }));
          }
        },
      });
    };

    initializeGeofence();

    return () => {
      isMounted = false;
      if (activeLocationSubscription && typeof activeLocationSubscription.remove === "function") {
        activeLocationSubscription.remove();
      }
    };
  }, [geofenceRetryCount]);

  const handleChangeLanguage = (code) => {
    setGuardLang(code);
    AsyncStorage.setItem(GUARD_LANG_STORAGE_KEY, code).catch(() => {});
  };

  const fetchDailyStaff = async () => {
    setStaffLoading(true);
    try {
      const rosterRes = await mobileApiRequest("/api/admin/staff");
      if (!rosterRes?.ok) {
        setStatusMessage({
          text: rosterRes?.data?.error_message || rosterRes?.data?.error || rosterRes?.data?.message || rosterRes?.error || `Failed to load staff (HTTP ${rosterRes?.status})`,
          type: "error",
        });
        setDailyStaff([]);
        return;
      }
      const rawRoster = rosterRes.data?.data ?? rosterRes.data?.staff ?? rosterRes.data;
      const roster = Array.isArray(rawRoster) ? rawRoster : [];
      setDailyStaff(roster.filter((s) => !s.is_blacklisted && s.status !== "Blacklisted"));

      try {
        const liveRes = await mobileApiRequest("/api/admin/staff/live-attendance");
        const rawLive = liveRes?.ok
          ? (liveRes.data?.data?.currently_inside ?? liveRes.data?.data ?? liveRes.data?.attendance ?? liveRes.data)
          : [];
        const liveList = Array.isArray(rawLive) ? rawLive : [];
        const map = {};
        liveList.forEach((l) => {
          map[l.staff_id || l.id] = l;
        });
        setLiveStaffMap(map);
      } catch (e) {
        setLiveStaffMap({});
      }
    } catch (err) {
      setStatusMessage({ text: err.message || "Failed to load daily staff", type: "error" });
    } finally {
      setStaffLoading(false);
    }
  };

  const handleStaffGateAction = async (staff, isInside) => {
    if (!isInside) {
      setPendingCheckinStaff(staff);
      setSearchQuery("");
      setIsFlatModalOpen(true);
      return;
    }
    await performStaffGateAction(staff, true, null);
  };

  const performStaffGateAction = async (staff, isInside, targetFlat) => {
    setStaffLoading(true);
    setStatusMessage({ text: "", type: "" });
    try {
      const endpoint = isInside ? "/api/admin/staff/gate-checkout" : "/api/admin/staff/gate-checkin";
      const remarks = targetFlat
        ? `Visiting ${targetFlat.wing_name}-${targetFlat.flat_number}${targetFlat.resident_name ? ` (${targetFlat.resident_name})` : ""}`
        : undefined;
      const res = await mobileApiRequest(endpoint, {
        method: "POST",
        body: JSON.stringify({
          staff_id: staff.staff_id || staff.id,
          ...(targetFlat ? { flat_id: targetFlat.flat_id } : {}),
          ...(remarks ? { remarks } : {}),
        }),
      });
      if (!res?.ok) {
        setStatusMessage({
          text: res?.data?.error || res?.data?.message || res?.error || "Failed to update staff attendance",
          type: "error",
        });
        return;
      }
      const displayName = staff.full_name || staff.staff_name || staff.name || "Staff";
      setStatusMessage({
        text: `${displayName} ${isInside ? "checked out" : `checked in for ${targetFlat?.wing_name}-${targetFlat?.flat_number}`}.`,
        type: "success",
      });
      await fetchDailyStaff();
    } catch (err) {
      setStatusMessage({ text: err.message || "Failed to update staff attendance", type: "error" });
    } finally {
      setStaffLoading(false);
    }
  };

  const syncPendingVisitStatus = async (visitLogId) => {
    if (!visitLogId) {
      return;
    }

    const statusResponse = await mobileApiRequest(
      `/api/guard/visit-status/${visitLogId}`
    );
    if (statusResponse.ok && statusResponse.data?.data) {
      const updatedVisit = statusResponse.data.data;
      if (updatedVisit.approval_status !== "PENDING") {
        setLastLoggedVisit(updatedVisit);
        fetchActiveVisitors();

        if (
          updatedVisit.approval_status === "APPROVED" ||
          updatedVisit.approval_status === "LEAVE_AT_GATE"
        ) {
          // Clear form on approval
          setSelectedFlat(null);
          setFlatPastVisitors([]);
          setVisitorName("");
          setVisitorPhone("");
          setVehicleReg("");
          setCompanyBrand("");
          setPhotoBase64(null);
          setStatusMessage({
            text: `Entry APPROVED for ${updatedVisit.visitor_full_name}! Form cleared.`,
            type: "success",
          });
        } else if (updatedVisit.approval_status === "DENIED") {
          // Keep details on denial
          setStatusMessage({
            text: `Entry DENIED for ${updatedVisit.visitor_full_name}. Details retained.`,
            type: "error",
          });
        }
      }
    }
  };

  // Event-driven updates via FCM push + foreground resume + 20s fallback sync while PENDING (replaces 2.5s polling)
  useEffect(() => {
    if (!lastLoggedVisit || lastLoggedVisit.approval_status !== "PENDING") {
      return undefined;
    }

    const pendingVisitLogId = lastLoggedVisit.visit_log_id;
    let receivedSubscription = null;
    let responseSubscription = null;

    if (Platform.OS !== "web") {
      receivedSubscription = Notifications.addNotificationReceivedListener(
        (incomingNotification) => {
          const payloadData = incomingNotification?.request?.content?.data || {};
          if (
            payloadData.event_type === "VISITOR_DECISION_UPDATE" &&
            (!payloadData.visit_log_id ||
              String(payloadData.visit_log_id) === String(pendingVisitLogId))
          ) {
            syncPendingVisitStatus(pendingVisitLogId);
          }
        }
      );

      responseSubscription =
        Notifications.addNotificationResponseReceivedListener(
          (notificationResponse) => {
            const payloadData =
              notificationResponse?.notification?.request?.content?.data || {};
            if (
              payloadData.event_type === "VISITOR_DECISION_UPDATE" &&
              (!payloadData.visit_log_id ||
                String(payloadData.visit_log_id) === String(pendingVisitLogId))
            ) {
              syncPendingVisitStatus(pendingVisitLogId);
            }
          }
        );
    }

    const appStateSubscription = AppState.addEventListener(
      "change",
      (nextAppState) => {
        if (nextAppState === "active") {
          syncPendingVisitStatus(pendingVisitLogId);
        }
      }
    );

    const fallbackInterval = setInterval(() => {
      syncPendingVisitStatus(pendingVisitLogId);
    }, 20000);

    return () => {
      if (receivedSubscription) {
        receivedSubscription.remove();
      }
      if (responseSubscription) {
        responseSubscription.remove();
      }
      appStateSubscription.remove();
      clearInterval(fallbackInterval);
    };
  }, [lastLoggedVisit]);

  const fetchFlats = async () => {
    const res = await mobileApiRequest("/api/guard/flats-lookup");
    if (res.ok && res.data?.data) {
      setFlats(res.data.data);
    }
  };

  const fetchPastVisitorsForFlat = async (flatId) => {
    if (!flatId) {
      setFlatPastVisitors([]);
      return;
    }
    const res = await mobileApiRequest(`/api/guard/flat-past-visitors/${flatId}`);
    if (res.ok && res.data?.data) {
      setFlatPastVisitors(res.data.data);
    } else {
      setFlatPastVisitors([]);
    }
  };

  const handleSelectPastVisitor = (pastVisitor) => {
    setVisitorName(pastVisitor.visitor_full_name || "");
    setVisitorPhone(pastVisitor.visitor_phone_number || "");
    setVisitorCategory(pastVisitor.visitor_category || "GUEST");
    setCompanyBrand(pastVisitor.company_brand_name || "");
    setVehicleReg(pastVisitor.vehicle_registration_number || "");
    if (pastVisitor.visitor_photo_url) {
      setPhotoBase64(pastVisitor.visitor_photo_url);
    }
  };

  const fetchActiveVisitors = async () => {
    const res = await mobileApiRequest("/api/guard/active-visitors");
    if (res.ok && res.data?.data) {
      setActiveVisitors(res.data.data);
    }
  };

  // Camera capture with Expo Image Picker (camera-only, no gallery)
  const handleTakePhoto = async () => {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      Alert.alert(t("cameraPermissionTitle"), t("cameraPermissionMsg"));
      return null;
    }

    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ["images"],
      allowsEditing: false,
      quality: 0.6,
      base64: true,
    });

    if (!result.canceled && result.assets?.[0]?.base64) {
      const captured = `data:image/jpeg;base64,${result.assets[0].base64}`;
      setPhotoBase64(captured);
      return captured;
    }
    return null;
  };

  const handleWalkinSubmit = async () => {
    if (!selectedFlat || !visitorName.trim()) {
      setStatusMessage({ text: t("selectFlatAndNameErr"), type: "error" });
      return;
    }

    let photoToSubmit = photoBase64;
    if (!photoToSubmit && Platform.OS !== "web") {
      photoToSubmit = await handleTakePhoto();
      if (!photoToSubmit) {
        setStatusMessage({ text: t("photoCancelledErr"), type: "error" });
        return;
      }
    }

    setLoading(true);
    setStatusMessage({ text: "", type: "" });

    const res = await mobileApiRequest("/api/guard/walkin-entry", {
      method: "POST",
      body: JSON.stringify({
        flat_id: selectedFlat.flat_id,
        visitor_full_name: visitorName.trim(),
        visitor_phone_number: visitorPhone.trim(),
        visitor_category: visitorCategory,
        company_brand_name: companyBrand.trim() || undefined,
        vehicle_registration_number: vehicleReg.trim() || undefined,
        visitor_photo_url: photoToSubmit,
      }),
    });

    setLoading(false);

    if (res.ok && res.data?.success) {
      setLastLoggedVisit(res.data.data);
      setStatusMessage({ text: t("requestSentMsg"), type: "info" });
    } else {
      setStatusMessage({ text: res.data?.message || t("failedEntryErr"), type: "error" });
    }
  };

  const handlePasscodeVerify = async (codeToVerify) => {
    const code = (codeToVerify || passcodeInput || "").trim();
    if (code.length !== 6) {
      setStatusMessage({ text: "Enter a valid 6-digit passcode.", type: "error" });
      return;
    }

    setLoading(true);
    const res = await mobileApiRequest("/api/guard/verify-passcode", {
      method: "POST",
      body: JSON.stringify({ passcode: code }),
    });
    setLoading(false);

    // Never persist entered passcode in input field
    setPasscodeInput("");

    if (res.ok && res.data?.success) {
      setStatusMessage({ text: res.data.message, type: "success" });
      fetchActiveVisitors();
    } else {
      setStatusMessage({ text: res.data?.message || "Invalid or expired passcode.", type: "error" });
    }
  };

  const handleOpenScanner = async () => {
    if (!cameraPermission?.granted) {
      const permission = await requestCameraPermission();
      if (!permission.granted) {
        Alert.alert(
          "Camera Permission Required",
          "Please grant camera access to scan visitor QR passes."
        );
        return;
      }
    }
    setIsScannedLocked(false);
    setIsScannerModalOpen(true);
  };

  const handleStaffCodeVerify = async (rawCode) => {
    const code = String(rawCode || staffCodeInput || "").trim();
    if (!code) {
      setStatusMessage({ text: "Enter a 4-digit staff code.", type: "error" });
      return;
    }
    setStaffLoading(true);
    try {
      const res = await mobileApiRequest("/api/admin/staff/verify-code", {
        method: "POST",
        body: JSON.stringify({
          pass_code: code,
          gate_name: currentUser?.gate_name || "Main Gate",
        }),
      });
      if (!res?.ok || !res.data?.success) {
        setStatusMessage({
          text: res?.data?.message || res?.error || "Invalid 4-digit staff code.",
          type: "error",
        });
        return;
      }
      const result = res.data.data || {};
      const staffName = result.staff?.full_name || "Staff";
      const verb = result.action === "CHECKED_OUT" ? "Checked Out" : "Checked In";
      setStaffCodeInput("");
      setStatusMessage({
        text: `${staffName} ${verb} via 4-digit pass.`,
        type: "success",
      });
      await fetchDailyStaff();
    } catch (err) {
      setStatusMessage({ text: err.message || "Code verification failed", type: "error" });
    } finally {
      setStaffLoading(false);
    }
  };

  const handleBarCodeScanned = ({ data }) => {
    if (isScannedLocked) return;
    setIsScannedLocked(true);
    setIsScannerModalOpen(false);

    if (data) {
      const cleaned = String(data).trim();
      if (cleaned.toUpperCase().startsWith("SN-STAFF:") || /^\d{4}$/.test(cleaned)) {
        handleStaffCodeVerify(cleaned);
        return;
      }
      // Find 6 digit passcode in scanned content (handles raw '123456' or URLs/text containing passcode)
      const match = cleaned.match(/\b\d{6}\b/);
      const code = match ? match[0] : cleaned;
      handlePasscodeVerify(code);
    }
  };

  const handleCheckout = async (visitLogId) => {
    const res = await mobileApiRequest(`/api/guard/checkout/${visitLogId}`, {
      method: "POST",
    });
    if (res.ok) {
      fetchActiveVisitors();
      setStatusMessage({ text: "Visitor checkout recorded.", type: "success" });
    }
  };

  const filteredFlats = flats.filter((f) => {
    const q = searchQuery.toLowerCase();
    const flatStr = `${f.wing_name}-${f.flat_number}`.toLowerCase();
    const nameStr = (f.resident_name || "").toLowerCase();
    return flatStr.includes(q) || nameStr.includes(q);
  });

  return (
    <SafeAreaView style={styles.safeArea}>
      {/* Top Bar */}
      <View style={styles.topBar}>
        <View style={styles.topBarTitleRow}>
          <View style={styles.guardBadge}>
            <Image
              source={require("../../../assets/smartnivas_mark.png")}
              style={{ width: 22, height: 22 }}
              resizeMode="contain"
            />
          </View>
          <View>
            <Text style={styles.topBarHeading}>SmartNivas</Text>
            <Text style={styles.topBarStatus}>{t("portalTitle")}</Text>
          </View>
        </View>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <View style={{ flexDirection: "row", backgroundColor: COLORS.surfaceMuted, borderRadius: 8, padding: 2, borderWidth: 1, borderColor: COLORS.borderSubtle }}>
            {GUARD_LANGUAGES.map((lang) => {
              const active = guardLang === lang.code;
              return (
                <TouchableOpacity
                  testID={`guard-lang-${lang.code}`}
                  key={lang.code}
                  onPress={() => handleChangeLanguage(lang.code)}
                  style={{
                    paddingHorizontal: 7,
                    paddingVertical: 4,
                    borderRadius: 6,
                    backgroundColor: active ? COLORS.primary : "transparent",
                  }}
                >
                  <Text style={{ fontSize: 11, fontWeight: "700", color: active ? "#ffffff" : COLORS.inkMuted }}>
                    {lang.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
          <TouchableOpacity testID="guard-logout-btn" accessibilityLabel="Logout" onPress={onLogout} style={styles.logoutButton}>
            <Ionicons name="log-out-outline" size={20} color={COLORS.inkMuted} />
          </TouchableOpacity>
        </View>
      </View>

      {/* Geofence Perimeter Status Strip */}
      {geofenceConfig?.geofence_tracking_enabled && geofenceState.status !== "IDLE" && (
        <View
          testID="guard-geofence-strip"
          style={[
            styles.geofenceStrip,
            geofenceState.status === "OUTSIDE"
              ? styles.geofenceStripOutside
              : geofenceState.status === "PERMISSION_DENIED"
              ? styles.geofenceStripWarning
              : geofenceState.status === "INSIDE"
              ? styles.geofenceStripInside
              : styles.geofenceStripChecking,
          ]}
        >
          <Ionicons
            name={
              geofenceState.status === "OUTSIDE"
                ? "warning"
                : geofenceState.status === "PERMISSION_DENIED"
                ? "navigate-circle-outline"
                : geofenceState.status === "INSIDE"
                ? "shield-checkmark"
                : "locate"
            }
            size={15}
            color={
              geofenceState.status === "OUTSIDE"
                ? "#ffffff"
                : geofenceState.status === "PERMISSION_DENIED"
                ? "#92400e"
                : geofenceState.status === "INSIDE"
                ? "#065f46"
                : COLORS.inkSecondary
            }
          />
          <Text
            style={[
              styles.geofenceStripText,
              geofenceState.status === "OUTSIDE"
                ? styles.geofenceStripTextOutside
                : geofenceState.status === "PERMISSION_DENIED"
                ? styles.geofenceStripTextWarning
                : geofenceState.status === "INSIDE"
                ? styles.geofenceStripTextInside
                : styles.geofenceStripTextChecking,
            ]}
            numberOfLines={2}
          >
            {geofenceState.status === "OUTSIDE"
              ? `${t("geofenceOutside")}${
                  geofenceState.distanceMeters != null
                    ? ` (${geofenceState.distanceMeters}m / ${geofenceState.radiusMeters}m)`
                    : ""
                }`
              : geofenceState.status === "PERMISSION_DENIED"
              ? t("geofencePermissionNeeded")
              : geofenceState.status === "INSIDE"
              ? `${t("geofenceInside")}${
                  geofenceState.distanceMeters != null
                    ? ` (${geofenceState.distanceMeters}m / ${geofenceState.radiusMeters}m)`
                    : ""
                }`
              : t("geofenceChecking")}
          </Text>
          {geofenceState.status === "PERMISSION_DENIED" && (
            <TouchableOpacity
              testID="guard-geofence-enable-btn"
              onPress={() => setGeofenceRetryCount((prev) => prev + 1)}
              style={styles.geofenceRetryBtn}
            >
              <Text style={styles.geofenceRetryBtnText}>{t("geofenceEnableBtn")}</Text>
            </TouchableOpacity>
          )}
        </View>
      )}

      {/* Tabs */}
      <View style={styles.tabsRow}>
        <TouchableOpacity
          testID="guard-tab-walkin"
          style={[styles.tabButton, activeTab === "walkin" && styles.tabButtonActive]}
          onPress={() => { setActiveTab("walkin"); setStatusMessage({ text: "", type: "" }); }}
        >
          <Ionicons name="person-add" size={16} color={activeTab === "walkin" ? "#ffffff" : "#94a3b8"} />
          <Text style={[styles.tabButtonText, activeTab === "walkin" && styles.tabButtonTextActive]}>
            {t("tabWalkin")}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          testID="guard-tab-passcode"
          style={[styles.tabButton, activeTab === "passcode" && styles.tabButtonActive]}
          onPress={() => { setActiveTab("passcode"); setStatusMessage({ text: "", type: "" }); }}
        >
          <Ionicons name="keypad" size={16} color={activeTab === "passcode" ? "#ffffff" : "#94a3b8"} />
          <Text style={[styles.tabButtonText, activeTab === "passcode" && styles.tabButtonTextActive]}>
            {t("tabPasscode")}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          testID="guard-tab-active"
          style={[styles.tabButton, activeTab === "active" && styles.tabButtonActive]}
          onPress={() => { setActiveTab("active"); setStatusMessage({ text: "", type: "" }); fetchActiveVisitors(); fetchDailyStaff(); }}
        >
          <Ionicons name="people" size={16} color={activeTab === "active" ? "#ffffff" : "#94a3b8"} />
          <Text style={[styles.tabButtonText, activeTab === "active" && styles.tabButtonTextActive]}>
            {t("tabInside")} ({activeVisitors.length + Object.keys(liveStaffMap).length})
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          testID="guard-tab-staff"
          style={[styles.tabButton, activeTab === "staff" && styles.tabButtonActive]}
          onPress={() => { setActiveTab("staff"); setStatusMessage({ text: "", type: "" }); fetchDailyStaff(); }}
        >
          <Ionicons name="id-card" size={16} color={activeTab === "staff" ? "#ffffff" : "#94a3b8"} />
          <Text style={[styles.tabButtonText, activeTab === "staff" && styles.tabButtonTextActive]}>
            {t("tabStaff")}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Status Alert Banner */}
      {statusMessage.text ? (
        <View
          testID="guard-status-banner"
          style={[
            styles.statusBanner,
            statusMessage.type === "error" ? styles.statusBannerError :
            statusMessage.type === "success" ? styles.statusBannerSuccess : styles.statusBannerInfo
          ]}
        >
          <Ionicons
            name={statusMessage.type === "error" ? "alert-circle" : "checkmark-circle"}
            size={18}
            color="#ffffff"
          />
          <Text testID="guard-status-banner-text" style={styles.statusBannerText}>{statusMessage.text}</Text>
        </View>
      ) : null}

      <ScrollView contentContainerStyle={styles.scrollBody}>
        {/* Waiting card */}
        {lastLoggedVisit && lastLoggedVisit.approval_status === "PENDING" && (
          <View testID="guard-pending-visit-card" style={styles.pendingCard}>
            <View style={styles.pendingHeader}>
              <Text style={styles.pendingTag}>Waiting for Resident</Text>
              <ActivityIndicator size="small" color="#f59e0b" />
            </View>
            <Text style={styles.pendingVisitorName}>{lastLoggedVisit.visitor_full_name}</Text>
            <Text style={styles.pendingCallingFlat}>
              Calling Flat {lastLoggedVisit.wing_name}-{lastLoggedVisit.flat_number}
            </Text>
          </View>
        )}

        {/* TAB 1: Walk-In Form */}
        {activeTab === "walkin" && (
          <View style={styles.formContainer}>
            {/* Photo Section (Camera-only; auto-opens on submit if not yet captured) */}
            {photoBase64 ? (
              <View style={styles.photoPreviewCard}>
                <Image source={{ uri: photoBase64 }} style={styles.photoPreviewImage} />
                <View style={styles.photoInfoCol}>
                  <Text style={styles.photoSuccessTag}>✓ {t("photoReady")}</Text>
                  <TouchableOpacity testID="guard-walkin-retake-photo-btn" onPress={handleTakePhoto} style={styles.retakeButton}>
                    <Ionicons name="camera" size={14} color="#6366f1" />
                    <Text style={styles.retakeText}>{t("retakePhoto")}</Text>
                  </TouchableOpacity>
                </View>
                <TouchableOpacity testID="guard-walkin-delete-photo-btn" accessibilityLabel="Remove photo" onPress={() => setPhotoBase64(null)} style={styles.deletePhotoButton}>
                  <Ionicons name="trash" size={16} color="#ef4444" />
                </TouchableOpacity>
              </View>
            ) : (
              <View style={{ backgroundColor: "#1e293b", borderRadius: 10, padding: 10, marginBottom: 12, flexDirection: "row", alignItems: "center", gap: 8, borderWidth: 1, borderColor: "#334155" }}>
                <Ionicons name="camera-outline" size={18} color="#818cf8" />
                <Text style={{ color: "#94a3b8", fontSize: 12, flex: 1 }}>{t("photoAutoHint")}</Text>
              </View>
            )}

            {/* Flat Selector Button */}
            <Text style={styles.sectionLabel}>{t("destinationFlat")}</Text>
            <TouchableOpacity
              testID="guard-walkin-select-flat-btn"
              style={[styles.flatSelectorButton, selectedFlat && styles.flatSelectorButtonSelected]}
              onPress={() => { setSearchQuery(""); setIsFlatModalOpen(true); }}
            >
              {selectedFlat ? (
                <View style={styles.selectedFlatInfo}>
                  <View style={styles.selectedWingBadge}>
                    <Text style={styles.selectedWingText}>{selectedFlat.wing_name}-{selectedFlat.flat_number}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.selectedResidentName}>{selectedFlat.resident_name || t("vacantFlat")}</Text>
                    {selectedFlat.resident_phone ? (
                      <Text style={styles.selectedResidentPhone}>📞 {selectedFlat.resident_phone}</Text>
                    ) : null}
                  </View>
                </View>
              ) : (
                <View style={styles.flatSelectorPlaceholder}>
                  <Ionicons name="search" size={16} color="#94a3b8" />
                  <Text style={styles.flatSelectorPlaceholderText}>{t("tapToSearchFlat")}</Text>
                </View>
              )}
              <Ionicons name="chevron-down" size={18} color="#94a3b8" />
            </TouchableOpacity>

            {/* FREQUENT / PAST VISITORS CHIPS (QUICK AUTOFILL) */}
            {selectedFlat && flatPastVisitors.length > 0 && (
              <View style={styles.pastVisitorsSection}>
                <View style={styles.pastVisitorsHeader}>
                  <Ionicons name="flash" size={14} color="#f59e0b" />
                  <Text style={styles.pastVisitorsTitle}>{t("frequentVisitors")} ({selectedFlat.wing_name}-{selectedFlat.flat_number}):</Text>
                </View>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.pastChipsRow}>
                  {flatPastVisitors.map((pv, idx) => (
                    <TouchableOpacity
                      testID={`guard-walkin-past-visitor-chip-${idx}`}
                      key={idx}
                      style={styles.pastVisitorChip}
                      onPress={() => handleSelectPastVisitor(pv)}
                      activeOpacity={0.7}
                    >
                      {pv.visitor_photo_url ? (
                        <Image source={{ uri: resolveMediaUrl(pv.visitor_photo_url) }} style={styles.pastChipThumb} />
                      ) : (
                        <View style={styles.pastChipPlaceholder}>
                          <Ionicons name="person" size={12} color="#6366f1" />
                        </View>
                      )}
                      <View style={{ marginLeft: 6 }}>
                        <Text style={styles.pastChipName}>{pv.visitor_full_name}</Text>
                        <Text style={styles.pastChipCat}>{pv.visitor_category}</Text>
                      </View>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>
            )}

            {/* Visitor Name */}
            <Text style={styles.sectionLabel}>{t("visitorFullName")}</Text>
            <TextInput
              testID="guard-walkin-visitor-name-input"
              style={styles.textInput}
              placeholder={t("visitorNamePlaceholder")}
              placeholderTextColor="#64748b"
              value={visitorName}
              onChangeText={setVisitorName}
            />

            {/* Phone & Category */}
            <View style={styles.twoColRow}>
              <View style={{ flex: 1, marginRight: 8 }}>
                <Text style={styles.sectionLabel}>{t("phoneNumber")}</Text>
                <TextInput
                  testID="guard-walkin-visitor-phone-input"
                  style={styles.textInput}
                  placeholder={t("phonePlaceholder")}
                  placeholderTextColor="#64748b"
                  keyboardType="phone-pad"
                  value={visitorPhone}
                  onChangeText={setVisitorPhone}
                />
              </View>

              <View style={{ flex: 1, marginLeft: 8 }}>
                <Text style={styles.sectionLabel}>{t("category")}</Text>
                <View style={styles.categoryPickerRow}>
                  {[
                    { code: "GUEST", key: "catGuest" },
                    { code: "DELIVERY", key: "catDelivery" },
                    { code: "CAB", key: "catCab" },
                    { code: "SERVICE", key: "catService" },
                  ].map((cat) => (
                    <TouchableOpacity
                      testID={`guard-walkin-category-${cat.code.toLowerCase()}`}
                      key={cat.code}
                      style={[styles.catChip, visitorCategory === cat.code && styles.catChipActive]}
                      onPress={() => setVisitorCategory(cat.code)}
                    >
                      <Text style={[styles.catChipText, visitorCategory === cat.code && styles.catChipTextActive]}>
                        {t(cat.key)}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            </View>

            {visitorCategory === "DELIVERY" && (
              <View style={{ marginTop: 10 }}>
                <Text style={styles.sectionLabel}>{t("deliveryCompany")}</Text>
                <TextInput
                  testID="guard-walkin-delivery-company-input"
                  style={styles.textInput}
                  placeholder={t("deliveryPlaceholder")}
                  placeholderTextColor="#64748b"
                  value={companyBrand}
                  onChangeText={setCompanyBrand}
                />
              </View>
            )}

            {/* Vehicle Number */}
            <Text style={styles.sectionLabel}>{t("vehicleNumber")}</Text>
            <TextInput
              testID="guard-walkin-vehicle-input"
              style={[styles.textInput, { textTransform: "uppercase" }]}
              placeholder={t("vehiclePlaceholder")}
              placeholderTextColor="#64748b"
              autoCapitalize="characters"
              value={vehicleReg}
              onChangeText={setVehicleReg}
            />

            {/* Submit */}
            <TouchableOpacity
              testID="guard-walkin-submit-btn"
              style={styles.submitButton}
              onPress={handleWalkinSubmit}
              disabled={loading}
              activeOpacity={0.8}
            >
              {loading ? (
                <ActivityIndicator color="#ffffff" />
              ) : (
                <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                  <Ionicons name="camera" size={18} color="#ffffff" />
                  <Text style={styles.submitButtonText}>{t("notifyResidentBtn")}</Text>
                </View>
              )}
            </TouchableOpacity>
          </View>
        )}

        {/* TAB 2: Passcode & QR Scanner */}
        {activeTab === "passcode" && (
          <View style={styles.passcodeContainer}>
            {/* Hero Interactive Scanner Card */}
            <TouchableOpacity
              testID="guard-passcode-launch-scanner-btn"
              style={styles.heroScannerCard}
              onPress={handleOpenScanner}
              activeOpacity={0.85}
            >
              <View style={styles.heroScannerTopRow}>
                <View style={styles.heroScannerIconBubble}>
                  <Ionicons name="qr-code" size={28} color="#6366f1" />
                </View>
                <View style={styles.heroScannerBadge}>
                  <View style={styles.livePulseDot} />
                  <Text style={styles.heroScannerBadgeText}>CAMERA SCANNER</Text>
                </View>
              </View>

              <Text style={styles.heroScannerTitle}>Scan Visitor QR Code</Text>
              <Text style={styles.heroScannerDesc}>
                Point camera at the guest's WhatsApp pass to instantly verify and grant entry
              </Text>

              <View style={styles.heroScannerCTA}>
                <Ionicons name="camera-reverse-outline" size={18} color="#ffffff" />
                <Text style={styles.heroScannerCTAText}>Launch Scanner</Text>
                <Ionicons name="arrow-forward" size={16} color="#ffffff" style={{ marginLeft: "auto" }} />
              </View>
            </TouchableOpacity>

            <View style={styles.orDividerRow}>
              <View style={styles.orDividerLine} />
              <Text style={styles.orDividerText}>{t("orEnterPasscode") || "OR ENTER 6-DIGIT PASSCODE"}</Text>
              <View style={styles.orDividerLine} />
            </View>

            <View style={styles.manualPinBox}>
              <Text style={styles.manualPinLabel}>{t("enterVisitorPin") || "Enter Visitor PIN"}</Text>
              <View style={{ width: "100%", position: "relative", justifyContent: "center" }}>
                <TextInput
                  testID="guard-passcode-pin-input"
                  style={[styles.passcodeInput, { paddingRight: 44 }]}
                  placeholder="• • • • • •"
                  placeholderTextColor="#475569"
                  keyboardType="numeric"
                  maxLength={6}
                  secureTextEntry={!showPasscodeText}
                  value={passcodeInput}
                  onChangeText={setPasscodeInput}
                />
                <TouchableOpacity
                  testID="guard-passcode-toggle-visibility-btn"
                  onPress={() => setShowPasscodeText((prev) => !prev)}
                  style={{ position: "absolute", right: 12, padding: 6 }}
                  accessibilityLabel={showPasscodeText ? "Hide passcode" : "Show passcode"}
                >
                  <Ionicons name={showPasscodeText ? "eye-off-outline" : "eye-outline"} size={20} color="#64748b" />
                </TouchableOpacity>
              </View>

              <TouchableOpacity
                testID="guard-passcode-verify-btn"
                style={styles.verifyButton}
                onPress={() => handlePasscodeVerify()}
                disabled={loading}
                activeOpacity={0.8}
              >
                {loading ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <>
                    <Ionicons name="checkmark-done-circle" size={20} color="#ffffff" style={{ marginRight: 6 }} />
                    <Text style={styles.verifyButtonText}>{t("verifyAndGrantEntry") || "Verify & Grant Entry"}</Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* TAB 3: Inside Campus */}
        {activeTab === "active" && (
          <View style={styles.insideContainer}>
            <View style={styles.insideHeaderRow}>
              <Text style={styles.insideHeading}>{t("insideHeading")}</Text>
              <TouchableOpacity testID="guard-active-refresh-btn" accessibilityLabel="Refresh active visitors" onPress={() => { fetchActiveVisitors(); fetchDailyStaff(); }}>
                <Ionicons name="refresh" size={18} color="#818cf8" />
              </TouchableOpacity>
            </View>

            {activeVisitors.length === 0 && Object.keys(liveStaffMap).length === 0 ? (
              <Text style={styles.emptyText}>{t("noInside")}</Text>
            ) : (
              <>
                {activeVisitors.map((item) => (
                <View testID={`guard-active-visitor-card-${item.visit_log_id}`} key={item.visit_log_id} style={styles.visitorCard}>
                  {item.visitor_photo_url ? (
                    <Image source={{ uri: resolveMediaUrl(item.visitor_photo_url) }} style={styles.visitorAvatar} />
                  ) : (
                    <View style={styles.visitorAvatarPlaceholder}>
                      <Ionicons name="person" size={20} color="#94a3b8" />
                    </View>
                  )}
                  <View style={{ flex: 1, marginLeft: 12 }}>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                      <Text style={styles.visitorName}>{item.visitor_full_name}</Text>
                      <View style={[
                        styles.entryTypeBadge,
                        item.approval_status === "AUTO_PREAPPROVED" ? styles.entryTypePasscode : styles.entryTypeWalkin
                      ]}>
                        <Ionicons
                          name={item.approval_status === "AUTO_PREAPPROVED" ? "keypad" : "walk"}
                          size={10}
                          color={item.approval_status === "AUTO_PREAPPROVED" ? "#38bdf8" : "#a78bfa"}
                        />
                        <Text style={[
                          styles.entryTypeBadgeText,
                          item.approval_status === "AUTO_PREAPPROVED" ? { color: "#38bdf8" } : { color: "#a78bfa" }
                        ]}>
                          {item.approval_status === "AUTO_PREAPPROVED" ? "PASSCODE" : "WALK-IN"}
                        </Text>
                      </View>
                    </View>
                    <Text style={styles.visitorFlat}>
                      {item.wing_name}-{item.flat_number} {item.resident_name ? `(${item.resident_name})` : ""}
                    </Text>
                    <Text style={styles.visitorDetails}>
                      {item.visitor_category} {item.vehicle_registration_number ? `• ${item.vehicle_registration_number}` : ""}
                    </Text>
                  </View>
                  <TouchableOpacity testID={`guard-active-visitor-checkout-btn-${item.visit_log_id}`} style={styles.checkoutButton} onPress={() => handleCheckout(item.visit_log_id)}>
                    <Text style={styles.checkoutButtonText}>{t("checkOut")}</Text>
                  </TouchableOpacity>
                </View>
                ))}

                {Object.values(liveStaffMap).map((staffEntry) => (
                  <View testID={`guard-active-staff-card-${staffEntry.staff_id}`} key={`staff-${staffEntry.staff_id}`} style={styles.visitorCard}>
                    <View style={styles.visitorAvatarPlaceholder}>
                      <Ionicons name="id-card" size={20} color="#34d399" />
                    </View>
                    <View style={{ flex: 1, marginLeft: 12 }}>
                      <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                        <Text style={styles.visitorName}>{staffEntry.staff_name}</Text>
                        <View style={[styles.entryTypeBadge, { backgroundColor: "#064e3b" }]}>
                          <Text style={[styles.entryTypeBadgeText, { color: "#34d399" }]}>
                            {t("dailyStaffBadge")}
                          </Text>
                        </View>
                      </View>
                      <Text style={styles.visitorFlat}>
                        {staffEntry.remarks || staffEntry.flats_visited || staffEntry.entry_gate || "Inside Campus"}
                      </Text>
                      <Text style={styles.visitorDetails}>
                        {staffEntry.role_category || "Helper"} {staffEntry.phone_number ? `• ${staffEntry.phone_number}` : ""}
                      </Text>
                    </View>
                    <TouchableOpacity
                      testID={`guard-active-staff-checkout-btn-${staffEntry.staff_id}`}
                      style={styles.checkoutButton}
                      onPress={() => performStaffGateAction(staffEntry, true, null)}
                    >
                      <Text style={styles.checkoutButtonText}>{t("checkOut")}</Text>
                    </TouchableOpacity>
                  </View>
                ))}
              </>
            )}
          </View>
        )}

        {/* TAB 4: Daily Staff & Helpers */}
        {activeTab === "staff" && (
          <View style={styles.card}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
              <Text style={styles.cardTitle}>{t("dailyStaffTitle")}</Text>
              <TouchableOpacity testID="guard-staff-refresh-btn" accessibilityLabel="Refresh daily staff" onPress={fetchDailyStaff}>
                <Ionicons name="refresh" size={20} color="#4f46e5" />
              </TouchableOpacity>
            </View>

            {/* 4-Digit Staff Code Entry + Barcode/QR Scan */}
            <View style={{ flexDirection: "row", gap: 8, marginBottom: 12, alignItems: "center" }}>
              <TextInput
                testID="guard-staff-code-input"
                style={[styles.textInput, { flex: 1, marginBottom: 0, textAlign: "center", fontWeight: "800", letterSpacing: 4 }]}
                placeholder="4-Digit Staff Code"
                placeholderTextColor="#94a3b8"
                keyboardType="number-pad"
                maxLength={4}
                value={staffCodeInput}
                onChangeText={setStaffCodeInput}
              />
              <TouchableOpacity
                testID="guard-staff-verify-code-btn"
                onPress={() => handleStaffCodeVerify(staffCodeInput)}
                disabled={staffLoading}
                style={{
                  backgroundColor: "#2563EB",
                  paddingHorizontal: 14,
                  height: 44,
                  borderRadius: 12,
                  justifyContent: "center",
                  alignItems: "center",
                }}
              >
                <Text style={{ color: "#FFFFFF", fontSize: 12, fontWeight: "800" }}>Verify</Text>
              </TouchableOpacity>
              <TouchableOpacity
                testID="guard-staff-scan-qr-btn"
                accessibilityLabel="Scan staff QR code"
                onPress={handleOpenScanner}
                style={{
                  backgroundColor: "#EEF2FF",
                  borderWidth: 1,
                  borderColor: "#C7D2FE",
                  paddingHorizontal: 12,
                  height: 44,
                  borderRadius: 12,
                  justifyContent: "center",
                  alignItems: "center",
                }}
              >
                <Ionicons name="qr-code-outline" size={20} color="#2563EB" />
              </TouchableOpacity>
            </View>

            <TextInput
              testID="guard-staff-search-input"
              style={[styles.textInput, { marginBottom: 12 }]}
              placeholder={t("searchStaffPlaceholder")}
              placeholderTextColor="#94a3b8"
              value={staffSearch}
              onChangeText={setStaffSearch}
            />
            {staffLoading && dailyStaff.length === 0 ? (
              <ActivityIndicator size="small" color="#4f46e5" style={{ marginVertical: 20 }} />
            ) : (
              dailyStaff
                .filter((s) => {
                  const q = staffSearch.trim().toLowerCase();
                  if (!q) return true;
                  return (
                    (s.full_name || s.name || "").toLowerCase().includes(q) ||
                    (s.role_category || s.category || s.role || "").toLowerCase().includes(q) ||
                    (s.phone_number || s.phone || "").includes(q) ||
                    String(s.pass_code || "").includes(q)
                  );
                })
                .map((staff) => {
                  const sid = staff.staff_id || staff.id;
                  const liveEntry = liveStaffMap[sid];
                  const isInside = Boolean(liveEntry);
                  const visitingInfo = liveEntry?.remarks || liveEntry?.flats_visited;
                  return (
                    <View testID={`guard-staff-card-${sid}`} key={String(sid)} style={styles.visitorCard}>
                      <View style={{ flex: 1 }}>
                        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                          <Text style={styles.visitorName}>{staff.full_name || staff.name}</Text>
                          <View style={{
                            paddingHorizontal: 6,
                            paddingVertical: 2,
                            borderRadius: 6,
                            backgroundColor: isInside ? "#dcfce7" : "#f1f5f9",
                          }}>
                            <Text style={{ fontSize: 10, fontWeight: "700", color: isInside ? "#166534" : "#64748b" }}>
                              {isInside ? t("insideBadge") : t("outsideBadge")}
                            </Text>
                          </View>
                        </View>
                        <Text style={styles.visitorDetails}>
                          {staff.role_category || staff.category || staff.role || "Helper"} {staff.phone_number || staff.phone ? `• ${staff.phone_number || staff.phone}` : ""}
                        </Text>
                        {isInside && visitingInfo ? (
                          <Text style={{ fontSize: 12, color: "#34d399", marginTop: 3, fontWeight: "600" }}>
                            {visitingInfo}
                          </Text>
                        ) : null}
                      </View>
                      <TouchableOpacity
                        testID={`guard-staff-action-btn-${sid}`}
                        style={[
                          styles.checkoutButton,
                          { backgroundColor: isInside ? "#ef4444" : "#10b981" },
                        ]}
                        onPress={() => handleStaffGateAction(staff, isInside)}
                        disabled={staffLoading}
                      >
                        <Text style={styles.checkoutButtonText}>
                          {isInside ? t("checkOut") : t("checkIn")}
                        </Text>
                      </TouchableOpacity>
                    </View>
                  );
                })
            )}
            {!staffLoading && dailyStaff.length === 0 && (
              <Text style={{ color: "#64748b", textAlign: "center", paddingVertical: 20 }}>
                No registered daily staff found.
              </Text>
            )}
          </View>
        )}
      </ScrollView>

      {/* Flat & Resident Picker Modal */}
      <Modal visible={isFlatModalOpen} animationType="slide">
        <SafeAreaView style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>
              {pendingCheckinStaff
                ? `${t("selectFlatForStaff")} ${pendingCheckinStaff.full_name || pendingCheckinStaff.name}`
                : t("selectFlatModalTitle")}
            </Text>
            <TouchableOpacity testID="guard-flat-modal-close-btn" accessibilityLabel="Close flat picker" onPress={() => { setPendingCheckinStaff(null); setIsFlatModalOpen(false); }}>
              <Ionicons name="close-circle" size={26} color="#94a3b8" />
            </TouchableOpacity>
          </View>

          <View style={styles.searchBoxWrapper}>
            <Ionicons name="search" size={18} color="#94a3b8" style={{ marginRight: 8 }} />
            <TextInput
              testID="guard-flat-modal-search-input"
              style={styles.searchTextInput}
              placeholder={t("searchFlatPlaceholder")}
              placeholderTextColor="#94a3b8"
              value={searchQuery}
              onChangeText={setSearchQuery}
            />
          </View>

          <FlatList
            data={filteredFlats}
            keyExtractor={(item) => String(item.flat_id)}
            renderItem={({ item }) => (
              <TouchableOpacity
                testID={`guard-flat-modal-row-${item.flat_id}`}
                style={styles.flatRow}
                onPress={() => {
                  if (pendingCheckinStaff) {
                    const staffToCheckIn = pendingCheckinStaff;
                    setPendingCheckinStaff(null);
                    setIsFlatModalOpen(false);
                    performStaffGateAction(staffToCheckIn, false, item);
                    return;
                  }
                  // If changing flat, clear previously filled visitor details to avoid wrong flat association
                  if (selectedFlat?.flat_id !== item.flat_id) {
                    setVisitorName("");
                    setVisitorPhone("");
                    setVehicleReg("");
                    setCompanyBrand("");
                    setPhotoBase64(null);
                  }
                  setSelectedFlat(item);
                  setIsFlatModalOpen(false);
                  fetchPastVisitorsForFlat(item.flat_id);
                }}
              >
                <View style={styles.flatBadgeBox}>
                  <Text style={styles.flatBadgeText}>{item.wing_name}-{item.flat_number}</Text>
                </View>
                <View style={{ flex: 1, marginLeft: 12 }}>
                  <Text style={styles.flatResidentText}>{item.resident_name || "Vacant Flat"}</Text>
                  {item.resident_phone ? (
                    <Text style={styles.flatPhoneText}>📞 {item.resident_phone}</Text>
                  ) : null}
                </View>
                <Ionicons name="chevron-forward" size={18} color="#cbd5e1" />
              </TouchableOpacity>
            )}
          />
        </SafeAreaView>
      </Modal>

      {/* Full-Screen Camera QR Scanner Modal */}
      <Modal visible={isScannerModalOpen} animationType="slide" onRequestClose={() => setIsScannerModalOpen(false)}>
        <SafeAreaView style={styles.scannerModalContainer}>
          <View style={styles.scannerHeader}>
            <TouchableOpacity
              testID="guard-scanner-modal-close-btn"
              accessibilityLabel="Close scanner"
              onPress={() => setIsScannerModalOpen(false)}
              style={styles.scannerCloseButton}
            >
              <Ionicons name="close" size={24} color="#ffffff" />
            </TouchableOpacity>
            <Text style={styles.scannerHeaderTitle}>Scan Visitor WhatsApp QR</Text>
            <View style={{ width: 40 }} />
          </View>

          <View style={styles.scannerCameraWrapper}>
            <CameraView
              style={StyleSheet.absoluteFillObject}
              facing="back"
              barcodeScannerSettings={{
                barcodeTypes: ["qr", "code128", "ean13"],
              }}
              onBarcodeScanned={isScannedLocked ? undefined : handleBarCodeScanned}
            />

            {/* Visual Guide Box */}
            <View style={styles.scannerOverlay}>
              <View style={styles.scannerTargetBox}>
                <View style={[styles.cornerBorder, styles.cornerTL]} />
                <View style={[styles.cornerBorder, styles.cornerTR]} />
                <View style={[styles.cornerBorder, styles.cornerBL]} />
                <View style={[styles.cornerBorder, styles.cornerBR]} />
              </View>
              <Text style={styles.scannerPromptText}>
                Align the guest's WhatsApp QR pass within the frame
              </Text>
            </View>
          </View>
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: COLORS.surfaceBase },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: COLORS.surfaceCanvas,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderSubtle,
  },
  topBarTitleRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  guardBadge: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: COLORS.primaryTint,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    alignItems: "center",
    justifyContent: "center",
  },
  topBarHeading: { color: COLORS.inkPrimary, fontSize: 16, fontWeight: "700" },
  topBarStatus: { color: COLORS.primary, fontSize: 10, fontWeight: "700", letterSpacing: 0.5 },
  logoutButton: { padding: 6 },
  geofenceStrip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderBottomWidth: 1,
  },
  geofenceStripInside: {
    backgroundColor: "#ecfdf5",
    borderBottomColor: "#a7f3d0",
  },
  geofenceStripOutside: {
    backgroundColor: "#dc2626",
    borderBottomColor: "#b91c1c",
  },
  geofenceStripWarning: {
    backgroundColor: "#fef3c7",
    borderBottomColor: "#fde68a",
  },
  geofenceStripChecking: {
    backgroundColor: COLORS.surfaceMuted,
    borderBottomColor: COLORS.borderSubtle,
  },
  geofenceStripText: { fontSize: 12, fontWeight: "700", flex: 1 },
  geofenceStripTextInside: { color: "#065f46" },
  geofenceStripTextOutside: { color: "#ffffff" },
  geofenceStripTextWarning: { color: "#92400e" },
  geofenceStripTextChecking: { color: COLORS.inkSecondary },
  geofenceRetryBtn: {
    backgroundColor: "#92400e",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
  },
  geofenceRetryBtnText: { color: "#ffffff", fontSize: 11, fontWeight: "700" },
  tabsRow: {
    flexDirection: "row",
    padding: 8,
    gap: 8,
    backgroundColor: COLORS.surfaceCanvas,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderSubtle,
  },
  tabButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 10,
    borderRadius: 12,
  },
  tabButtonActive: { backgroundColor: COLORS.primary },
  tabButtonText: { color: COLORS.inkMuted, fontSize: 12, fontWeight: "700" },
  tabButtonTextActive: { color: "#ffffff" },
  statusBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    padding: 12,
  },
  statusBannerError: { backgroundColor: "#dc2626" },
  statusBannerSuccess: { backgroundColor: "#059669" },
  statusBannerInfo: { backgroundColor: "#2563eb" },
  statusBannerText: { color: "#ffffff", fontSize: 12, fontWeight: "600", flex: 1 },
  scrollBody: { padding: 16 },
  pendingCard: {
    backgroundColor: COLORS.warningBg,
    borderWidth: 1,
    borderColor: COLORS.warningBorder,
    borderRadius: 16,
    padding: 14,
    marginBottom: 16,
  },
  pendingHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  pendingTag: { color: COLORS.warning, fontSize: 11, fontWeight: "800", textTransform: "uppercase" },
  pendingVisitorName: { color: COLORS.inkPrimary, fontSize: 15, fontWeight: "700", marginTop: 4 },
  pendingCallingFlat: { color: COLORS.inkSecondary, fontSize: 12, marginTop: 2 },
  formContainer: {},
  sectionLabel: { color: COLORS.inkSecondary, fontSize: 11, fontWeight: "700", textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 6, marginTop: 10 },
  photoPreviewCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.surfaceCanvas,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    padding: 12,
    borderRadius: 16,
    ...SHADOWS.card,
  },
  photoPreviewImage: { width: 80, height: 80, borderRadius: 12 },
  photoInfoCol: { flex: 1, marginLeft: 14 },
  photoSuccessTag: { color: COLORS.success, fontSize: 12, fontWeight: "700", marginBottom: 6 },
  retakeButton: { flexDirection: "row", alignItems: "center", gap: 4 },
  retakeText: { color: COLORS.primary, fontSize: 12, fontWeight: "600" },
  deletePhotoButton: { padding: 8 },
  photoActionRow: { flexDirection: "row", gap: 10 },
  photoButtonPrimary: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: COLORS.primaryTint,
    borderWidth: 1,
    borderColor: COLORS.borderFocus,
    paddingVertical: 12,
    borderRadius: 12,
  },
  photoButtonPrimaryText: { color: COLORS.primary, fontSize: 12, fontWeight: "700" },
  photoButtonSecondary: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: COLORS.surfaceCanvas,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    paddingVertical: 12,
    borderRadius: 12,
  },
  photoButtonSecondaryText: { color: COLORS.inkSecondary, fontSize: 12, fontWeight: "600" },
  flatSelectorButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: COLORS.surfaceCanvas,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    borderRadius: 12,
    padding: 12,
  },
  flatSelectorButtonSelected: { borderColor: COLORS.primary },
  selectedFlatInfo: { flexDirection: "row", alignItems: "center", flex: 1, gap: 10 },
  selectedWingBadge: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  selectedWingText: { color: "#ffffff", fontWeight: "800", fontSize: 12 },
  selectedResidentName: { color: COLORS.inkPrimary, fontWeight: "700", fontSize: 13 },
  selectedResidentPhone: { color: COLORS.inkMuted, fontSize: 11, marginTop: 2 },
  flatSelectorPlaceholder: { flexDirection: "row", alignItems: "center", gap: 8 },
  flatSelectorPlaceholderText: { color: COLORS.inkPlaceholder, fontSize: 13 },
  textInput: {
    backgroundColor: COLORS.surfaceCanvas,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    borderRadius: 12,
    height: 48,
    paddingHorizontal: 14,
    color: COLORS.inkPrimary,
    fontSize: 14,
  },
  twoColRow: { flexDirection: "row" },
  categoryPickerRow: { flexDirection: "row", flexWrap: "wrap", gap: 4 },
  catChip: {
    paddingHorizontal: 8,
    paddingVertical: 6,
    backgroundColor: COLORS.surfaceCanvas,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
  },
  catChipActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  catChipText: { color: COLORS.inkMuted, fontSize: 10, fontWeight: "700" },
  catChipTextActive: { color: "#ffffff" },
  submitButton: {
    backgroundColor: "#059669",
    height: 52,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 20,
    shadowColor: "#059669",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  submitButtonText: { color: "#ffffff", fontSize: 15, fontWeight: "700" },
  passcodeContainer: { alignItems: "center", paddingVertical: 20 },
  passcodeHeading: { color: COLORS.inkPrimary, fontSize: 18, fontWeight: "700" },
  passcodeSub: { color: COLORS.inkMuted, fontSize: 12, marginTop: 4, textAlign: "center" },
  passcodeInput: {
    backgroundColor: COLORS.surfaceCanvas,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    width: "100%",
    height: 64,
    borderRadius: 16,
    color: COLORS.primary,
    fontSize: 28,
    fontWeight: "900",
    textAlign: "center",
    letterSpacing: 10,
    marginVertical: 20,
  },
  verifyButton: {
    backgroundColor: COLORS.primary,
    width: "100%",
    height: 50,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  verifyButtonText: { color: "#ffffff", fontSize: 15, fontWeight: "700" },
  insideContainer: {},
  insideHeaderRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 12 },
  insideHeading: { color: COLORS.inkSecondary, fontSize: 13, fontWeight: "700" },
  emptyText: { color: COLORS.inkMuted, textAlign: "center", marginTop: 30, fontSize: 13 },
  visitorCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.surfaceCanvas,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    borderRadius: 14,
    padding: 12,
    marginBottom: 10,
    ...SHADOWS.card,
  },
  visitorAvatar: { width: 44, height: 44, borderRadius: 10 },
  visitorAvatarPlaceholder: {
    width: 44,
    height: 44,
    borderRadius: 10,
    backgroundColor: COLORS.surfaceMuted,
    alignItems: "center",
    justifyContent: "center",
  },
  visitorName: { color: COLORS.inkPrimary, fontWeight: "700", fontSize: 14 },
  visitorFlat: { color: COLORS.primary, fontSize: 12, fontWeight: "600", marginTop: 2 },
  visitorDetails: { color: COLORS.inkMuted, fontSize: 10, marginTop: 2 },
  entryTypeBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
  },
  entryTypePasscode: {
    backgroundColor: "rgba(56, 189, 248, 0.15)",
    borderColor: "rgba(56, 189, 248, 0.3)",
  },
  entryTypeWalkin: {
    backgroundColor: "rgba(167, 139, 250, 0.15)",
    borderColor: "rgba(167, 139, 250, 0.3)",
  },
  entryTypeBadgeText: {
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 0.5,
  },
  checkoutButton: {
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  checkoutButtonText: { color: COLORS.inkPrimary, fontSize: 11, fontWeight: "700" },
  modalContainer: { flex: 1, backgroundColor: COLORS.surfaceBase },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 16,
    backgroundColor: COLORS.surfaceCanvas,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderSubtle,
  },
  modalTitle: { color: COLORS.inkPrimary, fontSize: 16, fontWeight: "700" },
  searchBoxWrapper: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.surfaceCanvas,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    margin: 16,
    paddingHorizontal: 12,
    borderRadius: 12,
    height: 44,
  },
  searchTextInput: { flex: 1, color: COLORS.inkPrimary, fontSize: 14 },
  flatRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: COLORS.surfaceCanvas,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderSubtle,
  },
  flatBadgeBox: {
    backgroundColor: COLORS.primaryTint,
    borderWidth: 1,
    borderColor: COLORS.borderFocus,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  flatBadgeText: { color: COLORS.primary, fontWeight: "800", fontSize: 12 },
  flatResidentText: { color: COLORS.inkPrimary, fontWeight: "700", fontSize: 14 },
  flatPhoneText: { color: COLORS.success, fontSize: 11, marginTop: 2 },
  pastVisitorsSection: {
    marginTop: 8,
    marginBottom: 6,
  },
  pastVisitorsHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginBottom: 6,
  },
  pastVisitorsTitle: {
    color: "#f59e0b",
    fontSize: 11,
    fontWeight: "700",
  },
  pastChipsRow: {
    flexDirection: "row",
    gap: 8,
    paddingVertical: 2,
  },
  pastVisitorChip: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.surfaceCanvas,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  pastChipThumb: {
    width: 28,
    height: 28,
    borderRadius: 8,
  },
  pastChipPlaceholder: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: COLORS.primaryTint,
    alignItems: "center",
    justifyContent: "center",
  },
  pastChipName: {
    color: COLORS.inkPrimary,
    fontSize: 12,
    fontWeight: "700",
  },
  pastChipCat: {
    color: COLORS.inkMuted,
    fontSize: 9,
    fontWeight: "600",
  },
  // Modern Passcode & Scanner Styles
  heroScannerCard: {
    width: "100%",
    backgroundColor: COLORS.surfaceCanvas,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    borderRadius: 16,
    padding: 18,
    ...SHADOWS.card,
    marginBottom: 6,
  },
  heroScannerTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  heroScannerIconBubble: {
    width: 52,
    height: 52,
    borderRadius: 14,
    backgroundColor: COLORS.primaryTint,
    borderWidth: 1,
    borderColor: COLORS.borderFocus,
    alignItems: "center",
    justifyContent: "center",
  },
  heroScannerBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.successBg,
    borderWidth: 1,
    borderColor: COLORS.successBorder,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    gap: 6,
  },
  livePulseDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: COLORS.success,
  },
  heroScannerBadgeText: {
    color: COLORS.success,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.6,
  },
  heroScannerTitle: {
    color: COLORS.inkPrimary,
    fontSize: 18,
    fontWeight: "800",
    marginBottom: 4,
  },
  heroScannerDesc: {
    color: COLORS.inkMuted,
    fontSize: 12,
    lineHeight: 18,
    marginBottom: 16,
  },
  heroScannerCTA: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.primary,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 12,
    gap: 8,
  },
  heroScannerCTAText: {
    color: "#ffffff",
    fontSize: 14,
    fontWeight: "700",
  },
  orDividerRow: {
    flexDirection: "row",
    alignItems: "center",
    marginVertical: 18,
    gap: 10,
    width: "100%",
  },
  orDividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: COLORS.borderSubtle,
  },
  orDividerText: {
    color: COLORS.inkMuted,
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.8,
  },
  manualPinBox: {
    width: "100%",
    backgroundColor: COLORS.surfaceCanvas,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    padding: 16,
    ...SHADOWS.card,
  },
  manualPinLabel: {
    color: COLORS.inkSecondary,
    fontSize: 12,
    fontWeight: "600",
    marginBottom: 8,
    textAlign: "center",
  },
  scannerModalContainer: {
    flex: 1,
    backgroundColor: "#000000",
  },
  scannerHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: "#0f172a",
    zIndex: 10,
  },
  scannerCloseButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(255,255,255,0.1)",
    alignItems: "center",
    justifyContent: "center",
  },
  scannerHeaderTitle: {
    color: "#ffffff",
    fontSize: 16,
    fontWeight: "700",
  },
  scannerCameraWrapper: {
    flex: 1,
    position: "relative",
    justifyContent: "center",
    alignItems: "center",
  },
  scannerOverlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(0, 0, 0, 0.4)",
  },
  scannerTargetBox: {
    width: 250,
    height: 250,
    borderRadius: 20,
    position: "relative",
  },
  cornerBorder: {
    position: "absolute",
    width: 32,
    height: 32,
    borderColor: "#4f46e5",
  },
  cornerTL: {
    top: 0,
    left: 0,
    borderTopWidth: 4,
    borderLeftWidth: 4,
    borderTopLeftRadius: 16,
  },
  cornerTR: {
    top: 0,
    right: 0,
    borderTopWidth: 4,
    borderRightWidth: 4,
    borderTopRightRadius: 16,
  },
  cornerBL: {
    bottom: 0,
    left: 0,
    borderBottomWidth: 4,
    borderLeftWidth: 4,
    borderBottomLeftRadius: 16,
  },
  cornerBR: {
    bottom: 0,
    right: 0,
    borderBottomWidth: 4,
    borderRightWidth: 4,
    borderBottomRightRadius: 16,
  },
  scannerPromptText: {
    marginTop: 24,
    color: "#ffffff",
    fontSize: 14,
    fontWeight: "600",
    textAlign: "center",
    backgroundColor: "rgba(15, 23, 42, 0.75)",
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
  },
  card: {
    backgroundColor: COLORS.surfaceCanvas,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    borderRadius: 16,
    padding: 16,
    ...SHADOWS.card,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: COLORS.inkPrimary,
  },
});
