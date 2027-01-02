import React, { useState, useEffect, useRef, useMemo, useCallback } from "react";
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
  Alert,
  AppState,
  BackHandler,
  Modal,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import * as Sharing from "expo-sharing";
import * as Notifications from "expo-notifications";
import { File, Paths } from "expo-file-system";
import { captureRef } from "react-native-view-shot";

import {
  mobileApiRequest,
  setMobileActiveFlatId,
  registerUnauthorizedHandler,
} from "../../services/apiClient";
import { COLORS } from "../../theme/enterpriseTheme";
import { ToastBanner } from "../../components/member";
import {
  subscribeToGateDecisionSync,
  dismissGateNotification,
} from "../../services/gateNotificationHandler";
import { resolveTargetFlatForNoticeSociety } from "../../services/noticeNotificationDeepLink";
import { useOptimisticMutation } from "../../hooks/useOptimisticMutation";
import {
  getTenantItem,
  setTenantItem,
  getSocietyItem,
  setSocietyItem,
  resolveUserFlats,
  formatFlatLabel,
} from "../../services/memberStorageService";

import HomeDashboardSection from "./sections/HomeDashboardSection";
import MaintenancePaymentsSection from "./sections/MaintenancePaymentsSection";
import CommitteeMaintenanceApprovalsSection from "./sections/CommitteeMaintenanceApprovalsSection";
import HelpdeskComplaintsSection from "./sections/HelpdeskComplaintsSection";
import DailyStaffHelpersSection from "./sections/DailyStaffHelpersSection";
import AmenityBookingSection from "./sections/AmenityBookingSection";
import VehicleParkingSection from "./sections/VehicleParkingSection";
import NoticesPollsDocsSection from "./sections/NoticesPollsDocsSection";
import FamilyMembersSection from "./sections/FamilyMembersSection";

