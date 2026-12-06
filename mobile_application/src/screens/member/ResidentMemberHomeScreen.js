import React, { useState, useEffect, useRef } from "react";
import {
  StyleSheet,
  Text,
  View,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Image,
  ActivityIndicator,
  Platform,
  Share,
  Alert,
  AppState,
  BackHandler,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import * as Sharing from "expo-sharing";
import * as Notifications from "expo-notifications";
import { File, Paths } from "expo-file-system";
import { captureRef } from "react-native-view-shot";
import { mobileApiRequest } from "../../services/apiClient";
import { COLORS } from "../../theme/enterpriseTheme";

export default function ResidentMemberHomeScreen({ onLogout, currentUser }) {
  const [activeTab, setActiveTab] = useState("home"); // home | preapprove | history | bills | helpdesk | staff | committee
  const [pendingVisitors, setPendingVisitors] = useState([]);
  const [history, setHistory] = useState({ visits: [], pre_approvals: [] });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const hardwareBackSubscription = BackHandler.addEventListener(
      "hardwareBackPress",
      () => {
        if (activeTab !== "home") {
          setActiveTab("home");
          return true;
        }
        return false;
      }
    );
    return () => hardwareBackSubscription.remove();
  }, [activeTab]);

  // Committee & RBAC Access Profile state
  const [accessProfile, setAccessProfile] = useState({
    is_committee_member: Boolean(currentUser?.is_committee_member),
    is_admin_role: Boolean(currentUser?.is_admin_role),
    portfolio_title: currentUser?.portfolio_title || null,
    role_name: currentUser?.role_name || null,
    mobile_permissions: currentUser?.mobile_permissions || [],
  });
  const [committeeOverview, setCommitteeOverview] = useState(null);
  const [committeeVisitors, setCommitteeVisitors] = useState([]);
  const [committeeNotices, setCommitteeNotices] = useState([]);
  const [committeeLoading, setCommitteeLoading] = useState(false);
  const [newNoticeTitle, setNewNoticeTitle] = useState("");
  const [newNoticeBody, setNewNoticeBody] = useState("");
  const [publishingNotice, setPublishingNotice] = useState(false);

  // Quick-wins state
  const [billsData, setBillsData] = useState([]);
  const [noticeCircular, setNoticeCircular] = useState(null);
  const [tickets, setTickets] = useState([]);
  const [categories, setCategories] = useState([]);
  const [ticketTitle, setTicketTitle] = useState("");
  const [ticketDesc, setTicketDesc] = useState("");
  const [selectedCategoryId, setSelectedCategoryId] = useState(null);
  const [submittingTicket, setSubmittingTicket] = useState(false);
  const [dailyStaff, setDailyStaff] = useState([]);
  const [liveStaffMap, setLiveStaffMap] = useState({});
  const [staffAttendanceLogs, setStaffAttendanceLogs] = useState([]);
  const [staffName, setStaffName] = useState("");
  const [staffPhone, setStaffPhone] = useState("");
  const [staffCategory, setStaffCategory] = useState("Maid");
  const [addingStaff, setAddingStaff] = useState(false);
  const [quickTabLoading, setQuickTabLoading] = useState(false);

  // Pre-approval state
  const [guestName, setGuestName] = useState("");
  const [category, setCategory] = useState("GUEST");
  const [validHours, setValidHours] = useState(12);
  const [createdPass, setCreatedPass] = useState(null);
  const [qrImageLoaded, setQrImageLoaded] = useState(false);
  const [sharingPass, setSharingPass] = useState(false);
  const qrPassCardRef = useRef(null);

  useEffect(() => {
    fetchPendingVisitors();
    fetchHistory();
    fetchAccessProfile();
    fetchMemberStaff();
  }, []);

  const fetchBills = async () => {
    setQuickTabLoading(true);
    try {
      const flatId = currentUser?.flat_id || currentUser?.flatId || 0;
      const [noticeRes, ledgerRes] = await Promise.all([
        mobileApiRequest("/api/admin/billing/notice-circular"),
        mobileApiRequest(`/api/admin/billing/ledger/${flatId}`),
      ]);
      const noticePayload = noticeRes?.ok ? (noticeRes.data?.data ?? noticeRes.data) : null;
      setNoticeCircular(noticePayload);
      const ledgerPayload = ledgerRes?.ok ? (ledgerRes.data?.data ?? ledgerRes.data) : null;
      const invoices =
        ledgerPayload?.unpaid_invoices ||
        ledgerPayload?.invoices ||
        ledgerPayload?.ledger_entries ||
        (Array.isArray(ledgerPayload) ? ledgerPayload : []);
      setBillsData(Array.isArray(invoices) ? invoices : []);
    } catch (err) {
      // Ignore if not configured
    } finally {
      setQuickTabLoading(false);
    }
  };

  const fetchHelpdesk = async () => {
    setQuickTabLoading(true);
    try {
      const [catRes, ticketRes] = await Promise.all([
        mobileApiRequest("/api/admin/helpdesk/categories"),
        mobileApiRequest("/api/admin/helpdesk/tickets"),
      ]);
      const rawCats = catRes?.ok ? (catRes.data?.data ?? catRes.data?.categories ?? catRes.data) : [];
      const cats = Array.isArray(rawCats) ? rawCats : [];
      const rawTickets = ticketRes?.ok ? (ticketRes.data?.data ?? ticketRes.data?.tickets ?? ticketRes.data) : [];
      const tks = Array.isArray(rawTickets) ? rawTickets : [];
      setCategories(cats);
      if (cats.length > 0 && !selectedCategoryId) {
        setSelectedCategoryId(cats[0].category_id || cats[0].id);
      }
      setTickets(tks);
    } catch (err) {
      Alert.alert("Helpdesk Error", err.message || "Failed to load helpdesk");
    } finally {
      setQuickTabLoading(false);
    }
  };

  const handleCreateTicket = async () => {
    if (!ticketTitle.trim()) {
      Alert.alert("Required", "Please enter a complaint/request title.");
      return;
    }
    if (!selectedCategoryId) {
      Alert.alert("Required", "No helpdesk category is available. Please ask your society admin to add a category.");
      return;
    }
    setSubmittingTicket(true);
    try {
      const res = await mobileApiRequest("/api/admin/helpdesk/tickets", {
        method: "POST",
        body: JSON.stringify({
          title: ticketTitle.trim(),
          description: ticketDesc.trim() || ticketTitle.trim(),
          category_id: selectedCategoryId,
          flat_id: currentUser?.flat_id || currentUser?.flatId,
          wing_name: currentUser?.wing_name || "Resident",
          flat_number: currentUser?.flat_number || String(currentUser?.flat_id || currentUser?.flatId || "N/A"),
          resident_name: currentUser?.full_name || "Resident",
          resident_phone: currentUser?.phone_number || "",
          priority: "MEDIUM",
        }),
      });
      if (!res?.ok) {
        Alert.alert(
          "Error",
          res?.data?.error_message || res?.data?.error || res?.data?.message || res?.error || "Failed to create ticket"
        );
        return;
      }
      setTicketTitle("");
      setTicketDesc("");
      Alert.alert("Submitted", "Your helpdesk ticket has been created.");
      await fetchHelpdesk();
    } catch (err) {
      Alert.alert("Error", err.message || "Failed to create ticket");
    } finally {
      setSubmittingTicket(false);
    }
  };

  const fetchMemberStaff = async () => {
    setQuickTabLoading(true);
    try {
      const rosterRes = await mobileApiRequest("/api/admin/staff");
      if (!rosterRes?.ok) {
        Alert.alert("Staff Load Error", rosterRes?.data?.error || rosterRes?.data?.message || rosterRes?.error || `HTTP ${rosterRes?.status}`);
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
      try {
        const logsRes = await mobileApiRequest("/api/admin/staff/reports/attendance-log");
        const rawLogs = logsRes?.ok ? (logsRes.data?.data ?? logsRes.data) : [];
        setStaffAttendanceLogs(Array.isArray(rawLogs) ? rawLogs : []);
      } catch (e) {
        setStaffAttendanceLogs([]);
      }
    } catch (err) {
      Alert.alert("Staff Load Error", err.message || "Failed to load daily staff");
    } finally {
      setQuickTabLoading(false);
    }
  };

  const handleAddDailyStaff = async () => {
    if (!staffName.trim() || !staffPhone.trim()) {
      Alert.alert("Required", "Please enter staff name and phone number.");
      return;
    }
    setAddingStaff(true);
    try {
      const res = await mobileApiRequest("/api/admin/staff", {
        method: "POST",
        body: JSON.stringify({
          full_name: staffName.trim(),
          phone_number: staffPhone.trim(),
          role_category: staffCategory,
          category: staffCategory,
        }),
      });
      if (!res?.ok) {
        Alert.alert("Error", res?.data?.error || res?.data?.message || res?.error || "Failed to add daily staff");
        return;
      }
      setStaffName("");
      setStaffPhone("");
      Alert.alert("Added", "Daily staff member registered.");
      await fetchMemberStaff();
    } catch (err) {
      Alert.alert("Error", err.message || "Failed to add daily staff");
    } finally {
      setAddingStaff(false);
    }
  };

  // Event-driven updates via FCM push notifications + foreground resume sync (replaces 2.5s polling)
  useEffect(() => {
    if (Platform.OS === "web") {
      return undefined;
    }

    const receivedSubscription = Notifications.addNotificationReceivedListener(
      (incomingNotification) => {
        const eventType =
          incomingNotification?.request?.content?.data?.event_type;
        if (!eventType || eventType === "WALKIN_APPROVAL_REQUEST") {
          fetchPendingVisitors();
          fetchHistory();
        }
      }
    );

    const responseSubscription =
      Notifications.addNotificationResponseReceivedListener(
        (notificationResponse) => {
          const eventType =
            notificationResponse?.notification?.request?.content?.data
              ?.event_type;
          if (!eventType || eventType === "WALKIN_APPROVAL_REQUEST") {
            setActiveTab("home");
            fetchPendingVisitors();
            fetchHistory();
          }
        }
      );

    const appStateSubscription = AppState.addEventListener(
      "change",
      (nextAppState) => {
        if (nextAppState === "active") {
          fetchPendingVisitors();
          fetchHistory();
        }
      }
    );

    return () => {
      receivedSubscription.remove();
      responseSubscription.remove();
      appStateSubscription.remove();
    };
  }, []);

  const fetchPendingVisitors = async () => {
    const res = await mobileApiRequest("/api/member/pending-visitors");
    if (res.ok && res.data?.data) {
      setPendingVisitors(res.data.data);
    }
    setLoading(false);
  };

  const fetchHistory = async () => {
    const res = await mobileApiRequest("/api/member/activity-history");
    if (res.ok && res.data?.data) {
      setHistory(res.data.data);
    }
  };

  const fetchAccessProfile = async () => {
    const profileResponse = await mobileApiRequest("/api/member/access-profile");
    if (profileResponse.ok && profileResponse.data?.data) {
      setAccessProfile(profileResponse.data.data);
    }
  };

  const hasCommitteeMobileAccess =
    Boolean(accessProfile.is_committee_member) &&
    (Boolean(accessProfile.is_admin_role) ||
      (accessProfile.mobile_permissions || []).length > 0);

  const canAccessMobileFeature = (permissionKey) => {
    if (!accessProfile.is_committee_member) return false;
    if (accessProfile.is_admin_role) return true;
    return (accessProfile.mobile_permissions || []).includes(permissionKey);
  };

  const loadCommitteeTabData = async () => {
    if (!hasCommitteeMobileAccess) return;
    setCommitteeLoading(true);
    const requestTasks = [];

    if (canAccessMobileFeature("society_overview")) {
      requestTasks.push(
        mobileApiRequest("/api/member/committee/overview").then((overviewRes) => {
          if (overviewRes.ok && overviewRes.data?.data) {
            setCommitteeOverview(overviewRes.data.data);
          }
        })
      );
    }
    if (canAccessMobileFeature("society_visitors")) {
      requestTasks.push(
        mobileApiRequest("/api/member/committee/visitors").then((visitorsRes) => {
          if (visitorsRes.ok && visitorsRes.data?.data) {
            setCommitteeVisitors(visitorsRes.data.data);
          }
        })
      );
    }
    if (canAccessMobileFeature("society_notices")) {
      requestTasks.push(
        mobileApiRequest("/api/member/committee/notices").then((noticesRes) => {
          if (noticesRes.ok && noticesRes.data?.data) {
            setCommitteeNotices(noticesRes.data.data);
          }
        })
      );
    }

    await Promise.all(requestTasks);
    setCommitteeLoading(false);
  };

  const handlePublishCommitteeNotice = async () => {
    if (!newNoticeTitle.trim() || !newNoticeBody.trim()) {
      Alert.alert("Input Required", "Please enter both notice title and content.");
      return;
    }
    setPublishingNotice(true);
    const publishResponse = await mobileApiRequest("/api/member/committee/notices", {
      method: "POST",
      body: JSON.stringify({
        notice_title: newNoticeTitle.trim(),
        notice_body_content: newNoticeBody.trim(),
      }),
    });
    setPublishingNotice(false);
    if (publishResponse.ok) {
      setNewNoticeTitle("");
      setNewNoticeBody("");
      Alert.alert("Notice Published", "Circular has been published to the society.");
      loadCommitteeTabData();
    } else {
      Alert.alert(
        "Failed",
        publishResponse.data?.message || "Could not publish notice."
      );
    }
  };

  const handleDecision = async (visitLogId, decision) => {
    const res = await mobileApiRequest("/api/member/decide-visitor", {
      method: "POST",
      body: JSON.stringify({ visit_log_id: visitLogId, decision }),
    });

    if (res.ok) {
      setPendingVisitors((prev) => prev.filter((v) => v.visit_log_id !== visitLogId));
      fetchHistory();
    }
  };

  const handleCreatePreApproval = async () => {
    if (!guestName.trim()) {
      Alert.alert("Input Required", "Please enter the expected visitor's name.");
      return;
    }

    const res = await mobileApiRequest("/api/member/pre-approve-guest", {
      method: "POST",
      body: JSON.stringify({
        expected_visitor_name: guestName.trim(),
        visitor_category: category,
        valid_hours: validHours,
      }),
    });

    if (res.ok && res.data?.data) {
      setQrImageLoaded(false);
      setCreatedPass(res.data.data);
      setGuestName("");
      fetchHistory();
    }
  };

  // Share QR Gate Pass as an actual PNG image (for WhatsApp & other apps)
  const handleShareOnWhatsApp = async () => {
    if (!createdPass || sharingPass) return;

    setSharingPass(true);
    const qrImageUrl = `https://api.qrserver.com/v1/create-qr-code/?size=400x400&format=png&data=${encodeURIComponent(
      createdPass.passcode
    )}`;

    try {
      let imageFileUri = null;

      // Capture the styled Gate Pass Card (includes QR code, guest name & passcode) as PNG
      if (qrImageLoaded && qrPassCardRef.current) {
        try {
          imageFileUri = await captureRef(qrPassCardRef, {
            format: "png",
            quality: 1.0,
            result: "tmpfile",
          });
        } catch (captureErr) {
          console.log("ViewShot capture fallback to direct QR PNG:", captureErr);
        }
      }

      // Fallback: download the QR PNG directly into app cache if view capture wasn't ready
      if (!imageFileUri) {
        const targetFile = new File(
          Paths.cache,
          `smartnivas_qr_${createdPass.passcode}.png`
        );
        const downloadedFile = await File.downloadFileAsync(qrImageUrl, targetFile, {
          idempotent: true,
        });
        imageFileUri = downloadedFile.uri;
      }

      if (imageFileUri && !imageFileUri.startsWith("file://")) {
        imageFileUri = `file://${imageFileUri}`;
      }

      const sharingAvailable = await Sharing.isAvailableAsync();
      if (sharingAvailable && imageFileUri) {
        await Sharing.shareAsync(imageFileUri, {
          mimeType: "image/png",
          UTI: "public.png",
          dialogTitle: "Share Visitor QR Pass on WhatsApp",
        });
      } else {
        Alert.alert(
          "Sharing Unavailable",
          "Native file sharing is not supported on this device."
        );
      }
    } catch (err) {
      console.log("Error sharing QR image:", err);
      Alert.alert(
        "Share Failed",
        "Could not prepare the QR pass image. Please check your internet connection and try again."
      );
    } finally {
      setSharingPass(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerBrandRow}>
          <View style={styles.headerLogoBadge}>
            <Image
              source={require("../../../assets/smartnivas_mark.png")}
              style={{ width: 22, height: 22 }}
              resizeMode="contain"
            />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.headerSub}>
              SMARTNIVAS · {accessProfile.is_committee_member
                ? `${(accessProfile.portfolio_title || "COMMITTEE").toUpperCase()} · ${(accessProfile.role_name || "MEMBER").toUpperCase()}`
                : "RESIDENT PORTAL"}
            </Text>
            <Text style={styles.headerName}>{currentUser?.full_name || "Resident Member"}</Text>
          </View>
        </View>
        <TouchableOpacity onPress={onLogout} style={styles.logoutBtn}>
          <Ionicons name="log-out-outline" size={22} color={COLORS.inkMuted} />
        </TouchableOpacity>
      </View>

      {/* PENDING GATE NOTIFICATION POPUP CARD WITH VISITOR PHOTO */}
      {pendingVisitors.length > 0 && (
        <View style={styles.alertBannerContainer}>
          <View style={styles.alertTitleRow}>
            <Ionicons name="notifications" size={18} color="#78350f" />
            <Text style={styles.alertTitleText}>
              VISITOR AT THE GATE ({pendingVisitors.length})
            </Text>
          </View>

          {pendingVisitors.map((v) => (
            <View key={v.visit_log_id} style={styles.visitorAlertCard}>
              <View style={styles.visitorInfoRow}>
                {v.visitor_photo_url ? (
                  <Image source={{ uri: v.visitor_photo_url }} style={styles.visitorFacePhoto} />
                ) : (
                  <View style={styles.visitorAvatarBlank}>
                    <Ionicons name="person" size={28} color="#818cf8" />
                  </View>
                )}

                <View style={{ flex: 1, marginLeft: 12 }}>
                  <View style={styles.categoryBadge}>
                    <Text style={styles.categoryBadgeText}>{v.visitor_category}</Text>
                  </View>
                  <Text style={styles.visitorAlertName}>{v.visitor_full_name}</Text>
                  {v.visitor_phone_number ? (
                    <Text style={styles.visitorAlertPhone}>📞 {v.visitor_phone_number}</Text>
                  ) : null}
                  {v.vehicle_registration_number ? (
                    <Text style={styles.visitorAlertVeh}>Veh: {v.vehicle_registration_number}</Text>
                  ) : null}
                </View>
              </View>

              {/* Action Buttons */}
              <View style={styles.actionButtonsRow}>
                <TouchableOpacity
                  style={styles.allowButton}
                  onPress={() => handleDecision(v.visit_log_id, "APPROVED")}
                >
                  <Ionicons name="checkmark" size={16} color="#ffffff" />
                  <Text style={styles.actionButtonText}>Allow</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.gateButton}
                  onPress={() => handleDecision(v.visit_log_id, "LEAVE_AT_GATE")}
                >
                  <Ionicons name="cube-outline" size={16} color="#ffffff" />
                  <Text style={styles.actionButtonText}>At Gate</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.denyButton}
                  onPress={() => handleDecision(v.visit_log_id, "DENIED")}
                >
                  <Ionicons name="close" size={16} color="#ffffff" />
                  <Text style={styles.actionButtonText}>Deny</Text>
                </TouchableOpacity>
              </View>
            </View>
          ))}
        </View>
      )}

      {/* Main Tabs Body */}
      <ScrollView contentContainerStyle={styles.bodyScroll}>
        {activeTab === "home" && (
          <View>
            {/* Quick Actions */}
            <View style={styles.quickActionsRow}>
              <TouchableOpacity
                style={styles.actionCard}
                onPress={() => setActiveTab("preapprove")}
              >
                <View style={[styles.actionIconBox, { backgroundColor: "#e0e7ff" }]}>
                  <Ionicons name="qr-code" size={22} color="#2563EB" />
                </View>
                <Text style={styles.actionCardTitle}>Pre-Approve</Text>
                <Text style={styles.actionCardSub}>Invite guest with QR/PIN</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.actionCard}
                onPress={() => setActiveTab("history")}
              >
                <View style={[styles.actionIconBox, { backgroundColor: "#d1fae5" }]}>
                  <Ionicons name="time" size={22} color="#059669" />
                </View>
                <Text style={styles.actionCardTitle}>Visitor Logs</Text>
                <Text style={styles.actionCardSub}>Past entries & exits</Text>
              </TouchableOpacity>
            </View>

            {/* LIVE RECENT VISITORS */}
            <View style={styles.recentVisitorsCard}>
              <View style={styles.cardHeaderRow}>
                <Text style={styles.cardHeading}>Recent Visitors at Flat</Text>
                <TouchableOpacity onPress={() => setActiveTab("history")}>
                  <Text style={styles.viewAllText}>View All</Text>
                </TouchableOpacity>
              </View>

              {Object.values(liveStaffMap).map((staffEntry) => (
                <View key={`live-staff-${staffEntry.staff_id}`} style={styles.historyRow}>
                  <View style={styles.historyLeft}>
                    <View style={[styles.historyThumbPlaceholder, { backgroundColor: "#dcfce7" }]}>
                      <Ionicons name="id-card" size={16} color="#15803d" />
                    </View>
                    <View style={{ marginLeft: 10, flex: 1 }}>
                      <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                        <Text style={styles.historyName}>{staffEntry.staff_name}</Text>
                        <View style={[styles.entryTypePill, { backgroundColor: "#dcfce7" }]}>
                          <Text style={[styles.entryTypePillText, { color: "#15803d" }]}>
                            Daily Staff
                          </Text>
                        </View>
                      </View>
                      <Text style={styles.historyTime}>
                        {staffEntry.role_category || "Helper"} {staffEntry.remarks ? `• ${staffEntry.remarks}` : ""}
                      </Text>
                    </View>
                  </View>
                  <View style={[styles.statusBadge, { backgroundColor: "#dcfce7" }]}>
                    <Text style={[styles.statusBadgeText, { color: "#15803d" }]}>INSIDE</Text>
                  </View>
                </View>
              ))}

              {history.visits && history.visits.length > 0 ? (
                history.visits.slice(0, 5).map((visit) => (
                  <View key={visit.visit_log_id} style={styles.historyRow}>
                    <View style={styles.historyLeft}>
                      {visit.visitor_photo_url ? (
                        <Image source={{ uri: visit.visitor_photo_url }} style={styles.historyThumb} />
                      ) : (
                        <View style={styles.historyThumbPlaceholder}>
                          <Ionicons name="person" size={16} color="#94a3b8" />
                        </View>
                      )}
                      <View style={{ marginLeft: 10, flex: 1 }}>
                        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                          <Text style={styles.historyName}>{visit.visitor_full_name}</Text>
                          <View style={[
                            styles.entryTypePill,
                            visit.approval_status === "AUTO_PREAPPROVED" ? styles.entryTypePasscodePill : styles.entryTypeWalkinPill
                          ]}>
                            <Ionicons
                              name={visit.approval_status === "AUTO_PREAPPROVED" ? "keypad" : "walk"}
                              size={10}
                              color={visit.approval_status === "AUTO_PREAPPROVED" ? "#0284c7" : "#6d28d9"}
                            />
                            <Text style={[
                              styles.entryTypePillText,
                              visit.approval_status === "AUTO_PREAPPROVED" ? { color: "#0284c7" } : { color: "#6d28d9" }
                            ]}>
                              {visit.approval_status === "AUTO_PREAPPROVED" ? "Passcode" : "Walk-in"}
                            </Text>
                          </View>
                        </View>
                        <Text style={styles.historyTime}>
                          {visit.visitor_category} • {new Date(visit.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </Text>
                      </View>
                    </View>
                    <View style={[
                      styles.statusPill,
                      visit.approval_status === "APPROVED" || visit.approval_status === "AUTO_PREAPPROVED"
                        ? styles.statusPillApproved : visit.approval_status === "DENIED" ? styles.statusPillDenied : styles.statusPillPending
                    ]}>
                      <Text style={[
                        styles.statusPillText,
                        visit.approval_status === "APPROVED" || visit.approval_status === "AUTO_PREAPPROVED"
                          ? styles.statusPillTextApproved : visit.approval_status === "DENIED" ? styles.statusPillTextDenied : styles.statusPillTextPending
                      ]}>
                        {visit.approval_status === "APPROVED" ? "✓ ALLOWED" : visit.approval_status === "DENIED" ? "✕ DENIED" : visit.approval_status}
                      </Text>
                    </View>
                  </View>
                ))
              ) : (
                <Text style={styles.emptyHistoryText}>No recent visitors logged for this flat.</Text>
              )}
            </View>

            {/* Society Circulars */}
            <View style={styles.noticesCard}>
              <Text style={styles.cardHeading}>Society Notices</Text>
              <View style={styles.noticeItem}>
                <Text style={styles.noticeTitle}>Annual General Meeting & Lift Maintenance</Text>
                <Text style={styles.noticeBody}>Please ensure maintenance dues are cleared before Friday.</Text>
              </View>
            </View>
          </View>
        )}

        {/* TAB 2: Pre-Approve Guest */}
        {activeTab === "preapprove" && (
          <View style={styles.preApproveForm}>
            <Text style={styles.formTitle}>Generate Guest Passcode & QR</Text>

            {createdPass ? (
              <View style={styles.passcodeBadgeCard}>
                {/* Capturable Visitor Pass Card (rendered to PNG for WhatsApp image sharing) */}
                <View
                  ref={qrPassCardRef}
                  collapsable={false}
                  style={styles.shareablePassCard}
                >
                  <Text style={styles.passBrandTag}>SMART NIVAS • GATE PASS</Text>
                  <Text style={styles.passcodeCardHeader}>
                    Guest Pass for {createdPass.visitor_name}
                  </Text>

                  {/* Visual QR Code Generator */}
                  <View style={styles.qrContainer}>
                    <Image
                      source={{
                        uri: `https://api.qrserver.com/v1/create-qr-code/?size=300x300&format=png&data=${encodeURIComponent(
                          createdPass.passcode
                        )}`,
                      }}
                      style={{ width: 160, height: 160, borderRadius: 8 }}
                      resizeMode="contain"
                      onLoad={() => setQrImageLoaded(true)}
                    />
                  </View>

                  {/* Big 6-Digit Passcode */}
                  <Text style={styles.passcodeBigNumber}>{createdPass.passcode}</Text>
                  <Text style={styles.passcodeExpiry}>
                    Valid for next {validHours} hours • Show at Gate
                  </Text>
                </View>

                {/* WhatsApp Share Button (Shares Pass Image) */}
                <TouchableOpacity
                  style={[styles.whatsappShareButton, sharingPass && { opacity: 0.75 }]}
                  onPress={handleShareOnWhatsApp}
                  disabled={sharingPass}
                  activeOpacity={0.8}
                >
                  {sharingPass ? (
                    <ActivityIndicator color="#ffffff" size="small" />
                  ) : (
                    <Ionicons name="logo-whatsapp" size={18} color="#ffffff" />
                  )}
                  <Text style={styles.whatsappButtonText}>
                    {sharingPass ? "Preparing QR Image..." : "Share QR Image on WhatsApp"}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.newPassBtn}
                  onPress={() => {
                    setQrImageLoaded(false);
                    setCreatedPass(null);
                  }}
                >
                  <Text style={styles.newPassBtnText}>+ Create Another Pass</Text>
                </TouchableOpacity>
              </View>
            ) : null}

            <Text style={styles.inputLabel}>Expected Visitor Name</Text>
            <TextInput
              style={styles.formInput}
              placeholder="e.g. Anand Sharma"
              placeholderTextColor="#94a3b8"
              value={guestName}
              onChangeText={setGuestName}
            />

            <TouchableOpacity style={styles.generateButton} onPress={handleCreatePreApproval}>
              <Ionicons name="qr-code-outline" size={18} color="#ffffff" style={{ marginRight: 6 }} />
              <Text style={styles.generateButtonText}>Generate Passcode & QR Pass</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* TAB 3: History */}
        {activeTab === "history" && (
          <View style={styles.historyListContainer}>
            <Text style={styles.formTitle}>Full Visit & Passcode History</Text>
            {(staffAttendanceLogs.length > 0 ? staffAttendanceLogs : Object.values(liveStaffMap)).map((log, idx) => {
              const isInside = !log.exit_timestamp;
              const entryTime = log.entry_timestamp ? new Date(log.entry_timestamp) : null;
              return (
                <View key={`staff-hist-${log.log_id || log.staff_id || idx}`} style={styles.historyFullCard}>
                  <View style={{ flex: 1 }}>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                      <Text style={styles.historyName}>{log.staff_name || log.full_name}</Text>
                      <View style={[styles.entryTypePill, { backgroundColor: "#dcfce7" }]}>
                        <Text style={[styles.entryTypePillText, { color: "#15803d" }]}>Daily Staff</Text>
                      </View>
                    </View>
                    <Text style={styles.historyTime}>
                      {log.role_category || "Helper"}
                      {log.remarks ? ` • ${log.remarks}` : ""}
                      {entryTime ? ` • ${entryTime.toLocaleDateString()} ${entryTime.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}` : ""}
                    </Text>
                  </View>
                  <Text style={[styles.historyFullStatus, { color: isInside ? "#15803d" : "#64748b" }]}>
                    {isInside ? "INSIDE" : "CHECKED OUT"}
                  </Text>
                </View>
              );
            })}
            {history.visits.map((item) => (
              <View key={item.visit_log_id} style={styles.historyFullCard}>
                <View style={{ flex: 1 }}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                    <Text style={styles.historyName}>{item.visitor_full_name}</Text>
                    <View style={[
                      styles.entryTypePill,
                      item.approval_status === "AUTO_PREAPPROVED" ? styles.entryTypePasscodePill : styles.entryTypeWalkinPill
                    ]}>
                      <Ionicons
                        name={item.approval_status === "AUTO_PREAPPROVED" ? "keypad" : "walk"}
                        size={10}
                        color={item.approval_status === "AUTO_PREAPPROVED" ? "#0284c7" : "#6d28d9"}
                      />
                      <Text style={[
                        styles.entryTypePillText,
                        item.approval_status === "AUTO_PREAPPROVED" ? { color: "#0284c7" } : { color: "#6d28d9" }
                      ]}>
                        {item.approval_status === "AUTO_PREAPPROVED" ? "Passcode" : "Walk-in"}
                      </Text>
                    </View>
                  </View>
                  <Text style={styles.historyTime}>{item.visitor_category} • {new Date(item.created_at).toLocaleDateString()} {new Date(item.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</Text>
                </View>
                <Text style={styles.historyFullStatus}>
                  {item.approval_status === "AUTO_PREAPPROVED" ? "PRE-APPROVED" : item.approval_status}
                </Text>
              </View>
            ))}
          </View>
        )}

        {/* TAB 4: Committee / Admin Role Features (Only visible to Committee Members) */}
        {activeTab === "committee" && hasCommitteeMobileAccess && (
          <View style={{ gap: 14 }}>
            <View style={styles.committeeBanner}>
              <Ionicons name="shield-checkmark" size={20} color="#2563EB" />
              <View style={{ flex: 1, marginLeft: 10 }}>
                <Text style={styles.committeeBannerTitle}>
                  {accessProfile.portfolio_title || "Committee Member"} ({accessProfile.role_name || "Assigned Role"})
                </Text>
                <Text style={styles.committeeBannerSub}>
                  {accessProfile.is_admin_role
                    ? "Full Admin access enabled on mobile portal"
                    : "Role-scoped committee functionalities"}
                </Text>
              </View>
            </View>

            {committeeLoading && (
              <ActivityIndicator size="small" color="#2563EB" style={{ marginVertical: 10 }} />
            )}

            {canAccessMobileFeature("society_overview") && committeeOverview && (
              <View style={styles.recentVisitorsCard}>
                <Text style={styles.cardHeading}>Society Overview</Text>
                <View style={styles.committeeStatsGrid}>
                  <View style={styles.committeeStatBox}>
                    <Text style={styles.committeeStatVal}>
                      {committeeOverview.total_flats ?? committeeOverview.flats_count ?? "—"}
                    </Text>
                    <Text style={styles.committeeStatLabel}>Total Flats</Text>
                  </View>
                  <View style={styles.committeeStatBox}>
                    <Text style={styles.committeeStatVal}>
                      {committeeOverview.total_residents ?? committeeOverview.residents_count ?? "—"}
                    </Text>
                    <Text style={styles.committeeStatLabel}>Residents</Text>
                  </View>
                  <View style={styles.committeeStatBox}>
                    <Text style={styles.committeeStatVal}>
                      {committeeOverview.today_visitors ?? committeeOverview.visitors_today ?? "—"}
                    </Text>
                    <Text style={styles.committeeStatLabel}>Today Visitors</Text>
                  </View>
                </View>
              </View>
            )}

            {canAccessMobileFeature("society_visitors") && (
              <View style={styles.recentVisitorsCard}>
                <Text style={styles.cardHeading}>
                  Society Visitor Register ({committeeVisitors.length})
                </Text>
                {committeeVisitors.length === 0 ? (
                  <Text style={styles.emptyHistoryText}>No society visitor logs found.</Text>
                ) : (
                  committeeVisitors.slice(0, 15).map((visitorLog) => (
                    <View key={visitorLog.visit_log_id} style={styles.historyRow}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.historyName}>
                          {visitorLog.visitor_full_name} ({visitorLog.visitor_category})
                        </Text>
                        <Text style={styles.historyTime}>
                          Flat {visitorLog.wing_name ? `${visitorLog.wing_name}-` : ""}
                          {visitorLog.flat_number || "—"} • {visitorLog.approval_status}
                        </Text>
                      </View>
                    </View>
                  ))
                )}
              </View>
            )}

            {canAccessMobileFeature("society_notices") && (
              <View style={styles.recentVisitorsCard}>
                <Text style={styles.cardHeading}>Society Notice Board</Text>
                <TextInput
                  style={styles.committeeInput}
                  placeholder="Notice title..."
                  placeholderTextColor="#94a3b8"
                  value={newNoticeTitle}
                  onChangeText={setNewNoticeTitle}
                />
                <TextInput
                  style={[styles.committeeInput, { minHeight: 70, textAlignVertical: "top" }]}
                  placeholder="Write circular details..."
                  placeholderTextColor="#94a3b8"
                  multiline
                  value={newNoticeBody}
                  onChangeText={setNewNoticeBody}
                />
                <TouchableOpacity
                  style={styles.committeePrimaryBtn}
                  onPress={handlePublishCommitteeNotice}
                  disabled={publishingNotice}
                >
                  <Text style={styles.committeePrimaryBtnText}>
                    {publishingNotice ? "Publishing..." : "Publish Society Notice"}
                  </Text>
                </TouchableOpacity>

                {committeeNotices.slice(0, 5).map((noticeItem) => (
                  <View key={noticeItem.notice_id} style={styles.historyRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.historyName}>{noticeItem.notice_title}</Text>
                      <Text style={styles.historyTime} numberOfLines={2}>
                        {noticeItem.notice_body_content}
                      </Text>
                    </View>
                  </View>
                ))}
              </View>
            )}
          </View>
        )}

        {/* TAB 4: Bills & Notices */}
        {activeTab === "bills" && (
          <View style={styles.tabContent}>
            <Text style={styles.sectionTitle}>Maintenance & Notices</Text>
            {noticeCircular && (noticeCircular.title || noticeCircular.notice_text || noticeCircular.message) && (
              <View style={[styles.noticesCard, { borderLeftWidth: 4, borderLeftColor: "#2563EB", marginBottom: 14 }]}>
                <Text style={{ fontSize: 14, fontWeight: "700", color: "#1e293b", marginBottom: 4 }}>
                  {noticeCircular.title || "Society Notice"}
                </Text>
                <Text style={{ fontSize: 13, color: "#475569", lineHeight: 18 }}>
                  {noticeCircular.notice_text || noticeCircular.message || noticeCircular.content}
                </Text>
              </View>
            )}
            {quickTabLoading ? (
              <ActivityIndicator size="small" color="#2563EB" style={{ marginVertical: 20 }} />
            ) : billsData.length === 0 ? (
              <View style={styles.noticesCard}>
                <View style={{ alignItems: "center", paddingVertical: 16 }}>
                  <Ionicons name="receipt-outline" size={32} color="#cbd5e1" />
                  <Text style={[styles.emptyText, { marginTop: 8 }]}>No maintenance invoices found.</Text>
                </View>
              </View>
            ) : (
              billsData.map((inv, idx) => {
                const isPaid = (inv.status || "").toUpperCase() === "PAID";
                return (
                  <View key={String(inv.invoice_id || inv.id || idx)} style={[styles.noticesCard, { marginBottom: 10, flexDirection: "row", alignItems: "center", justifyContent: "space-between" }]}>
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: 14, fontWeight: "700", color: "#0f172a" }}>
                        {inv.billing_month || inv.invoice_number || `Invoice #${inv.invoice_id || idx + 1}`}
                      </Text>
                      <Text style={{ fontSize: 12, color: "#64748b", marginTop: 2 }}>
                        Amount: ₹{inv.total_amount ?? inv.amount ?? 0} {inv.due_date ? `• Due ${inv.due_date}` : ""}
                      </Text>
                    </View>
                    <View style={{
                      paddingHorizontal: 10,
                      paddingVertical: 4,
                      borderRadius: 12,
                      backgroundColor: isPaid ? "#dcfce7" : "#fee2e2",
                    }}>
                      <Text style={{ fontSize: 11, fontWeight: "700", color: isPaid ? "#166534" : "#b91c1c" }}>
                        {(inv.status || "PENDING").toUpperCase()}
                      </Text>
                    </View>
                  </View>
                );
              })
            )}
          </View>
        )}

        {/* TAB 5: Helpdesk & Complaints */}
        {activeTab === "helpdesk" && (
          <View style={styles.tabContent}>
            <Text style={styles.sectionTitle}>Raise a Ticket</Text>
            <View style={[styles.noticesCard, { marginBottom: 16 }]}>
              <TextInput
                style={styles.formInput}
                placeholder="Issue title (e.g. Lift not working)"
                placeholderTextColor="#94a3b8"
                value={ticketTitle}
                onChangeText={setTicketTitle}
              />
              <TextInput
                style={[styles.formInput, { height: 80, textAlignVertical: "top", paddingTop: 12 }]}
                placeholder="Describe the issue..."
                placeholderTextColor="#94a3b8"
                multiline
                value={ticketDesc}
                onChangeText={setTicketDesc}
              />
              {categories.length > 0 && (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 10 }}>
                  {categories.map((cat) => {
                    const cid = cat.category_id || cat.id;
                    const active = cid === selectedCategoryId;
                    return (
                      <TouchableOpacity
                        key={String(cid)}
                        onPress={() => setSelectedCategoryId(cid)}
                        style={{
                          paddingHorizontal: 10,
                          paddingVertical: 6,
                          borderRadius: 16,
                          marginRight: 8,
                          backgroundColor: active ? "#2563EB" : "#f1f5f9",
                        }}
                      >
                        <Text style={{ fontSize: 12, fontWeight: "600", color: active ? "#fff" : "#475569" }}>
                          {cat.category_name || cat.name}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
              )}
              <TouchableOpacity
                style={styles.generateButton}
                onPress={handleCreateTicket}
                disabled={submittingTicket}
              >
                <Text style={styles.generateButtonText}>
                  {submittingTicket ? "Submitting..." : "Submit Ticket"}
                </Text>
              </TouchableOpacity>
            </View>

            <Text style={styles.sectionTitle}>My Tickets</Text>
            {quickTabLoading ? (
              <ActivityIndicator size="small" color="#2563EB" style={{ marginVertical: 16 }} />
            ) : tickets.length === 0 ? (
              <View style={styles.noticesCard}>
                <Text style={styles.emptyText}>No helpdesk tickets yet.</Text>
              </View>
            ) : (
              tickets.map((t, idx) => (
                <View key={String(t.ticket_id || t.id || idx)} style={[styles.noticesCard, { marginBottom: 10, flexDirection: "row", alignItems: "center", justifyContent: "space-between" }]}>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 14, fontWeight: "700", color: "#0f172a" }}>{t.title || t.subject}</Text>
                    <Text style={{ fontSize: 12, color: "#64748b", marginTop: 2 }}>{t.category_name || "General"} • {t.priority || "MEDIUM"}</Text>
                  </View>
                  <View style={{ paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12, backgroundColor: "#eff6ff" }}>
                    <Text style={{ fontSize: 11, fontWeight: "700", color: "#1d4ed8" }}>{(t.status || "OPEN").toUpperCase()}</Text>
                  </View>
                </View>
              ))
            )}
          </View>
        )}

        {/* TAB 6: Daily Staff */}
        {activeTab === "staff" && (
          <View style={styles.tabContent}>
            <Text style={styles.sectionTitle}>Add Daily Help</Text>
            <View style={[styles.noticesCard, { marginBottom: 16 }]}>
              <TextInput
                style={styles.formInput}
                placeholder="Full Name (e.g. Sunita Devi)"
                placeholderTextColor="#94a3b8"
                value={staffName}
                onChangeText={setStaffName}
              />
              <TextInput
                style={styles.formInput}
                placeholder="Phone Number"
                placeholderTextColor="#94a3b8"
                keyboardType="phone-pad"
                value={staffPhone}
                onChangeText={setStaffPhone}
              />
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 10 }}>
                {["Maid", "Cook", "Driver", "Milkman", "Other"].map((cat) => {
                  const active = cat === staffCategory;
                  return (
                    <TouchableOpacity
                      key={cat}
                      onPress={() => setStaffCategory(cat)}
                      style={{
                        paddingHorizontal: 10,
                        paddingVertical: 6,
                        borderRadius: 16,
                        marginRight: 8,
                        backgroundColor: active ? "#2563EB" : "#f1f5f9",
                      }}
                    >
                      <Text style={{ fontSize: 12, fontWeight: "600", color: active ? "#fff" : "#475569" }}>
                        {cat}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
              <TouchableOpacity
                style={styles.generateButton}
                onPress={handleAddDailyStaff}
                disabled={addingStaff}
              >
                <Text style={styles.generateButtonText}>
                  {addingStaff ? "Adding..." : "Add Daily Staff"}
                </Text>
              </TouchableOpacity>
            </View>

            <Text style={styles.sectionTitle}>Society Daily Help</Text>
            {quickTabLoading ? (
              <ActivityIndicator size="small" color="#2563EB" style={{ marginVertical: 20 }} />
            ) : dailyStaff.length === 0 ? (
              <View style={styles.emptyCard}>
                <Text style={styles.emptyText}>No daily staff registered.</Text>
              </View>
            ) : (
              dailyStaff.map((s, idx) => {
                const sid = s.staff_id || s.id || idx;
                const liveEntry = liveStaffMap[sid];
                const isInside = Boolean(liveEntry);
                const visitingInfo = liveEntry?.remarks || liveEntry?.flats_visited;
                return (
                  <View key={String(sid)} style={[styles.noticesCard, { marginBottom: 10, flexDirection: "row", alignItems: "center", justifyContent: "space-between" }]}>
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: 14, fontWeight: "700", color: "#0f172a" }}>{s.full_name || s.name}</Text>
                      <Text style={{ fontSize: 12, color: "#64748b", marginTop: 2 }}>
                        {s.role_category || s.category || s.role || "Helper"} {s.phone_number || s.phone ? `• ${s.phone_number || s.phone}` : ""}
                      </Text>
                      {isInside && visitingInfo ? (
                        <Text style={{ fontSize: 11, color: "#15803d", marginTop: 3, fontWeight: "600" }}>
                          {visitingInfo}
                        </Text>
                      ) : null}
                    </View>
                    <View style={{
                      paddingHorizontal: 10,
                      paddingVertical: 4,
                      borderRadius: 12,
                      backgroundColor: isInside ? "#dcfce7" : "#f1f5f9",
                    }}>
                      <Text style={{ fontSize: 11, fontWeight: "700", color: isInside ? "#166534" : "#64748b" }}>
                        {isInside ? "INSIDE" : "OUTSIDE"}
                      </Text>
                    </View>
                  </View>
                );
              })
            )}
          </View>
        )}
      </ScrollView>

      {/* Bottom Tabs */}
      <View style={styles.bottomNav}>
        <TouchableOpacity style={styles.navItem} onPress={() => setActiveTab("home")}>
          <Ionicons name="home" size={18} color={activeTab === "home" ? "#2563EB" : "#94a3b8"} />
          <Text style={[styles.navText, activeTab === "home" && styles.navTextActive]}>Home</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.navItem} onPress={() => setActiveTab("preapprove")}>
          <Ionicons name="qr-code" size={18} color={activeTab === "preapprove" ? "#2563EB" : "#94a3b8"} />
          <Text style={[styles.navText, activeTab === "preapprove" && styles.navTextActive]}>Passcode</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.navItem} onPress={() => { setActiveTab("bills"); fetchBills(); }}>
          <Ionicons name="receipt" size={18} color={activeTab === "bills" ? "#2563EB" : "#94a3b8"} />
          <Text style={[styles.navText, activeTab === "bills" && styles.navTextActive]}>Bills</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.navItem} onPress={() => { setActiveTab("helpdesk"); fetchHelpdesk(); }}>
          <Ionicons name="construct" size={18} color={activeTab === "helpdesk" ? "#2563EB" : "#94a3b8"} />
          <Text style={[styles.navText, activeTab === "helpdesk" && styles.navTextActive]}>Help</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.navItem} onPress={() => { setActiveTab("staff"); fetchMemberStaff(); }}>
          <Ionicons name="people" size={18} color={activeTab === "staff" ? "#2563EB" : "#94a3b8"} />
          <Text style={[styles.navText, activeTab === "staff" && styles.navTextActive]}>Staff</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.navItem} onPress={() => setActiveTab("history")}>
          <Ionicons name="time" size={18} color={activeTab === "history" ? "#2563EB" : "#94a3b8"} />
          <Text style={[styles.navText, activeTab === "history" && styles.navTextActive]}>History</Text>
        </TouchableOpacity>

        {hasCommitteeMobileAccess && (
          <TouchableOpacity
            style={styles.navItem}
            onPress={() => {
              setActiveTab("committee");
              loadCommitteeTabData();
            }}
          >
            <Ionicons
              name="shield-checkmark"
              size={20}
              color={activeTab === "committee" ? "#2563EB" : "#94a3b8"}
            />
            <Text style={[styles.navText, activeTab === "committee" && styles.navTextActive]}>
              {accessProfile.is_admin_role ? "Admin" : "Committee"}
            </Text>
          </TouchableOpacity>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: COLORS.surfaceBase },
  header: {
    backgroundColor: COLORS.surfaceCanvas,
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderSubtle,
  },
  headerBrandRow: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  headerLogoBadge: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: COLORS.primaryTint,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    alignItems: "center",
    justifyContent: "center",
  },
  headerSub: { color: COLORS.primary, fontSize: 10, fontWeight: "700", letterSpacing: 0.5 },
  headerName: { color: COLORS.inkPrimary, fontSize: 16, fontWeight: "700", marginTop: 1 },
  logoutBtn: { padding: 4 },
  alertBannerContainer: {
    backgroundColor: "#f59e0b",
    padding: 16,
    borderBottomWidth: 3,
    borderBottomColor: "#d97706",
  },
  alertTitleRow: { flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 12 },
  alertTitleText: { color: "#78350f", fontWeight: "900", fontSize: 13, letterSpacing: 0.5 },
  visitorAlertCard: {
    backgroundColor: "#ffffff",
    borderRadius: 20,
    padding: 14,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
    marginBottom: 8,
  },
  visitorInfoRow: { flexDirection: "row", alignItems: "center" },
  visitorFacePhoto: { width: 70, height: 70, borderRadius: 16, borderWidth: 2, borderColor: "#2563EB" },
  visitorAvatarBlank: {
    width: 70,
    height: 70,
    borderRadius: 16,
    backgroundColor: "#e0e7ff",
    alignItems: "center",
    justifyContent: "center",
  },
  categoryBadge: {
    backgroundColor: "#fef3c7",
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    alignSelf: "flex-start",
    marginBottom: 4,
  },
  categoryBadgeText: { color: "#92400e", fontSize: 10, fontWeight: "800" },
  visitorAlertName: { color: "#0f172a", fontSize: 16, fontWeight: "800" },
  visitorAlertPhone: { color: "#64748b", fontSize: 11, marginTop: 2 },
  visitorAlertVeh: { color: "#64748b", fontSize: 11, marginTop: 1 },
  actionButtonsRow: { flexDirection: "row", gap: 8, marginTop: 14, paddingTop: 12, borderTopWidth: 1, borderTopColor: "#f1f5f9" },
  allowButton: {
    flex: 1,
    backgroundColor: "#059669",
    height: 42,
    borderRadius: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
  },
  gateButton: {
    flex: 1,
    backgroundColor: "#0f172a",
    height: 42,
    borderRadius: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
  },
  denyButton: {
    flex: 1,
    backgroundColor: "#dc2626",
    height: 42,
    borderRadius: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
  },
  actionButtonText: { color: "#ffffff", fontSize: 12, fontWeight: "700" },
  bodyScroll: { padding: 16, paddingBottom: 24 },
  quickActionsRow: { flexDirection: "row", gap: 12, marginBottom: 16 },
  actionCard: {
    flex: 1,
    backgroundColor: "#ffffff",
    padding: 16,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#e2e8f0",
  },
  actionIconBox: { width: 44, height: 44, borderRadius: 14, alignItems: "center", justifyContent: "center", marginBottom: 10 },
  actionCardTitle: { color: "#0f172a", fontSize: 14, fontWeight: "700" },
  actionCardSub: { color: "#94a3b8", fontSize: 11, marginTop: 2 },
  recentVisitorsCard: {
    backgroundColor: "#ffffff",
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    marginBottom: 16,
  },
  cardHeaderRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 12 },
  cardHeading: { color: "#64748b", fontSize: 11, fontWeight: "800", textTransform: "uppercase" },
  viewAllText: { color: "#2563EB", fontSize: 11, fontWeight: "700" },
  historyRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: "#f1f5f9" },
  historyLeft: { flexDirection: "row", alignItems: "center", flex: 1 },
  historyThumb: { width: 38, height: 38, borderRadius: 10 },
  historyThumbPlaceholder: { width: 38, height: 38, borderRadius: 10, backgroundColor: "#f1f5f9", alignItems: "center", justifyContent: "center" },
  historyName: { color: "#0f172a", fontSize: 13, fontWeight: "700" },
  historyTime: { color: "#94a3b8", fontSize: 11, marginTop: 2 },
  entryTypePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 6,
  },
  entryTypePasscodePill: { backgroundColor: "#e0f2fe" },
  entryTypeWalkinPill: { backgroundColor: "#ede9fe" },
  entryTypePillText: { fontSize: 9, fontWeight: "800" },
  statusPill: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6 },
  statusPillApproved: { backgroundColor: "#ecfdf5" },
  statusPillDenied: { backgroundColor: "#fef2f2" },
  statusPillPending: { backgroundColor: "#fffbeb" },
  statusPillText: { fontSize: 10, fontWeight: "800" },
  statusPillTextApproved: { color: "#059669" },
  statusPillTextDenied: { color: "#dc2626" },
  statusPillTextPending: { color: "#d97706" },
  emptyHistoryText: { color: "#94a3b8", textAlign: "center", fontSize: 12, paddingVertical: 14 },
  noticesCard: { backgroundColor: "#ffffff", borderRadius: 20, padding: 16, borderWidth: 1, borderColor: "#e2e8f0" },
  noticeItem: { backgroundColor: "#eef2ff", padding: 12, borderRadius: 14, marginTop: 8 },
  noticeTitle: { color: "#312e81", fontWeight: "700", fontSize: 12 },
  noticeBody: { color: "#475569", fontSize: 11, marginTop: 4 },
  preApproveForm: { backgroundColor: "#ffffff", borderRadius: 20, padding: 20, borderWidth: 1, borderColor: "#e2e8f0" },
  formTitle: { color: "#0f172a", fontSize: 16, fontWeight: "800", marginBottom: 16 },
  passcodeBadgeCard: {
    backgroundColor: "#2563EB",
    padding: 20,
    borderRadius: 24,
    alignItems: "center",
    marginBottom: 20,
    shadowColor: "#2563EB",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
    elevation: 6,
  },
  shareablePassCard: {
    backgroundColor: "#2563EB",
    width: "100%",
    paddingVertical: 14,
    paddingHorizontal: 12,
    borderRadius: 18,
    alignItems: "center",
  },
  passBrandTag: {
    color: "#a5b4fc",
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 1.2,
    marginBottom: 4,
  },
  passcodeCardHeader: { color: "#e0e7ff", fontSize: 14, fontWeight: "700", textAlign: "center" },
  qrContainer: {
    backgroundColor: "#ffffff",
    padding: 12,
    borderRadius: 16,
    marginVertical: 12,
  },
  passcodeBigNumber: { color: "#fcd34d", fontSize: 34, fontWeight: "900", letterSpacing: 8, marginBottom: 4 },
  passcodeExpiry: { color: "#c7d2fe", fontSize: 11, marginBottom: 14 },
  whatsappShareButton: {
    backgroundColor: "#25D366",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    width: "100%",
    height: 46,
    borderRadius: 14,
    shadowColor: "#25D366",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 4,
    marginBottom: 8,
  },
  whatsappButtonText: { color: "#ffffff", fontWeight: "800", fontSize: 14 },
  newPassBtn: { marginTop: 6, paddingHorizontal: 12, paddingVertical: 6 },
  newPassBtnText: { color: "#c7d2fe", fontSize: 12, fontWeight: "600" },
  inputLabel: { color: "#475569", fontSize: 12, fontWeight: "600", marginBottom: 6 },
  formInput: { backgroundColor: "#f8fafc", borderWidth: 1, borderColor: "#e2e8f0", height: 46, borderRadius: 12, paddingHorizontal: 12, fontSize: 14, color: "#0f172a", marginBottom: 16 },
  generateButton: { backgroundColor: "#2563EB", height: 48, borderRadius: 14, flexDirection: "row", alignItems: "center", justifyContent: "center" },
  generateButtonText: { color: "#ffffff", fontSize: 14, fontWeight: "700" },
  historyListContainer: { backgroundColor: "#ffffff", borderRadius: 20, padding: 16 },
  historyFullCard: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: "#f1f5f9" },
  historyFullStatus: { fontSize: 11, fontWeight: "700", color: "#64748b" },
  bottomNav: {
    backgroundColor: "#ffffff",
    borderTopWidth: 1,
    borderTopColor: "#e2e8f0",
    flexDirection: "row",
    paddingTop: 10,
    paddingBottom: Platform.OS === "ios" ? 28 : 54,
    paddingHorizontal: 8,
    justifyContent: "space-around",
    elevation: 12,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: -3 },
    shadowOpacity: 0.1,
    shadowRadius: 5,
  },
  navItem: { alignItems: "center" },
  navText: { fontSize: 10, color: "#94a3b8", fontWeight: "700", marginTop: 2 },
  navTextActive: { color: "#2563EB" },
  committeeBanner: {
    backgroundColor: "#eef2ff",
    borderWidth: 1,
    borderColor: "#c7d2fe",
    borderRadius: 16,
    padding: 14,
    flexDirection: "row",
    alignItems: "center",
  },
  committeeBannerTitle: { color: "#1e1b4b", fontSize: 14, fontWeight: "800" },
  committeeBannerSub: { color: "#4338ca", fontSize: 11, fontWeight: "600", marginTop: 2 },
  committeeStatsGrid: { flexDirection: "row", gap: 10, marginTop: 8 },
  committeeStatBox: {
    flex: 1,
    backgroundColor: "#f8fafc",
    borderWidth: 1,
    borderColor: "#e2e8f0",
    borderRadius: 12,
    padding: 12,
    alignItems: "center",
  },
  committeeStatVal: { fontSize: 18, fontWeight: "800", color: "#0f172a" },
  committeeStatLabel: { fontSize: 11, fontWeight: "600", color: "#64748b", marginTop: 2 },
  committeeInput: {
    backgroundColor: "#f8fafc",
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
    color: "#0f172a",
    marginBottom: 10,
  },
  committeePrimaryBtn: {
    backgroundColor: "#2563eb",
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: "center",
    marginBottom: 12,
  },
  committeePrimaryBtnText: { color: "#ffffff", fontSize: 13, fontWeight: "700" },
});
