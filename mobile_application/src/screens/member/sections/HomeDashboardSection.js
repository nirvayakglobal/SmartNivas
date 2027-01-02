import React, { useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  Image,
  Modal,
  StyleSheet,
  Linking,
  ScrollView,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { COLORS, SHADOWS } from "../../../theme/enterpriseTheme";
import { MetricCard, StatusBadge } from "../../../components/member";
import { EMERGENCY_CONTACTS } from "../../../services/memberFeatureData";
import { formatFlatLabel } from "../../../services/memberStorageService";
import { BASE_API_URL } from "../../../services/apiClient";

const QUICK_ACTIONS = [
  { key: "bills", label: "Pay Maintenance", icon: "card-outline", color: "#2563EB", bg: "#EFF6FF", border: "#DBEAFE" },
  { key: "helpdesk", label: "Raise Complaint", icon: "construct-outline", color: "#DC2626", bg: "#FEF2F2", border: "#FECACA" },
  { key: "amenities", label: "Book Amenity", icon: "calendar-outline", color: "#7C3AED", bg: "#F3E8FF", border: "#E9D5FF" },
  { key: "staff", label: "Daily Staff", icon: "people-outline", color: "#059669", bg: "#ECFDF5", border: "#A7F3D0" },
  { key: "family", label: "Family Members", icon: "people-circle-outline", color: "#0D9488", bg: "#F0FDFA", border: "#99F6E4" },
  { key: "notices", label: "Notice Board", icon: "megaphone-outline", color: "#D97706", bg: "#FFFBEB", border: "#FDE68A" },
  { key: "vehicles", label: "Vehicles", icon: "car-outline", color: "#0284C7", bg: "#E0F2FE", border: "#BAE6FD" },
  { key: "polls", label: "Society Polls", icon: "bar-chart-outline", color: "#4F46E5", bg: "#EEF2FF", border: "#C7D2FE" },
  { key: "documents", label: "Documents", icon: "folder-open-outline", color: "#0F766E", bg: "#F0FDFA", border: "#99F6E4" },
];

export default function HomeDashboardSection({
  flats = [],
  activeFlat,
  onSelectFlat,
  totalDueAmount = 0,
  nextDueDate = "No Dues",
  activeComplaintsCount = 0,
  liveHelpers = [],
  recentVisits = [],
  societyAds = [],
  onTrackAdEvent,
  onSubmitAdFeedback,
  onPayNow,
  onNavigate,
}) {
  const [flatSheetOpen, setFlatSheetOpen] = useState(false);
  const [emergencyDrawerOpen, setEmergencyDrawerOpen] = useState(false);
  const [selectedAdDetail, setSelectedAdDetail] = useState(null);

  const resolveAdBannerUri = (rawImageUrl) => {
    if (!rawImageUrl) return null;
    if (rawImageUrl.startsWith("http://") || rawImageUrl.startsWith("https://") || rawImageUrl.startsWith("data:")) {
      return rawImageUrl;
    }
    return `${BASE_API_URL}${rawImageUrl.startsWith("/") ? "" : "/"}${rawImageUrl}`;
  };

  const handleOpenAdDetail = (adItem) => {
    setSelectedAdDetail(adItem);
    if (onTrackAdEvent) {
      onTrackAdEvent(adItem.ad_id, "CLICK");
    }
  };

  const handleFeedbackPress = async (adId, feedbackType) => {
    if (!onSubmitAdFeedback) return;
    await onSubmitAdFeedback(adId, feedbackType);
    setSelectedAdDetail((previousDetail) => {
      if (!previousDetail || previousDetail.ad_id !== adId) return previousDetail;
      const wasSameFeedback = previousDetail.my_feedback === feedbackType;
      if (wasSameFeedback) return previousDetail;
      const previousFeedback = previousDetail.my_feedback;
      let nextUsefulCount = Number(previousDetail.useful_count || 0);
      let nextNotUsefulCount = Number(previousDetail.not_useful_count || 0);
      if (feedbackType === "USEFUL") {
        nextUsefulCount += 1;
        if (previousFeedback === "NOT_USEFUL" && nextNotUsefulCount > 0) {
          nextNotUsefulCount -= 1;
        }
      } else {
        nextNotUsefulCount += 1;
        if (previousFeedback === "USEFUL" && nextUsefulCount > 0) {
          nextUsefulCount -= 1;
        }
      }
      return {
        ...previousDetail,
        useful_count: nextUsefulCount,
        not_useful_count: nextNotUsefulCount,
        my_feedback: feedbackType,
      };
    });
  };

  const handleCallEmergency = (phone) => {
    Linking.openURL(`tel:${phone}`).catch(() => {});
  };

  const hasAssignedFlats = Array.isArray(flats) && flats.length > 0;
  const formattedFlatLabel = formatFlatLabel(activeFlat) || (hasAssignedFlats ? "Select Flat" : "No Flat Assigned");

  return (
    <View>
      {/* 1. Compact Action-Ready Flat Switcher + SOS Strip (Web Admin Toolbar Style) */}
      <View style={styles.topControlRow}>
        <TouchableOpacity
          testID="member-flat-switcher-btn"
          style={[styles.flatSwitcherBar, SHADOWS.card]}
          onPress={() => hasAssignedFlats && setFlatSheetOpen(true)}
          activeOpacity={hasAssignedFlats ? 0.8 : 1}
        >
          <View style={styles.flatIconCircle}>
            <Ionicons name="business-outline" size={16} color={COLORS.primary} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.flatLabelCaption}>
              {hasAssignedFlats ? "ACTIVE UNIT" : "ACCOUNT SCOPE"}
            </Text>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
              <Text style={styles.flatLabelValue}>{formattedFlatLabel}</Text>
              {hasAssignedFlats ? (
                <StatusBadge
                  status={
                    activeFlat?.occupancy_type === "TENANT"
                      ? "RESIDENT_TENANT"
                      : "OWNER_ONLY"
                  }
                  label={activeFlat?.occupancy_type || "OWNER"}
                />
              ) : null}
            </View>
          </View>
          {hasAssignedFlats ? (
            <Ionicons name="chevron-down" size={16} color={COLORS.inkMuted} />
          ) : null}
        </TouchableOpacity>

        <TouchableOpacity
          testID="member-sos-btn"
          style={[styles.sosTriggerBtn, SHADOWS.card]}
          onPress={() => setEmergencyDrawerOpen(true)}
          activeOpacity={0.8}
        >
          <Ionicons name="call" size={15} color={COLORS.danger} />
          <Text style={styles.sosTriggerText}>SOS</Text>
        </TouchableOpacity>
      </View>

      {/* 2. Maintenance Due Banner (Enterprise Light Card matching Web Admin Overview Banner) */}
      <View style={[styles.dueBanner, SHADOWS.card]}>
        <View style={styles.dueLeftRow}>
          <View style={styles.dueIconBox}>
            <Ionicons name="wallet-outline" size={22} color={COLORS.primary} />
          </View>
          <View style={{ flex: 1 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <Text style={styles.dueBannerEyebrow}>Maintenance & Dues</Text>
              <StatusBadge
                status={totalDueAmount > 0 ? "UNPAID" : "PAID"}
                label={totalDueAmount > 0 ? "DUE" : "CLEARED"}
              />
            </View>
            <Text style={styles.dueBannerAmount}>
              ₹{Number(totalDueAmount || 0).toLocaleString("en-IN")}
            </Text>
            <Text style={styles.dueBannerDate}>
              {totalDueAmount > 0 ? `Due Date: ${nextDueDate}` : "All society dues cleared"}
            </Text>
          </View>
        </View>
        <TouchableOpacity
          testID="member-due-pay-now-btn"
          style={styles.payNowBtn}
          onPress={onPayNow}
          activeOpacity={0.85}
        >
          <Text style={styles.payNowBtnText}>
            {totalDueAmount > 0 ? "Pay Now" : "View Bills"}
          </Text>
          <Ionicons name="arrow-forward" size={14} color="#FFFFFF" />
        </TouchableOpacity>
      </View>

      {/* 3. KPI Summary Cards (2x2 Grid matching Web Admin KPI Tiles) */}
      <View style={styles.metricsGrid}>
        <MetricCard
          testID="member-kpi-outstanding-card"
          title="Outstanding"
          value={`₹${Number(totalDueAmount || 0).toLocaleString("en-IN")}`}
          subtitle={totalDueAmount > 0 ? `Due ${nextDueDate}` : "Up to date"}
          icon="receipt-outline"
          accentColor={totalDueAmount > 0 ? COLORS.danger : COLORS.success}
          accentBg={totalDueAmount > 0 ? COLORS.dangerBg : COLORS.successBg}
          accentBorder={totalDueAmount > 0 ? COLORS.dangerBorder : COLORS.successBorder}
          onPress={() => onNavigate("bills")}
        />
        <MetricCard
          testID="member-kpi-tickets-card"
          title="Active Tickets"
          value={String(activeComplaintsCount)}
          subtitle={activeComplaintsCount === 1 ? "Open complaint" : "Open complaints"}
          icon="alert-circle-outline"
          accentColor={COLORS.warning}
          accentBg={COLORS.warningBg}
          accentBorder={COLORS.warningBorder}
          onPress={() => onNavigate("helpdesk")}
        />
        <MetricCard
          testID="member-kpi-helpers-card"
          title="Helpers Inside"
          value={String(liveHelpers.length)}
          subtitle="Checked in at gate"
          icon="people-outline"
          accentColor={COLORS.success}
          accentBg={COLORS.successBg}
          accentBorder={COLORS.successBorder}
          onPress={() => onNavigate("staff")}
        />
        <MetricCard
          testID="member-kpi-due-date-card"
          title="Next Due Date"
          value={totalDueAmount > 0 ? nextDueDate : "Cleared"}
          subtitle="Monthly billing"
          icon="calendar-clear-outline"
          accentColor={COLORS.primary}
          accentBg={COLORS.primaryTint}
          accentBorder="#DBEAFE"
          onPress={() => onNavigate("bills")}
        />
      </View>

      {/* 4. Quick Action Grid (4x2) */}
      <View style={[styles.sectionCard, SHADOWS.card]}>
        <Text style={styles.sectionHeading}>SOCIETY MODULES</Text>
        <View style={styles.quickGrid}>
          {QUICK_ACTIONS.map((item) => (
            <TouchableOpacity
              testID={`member-quick-action-${item.key}`}
              key={item.key}
              style={styles.quickGridItem}
              onPress={() => onNavigate(item.key)}
              activeOpacity={0.75}
            >
              <View
                style={[
                  styles.quickGridIcon,
                  { backgroundColor: item.bg, borderColor: item.border },
                ]}
              >
                <Ionicons name={item.icon} size={19} color={item.color} />
              </View>
              <Text style={styles.quickGridLabel} numberOfLines={2}>
                {item.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {/* 5. Gate Passcode & Visitor Logs Quick Strip */}
      <View style={styles.gateActionsRow}>
        <TouchableOpacity
          testID="member-preapprove-quick-card"
          style={[styles.gateActionCard, SHADOWS.card]}
          onPress={() => onNavigate("preapprove")}
        >
          <View style={[styles.gateIconBox, { backgroundColor: COLORS.primaryTint, borderColor: "#DBEAFE" }]}>
            <Ionicons name="qr-code-outline" size={18} color={COLORS.primary} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.gateActionTitle}>Pre-Approve Guest</Text>
            <Text style={styles.gateActionSub}>Invite with QR / PIN</Text>
          </View>
          <Ionicons name="arrow-forward" size={14} color={COLORS.inkPlaceholder} />
        </TouchableOpacity>

        <TouchableOpacity
          testID="member-visitor-logs-quick-card"
          style={[styles.gateActionCard, SHADOWS.card]}
          onPress={() => onNavigate("history")}
        >
          <View style={[styles.gateIconBox, { backgroundColor: COLORS.successBg, borderColor: COLORS.successBorder }]}>
            <Ionicons name="time-outline" size={18} color={COLORS.success} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.gateActionTitle}>Visitor Logs</Text>
            <Text style={styles.gateActionSub}>Past entries & exits</Text>
          </View>
          <Ionicons name="arrow-forward" size={14} color={COLORS.inkPlaceholder} />
        </TouchableOpacity>
      </View>

      {/* 6. Sponsored Society Partners Carousel */}
      {societyAds.length > 0 && (
        <View style={[styles.sectionCard, SHADOWS.card]}>
          <View style={styles.cardHeaderRow}>
            <Text style={styles.sectionHeading}>SOCIETY PARTNERS &amp; OFFERS</Text>
            <View style={styles.sponsoredBadge}>
              <Text style={styles.sponsoredBadgeText}>SPONSORED</Text>
            </View>
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.adsCarouselRow}
          >
            {societyAds.map((adItem) => {
              const bannerImageUri = resolveAdBannerUri(adItem.banner_image_url);
              return (
                <TouchableOpacity
                  testID={`society-ad-card-${adItem.ad_id}`}
                  key={String(adItem.ad_id)}
                  style={styles.adCard}
                  activeOpacity={0.85}
                  onPress={() => handleOpenAdDetail(adItem)}
                >
                  {bannerImageUri ? (
                    <Image source={{ uri: bannerImageUri }} style={styles.adCardImage} />
                  ) : (
                    <View style={styles.adCardImagePlaceholder}>
                      <Ionicons name="megaphone-outline" size={26} color={COLORS.primary} />
                    </View>
                  )}
                  <View style={styles.adCardBody}>
                    <Text style={styles.adAdvertiserText} numberOfLines={1}>
                      {adItem.advertiser_name}
                    </Text>
                    <Text style={styles.adTitleText} numberOfLines={2}>
                      {adItem.ad_title}
                    </Text>
                    <View style={styles.adCardFooterRow}>
                      <Text style={styles.adTapDetailText}>Tap for details</Text>
                      <Ionicons name="chevron-forward" size={14} color={COLORS.primary} />
                    </View>
                  </View>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>
      )}

      {/* 7. "Helpers Inside" Mini-Feed */}
      <View style={[styles.sectionCard, SHADOWS.card]}>
        <View style={styles.cardHeaderRow}>
          <Text style={styles.sectionHeading}>HELPERS INSIDE PREMISES</Text>
          <TouchableOpacity testID="member-helpers-manage-btn" onPress={() => onNavigate("staff")}>
            <Text style={styles.viewAllText}>Manage</Text>
          </TouchableOpacity>
        </View>
        {liveHelpers.length === 0 ? (
          <Text style={styles.mutedInfoText}>
            No daily helpers are currently checked in at the gate.
          </Text>
        ) : (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.helperChipRow}
          >
            {liveHelpers.map((helper, idx) => (
              <TouchableOpacity
                testID={`member-helper-chip-${idx}`}
                key={String(helper.staff_id || helper.id || idx)}
                style={styles.helperChip}
                onPress={() => onNavigate("staff")}
              >
                <View style={styles.liveDot} />
                <Text style={styles.helperChipName}>
                  {helper.staff_name || helper.full_name}
                </Text>
                <Text style={styles.helperChipRole}>
                  · {helper.role_category || "Helper"}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        )}
      </View>

      {/* 7. Recent Visitors at Flat */}
      <View style={[styles.sectionCard, SHADOWS.card]}>
        <View style={styles.cardHeaderRow}>
          <Text style={styles.sectionHeading}>RECENT VISITORS AT FLAT</Text>
          <TouchableOpacity testID="member-recent-visitors-view-all-btn" onPress={() => onNavigate("history")}>
            <Text style={styles.viewAllText}>View All</Text>
          </TouchableOpacity>
        </View>
        {recentVisits.length > 0 ? (
          recentVisits.slice(0, 4).map((visit) => (
            <View key={visit.visit_log_id} style={styles.historyRow}>
              <View style={styles.historyLeft}>
                {visit.visitor_photo_url ? (
                  <Image
                    source={{ uri: visit.visitor_photo_url }}
                    style={styles.historyThumb}
                  />
                ) : (
                  <View style={styles.historyThumbPlaceholder}>
                    <Ionicons name="person" size={16} color={COLORS.inkPlaceholder} />
                  </View>
                )}
                <View style={{ marginLeft: 10, flex: 1 }}>
                  <Text style={styles.historyName}>{visit.visitor_full_name}</Text>
                  <Text style={styles.historyTime}>
                    {visit.visitor_category} ·{" "}
                    {new Date(visit.created_at).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                    {visit.decided_by_name ? ` · By ${visit.decided_by_name}` : ""}
                  </Text>
                </View>
              </View>
              <StatusBadge
                status={
                  visit.approval_status === "APPROVED" ||
                  visit.approval_status === "AUTO_PREAPPROVED"
                    ? "PAID"
                    : visit.approval_status === "DENIED"
                    ? "UNPAID"
                    : "PENDING_APPROVAL"
                }
                label={
                  visit.approval_status === "APPROVED"
                    ? "ALLOWED"
                    : visit.approval_status
                }
              />
            </View>
          ))
        ) : (
          <Text style={styles.mutedInfoText}>
            No recent visitors logged for this flat.
          </Text>
        )}
      </View>

      {/* Flat Switcher Bottom Sheet Modal */}
      <Modal
        visible={Boolean(selectedAdDetail)}
        transparent
        animationType="slide"
        onRequestClose={() => setSelectedAdDetail(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.adDetailModalSheet}>
            <View style={styles.sheetHeader}>
              <View style={styles.sponsoredBadge}>
                <Text style={styles.sponsoredBadgeText}>SPONSORED PARTNER</Text>
              </View>
              <TouchableOpacity testID="ad-detail-close-btn" onPress={() => setSelectedAdDetail(null)}>
                <Ionicons name="close" size={22} color={COLORS.inkMuted} />
              </TouchableOpacity>
            </View>

            {selectedAdDetail ? (
              <ScrollView showsVerticalScrollIndicator={false}>
                {resolveAdBannerUri(selectedAdDetail.banner_image_url) ? (
                  <Image
                    source={{ uri: resolveAdBannerUri(selectedAdDetail.banner_image_url) }}
                    style={styles.adDetailBannerImage}
                  />
                ) : null}

                <Text style={styles.adDetailSponsorName}>
                  {selectedAdDetail.advertiser_name}
                </Text>
                <Text style={styles.adDetailTitle}>{selectedAdDetail.ad_title}</Text>

                {selectedAdDetail.ad_description ? (
                  <Text style={styles.adDetailDescription}>
                    {selectedAdDetail.ad_description}
                  </Text>
                ) : null}

                <View style={styles.adDetailContactBox}>
                  {selectedAdDetail.contact_phone ? (
                    <TouchableOpacity
                      testID="ad-detail-call-btn"
                      style={styles.adContactRow}
                      onPress={() =>
                        Linking.openURL(`tel:${selectedAdDetail.contact_phone}`).catch(() => {})
                      }
                    >
                      <Ionicons name="call-outline" size={16} color={COLORS.primary} />
                      <Text style={styles.adContactLinkText}>
                        {selectedAdDetail.contact_phone}
                      </Text>
                    </TouchableOpacity>
                  ) : null}
                  {selectedAdDetail.contact_email ? (
                    <TouchableOpacity
                      testID="ad-detail-email-btn"
                      style={styles.adContactRow}
                      onPress={() =>
                        Linking.openURL(`mailto:${selectedAdDetail.contact_email}`).catch(() => {})
                      }
                    >
                      <Ionicons name="mail-outline" size={16} color={COLORS.primary} />
                      <Text style={styles.adContactLinkText}>
                        {selectedAdDetail.contact_email}
                      </Text>
                    </TouchableOpacity>
                  ) : null}
                  {selectedAdDetail.end_date ? (
                    <View style={styles.adContactRow}>
                      <Ionicons name="calendar-outline" size={16} color={COLORS.inkMuted} />
                      <Text style={styles.adValidityText}>
                        Valid until {selectedAdDetail.end_date}
                      </Text>
                    </View>
                  ) : null}
                </View>

                {selectedAdDetail.target_url ? (
                  <TouchableOpacity
                    testID="ad-detail-cta-btn"
                    style={styles.adPrimaryCtaBtn}
                    onPress={() =>
                      Linking.openURL(selectedAdDetail.target_url).catch(() => {})
                    }
                  >
                    <Text style={styles.adPrimaryCtaText}>
                      {selectedAdDetail.cta_label || "Learn More"}
                    </Text>
                    <Ionicons name="open-outline" size={16} color="#FFFFFF" />
                  </TouchableOpacity>
                ) : null}

                {/* Useful / Not Useful CTA */}
                <View style={styles.adFeedbackContainer}>
                  <Text style={styles.adFeedbackPrompt}>Was this ad useful to you?</Text>
                  <View style={styles.adFeedbackButtonsRow}>
                    <TouchableOpacity
                      testID="ad-feedback-useful"
                      style={[
                        styles.adFeedbackBtn,
                        selectedAdDetail.my_feedback === "USEFUL" &&
                          styles.adFeedbackUsefulActive,
                      ]}
                      onPress={() =>
                        handleFeedbackPress(selectedAdDetail.ad_id, "USEFUL")
                      }
                    >
                      <Ionicons
                        name={
                          selectedAdDetail.my_feedback === "USEFUL"
                            ? "thumbs-up"
                            : "thumbs-up-outline"
                        }
                        size={16}
                        color={
                          selectedAdDetail.my_feedback === "USEFUL"
                            ? "#047857"
                            : COLORS.inkSecondary
                        }
                      />
                      <Text
                        style={[
                          styles.adFeedbackBtnText,
                          selectedAdDetail.my_feedback === "USEFUL" && {
                            color: "#047857",
                          },
                        ]}
                      >
                        Useful ({selectedAdDetail.useful_count || 0})
                      </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      testID="ad-feedback-not-useful"
                      style={[
                        styles.adFeedbackBtn,
                        selectedAdDetail.my_feedback === "NOT_USEFUL" &&
                          styles.adFeedbackNotUsefulActive,
                      ]}
                      onPress={() =>
                        handleFeedbackPress(selectedAdDetail.ad_id, "NOT_USEFUL")
                      }
                    >
                      <Ionicons
                        name={
                          selectedAdDetail.my_feedback === "NOT_USEFUL"
                            ? "thumbs-down"
                            : "thumbs-down-outline"
                        }
                        size={16}
                        color={
                          selectedAdDetail.my_feedback === "NOT_USEFUL"
                            ? "#BE123C"
                            : COLORS.inkSecondary
                        }
                      />
                      <Text
                        style={[
                          styles.adFeedbackBtnText,
                          selectedAdDetail.my_feedback === "NOT_USEFUL" && {
                            color: "#BE123C",
                          },
                        ]}
                      >
                        Not Useful ({selectedAdDetail.not_useful_count || 0})
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
              </ScrollView>
            ) : null}
          </View>
        </View>
      </Modal>

      {/* Flat Switcher Bottom Sheet Modal */}
      <Modal
        visible={flatSheetOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setFlatSheetOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.bottomSheet}>
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>Switch Active Flat</Text>
              <TouchableOpacity testID="flat-switcher-close-btn" onPress={() => setFlatSheetOpen(false)}>
                <Ionicons name="close" size={22} color={COLORS.inkMuted} />
              </TouchableOpacity>
            </View>
            {flats.map((flat) => {
              const isSelected = activeFlat?.flat_id === flat.flat_id;
              return (
                <TouchableOpacity
                  testID={`flat-option-row-${flat.flat_id}`}
                  key={String(flat.flat_id)}
                  style={[styles.flatOptionRow, isSelected && styles.flatOptionActive]}
                  onPress={() => {
                    onSelectFlat(flat);
                    setFlatSheetOpen(false);
                  }}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={styles.flatOptionTitle}>
                      {flat.wing_name}-{flat.flat_number}
                    </Text>
                    <Text style={styles.flatOptionSub}>
                      {flat.occupancy_type || "OWNER"} · Flat ID #{flat.flat_id}
                    </Text>
                  </View>
                  {isSelected ? (
                    <Ionicons name="checkmark-circle" size={22} color={COLORS.primary} />
                  ) : null}
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      </Modal>

      {/* Emergency Contact Drawer Modal */}
      <Modal
        visible={emergencyDrawerOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setEmergencyDrawerOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.bottomSheet}>
            <View style={styles.sheetHeader}>
              <View>
                <Text style={styles.sheetTitle}>Emergency Contacts</Text>
                <Text style={styles.sheetSub}>
                  Tap any service for instant quick dial
                </Text>
              </View>
              <TouchableOpacity testID="emergency-drawer-close-btn" onPress={() => setEmergencyDrawerOpen(false)}>
                <Ionicons name="close" size={22} color={COLORS.inkMuted} />
              </TouchableOpacity>
            </View>
            {EMERGENCY_CONTACTS.map((contact) => (
              <TouchableOpacity
                testID={`emergency-contact-row-${contact.id}`}
                key={contact.id}
                style={styles.emergencyRow}
                onPress={() => handleCallEmergency(contact.phone)}
                activeOpacity={0.8}
              >
                <View style={[styles.emergencyIcon, { backgroundColor: contact.bg }]}>
                  <Ionicons name={contact.icon} size={20} color={contact.color} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.emergencyTitle}>{contact.title}</Text>
                  <Text style={styles.emergencySub}>{contact.subtitle}</Text>
                </View>
                <View style={styles.dialBadge}>
                  <Ionicons name="call" size={14} color="#FFFFFF" />
                  <Text style={styles.dialText}>{contact.phone}</Text>
                </View>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  topControlRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 12,
  },
  flatSwitcherBar: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: COLORS.surfaceCanvas,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
  },
  flatIconCircle: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: COLORS.primaryTint,
    borderWidth: 1,
    borderColor: "#DBEAFE",
    alignItems: "center",
    justifyContent: "center",
  },
  flatLabelCaption: {
    fontSize: 9,
    fontWeight: "700",
    color: COLORS.inkMuted,
    letterSpacing: 0.6,
    marginBottom: 2,
  },
  flatLabelValue: {
    fontSize: 14,
    fontWeight: "800",
    color: COLORS.inkPrimary,
  },
  sosTriggerBtn: {
    backgroundColor: COLORS.dangerBg,
    borderWidth: 1,
    borderColor: COLORS.dangerBorder,
    borderRadius: 14,
    paddingHorizontal: 14,
    height: 54,
    alignItems: "center",
    justifyContent: "center",
    gap: 2,
  },
  sosTriggerText: {
    color: COLORS.danger,
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 0.5,
  },
  dueBanner: {
    backgroundColor: COLORS.surfaceCanvas,
    borderRadius: 16,
    padding: 15,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    marginBottom: 12,
  },
  dueLeftRow: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  dueIconBox: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: COLORS.primaryTint,
    borderWidth: 1,
    borderColor: "#DBEAFE",
    alignItems: "center",
    justifyContent: "center",
  },
  dueBannerEyebrow: {
    color: COLORS.inkMuted,
    fontSize: 11,
    fontWeight: "700",
  },
  dueBannerAmount: {
    color: COLORS.inkPrimary,
    fontSize: 22,
    fontWeight: "800",
    marginTop: 2,
  },
  dueBannerDate: {
    color: COLORS.inkMuted,
    fontSize: 11,
    fontWeight: "500",
    marginTop: 1,
  },
  payNowBtn: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 13,
    paddingVertical: 10,
    borderRadius: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  payNowBtnText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "700",
  },
  metricsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    marginBottom: 12,
  },
  sectionCard: {
    backgroundColor: COLORS.surfaceCanvas,
    borderRadius: 16,
    padding: 15,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    marginBottom: 12,
  },
  sectionHeading: {
    fontSize: 11,
    fontWeight: "700",
    color: COLORS.inkMuted,
    letterSpacing: 0.6,
    marginBottom: 12,
  },
  quickGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    rowGap: 14,
  },
  quickGridItem: {
    width: "23.5%",
    alignItems: "center",
  },
  quickGridIcon: {
    width: 44,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 6,
  },
  quickGridLabel: {
    fontSize: 11,
    fontWeight: "600",
    color: COLORS.inkSecondary,
    textAlign: "center",
    lineHeight: 14,
  },
  gateActionsRow: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 12,
  },
  gateActionCard: {
    flex: 1,
    backgroundColor: COLORS.surfaceCanvas,
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  gateIconBox: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  gateActionTitle: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.inkPrimary,
  },
  gateActionSub: {
    fontSize: 10,
    color: COLORS.inkMuted,
    marginTop: 1,
  },
  cardHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 10,
  },
  viewAllText: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.primary,
  },
  mutedInfoText: {
    fontSize: 12,
    color: COLORS.inkMuted,
    paddingVertical: 4,
  },
  helperChipRow: {
    gap: 8,
    paddingVertical: 2,
  },
  helperChip: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.successBg,
    borderColor: COLORS.successBorder,
    borderWidth: 1,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
    gap: 5,
  },
  liveDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: COLORS.success,
  },
  helperChipName: {
    fontSize: 12,
    fontWeight: "700",
    color: "#166534",
  },
  helperChipRole: {
    fontSize: 11,
    fontWeight: "600",
    color: COLORS.success,
  },
  historyRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.surfaceMuted,
  },
  historyLeft: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
  },
  historyThumb: {
    width: 36,
    height: 36,
    borderRadius: 10,
  },
  historyThumbPlaceholder: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: COLORS.surfaceMuted,
    alignItems: "center",
    justifyContent: "center",
  },
  historyName: {
    fontSize: 13,
    fontWeight: "700",
    color: COLORS.inkPrimary,
  },
  historyTime: {
    fontSize: 11,
    color: COLORS.inkMuted,
    marginTop: 2,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.45)",
    justifyContent: "flex-end",
  },
  bottomSheet: {
    backgroundColor: COLORS.surfaceCanvas,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    maxHeight: "80%",
    borderTopWidth: 1,
    borderColor: COLORS.borderSubtle,
  },
  sheetHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
  },
  sheetTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: COLORS.inkPrimary,
  },
  sheetSub: {
    fontSize: 12,
    color: COLORS.inkMuted,
    marginTop: 2,
  },
  flatOptionRow: {
    flexDirection: "row",
    alignItems: "center",
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    marginBottom: 10,
  },
  flatOptionActive: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.primaryTint,
  },
  flatOptionTitle: {
    fontSize: 15,
    fontWeight: "800",
    color: COLORS.inkPrimary,
  },
  flatOptionSub: {
    fontSize: 12,
    color: COLORS.inkMuted,
    marginTop: 2,
  },
  emergencyRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    marginBottom: 10,
  },
  emergencyIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  emergencyTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: COLORS.inkPrimary,
  },
  emergencySub: {
    fontSize: 11,
    color: COLORS.inkMuted,
    marginTop: 2,
  },
  dialBadge: {
    backgroundColor: COLORS.success,
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 10,
  },
  dialText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "800",
  },
  sponsoredBadge: {
    backgroundColor: COLORS.primaryTint,
    borderWidth: 1,
    borderColor: "#BFDBFE",
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  sponsoredBadgeText: {
    fontSize: 9,
    fontWeight: "800",
    color: COLORS.primary,
    letterSpacing: 0.5,
  },
  adsCarouselRow: {
    gap: 12,
    paddingVertical: 2,
  },
  adCard: {
    width: 220,
    backgroundColor: COLORS.surfaceBase,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    overflow: "hidden",
  },
  adCardImage: {
    width: "100%",
    height: 105,
    resizeMode: "cover",
    backgroundColor: COLORS.surfaceMuted,
  },
  adCardImagePlaceholder: {
    width: "100%",
    height: 105,
    backgroundColor: COLORS.primaryTint,
    alignItems: "center",
    justifyContent: "center",
  },
  adCardBody: {
    padding: 10,
  },
  adAdvertiserText: {
    fontSize: 10,
    fontWeight: "700",
    color: COLORS.inkMuted,
    textTransform: "uppercase",
    letterSpacing: 0.4,
  },
  adTitleText: {
    fontSize: 13,
    fontWeight: "700",
    color: COLORS.inkPrimary,
    marginTop: 2,
    minHeight: 34,
  },
  adCardFooterRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 6,
  },
  adTapDetailText: {
    fontSize: 11,
    fontWeight: "700",
    color: COLORS.primary,
  },
  adDetailModalSheet: {
    backgroundColor: COLORS.surfaceCanvas,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    padding: 18,
    maxHeight: "88%",
  },
  adDetailBannerImage: {
    width: "100%",
    height: 170,
    borderRadius: 14,
    resizeMode: "cover",
    marginBottom: 12,
    backgroundColor: COLORS.surfaceMuted,
  },
  adDetailSponsorName: {
    fontSize: 11,
    fontWeight: "800",
    color: COLORS.primary,
    textTransform: "uppercase",
    letterSpacing: 0.6,
  },
  adDetailTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: COLORS.inkPrimary,
    marginTop: 4,
  },
  adDetailDescription: {
    fontSize: 13,
    lineHeight: 20,
    color: COLORS.inkSecondary,
    marginTop: 8,
  },
  adDetailContactBox: {
    marginTop: 14,
    padding: 12,
    backgroundColor: COLORS.surfaceBase,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    gap: 8,
  },
  adContactRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  adContactLinkText: {
    fontSize: 13,
    fontWeight: "600",
    color: COLORS.primary,
  },
  adValidityText: {
    fontSize: 12,
    color: COLORS.inkMuted,
  },
  adPrimaryCtaBtn: {
    marginTop: 14,
    backgroundColor: COLORS.primary,
    borderRadius: 12,
    paddingVertical: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  adPrimaryCtaText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "700",
  },
  adFeedbackContainer: {
    marginTop: 16,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: COLORS.borderSubtle,
  },
  adFeedbackPrompt: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.inkMuted,
    marginBottom: 8,
  },
  adFeedbackButtonsRow: {
    flexDirection: "row",
    gap: 10,
  },
  adFeedbackBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    backgroundColor: COLORS.surfaceBase,
  },
  adFeedbackUsefulActive: {
    backgroundColor: "#ECFDF5",
    borderColor: "#A7F3D0",
  },
  adFeedbackNotUsefulActive: {
    backgroundColor: "#FFF1F2",
    borderColor: "#FECDD3",
  },
  adFeedbackBtnText: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.inkSecondary,
  },
});
