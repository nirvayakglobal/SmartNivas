import React, { useState, useEffect, useRef } from "react";
import {
  StyleSheet,
  Text,
  View,
  TextInput,
  TouchableOpacity,
  ScrollView,
  SafeAreaView,
  Image,
  ActivityIndicator,
  Platform,
  Share,
  Alert,
  AppState,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as Sharing from "expo-sharing";
import * as Notifications from "expo-notifications";
import { File, Paths } from "expo-file-system";
import { captureRef } from "react-native-view-shot";
import { mobileApiRequest } from "../../services/apiClient";

export default function ResidentMemberHomeScreen({ onLogout, currentUser }) {
  const [activeTab, setActiveTab] = useState("home"); // home | preapprove | history | committee
  const [pendingVisitors, setPendingVisitors] = useState([]);
  const [history, setHistory] = useState({ visits: [], pre_approvals: [] });
  const [loading, setLoading] = useState(true);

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
  }, []);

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
        <View style={{ flex: 1 }}>
          <Text style={styles.headerSub}>
            {accessProfile.is_committee_member
              ? `${(accessProfile.portfolio_title || "COMMITTEE").toUpperCase()} · ${(accessProfile.role_name || "MEMBER").toUpperCase()}`
              : "RESIDENT PORTAL"}
          </Text>
          <Text style={styles.headerName}>{currentUser?.full_name || "Resident Member"}</Text>
        </View>
        <TouchableOpacity onPress={onLogout} style={styles.logoutBtn}>
          <Ionicons name="log-out-outline" size={22} color="#ffffff" />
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
                  <Ionicons name="qr-code" size={22} color="#4f46e5" />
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
              <Ionicons name="shield-checkmark" size={20} color="#4f46e5" />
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
              <ActivityIndicator size="small" color="#4f46e5" style={{ marginVertical: 10 }} />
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
      </ScrollView>

      {/* Bottom Tabs */}
      <View style={styles.bottomNav}>
        <TouchableOpacity style={styles.navItem} onPress={() => setActiveTab("home")}>
          <Ionicons name="home" size={20} color={activeTab === "home" ? "#4f46e5" : "#94a3b8"} />
          <Text style={[styles.navText, activeTab === "home" && styles.navTextActive]}>Home</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.navItem} onPress={() => setActiveTab("preapprove")}>
          <Ionicons name="qr-code" size={20} color={activeTab === "preapprove" ? "#4f46e5" : "#94a3b8"} />
          <Text style={[styles.navText, activeTab === "preapprove" && styles.navTextActive]}>Passcode</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.navItem} onPress={() => setActiveTab("history")}>
          <Ionicons name="time" size={20} color={activeTab === "history" ? "#4f46e5" : "#94a3b8"} />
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
              color={activeTab === "committee" ? "#4f46e5" : "#94a3b8"}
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
  safeArea: { flex: 1, backgroundColor: "#f8fafc" },
  header: {
    backgroundColor: "#4f46e5",
    paddingHorizontal: 20,
    paddingVertical: 16,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  headerSub: { color: "#c7d2fe", fontSize: 10, fontWeight: "800", letterSpacing: 0.5 },
  headerName: { color: "#ffffff", fontSize: 18, fontWeight: "800", marginTop: 2 },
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
  visitorFacePhoto: { width: 70, height: 70, borderRadius: 16, borderWidth: 2, borderColor: "#4f46e5" },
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
  viewAllText: { color: "#4f46e5", fontSize: 11, fontWeight: "700" },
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
    backgroundColor: "#4f46e5",
    padding: 20,
    borderRadius: 24,
    alignItems: "center",
    marginBottom: 20,
    shadowColor: "#4f46e5",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
    elevation: 6,
  },
  shareablePassCard: {
    backgroundColor: "#4f46e5",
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
  generateButton: { backgroundColor: "#4f46e5", height: 48, borderRadius: 14, flexDirection: "row", alignItems: "center", justifyContent: "center" },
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
    paddingBottom: Platform.OS === "ios" ? 28 : 16,
    paddingHorizontal: 20,
    justifyContent: "space-around",
    elevation: 12,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: -3 },
    shadowOpacity: 0.1,
    shadowRadius: 5,
  },
  navItem: { alignItems: "center" },
  navText: { fontSize: 10, color: "#94a3b8", fontWeight: "700", marginTop: 2 },
  navTextActive: { color: "#4f46e5" },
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