export default function ResidentMemberHomeScreen({
  onLogout,
  currentUser,
  pendingNoticeDeepLink = null,
  onConsumeNoticeDeepLink,
}) {
  const safeAreaInsets = useSafeAreaInsets();
  const [availableFlats, setAvailableFlats] = useState(() => resolveUserFlats(currentUser));
  const [activeFlat, setActiveFlat] = useState(
    () =>
      resolveUserFlats(currentUser)[0] || {
        flat_id: currentUser?.flat_id || 0,
        wing_name: currentUser?.wing_name || "",
        flat_number: currentUser?.flat_number || "",
        society_id: currentUser?.society_id || 1,
      }
  );
  const societyId = activeFlat?.society_id || currentUser?.society_id || 1;
  const flatId = activeFlat?.flat_id || currentUser?.flat_id || 0;
  const activeFlatDisplayLabel = formatFlatLabel(activeFlat);

  // activeTab: home | preapprove | history | bills | helpdesk | staff | amenities | vehicles | community | committee
  const [activeTab, setActiveTab] = useState("home");
  const [communityInitialSection, setCommunityInitialSection] = useState("notices");
  const [toast, setToast] = useState(null);
  const showToast = useCallback((nextToast) => setToast(nextToast), []);
  const { runOptimistic } = useOptimisticMutation(showToast);

  // Deep-link & signal state
  const [autoOpenPaymentSignal, setAutoOpenPaymentSignal] = useState(0);
  const [focusedTicketId, setFocusedTicketId] = useState(null);
  const [noticeDeepLinkSignal, setNoticeDeepLinkSignal] = useState(0);
  const [focusedNoticeId, setFocusedNoticeId] = useState(null);

  // Visitor & Gate state (existing)
  const [pendingVisitors, setPendingVisitors] = useState([]);
  const [history, setHistory] = useState({ visits: [], pre_approvals: [] });

  // Committee & RBAC Access Profile state (existing)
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
  const [committeePaymentSubmissions, setCommitteePaymentSubmissions] = useState([]);
  const [committeeLoading, setCommitteeLoading] = useState(false);
  const [newNoticeTitle, setNewNoticeTitle] = useState("");
  const [newNoticeBody, setNewNoticeBody] = useState("");
  const [publishingNotice, setPublishingNotice] = useState(false);

  // Module state (scoped per societyId + flatId)
  const [billsData, setBillsData] = useState([]);
  const [paymentHistory, setPaymentHistory] = useState([]);
  const [noticeCircular, setNoticeCircular] = useState(null);
  const [tickets, setTickets] = useState([]);
  const [categories, setCategories] = useState([]);
  const [dailyStaff, setDailyStaff] = useState([]);
  const [liveStaffMap, setLiveStaffMap] = useState({});
  const [staffAttendanceLogs, setStaffAttendanceLogs] = useState([]);
  const [linkedStaffIds, setLinkedStaffIds] = useState([]);
  const [amenityBookings, setAmenityBookings] = useState([]);
  const [vehicles, setVehicles] = useState([]);
  const [visitorParkingPasses, setVisitorParkingPasses] = useState([]);
  const [pollVotes, setPollVotes] = useState({});
  const [societyPolls, setSocietyPolls] = useState([]);
  const [societyDocuments, setSocietyDocuments] = useState([]);
  const [societyAds, setSocietyAds] = useState([]);
  const [quickTabLoading, setQuickTabLoading] = useState(false);

  // Pre-approval state (existing)
  const [guestName, setGuestName] = useState("");
  const [createdPass, setCreatedPass] = useState(null);
  const [qrImageLoaded, setQrImageLoaded] = useState(false);
  const [sharingPass, setSharingPass] = useState(false);
  const qrPassCardRef = useRef(null);

  // First-time password setup & change password modal state
  const [isPasswordAlreadySet, setIsPasswordAlreadySet] = useState(
    !currentUser?.requires_password_setup
  );
  const [passwordModalOpen, setPasswordModalOpen] = useState(
    Boolean(currentUser?.requires_password_setup)
  );
  const [currentPasswordInput, setCurrentPasswordInput] = useState("");
  const [newPasswordInput, setNewPasswordInput] = useState("");
  const [confirmPasswordInput, setConfirmPasswordInput] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);

  const handleSaveAccountPassword = async () => {
    const trimmedNew = newPasswordInput.trim();
    const trimmedConfirm = confirmPasswordInput.trim();
    if (isPasswordAlreadySet && !currentPasswordInput.trim()) {
      Alert.alert("Required", "Please enter your current password.");
      return;
    }
    if (trimmedNew.length < 6) {
      Alert.alert("Invalid Password", "New password must be at least 6 characters.");
      return;
    }
    if (trimmedNew !== trimmedConfirm) {
      Alert.alert("Mismatch", "New password and confirm password do not match.");
      return;
    }

    setSavingPassword(true);
    const apiResponse = await mobileApiRequest("/api/auth/change-password", {
      method: "POST",
      body: JSON.stringify({
        current_password: isPasswordAlreadySet ? currentPasswordInput.trim() : null,
        new_password: trimmedNew,
      }),
    });
    setSavingPassword(false);

    if (!apiResponse.ok || !apiResponse.data?.success) {
      Alert.alert(
        "Failed",
        apiResponse.data?.message || "Could not update password."
      );
      return;
    }

    setIsPasswordAlreadySet(true);
    setPasswordModalOpen(false);
    setCurrentPasswordInput("");
    setNewPasswordInput("");
    setConfirmPasswordInput("");
    showToast({
      type: "success",
      message: "Password saved! You can use it for future logins.",
    });
  };

  // Hardware back button returns to home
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

  // Load persisted active flat preference on mount
  useEffect(() => {
    (async () => {
      const savedFlatId = await getSocietyItem(societyId, "active_flat_id", null);
      if (savedFlatId && availableFlats.length > 0) {
        const match = availableFlats.find((f) => f.flat_id === savedFlatId);
        if (match) setActiveFlat(match);
      }
    })();
  }, [societyId, availableFlats]);

  // Load multi-tenant scoped cached state whenever active society/flat changes
  useEffect(() => {
    let mounted = true;
    (async () => {
      const [
        cachedPayments,
        cachedLinkedStaff,
        cachedBookings,
        cachedVehicles,
        cachedVPark,
        cachedPollVotes,
      ] = await Promise.all([
        getTenantItem(societyId, flatId, "payment_history", []),
        getTenantItem(societyId, flatId, "linked_staff_ids", []),
        getTenantItem(societyId, flatId, "amenity_bookings", []),
        getTenantItem(societyId, flatId, "vehicles", []),
        getTenantItem(societyId, flatId, "visitor_parking", []),
        getTenantItem(societyId, flatId, "poll_votes", {}),
      ]);
      if (!mounted) return;
      setPaymentHistory(Array.isArray(cachedPayments) ? cachedPayments : []);
      setLinkedStaffIds(Array.isArray(cachedLinkedStaff) ? cachedLinkedStaff : []);
      setAmenityBookings(Array.isArray(cachedBookings) ? cachedBookings : []);
      setVehicles(Array.isArray(cachedVehicles) ? cachedVehicles : []);
      setVisitorParkingPasses(Array.isArray(cachedVPark) ? cachedVPark : []);
      setPollVotes(cachedPollVotes && typeof cachedPollVotes === "object" ? cachedPollVotes : {});

      try {
        const [bkRes, vehRes, vpRes] = await Promise.all([
          mobileApiRequest("/api/member/amenities/bookings"),
          mobileApiRequest("/api/member/vehicles"),
          mobileApiRequest("/api/member/visitor-parking"),
        ]);
        if (!mounted) return;
        if (bkRes?.ok && Array.isArray(bkRes.data?.data)) {
          setAmenityBookings(bkRes.data.data);
          setTenantItem(societyId, flatId, "amenity_bookings", bkRes.data.data);
        }
        if (vehRes?.ok && Array.isArray(vehRes.data?.data)) {
          setVehicles(vehRes.data.data);
          setTenantItem(societyId, flatId, "vehicles", vehRes.data.data);
        }
        if (vpRes?.ok && Array.isArray(vpRes.data?.data)) {
          setVisitorParkingPasses(vpRes.data.data);
          setTenantItem(societyId, flatId, "visitor_parking", vpRes.data.data);
        }
      } catch (syncErr) {
        // Keep cached AsyncStorage state if offline
      }
    })();
    return () => {
      mounted = false;
    };
  }, [societyId, flatId]);

  useEffect(() => {
    setMobileActiveFlatId(flatId || null);
  }, [flatId]);

  useEffect(() => {
    registerUnauthorizedHandler(() => {
      onLogout?.();
    });
    return () => registerUnauthorizedHandler(null);
  }, [onLogout]);

  const handleSelectFlat = async (flat) => {
    setActiveFlat(flat);
    setMobileActiveFlatId(flat.flat_id);
    await setSocietyItem(societyId, "active_flat_id", flat.flat_id);
    showToast({
      type: "success",
      message: `Switched active flat to ${flat.wing_name}-${flat.flat_number}`,
    });
    fetchBills(flat.flat_id);
  };

  // Initial & flat-scoped API loads
  useEffect(() => {
    fetchDashboardSummary();
    fetchSocietyAds();
    fetchCommunityEngagement();
  }, []);

  useEffect(() => {
    if (!pendingNoticeDeepLink?.signal) {
      return;
    }

    const resolution = resolveTargetFlatForNoticeSociety(
      availableFlats,
      societyId,
      pendingNoticeDeepLink.societyId
    );
    if (!resolution.matched) {
      onConsumeNoticeDeepLink?.();
      return;
    }
    if (resolution.flat) {
      setActiveFlat(resolution.flat);
      if (resolution.flat.flat_id) {
        setMobileActiveFlatId(resolution.flat.flat_id);
      }
    }

    setCommunityInitialSection("notices");
    setNoticeDeepLinkSignal((prev) => prev + 1);
    setFocusedNoticeId(pendingNoticeDeepLink.noticeId || null);
    setActiveTab("community");
    fetchCommunityEngagement();
    onConsumeNoticeDeepLink?.();
  }, [pendingNoticeDeepLink?.signal]);

  const fetchCommunityEngagement = async () => {
    const [pollsRes, docsRes] = await Promise.all([
      mobileApiRequest("/api/community/polls"),
      mobileApiRequest("/api/community/documents"),
    ]);
    if (pollsRes?.ok && Array.isArray(pollsRes.data?.data)) {
      setSocietyPolls(pollsRes.data.data);
    }
    if (docsRes?.ok && Array.isArray(docsRes.data?.data)) {
      setSocietyDocuments(docsRes.data.data);
    }
  };

  useEffect(() => {
    fetchPendingVisitors();
    fetchHistory();
    fetchAccessProfile();
    fetchMemberStaff();
    if (flatId) {
      fetchBills(flatId);
    }
    fetchHelpdesk();
  }, [flatId]);

  const fetchSocietyAds = async () => {
    const adsResponse = await mobileApiRequest("/api/member/ads");
    if (adsResponse.ok && Array.isArray(adsResponse.data?.advertisements)) {
      setSocietyAds(adsResponse.data.advertisements);
    }
  };

  const handleTrackAdEvent = async (adId, eventType) => {
    await mobileApiRequest(`/api/member/ads/${adId}/track`, {
      method: "POST",
      body: JSON.stringify({ event_type: eventType }),
    });
  };

  const handleSubmitAdFeedback = async (adId, feedbackType) => {
    const feedbackResponse = await mobileApiRequest(`/api/member/ads/${adId}/feedback`, {
      method: "POST",
      body: JSON.stringify({ feedback_type: feedbackType }),
    });
    if (feedbackResponse.ok && feedbackResponse.data?.data) {
      const updatedFeedback = feedbackResponse.data.data;
      setSocietyAds((previousAds) =>
        previousAds.map((adItem) =>
          adItem.ad_id === adId
            ? {
                ...adItem,
                useful_count: updatedFeedback.useful_count,
                not_useful_count: updatedFeedback.not_useful_count,
                my_feedback: updatedFeedback.my_feedback,
              }
            : adItem
        )
      );
      showToast({
        type: "success",
        message:
          feedbackType === "USEFUL"
            ? "Marked as useful. Thank you!"
            : "Feedback recorded. Thank you!",
      });
    }
  };

  const fetchDashboardSummary = async () => {
    const res = await mobileApiRequest("/api/member/dashboard-summary");
    if (res.ok && res.data?.data) {
      const serverFlats = res.data.data.flats;
      if (Array.isArray(serverFlats) && serverFlats.length > 0) {
        const normalized = serverFlats.map((f) => ({
          flat_id: f.flat_id,
          wing_name: f.wing_name || "",
          flat_number: f.flat_number || "",
          occupancy_type: f.occupancy_type || currentUser?.resident_type || "OWNER",
          society_id: f.society_id || currentUser?.society_id || 1,
        }));
        setAvailableFlats(normalized);
        const savedFlatId = await getSocietyItem(societyId, "active_flat_id", null);
        const matched =
          (savedFlatId && normalized.find((f) => f.flat_id === savedFlatId)) ||
          normalized[0];
        if (matched) {
          setActiveFlat(matched);
        }
      }
    }
  };

  const fetchBills = async (targetFlatId = flatId) => {
    setQuickTabLoading(true);
    try {
      const [noticeRes, ledgerRes] = await Promise.all([
        mobileApiRequest("/api/admin/billing/notice-circular"),
        mobileApiRequest(`/api/admin/billing/ledger/${targetFlatId}`),
      ]);
      const noticePayload = noticeRes?.ok ? (noticeRes.data?.data ?? noticeRes.data) : null;
      setNoticeCircular(noticePayload);
      const ledgerPayload = ledgerRes?.ok ? (ledgerRes.data?.data ?? ledgerRes.data) : null;
      const invoices =
        ledgerPayload?.unpaid_invoices ||
        ledgerPayload?.invoices ||
        ledgerPayload?.ledger_entries ||
        (Array.isArray(ledgerPayload) ? ledgerPayload : []);
      const normalized = Array.isArray(invoices) ? invoices : [];
      setBillsData(normalized);
      await setTenantItem(societyId, targetFlatId, "cached_bills", normalized);

      if (Array.isArray(ledgerPayload?.payments)) {
        const mappedPayments = ledgerPayload.payments.map((p) => ({
          receipt_id: p.receipt_number || p.payment_id,
          invoice_id: p.invoice_id,
          billing_month: p.billing_period_label || p.invoice_number || "Maintenance Bill",
          amount: Number(p.amount_paid_inr || 0),
          payment_mode: p.payment_mode || "UPI",
          reference_no: p.transaction_reference || p.receipt_number,
          paid_at: p.payment_date || "",
        }));
        setPaymentHistory(mappedPayments);
        await setTenantItem(societyId, targetFlatId, "cached_payments", mappedPayments);
      }
    } catch (err) {
      const cached = await getTenantItem(societyId, targetFlatId, "cached_bills", []);
      setBillsData(Array.isArray(cached) ? cached : []);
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
      const rawTickets = ticketRes?.ok ? (ticketRes.data?.data ?? ticketRes.data?.tickets ?? ticketRes.data) : [];
      setCategories(Array.isArray(rawCats) ? rawCats : []);
      const tks = Array.isArray(rawTickets) ? rawTickets : [];
      setTickets(tks);
      await setTenantItem(societyId, flatId, "cached_tickets", tks);
    } catch (err) {
      const cached = await getTenantItem(societyId, flatId, "cached_tickets", []);
      setTickets(Array.isArray(cached) ? cached : []);
    } finally {
      setQuickTabLoading(false);
    }
  };

  /**
   * Optimistic Ticket Creation with Rollback + Toast on Failure
   */
  const handleCreateTicketOptimistic = async (payload) => {
    const tempId = `temp_${Date.now()}`;
    const optimisticTicket = {
      ticket_id: tempId,
      ticket_number: `TKT-${String(Date.now()).slice(-4)}`,
      title: payload.title,
      description: payload.description,
      category_id: payload.category_id,
      category_name: payload.category_name,
      priority: payload.priority || "NORMAL",
      status: "OPEN",
      attachments: payload.attachments || [],
      resident_name: currentUser?.full_name || "Resident",
      created_at: new Date().toISOString(),
    };

    return runOptimistic({
      applyOptimistic: () => {
        const previous = tickets;
        setTickets((prev) => [optimisticTicket, ...prev]);
        return previous;
      },
      rollback: (previous) => {
        setTickets(previous);
      },
      action: async () => {
        const res = await mobileApiRequest("/api/admin/helpdesk/tickets", {
          method: "POST",
          body: JSON.stringify({
            title: payload.title,
            description: payload.description,
            category_id: payload.category_id,
            category_name: payload.category_name,
            flat_id: flatId,
            wing_name: activeFlat?.wing_name || "Resident",
            flat_number: activeFlat?.flat_number || String(flatId),
            resident_name: currentUser?.full_name || "Resident",
            resident_phone: currentUser?.phone_number || "",
            priority: payload.priority === "NORMAL" ? "MEDIUM" : payload.priority,
            attachments: (payload.attachments || []).map((a) => a.dataUrl || a.uri),
          }),
        });
        if (!res?.ok) {
          return {
            ok: false,
            errorMessage:
              res?.data?.error_message ||
              res?.data?.error ||
              res?.data?.message ||
              "Failed to submit ticket",
          };
        }
        return { ok: true, data: res.data };
      },
      commit: () => {
        showToast({ type: "success", message: "Helpdesk ticket submitted!" });
        fetchHelpdesk();
      },
      errorMessage: "Could not create ticket. Changes reverted.",
    });
  };

  const handleCloseResolvedTicket = async (ticketId, rating, feedbackText) => {
    const nextTickets = tickets.map((t) =>
      String(t.ticket_id || t.id) === String(ticketId)
        ? { ...t, status: "CLOSED", rating, feedback_text: feedbackText }
        : t
    );
    setTickets(nextTickets);
    await setTenantItem(societyId, flatId, "cached_tickets", nextTickets);

    if (!String(ticketId).startsWith("temp_")) {
      await mobileApiRequest(`/api/admin/helpdesk/tickets/${ticketId}/status`, {
        method: "PUT",
        body: JSON.stringify({ status: "CLOSED" }),
      });
      if (feedbackText && feedbackText.trim()) {
        await mobileApiRequest(`/api/admin/helpdesk/tickets/${ticketId}/notes`, {
          method: "POST",
          body: JSON.stringify({
            note_text: `Resident Rating: ${rating}/5 — ${feedbackText.trim()}`,
            author_name: currentUser?.full_name || "Resident",
            is_internal: false,
          }),
        });
      }
    }
    showToast({ type: "success", message: "Thank you! Ticket marked as CLOSED." });
  };

  const fetchMemberStaff = async () => {
    setQuickTabLoading(true);
    try {
      const rosterRes = await mobileApiRequest("/api/admin/staff");
      if (rosterRes?.ok) {
        const rawRoster = rosterRes.data?.data ?? rosterRes.data?.staff ?? rosterRes.data;
        const roster = Array.isArray(rawRoster) ? rawRoster : [];
        setDailyStaff(roster.filter((s) => !s.is_blacklisted && s.status !== "Blacklisted"));
      }
      const liveRes = await mobileApiRequest("/api/admin/staff/live-attendance");
      const rawLive = liveRes?.ok
        ? (liveRes.data?.data?.currently_inside ?? liveRes.data?.data ?? liveRes.data?.attendance ?? liveRes.data)
        : [];
      const map = {};
      (Array.isArray(rawLive) ? rawLive : []).forEach((l) => {
        map[l.staff_id || l.id] = l;
      });
      setLiveStaffMap(map);

      const logsRes = await mobileApiRequest("/api/admin/staff/reports/attendance-log");
      const rawLogs = logsRes?.ok ? (logsRes.data?.data ?? logsRes.data) : [];
      setStaffAttendanceLogs(Array.isArray(rawLogs) ? rawLogs : []);
    } catch (err) {
      // Keep existing state gracefully
    } finally {
      setQuickTabLoading(false);
    }
  };

  const handleLinkHelperToFlat = async (staffId) => {
    if (!linkedStaffIds.includes(staffId)) {
      const next = [...linkedStaffIds, staffId];
      setLinkedStaffIds(next);
      await setTenantItem(societyId, flatId, "linked_staff_ids", next);
    }
    await mobileApiRequest(`/api/admin/staff/${staffId}/link-flat`, {
      method: "POST",
      body: JSON.stringify({
        flat_id: flatId,
        flat_number: `${activeFlat.wing_name}-${activeFlat.flat_number}`,
        resident_name: currentUser?.full_name,
        resident_phone: currentUser?.phone_number,
      }),
    });
    showToast({ type: "success", message: "Daily staff linked to your flat." });
    fetchMemberStaff();
  };

  const handleUnlinkHelperFromFlat = async (staffId) => {
    const next = linkedStaffIds.filter((id) => id !== staffId);
    setLinkedStaffIds(next);
    await setTenantItem(societyId, flatId, "linked_staff_ids", next);
    await mobileApiRequest(`/api/admin/staff/${staffId}/link-flat`, {
      method: "DELETE",
      body: JSON.stringify({
        flat_number: `${activeFlat.wing_name}-${activeFlat.flat_number}`,
      }),
    });
    fetchMemberStaff();
  };

  const handleAddNewStaff = async (payload) => {
    const res = await mobileApiRequest("/api/admin/staff", {
      method: "POST",
      body: JSON.stringify({
        ...payload,
        flat_id: flatId,
        flat_number: `${activeFlat.wing_name}-${activeFlat.flat_number}`,
      }),
    });
    if (!res?.ok) {
      Alert.alert("Error", res?.data?.error || res?.data?.message || "Failed to register daily staff");
      return false;
    }
    const createdStaffId = res?.data?.data?.staff_id;
    if (createdStaffId && !linkedStaffIds.includes(createdStaffId)) {
      const next = [...linkedStaffIds, createdStaffId];
      setLinkedStaffIds(next);
      await setTenantItem(societyId, flatId, "linked_staff_ids", next);
    }
    showToast({
      type: "success",
      message: "Staff submitted for Admin approval. 4-digit code will appear once approved.",
    });
    await fetchMemberStaff();
    return true;
  };

  /**
   * Optimistic Amenity Booking with Rollback + Toast
   */
  const handleBookAmenityOptimistic = async (payload) => {
    const newBooking = {
      id: `bk_${Date.now()}`,
      ...payload,
      status: payload.rental_fee > 0 ? "CONFIRMED" : "CONFIRMED",
      created_at: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    };

    return runOptimistic({
      applyOptimistic: () => {
        const previous = amenityBookings;
        const next = [newBooking, ...previous];
        setAmenityBookings(next);
        return previous;
      },
      rollback: (previous) => {
        setAmenityBookings(previous);
      },
      action: async () => {
        const apiRes = await mobileApiRequest("/api/member/amenities/bookings", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        if (!apiRes?.ok || !apiRes.data?.success) {
          throw new Error(apiRes?.data?.message || "Amenity booking failed");
        }
        const saved = apiRes.data.data || newBooking;
        const next = [saved, ...amenityBookings];
        setAmenityBookings(next);
        await setTenantItem(societyId, flatId, "amenity_bookings", next);
        return { ok: true };
      },
      commit: () => {
        showToast({
          type: "success",
          message: `${payload.amenity_name} booked for ${payload.slot}!`,
        });
      },
      errorMessage: "Amenity reservation failed. Reverted.",
    });
  };

  const handlePaymentConfirmed = async (invoiceId, receipt) => {
    const nextBills = billsData.map((b) =>
      String(b.invoice_id || b.id) === String(invoiceId)
        ? { ...b, status: "PAID" }
        : b
    );
    const nextHistory = [receipt, ...paymentHistory];
    setBillsData(nextBills);
    setPaymentHistory(nextHistory);
    await Promise.all([
      setTenantItem(societyId, flatId, "cached_bills", nextBills),
      setTenantItem(societyId, flatId, "payment_history", nextHistory),
    ]);
  };

  const handleAddVehicle = async (veh) => {
    try {
      const apiRes = await mobileApiRequest("/api/member/vehicles", {
        method: "POST",
        body: JSON.stringify(veh),
      });
      if (!apiRes?.ok || !apiRes.data?.success) {
        showToast({
          type: "error",
          message: apiRes?.data?.message || "Failed to register vehicle.",
        });
        return;
      }
      const saved = apiRes.data.data || veh;
      const next = [saved, ...vehicles];
      setVehicles(next);
      await setTenantItem(societyId, flatId, "vehicles", next);
      showToast({ type: "success", message: "Vehicle submitted for RFID verification." });
    } catch (err) {
      showToast({ type: "error", message: "Network error registering vehicle." });
    }
  };

  const handleReserveVisitorParking = async (pass) => {
    try {
      const apiRes = await mobileApiRequest("/api/member/visitor-parking", {
        method: "POST",
        body: JSON.stringify(pass),
      });
      if (!apiRes?.ok || !apiRes.data?.success) {
        showToast({
          type: "error",
          message: apiRes?.data?.message || "Failed to reserve visitor parking.",
        });
        return;
      }
      const saved = apiRes.data.data || pass;
      const next = [saved, ...visitorParkingPasses];
      setVisitorParkingPasses(next);
      await setTenantItem(societyId, flatId, "visitor_parking", next);
      showToast({ type: "success", message: `Visitor parking reserved (${saved.bay_code}).` });
    } catch (err) {
      showToast({ type: "error", message: "Network error reserving visitor parking." });
    }
  };

  const handleCastPollVote = async (pollId, selectedOptionIds) => {
    const numericPollId = Number(pollId);
    const isBackendPoll = Number.isInteger(numericPollId) && numericPollId > 0;
    if (isBackendPoll) {
      const voteRes = await mobileApiRequest(`/api/community/polls/${numericPollId}/vote`, {
        method: "POST",
        body: JSON.stringify({
          option_ids: selectedOptionIds.map((id) => Number(id)),
        }),
      });
      if (!voteRes?.ok || !voteRes.data?.success) {
        showToast({
          type: "error",
          message: voteRes?.data?.message || "Could not record vote.",
        });
        return;
      }
      await fetchCommunityEngagement();
    }
    const next = { ...pollVotes, [pollId]: selectedOptionIds };
    setPollVotes(next);
    await setTenantItem(societyId, flatId, "poll_votes", next);
    showToast({
      type: "success",
      message: `Vote recorded for Flat ${activeFlat.wing_name}-${activeFlat.flat_number}.`,
    });
  };

  // Push Notification Deep Linking + Foreground Resume Sync
  useEffect(() => {
    if (Platform.OS === "web") {
      return undefined;
    }

    const routeDeepLinkFromNotification = (data) => {
      const eventType = data?.event_type;
      if (!eventType || eventType === "WALKIN_APPROVAL_REQUEST") {
        setActiveTab("home");
        fetchPendingVisitors();
        fetchHistory();
      } else if (eventType === "HELPER_CHECKIN" || eventType === "STAFF_CHECKIN") {
        setActiveTab("staff");
        fetchMemberStaff();
      } else if (eventType === "OVERDUE_BILL" || eventType === "BILLING_OVERDUE") {
        setActiveTab("bills");
        fetchBills(flatId);
        setAutoOpenPaymentSignal((s) => s + 1);
      } else if (eventType === "TICKET_STATUS_CHANGE" || eventType === "HELPDESK_UPDATE") {
        setActiveTab("helpdesk");
        if (data?.ticket_id) setFocusedTicketId(data.ticket_id);
        fetchHelpdesk();
      }
    };

    const receivedSubscription = Notifications.addNotificationReceivedListener(
      (incomingNotification) => {
        const data = incomingNotification?.request?.content?.data;
        if (!data?.event_type || data.event_type === "WALKIN_APPROVAL_REQUEST") {
          fetchPendingVisitors();
          fetchHistory();
        } else if (data.event_type === "HELPER_CHECKIN" || data.event_type === "STAFF_CHECKIN") {
          fetchMemberStaff();
        }
      }
    );

    const responseSubscription = Notifications.addNotificationResponseReceivedListener(
      (notificationResponse) => {
        const data = notificationResponse?.notification?.request?.content?.data;
        routeDeepLinkFromNotification(data);
      }
    );

    const appStateSubscription = AppState.addEventListener("change", (nextAppState) => {
      if (nextAppState === "active") {
        fetchPendingVisitors();
        fetchHistory();
      }
    });

    return () => {
      receivedSubscription.remove();
      responseSubscription.remove();
      appStateSubscription.remove();
    };
  }, [flatId]);

  const fetchPendingVisitors = async () => {
    const res = await mobileApiRequest("/api/member/pending-visitors");
    if (res.ok && res.data?.data) {
      setPendingVisitors(res.data.data);
    }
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
        mobileApiRequest("/api/member/committee/overview").then((r) => {
          if (r.ok && r.data?.data) setCommitteeOverview(r.data.data);
        })
      );
    }
    if (canAccessMobileFeature("society_visitors")) {
      requestTasks.push(
        mobileApiRequest("/api/member/committee/visitors").then((r) => {
          if (r.ok && r.data?.data) setCommitteeVisitors(r.data.data);
        })
      );
    }
    if (canAccessMobileFeature("society_notices")) {
      requestTasks.push(
        mobileApiRequest("/api/member/committee/notices").then((r) => {
          if (r.ok && r.data?.data) setCommitteeNotices(r.data.data);
        })
      );
    } else {
      requestTasks.push(
        mobileApiRequest("/api/member/notices").then((r) => {
          if (r.ok && r.data?.data) setCommitteeNotices(r.data.data);
        })
      );
    }
    if (canAccessMobileFeature("maintenance_approvals")) {
      requestTasks.push(
        mobileApiRequest("/api/member/committee/payment-submissions?status=PENDING").then((r) => {
          if (r.ok && r.data?.data) setCommitteePaymentSubmissions(r.data.data);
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
      Alert.alert("Failed", publishResponse.data?.message || "Could not publish notice.");
    }
  };

  const handleDecision = async (visitLogId, decision) => {
    const res = await mobileApiRequest("/api/member/decide-visitor", {
      method: "POST",
      body: JSON.stringify({ visit_log_id: visitLogId, decision }),
    });
    if (res.ok) {
      await dismissGateNotification(visitLogId);
      setPendingVisitors((prev) => prev.filter((v) => v.visit_log_id !== visitLogId));
      fetchHistory();
    }
  };

  useEffect(() => {
    const unsubscribeDecisionSync = subscribeToGateDecisionSync((visitLogId) => {
      setPendingVisitors((prev) =>
        prev.filter((v) => Number(v.visit_log_id) !== Number(visitLogId))
      );
      fetchHistory();
    });
    return () => {
      unsubscribeDecisionSync?.();
    };
  }, [fetchHistory]);

  const handleCreatePreApproval = async () => {
    if (!guestName.trim()) {
      Alert.alert("Input Required", "Please enter the expected visitor's name.");
      return;
    }
    const res = await mobileApiRequest("/api/member/pre-approve-guest", {
      method: "POST",
      body: JSON.stringify({
        expected_visitor_name: guestName.trim(),
        visitor_category: "GUEST",
        valid_hours: 12,
      }),
    });
    if (res.ok && res.data?.data) {
      setQrImageLoaded(false);
      setCreatedPass(res.data.data);
      setGuestName("");
      fetchHistory();
    }
  };

  const handleShareOnWhatsApp = async () => {
    if (!createdPass || sharingPass) return;
    setSharingPass(true);
    const qrImageUrl = `https://api.qrserver.com/v1/create-qr-code/?size=400x400&format=png&data=${encodeURIComponent(
      createdPass.passcode
    )}`;
    try {
      let imageFileUri = null;
      if (qrImageLoaded && qrPassCardRef.current) {
        try {
          imageFileUri = await captureRef(qrPassCardRef, {
            format: "png",
            quality: 1.0,
            result: "tmpfile",
          });
        } catch (captureErr) {
          console.log("ViewShot fallback:", captureErr);
        }
      }
      if (!imageFileUri) {
        const targetFile = new File(Paths.cache, `smartnivas_qr_${createdPass.passcode}.png`);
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
      }
    } catch (err) {
      Alert.alert("Share Failed", "Could not prepare the QR pass image.");
    } finally {
      setSharingPass(false);
    }
  };

  const handleQuickNavigate = (target) => {
    if (target === "notices" || target === "polls" || target === "documents") {
      setCommunityInitialSection(target);
      setActiveTab("community");
      return;
    }
    if (target === "bills") fetchBills(flatId);
    if (target === "helpdesk") fetchHelpdesk();
    if (target === "staff") fetchMemberStaff();
    setActiveTab(target);
  };

  // Derived metrics for Home Dashboard
  const unpaidInvoices = billsData.filter(
    (b) => String(b.status || "").toUpperCase() !== "PAID"
  );
  const totalDueAmount = unpaidInvoices.reduce(
    (sum, b) => sum + Number(b.total_amount ?? b.amount ?? 0),
    0
  );
  const nextDueDate = unpaidInvoices[0]?.due_date || "No Dues";
  const activeComplaintsCount = tickets.filter(
    (t) => !["CLOSED", "RESOLVED"].includes(String(t.status || "").toUpperCase())
  ).length;

  const TAB_TITLES = {
    home: currentUser?.full_name || "Resident Portal",
    bills: "Maintenance & Billing",
    helpdesk: "Helpdesk & Complaints",
    staff: "Daily Staff & Helpers",
    family: "Family & Flat Members",
    amenities: "Amenity Booking",
    vehicles: "Vehicles & Parking",
    community: "Notices, Polls & Docs",
    preapprove: "Visitor Pre-Approval",
    history: "Visitor & Gate Logs",
    committee: accessProfile.is_admin_role ? "Admin Console" : "Committee",
  };

  return (
    <SafeAreaView testID="resident-member-home-screen" style={styles.safeArea} edges={["top", "left", "right"]}>
      <ToastBanner toast={toast} onDismiss={() => setToast(null)} />

      {/* Header (Aligned with Society Web Admin Top Bar) */}
      <View style={styles.header}>
        <View style={styles.headerBrandRow}>
          {activeTab !== "home" ? (
            <TouchableOpacity
              testID="member-header-back-btn"
              accessibilityLabel="Back to Home"
              onPress={() => setActiveTab("home")}
              style={styles.headerBackBtn}
            >
              <Ionicons name="arrow-back" size={18} color={COLORS.inkPrimary} />
            </TouchableOpacity>
          ) : (
            <View style={styles.headerLogoBadge}>
              <Image
                source={require("../../../assets/smartnivas_mark.png")}
                style={{ width: 20, height: 20 }}
                resizeMode="contain"
              />
            </View>
          )}
          <View style={{ flex: 1 }}>
            <Text testID="member-header-subtitle" style={styles.headerSub}>
              SMARTNIVAS ·{" "}
              {accessProfile.is_committee_member
                ? `${(accessProfile.portfolio_title || "COMMITTEE").toUpperCase()} · ${(accessProfile.role_name || "MEMBER").toUpperCase()}`
                : "RESIDENT PORTAL"}
            </Text>
            <Text testID="member-header-title" style={styles.headerName} numberOfLines={1}>
              {TAB_TITLES[activeTab] || "Resident Portal"}
            </Text>
          </View>
          {activeFlatDisplayLabel ? (
            <View testID="member-header-flat-pill" style={styles.headerFlatPill}>
              <Text style={styles.headerFlatPillText}>
                {activeFlatDisplayLabel}
              </Text>
            </View>
          ) : null}
        </View>
        <TouchableOpacity testID="member-logout-btn" accessibilityLabel="Logout" onPress={onLogout} style={styles.logoutBtn}>
          <Ionicons name="log-out-outline" size={20} color={COLORS.inkMuted} />
        </TouchableOpacity>
      </View>

      {/* PENDING GATE NOTIFICATION POPUP CARD WITH VISITOR PHOTO */}
      {pendingVisitors.length > 0 && (
        <View testID="member-pending-visitors-banner" style={styles.alertBannerContainer}>
          <View style={styles.alertTitleRow}>
            <Ionicons name="notifications" size={18} color="#78350f" />
            <Text style={styles.alertTitleText}>
              VISITOR AT THE GATE ({pendingVisitors.length})
            </Text>
          </View>
          {pendingVisitors.map((v) => (
            <View key={v.visit_log_id} testID={`member-pending-visitor-card-${v.visit_log_id}`} style={styles.visitorAlertCard}>
              <View style={styles.visitorInfoRow}>
                {v.visitor_photo_url ? (
                  <Image
                    source={{ uri: v.visitor_photo_url }}
                    style={styles.visitorFacePhoto}
                  />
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
                </View>
              </View>
              <View style={styles.actionButtonsRow}>
                <TouchableOpacity
                  testID={`member-pending-allow-btn-${v.visit_log_id}`}
                  style={styles.allowButton}
                  onPress={() => handleDecision(v.visit_log_id, "APPROVED")}
                >
                  <Ionicons name="checkmark" size={16} color="#ffffff" />
                  <Text style={styles.actionButtonText}>Allow</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  testID={`member-pending-at-gate-btn-${v.visit_log_id}`}
                  style={styles.gateButton}
                  onPress={() => handleDecision(v.visit_log_id, "LEAVE_AT_GATE")}
                >
                  <Ionicons name="cube-outline" size={16} color="#ffffff" />
                  <Text style={styles.actionButtonText}>At Gate</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  testID={`member-pending-deny-btn-${v.visit_log_id}`}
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

      {/* Main Content */}
      <ScrollView contentContainerStyle={styles.bodyScroll}>
        {activeTab === "home" && (
          <HomeDashboardSection
            flats={availableFlats}
            activeFlat={activeFlat}
            onSelectFlat={handleSelectFlat}
            totalDueAmount={totalDueAmount}
            nextDueDate={nextDueDate}
            activeComplaintsCount={activeComplaintsCount}
            liveHelpers={Object.values(liveStaffMap)}
            recentVisits={history.visits || []}
            societyAds={societyAds}
            onTrackAdEvent={handleTrackAdEvent}
            onSubmitAdFeedback={handleSubmitAdFeedback}
            onPayNow={() => {
              fetchBills(flatId);
              setAutoOpenPaymentSignal((s) => s + 1);
              setActiveTab("bills");
            }}
            onNavigate={handleQuickNavigate}
          />
        )}

        {activeTab === "bills" && (
          <MaintenancePaymentsSection
            bills={billsData}
            paymentHistory={paymentHistory}
            noticeCircular={noticeCircular}
            loading={quickTabLoading}
            autoOpenPaymentSignal={autoOpenPaymentSignal}
            onPaymentConfirmed={handlePaymentConfirmed}
            onPaymentProofSubmitted={() => fetchBills(flatId)}
            showToast={showToast}
          />
        )}

        {activeTab === "helpdesk" && (
          <HelpdeskComplaintsSection
            categories={categories}
            tickets={tickets}
            loading={quickTabLoading}
            focusedTicketId={focusedTicketId}
            onCreateTicketOptimistic={handleCreateTicketOptimistic}
            onCloseResolvedTicket={handleCloseResolvedTicket}
          />
        )}

        {activeTab === "staff" && (
          <DailyStaffHelpersSection
            dailyStaff={dailyStaff}
            liveStaffMap={liveStaffMap}
            attendanceLogs={staffAttendanceLogs}
            linkedStaffIds={linkedStaffIds}
            activeFlatLabel={activeFlatDisplayLabel || "My Flat"}
            loading={quickTabLoading}
            onLinkHelperToFlat={handleLinkHelperToFlat}
            onUnlinkHelperFromFlat={handleUnlinkHelperFromFlat}
            onAddNewStaff={handleAddNewStaff}
          />
        )}

        {activeTab === "family" && (
          <FamilyMembersSection
            activeFlat={activeFlat}
            showToast={showToast}
            onOpenChangePassword={() => {
              setCurrentPasswordInput("");
              setNewPasswordInput("");
              setConfirmPasswordInput("");
              setPasswordModalOpen(true);
            }}
          />
        )}

        {activeTab === "amenities" && (
          <AmenityBookingSection
            bookings={amenityBookings}
            onBookAmenityOptimistic={handleBookAmenityOptimistic}
          />
        )}

        {activeTab === "vehicles" && (
          <VehicleParkingSection
            vehicles={vehicles}
            visitorParkingPasses={visitorParkingPasses}
            onAddVehicle={handleAddVehicle}
            onReserveVisitorParking={handleReserveVisitorParking}
          />
        )}

        {activeTab === "community" && (
          <NoticesPollsDocsSection
            initialSection={communityInitialSection}
            forceNoticesSignal={noticeDeepLinkSignal}
            focusedNoticeId={focusedNoticeId}
            societyNotices={committeeNotices}
            societyPolls={societyPolls}
            societyDocuments={societyDocuments}
            residentType={currentUser?.resident_type || "OWNER"}
            pollVotes={pollVotes}
            onCastVote={handleCastPollVote}
            activeFlatLabel={`${activeFlat.wing_name}-${activeFlat.flat_number}`}
          />
        )}

        {activeTab === "preapprove" && (
          <View testID="member-preapprove-screen" style={styles.preApproveForm}>
            <Text style={styles.formTitle}>Generate Guest Passcode & QR</Text>
            {createdPass ? (
              <View testID="member-preapprove-pass-card" style={styles.passcodeBadgeCard}>
                <View
                  ref={qrPassCardRef}
                  collapsable={false}
                  style={styles.shareablePassCard}
                >
                  <Text style={styles.passBrandTag}>SMART NIVAS · GATE PASS</Text>
                  <Text style={styles.passcodeCardHeader}>
                    Guest Pass for {createdPass.visitor_name}
                  </Text>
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
                  <Text testID="member-preapprove-passcode" style={styles.passcodeBigNumber}>{createdPass.passcode}</Text>
                  <Text style={styles.passcodeExpiry}>Valid for next 12 hours · Show at Gate</Text>
                </View>
                <TouchableOpacity
                  testID="member-preapprove-whatsapp-btn"
                  style={styles.whatsappShareButton}
                  onPress={handleShareOnWhatsApp}
                  disabled={sharingPass}
                >
                  <Ionicons name="logo-whatsapp" size={18} color="#ffffff" />
                  <Text style={styles.whatsappButtonText}>
                    {sharingPass ? "Preparing QR Image..." : "Share QR Image on WhatsApp"}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  testID="member-preapprove-new-pass-btn"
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
              testID="member-preapprove-guest-name-input"
              style={styles.formInput}
              placeholder="e.g. Anand Sharma"
              placeholderTextColor="#94a3b8"
              value={guestName}
              onChangeText={setGuestName}
            />
            <TouchableOpacity testID="member-preapprove-generate-btn" style={styles.generateButton} onPress={handleCreatePreApproval}>
              <Ionicons name="qr-code-outline" size={18} color="#ffffff" style={{ marginRight: 6 }} />
              <Text style={styles.generateButtonText}>Generate Passcode & QR Pass</Text>
            </TouchableOpacity>
          </View>
        )}

        {activeTab === "history" && (
          <View testID="member-history-screen" style={styles.historyListContainer}>
            <Text style={styles.formTitle}>Full Visit & Passcode History</Text>
            {(history.visits || []).map((item) => (
              <View key={item.visit_log_id} testID={`member-history-item-${item.visit_log_id}`} style={styles.historyFullCard}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.historyName}>{item.visitor_full_name}</Text>
                  <Text style={{ fontSize: 12, color: "#64748b", marginTop: 2 }}>
                    {item.visitor_category}
                    {item.decided_by_name
                      ? ` · By ${item.decided_by_name}${
                          item.decided_by_relation
                            ? ` (${item.decided_by_relation.replace(/_/g, " ")})`
                            : ""
                        }`
                      : ""}
                  </Text>
                  <Text style={styles.historyTime}>
                    {item.visitor_category} · {new Date(item.created_at).toLocaleDateString()}
                  </Text>
                </View>
                <Text style={styles.historyFullStatus}>{item.approval_status}</Text>
              </View>
            ))}
          </View>
        )}

        {activeTab === "committee" && hasCommitteeMobileAccess && (
          <View testID="member-committee-screen" style={{ gap: 14 }}>
            <View testID="member-committee-banner" style={styles.committeeBanner}>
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
            {committeeLoading && <ActivityIndicator size="small" color="#2563EB" />}
            {canAccessMobileFeature("society_overview") && committeeOverview && (
              <View testID="member-committee-overview-card" style={styles.noticesCard}>
                <Text style={styles.formTitle}>Society Overview</Text>
                <View style={styles.committeeStatsGrid}>
                  <View style={styles.committeeStatBox}>
                    <Text style={styles.committeeStatVal}>{committeeOverview.total_flats ?? "—"}</Text>
                    <Text style={styles.committeeStatLabel}>Total Flats</Text>
                  </View>
                  <View style={styles.committeeStatBox}>
                    <Text style={styles.committeeStatVal}>{committeeOverview.total_residents ?? "—"}</Text>
                    <Text style={styles.committeeStatLabel}>Residents</Text>
                  </View>
                  <View style={styles.committeeStatBox}>
                    <Text style={styles.committeeStatVal}>{committeeOverview.today_visitors ?? "—"}</Text>
                    <Text style={styles.committeeStatLabel}>Today Visitors</Text>
                  </View>
                </View>
              </View>
            )}
            {canAccessMobileFeature("maintenance_approvals") && (
              <CommitteeMaintenanceApprovalsSection
                submissions={committeePaymentSubmissions}
                loading={committeeLoading}
                onRefresh={() => {
                  loadCommitteeTabData();
                  fetchBills(flatId);
                }}
                showToast={showToast}
              />
            )}
            {canAccessMobileFeature("society_notices") && (
              <View style={styles.noticesCard}>
                <Text style={styles.formTitle}>Publish Society Notice</Text>
                <TextInput
                  testID="committee-notice-title-input"
                  style={styles.committeeInput}
                  placeholder="Notice title..."
                  placeholderTextColor="#94a3b8"
                  value={newNoticeTitle}
                  onChangeText={setNewNoticeTitle}
                />
                <TextInput
                  testID="committee-notice-body-input"
                  style={[styles.committeeInput, { minHeight: 70, textAlignVertical: "top" }]}
                  placeholder="Write circular details..."
                  placeholderTextColor="#94a3b8"
                  multiline
                  value={newNoticeBody}
                  onChangeText={setNewNoticeBody}
                />
                <TouchableOpacity
                  testID="committee-notice-publish-btn"
                  style={styles.committeePrimaryBtn}
                  onPress={handlePublishCommitteeNotice}
                  disabled={publishingNotice}
                >
                  <Text style={styles.committeePrimaryBtnText}>
                    {publishingNotice ? "Publishing..." : "Publish Society Notice"}
                  </Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        )}
      </ScrollView>

      {/* Bottom Tabs */}
      <View
        testID="member-bottom-nav"
        style={[
          styles.bottomNav,
          { paddingBottom: Math.max(safeAreaInsets.bottom, 8) },
        ]}
      >
        <TouchableOpacity testID="member-bottom-nav-home" style={styles.navItem} onPress={() => setActiveTab("home")}>
          <Ionicons name="home" size={19} color={activeTab === "home" ? COLORS.primary : "#94a3b8"} />
          <Text style={[styles.navText, activeTab === "home" && styles.navTextActive]}>Home</Text>
        </TouchableOpacity>

        <TouchableOpacity
          testID="member-bottom-nav-bills"
          style={styles.navItem}
          onPress={() => {
            setActiveTab("bills");
            fetchBills(flatId);
          }}
        >
          <Ionicons name="receipt" size={19} color={activeTab === "bills" ? COLORS.primary : "#94a3b8"} />
          <Text style={[styles.navText, activeTab === "bills" && styles.navTextActive]}>Bills</Text>
        </TouchableOpacity>

        <TouchableOpacity
          testID="member-bottom-nav-helpdesk"
          style={styles.navItem}
          onPress={() => {
            setActiveTab("helpdesk");
            fetchHelpdesk();
          }}
        >
          <Ionicons name="construct" size={19} color={activeTab === "helpdesk" ? COLORS.primary : "#94a3b8"} />
          <Text style={[styles.navText, activeTab === "helpdesk" && styles.navTextActive]}>Helpdesk</Text>
        </TouchableOpacity>

        <TouchableOpacity
          testID="member-bottom-nav-staff"
          style={styles.navItem}
          onPress={() => {
            setActiveTab("staff");
            fetchMemberStaff();
          }}
        >
          <Ionicons name="people" size={19} color={activeTab === "staff" ? COLORS.primary : "#94a3b8"} />
          <Text style={[styles.navText, activeTab === "staff" && styles.navTextActive]}>Staff</Text>
        </TouchableOpacity>

        <TouchableOpacity
          testID="member-bottom-nav-notices"
          style={styles.navItem}
          onPress={() => setActiveTab("community")}
        >
          <Ionicons name="megaphone" size={19} color={activeTab === "community" ? COLORS.primary : "#94a3b8"} />
          <Text style={[styles.navText, activeTab === "community" && styles.navTextActive]}>Notices</Text>
        </TouchableOpacity>

        {hasCommitteeMobileAccess && (
          <TouchableOpacity
            testID="member-bottom-nav-committee"
            style={styles.navItem}
            onPress={() => {
              setActiveTab("committee");
              loadCommitteeTabData();
            }}
          >
            <Ionicons
              name="shield-checkmark"
              size={19}
              color={activeTab === "committee" ? COLORS.primary : "#94a3b8"}
            />
            <Text style={[styles.navText, activeTab === "committee" && styles.navTextActive]}>
              {accessProfile.is_admin_role ? "Admin" : "Committee"}
            </Text>
          </TouchableOpacity>
        )}
      </View>

      {/* First-Time Password Creation / Change Password Modal */}
      <Modal
        visible={passwordModalOpen}
        animationType="fade"
        transparent={true}
        onRequestClose={() => setPasswordModalOpen(false)}
      >
        <View
          style={{
            flex: 1,
            backgroundColor: "rgba(15, 23, 42, 0.5)",
            justifyContent: "center",
            padding: 20,
          }}
        >
          <View
            testID="member-password-modal"
            style={{
              backgroundColor: "#ffffff",
              borderRadius: 16,
              padding: 20,
              borderWidth: 1,
              borderColor: COLORS.borderSubtle,
            }}
          >
            <View
              style={{
                flexDirection: "row",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: 8,
              }}
            >
              <Text testID="member-password-modal-title" style={{ fontSize: 17, fontWeight: "700", color: COLORS.inkPrimary }}>
                {isPasswordAlreadySet ? "Change Password" : "Create Your Password"}
              </Text>
              <TouchableOpacity testID="member-password-modal-close-btn" onPress={() => setPasswordModalOpen(false)}>
                <Ionicons name="close" size={22} color={COLORS.inkMuted} />
              </TouchableOpacity>
            </View>
            <Text style={{ fontSize: 13, color: COLORS.inkMuted, marginBottom: 14 }}>
              {isPasswordAlreadySet
                ? "Enter your current password and choose a new password."
                : "Set a password so you can also sign in with Mobile + Password anytime."}
            </Text>

            {isPasswordAlreadySet ? (
              <>
                <Text style={styles.inputLabel}>Current Password</Text>
                <TextInput
                  testID="member-current-password-input"
                  style={styles.formInput}
                  placeholder="Current password"
                  placeholderTextColor="#94a3b8"
                  secureTextEntry
                  value={currentPasswordInput}
                  onChangeText={setCurrentPasswordInput}
                />
              </>
            ) : null}

            <Text style={styles.inputLabel}>New Password</Text>
            <TextInput
              testID="member-new-password-input"
              style={styles.formInput}
              placeholder="Minimum 6 characters"
              placeholderTextColor="#94a3b8"
              secureTextEntry
              value={newPasswordInput}
              onChangeText={setNewPasswordInput}
            />

            <Text style={styles.inputLabel}>Confirm Password</Text>
            <TextInput
              testID="member-confirm-password-input"
              style={styles.formInput}
              placeholder="Re-enter new password"
              placeholderTextColor="#94a3b8"
              secureTextEntry
              value={confirmPasswordInput}
              onChangeText={setConfirmPasswordInput}
            />

            <View style={{ flexDirection: "row", gap: 10, marginTop: 14 }}>
              <TouchableOpacity
                testID="member-password-cancel-btn"
                style={{
                  flex: 1,
                  paddingVertical: 12,
                  borderRadius: 10,
                  borderWidth: 1,
                  borderColor: COLORS.borderStrong,
                  alignItems: "center",
                }}
                onPress={() => setPasswordModalOpen(false)}
                disabled={savingPassword}
              >
                <Text style={{ fontWeight: "700", color: COLORS.inkSecondary }}>
                  {isPasswordAlreadySet ? "Cancel" : "Skip for Now"}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                testID="member-password-save-btn"
                style={{
                  flex: 1,
                  paddingVertical: 12,
                  borderRadius: 10,
                  backgroundColor: COLORS.primary,
                  alignItems: "center",
                }}
                onPress={handleSaveAccountPassword}
                disabled={savingPassword}
              >
                {savingPassword ? (
                  <ActivityIndicator color="#ffffff" />
                ) : (
                  <Text style={{ fontWeight: "700", color: "#ffffff" }}>
                    Save Password
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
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
  headerBrandRow: { flex: 1, flexDirection: "row", alignItems: "center", gap: 10 },
  headerBackBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: COLORS.surfaceMuted,
    alignItems: "center",
    justifyContent: "center",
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
  headerName: { color: COLORS.inkPrimary, fontSize: 15, fontWeight: "800", marginTop: 1 },
  headerFlatPill: {
    backgroundColor: COLORS.primaryTint,
    borderWidth: 1,
    borderColor: "#BFDBFE",
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
    marginRight: 6,
  },
  headerFlatPillText: { color: COLORS.primary, fontSize: 11, fontWeight: "800" },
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
  actionButtonsRow: { flexDirection: "row", gap: 8, marginTop: 14, paddingTop: 12, borderTopWidth: 1, borderTopColor: "#f1f5f9" },
  allowButton: { flex: 1, backgroundColor: "#059669", height: 42, borderRadius: 12, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 4 },
  gateButton: { flex: 1, backgroundColor: "#0f172a", height: 42, borderRadius: 12, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 4 },
  denyButton: { flex: 1, backgroundColor: "#dc2626", height: 42, borderRadius: 12, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 4 },
  actionButtonText: { color: "#ffffff", fontSize: 12, fontWeight: "700" },
  bodyScroll: { padding: 16, paddingBottom: 24 },
  preApproveForm: { backgroundColor: "#ffffff", borderRadius: 20, padding: 20, borderWidth: 1, borderColor: "#e2e8f0" },
  formTitle: { color: "#0f172a", fontSize: 16, fontWeight: "800", marginBottom: 16 },
  passcodeBadgeCard: { backgroundColor: "#2563EB", padding: 20, borderRadius: 24, alignItems: "center", marginBottom: 20 },
  shareablePassCard: { backgroundColor: "#2563EB", width: "100%", paddingVertical: 14, paddingHorizontal: 12, borderRadius: 18, alignItems: "center" },
  passBrandTag: { color: "#a5b4fc", fontSize: 10, fontWeight: "900", letterSpacing: 1.2, marginBottom: 4 },
  passcodeCardHeader: { color: "#e0e7ff", fontSize: 14, fontWeight: "700", textAlign: "center" },
  qrContainer: { backgroundColor: "#ffffff", padding: 12, borderRadius: 16, marginVertical: 12 },
  passcodeBigNumber: { color: "#fcd34d", fontSize: 34, fontWeight: "900", letterSpacing: 8, marginBottom: 4 },
  passcodeExpiry: { color: "#c7d2fe", fontSize: 11, marginBottom: 14 },
  whatsappShareButton: { backgroundColor: "#25D366", flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, width: "100%", height: 46, borderRadius: 14, marginBottom: 8 },
  whatsappButtonText: { color: "#ffffff", fontWeight: "800", fontSize: 14 },
  newPassBtn: { marginTop: 6, paddingHorizontal: 12, paddingVertical: 6 },
  newPassBtnText: { color: "#c7d2fe", fontSize: 12, fontWeight: "600" },
  inputLabel: { color: "#475569", fontSize: 12, fontWeight: "600", marginBottom: 6 },
  formInput: { backgroundColor: "#f8fafc", borderWidth: 1, borderColor: "#e2e8f0", height: 46, borderRadius: 12, paddingHorizontal: 12, fontSize: 14, color: "#0f172a", marginBottom: 16 },
  generateButton: { backgroundColor: "#2563EB", height: 48, borderRadius: 14, flexDirection: "row", alignItems: "center", justifyContent: "center" },
  generateButtonText: { color: "#ffffff", fontSize: 14, fontWeight: "700" },
  historyListContainer: { backgroundColor: "#ffffff", borderRadius: 20, padding: 16 },
  historyFullCard: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: "#f1f5f9" },
  historyName: { color: "#0f172a", fontSize: 13, fontWeight: "700" },
  historyTime: { color: "#94a3b8", fontSize: 11, marginTop: 2 },
  historyFullStatus: { fontSize: 11, fontWeight: "700", color: "#64748b" },
  noticesCard: { backgroundColor: "#ffffff", borderRadius: 20, padding: 16, borderWidth: 1, borderColor: "#e2e8f0" },
  committeeBanner: { backgroundColor: "#eef2ff", borderWidth: 1, borderColor: "#c7d2fe", borderRadius: 16, padding: 14, flexDirection: "row", alignItems: "center" },
  committeeBannerTitle: { color: "#1e1b4b", fontSize: 14, fontWeight: "800" },
  committeeBannerSub: { color: "#4338ca", fontSize: 11, fontWeight: "600", marginTop: 2 },
  committeeStatsGrid: { flexDirection: "row", gap: 10, marginTop: 8 },
  committeeStatBox: { flex: 1, backgroundColor: "#f8fafc", borderWidth: 1, borderColor: "#e2e8f0", borderRadius: 12, padding: 12, alignItems: "center" },
  committeeStatVal: { fontSize: 18, fontWeight: "800", color: "#0f172a" },
  committeeStatLabel: { fontSize: 11, fontWeight: "600", color: "#64748b", marginTop: 2 },
  committeeInput: { backgroundColor: "#f8fafc", borderWidth: 1, borderColor: "#cbd5e1", borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 13, color: "#0f172a", marginBottom: 10 },
  committeePrimaryBtn: { backgroundColor: "#2563eb", borderRadius: 10, paddingVertical: 12, alignItems: "center", marginBottom: 12 },
  committeePrimaryBtnText: { color: "#ffffff", fontSize: 13, fontWeight: "700" },
  bottomNav: {
    backgroundColor: "#ffffff",
    borderTopWidth: 1,
    borderTopColor: "#e2e8f0",
    flexDirection: "row",
    paddingTop: 10,
    paddingHorizontal: 8,
    justifyContent: "space-around",
  },
  navItem: { alignItems: "center" },
  navText: { fontSize: 10, color: "#94a3b8", fontWeight: "700", marginTop: 2 },
  navTextActive: { color: COLORS.primary },
});
