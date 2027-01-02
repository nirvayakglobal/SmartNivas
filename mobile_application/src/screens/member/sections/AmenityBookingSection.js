import React, { useMemo, useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  Modal,
  StyleSheet,
  Alert,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { COLORS, SHADOWS } from "../../../theme/enterpriseTheme";
import { StatusBadge, TimelineTracker } from "../../../components/member";
import {
  AMENITIES_CATALOG,
  AMENITY_TIME_SLOTS,
} from "../../../services/memberFeatureData";

function build7DayRibbon() {
  const days = [];
  const today = new Date();
  for (let i = 0; i < 7; i += 1) {
    const d = new Date(today);
    d.setDate(today.getDate() + i);
    const localIsoDate = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    days.push({
      iso: localIsoDate,
      dayName: i === 0 ? "Today" : d.toLocaleDateString("en-US", { weekday: "short" }),
      dayNum: d.getDate(),
      month: d.toLocaleDateString("en-US", { month: "short" }),
    });
  }
  return days;
}

export default function AmenityBookingSection({
  bookings = [],
  onBookAmenityOptimistic,
}) {
  const days = useMemo(() => build7DayRibbon(), []);
  const [selectedAmenityId, setSelectedAmenityId] = useState(AMENITIES_CATALOG[0].id);
  const [selectedDateIso, setSelectedDateIso] = useState(days[0].iso);
  const [selectedSlot, setSelectedSlot] = useState(null);
  const [summaryModalOpen, setSummaryModalOpen] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(false);

  const selectedAmenity =
    AMENITIES_CATALOG.find((a) => a.id === selectedAmenityId) || AMENITIES_CATALOG[0];

  const weeklyUsedCount = bookings.filter(
    (b) => b.amenity_id === selectedAmenity.id && b.status !== "CANCELLED"
  ).length;
  const quotaPct = Math.min(
    100,
    Math.round((weeklyUsedCount / selectedAmenity.weeklyQuota) * 100)
  );

  const getSlotState = (slot) => {
    if (slot === "10:00 AM - 11:00 AM") return "MAINTENANCE";
    const isBookedByUser = bookings.some(
      (b) =>
        b.amenity_id === selectedAmenity.id &&
        b.date_iso === selectedDateIso &&
        b.slot === slot &&
        b.status !== "CANCELLED"
    );
    if (isBookedByUser || slot === "05:00 PM - 06:00 PM") return "BOOKED";
    if (selectedSlot === slot) return "SELECTED";
    return "AVAILABLE";
  };

  const handleConfirmBooking = async () => {
    if (!acceptedTerms) {
      Alert.alert("Terms Required", "Please accept the society amenity rules.");
      return;
    }
    const payload = {
      amenity_id: selectedAmenity.id,
      amenity_name: selectedAmenity.name,
      date_iso: selectedDateIso,
      slot: selectedSlot,
      rental_fee: selectedAmenity.rentalFee,
      deposit: selectedAmenity.deposit,
    };
    setSummaryModalOpen(false);
    setSelectedSlot(null);
    setAcceptedTerms(false);
    await onBookAmenityOptimistic?.(payload);
  };

  return (
    <View testID="amenity-booking-section">
      <Text style={styles.sectionTitle}>Amenity Booking</Text>

      {/* 1. Amenity Selector Carousel */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.carousel}
      >
        {AMENITIES_CATALOG.map((amenity) => {
          const active = amenity.id === selectedAmenityId;
          return (
            <TouchableOpacity
              testID={`amenity-card-${amenity.id}`}
              key={amenity.id}
              style={[
                styles.amenityCard,
                SHADOWS.card,
                active && styles.amenityCardActive,
              ]}
              onPress={() => {
                setSelectedAmenityId(amenity.id);
                setSelectedSlot(null);
              }}
              activeOpacity={0.8}
            >
              <View
                style={[
                  styles.amenityIconBox,
                  active && { backgroundColor: COLORS.primary },
                ]}
              >
                <Ionicons
                  name={amenity.icon}
                  size={20}
                  color={active ? "#FFFFFF" : COLORS.primary}
                />
              </View>
              <Text style={styles.amenityName}>{amenity.name}</Text>
              <Text style={styles.amenityMeta}>{amenity.capacity}</Text>
              <Text style={styles.amenityFee}>
                {amenity.rentalFee > 0 ? `₹${amenity.rentalFee} / slot` : "Free for Residents"}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {/* 2. Quota Progress Bar */}
      <View testID="amenity-quota-banner" style={[styles.quotaBanner, SHADOWS.card]}>
        <View style={styles.quotaTopRow}>
          <Text style={styles.quotaTitle}>
            {selectedAmenity.name} Weekly Quota
          </Text>
          <Text testID="amenity-quota-count" style={styles.quotaCount}>
            {weeklyUsedCount} of {selectedAmenity.weeklyQuota} weekly slots used
          </Text>
        </View>
        <View style={styles.quotaTrack}>
          <View style={[styles.quotaFill, { width: `${quotaPct}%` }]} />
        </View>
      </View>

      {/* 3. Interactive Slot Selector */}
      <View style={[styles.card, SHADOWS.card]}>
        <Text style={styles.subHeading}>SELECT DATE (7-DAY WINDOW)</Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.dateRibbon}
        >
          {days.map((d) => {
            const active = d.iso === selectedDateIso;
            return (
              <TouchableOpacity
                testID={`amenity-date-pill-${d.iso}`}
                key={d.iso}
                style={[styles.datePill, active && styles.datePillActive]}
                onPress={() => {
                  setSelectedDateIso(d.iso);
                  setSelectedSlot(null);
                }}
              >
                <Text style={[styles.dateDayName, active && { color: "#FFFFFF" }]}>
                  {d.dayName}
                </Text>
                <Text style={[styles.dateDayNum, active && { color: "#FFFFFF" }]}>
                  {d.dayNum}
                </Text>
                <Text style={[styles.dateMonth, active && { color: "#DBEAFE" }]}>
                  {d.month}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        <Text style={[styles.subHeading, { marginTop: 14 }]}>AVAILABLE TIME SLOTS</Text>
        <View style={styles.slotGrid}>
          {AMENITY_TIME_SLOTS.map((slot) => {
            const state = getSlotState(slot);
            const disabled = state === "BOOKED" || state === "MAINTENANCE";
            return (
              <TouchableOpacity
                testID={`amenity-slot-${slot.replace(/[^a-zA-Z0-9]+/g, "-").toLowerCase()}`}
                key={slot}
                disabled={disabled}
                onPress={() => setSelectedSlot(slot)}
                style={[
                  styles.slotBox,
                  state === "BOOKED" && styles.slotBooked,
                  state === "MAINTENANCE" && styles.slotMaintenance,
                  state === "SELECTED" && styles.slotSelected,
                ]}
              >
                <Text
                  style={[
                    styles.slotText,
                    disabled && { color: COLORS.inkPlaceholder },
                    state === "SELECTED" && { color: "#FFFFFF" },
                  ]}
                >
                  {slot}
                </Text>
                <Text
                  style={[
                    styles.slotStateLabel,
                    state === "SELECTED" && { color: "#DBEAFE" },
                  ]}
                >
                  {state === "MAINTENANCE"
                    ? "Maintenance"
                    : state === "BOOKED"
                    ? "Booked"
                    : state === "SELECTED"
                    ? "Selected"
                    : "Available"}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {selectedSlot && (
          <TouchableOpacity
            testID="amenity-review-booking-btn"
            style={styles.proceedBtn}
            onPress={() => setSummaryModalOpen(true)}
          >
            <Text style={styles.proceedBtnText}>
              Review Booking · {selectedSlot}
            </Text>
          </TouchableOpacity>
        )}
      </View>

      {/* My Bookings List */}
      <Text style={[styles.sectionTitle, { marginTop: 14 }]}>My Amenity Reservations</Text>
      {bookings.length === 0 ? (
        <View testID="amenity-bookings-empty" style={[styles.card, SHADOWS.card]}>
          <Text style={styles.emptyText}>No amenity reservations yet.</Text>
        </View>
      ) : (
        bookings.map((b) => (
          <View testID={`amenity-booking-card-${b.id}`} key={String(b.id)} style={[styles.card, SHADOWS.card]}>
            <View style={styles.bookingRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.bookingTitle}>{b.amenity_name}</Text>
                <Text style={styles.bookingMeta}>
                  {b.date_iso} · {b.slot}
                </Text>
              </View>
              <StatusBadge status={b.status || "CONFIRMED"} />
            </View>
            <TimelineTracker
              steps={[
                {
                  id: "req",
                  action: "Reservation Requested",
                  actor: "Resident",
                  timestamp: b.created_at || "Just now",
                  completed: true,
                },
                {
                  id: "status",
                  action:
                    b.status === "PENDING_APPROVAL"
                      ? "Awaiting Committee Approval"
                      : "Slot Confirmed",
                  actor: "Society Desk",
                  completed: b.status !== "PENDING_APPROVAL",
                },
              ]}
            />
          </View>
        ))
      )}

      {/* Deposit & Booking Summary Modal */}
      <Modal
        visible={summaryModalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setSummaryModalOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View testID="amenity-summary-modal" style={styles.bottomSheet}>
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>Booking Summary</Text>
              <TouchableOpacity
                testID="amenity-summary-close-btn"
                onPress={() => setSummaryModalOpen(false)}
              >
                <Ionicons name="close" size={22} color={COLORS.inkMuted} />
              </TouchableOpacity>
            </View>

            <View style={styles.summaryBox}>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Amenity</Text>
                <Text style={styles.summaryVal}>{selectedAmenity.name}</Text>
              </View>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Date & Slot</Text>
                <Text style={styles.summaryVal}>
                  {selectedDateIso} · {selectedSlot}
                </Text>
              </View>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Rental Fee</Text>
                <Text style={styles.summaryVal}>₹{selectedAmenity.rentalFee}</Text>
              </View>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Refundable Deposit</Text>
                <Text style={styles.summaryVal}>₹{selectedAmenity.deposit}</Text>
              </View>
              <View style={[styles.summaryRow, styles.summaryTotalRow]}>
                <Text style={styles.summaryTotalLabel}>Total Payable</Text>
                <Text testID="amenity-summary-total" style={styles.summaryTotalVal}>
                  ₹{selectedAmenity.rentalFee + selectedAmenity.deposit}
                </Text>
              </View>
            </View>

            <TouchableOpacity
              testID="amenity-accept-terms-checkbox"
              style={styles.termsRow}
              onPress={() => setAcceptedTerms((v) => !v)}
            >
              <Ionicons
                name={acceptedTerms ? "checkbox" : "square-outline"}
                size={20}
                color={acceptedTerms ? COLORS.primary : COLORS.inkMuted}
              />
              <Text style={styles.termsText}>
                I agree to the society amenity usage rules & damage deposit policy.
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              testID="amenity-confirm-pay-btn"
              style={styles.proceedBtn}
              onPress={handleConfirmBooking}
            >
              <Text style={styles.proceedBtnText}>Confirm & Pay</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  sectionTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: COLORS.inkPrimary,
    marginBottom: 12,
  },
  carousel: {
    gap: 10,
    paddingBottom: 8,
    marginBottom: 8,
  },
  amenityCard: {
    width: 152,
    backgroundColor: COLORS.surfaceCanvas,
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
  },
  amenityCardActive: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.primaryTint,
  },
  amenityIconBox: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: COLORS.primaryTint,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 8,
  },
  amenityName: {
    fontSize: 14,
    fontWeight: "800",
    color: COLORS.inkPrimary,
  },
  amenityMeta: {
    fontSize: 11,
    color: COLORS.inkMuted,
    marginTop: 2,
  },
  amenityFee: {
    fontSize: 11,
    fontWeight: "700",
    color: COLORS.primary,
    marginTop: 6,
  },
  quotaBanner: {
    backgroundColor: COLORS.surfaceCanvas,
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    marginBottom: 12,
  },
  quotaTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  quotaTitle: {
    fontSize: 12,
    fontWeight: "800",
    color: COLORS.inkPrimary,
  },
  quotaCount: {
    fontSize: 11,
    fontWeight: "700",
    color: COLORS.primary,
  },
  quotaTrack: {
    height: 7,
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: 999,
    overflow: "hidden",
  },
  quotaFill: {
    height: "100%",
    backgroundColor: COLORS.primary,
    borderRadius: 999,
  },
  card: {
    backgroundColor: COLORS.surfaceCanvas,
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    marginBottom: 12,
  },
  subHeading: {
    fontSize: 10,
    fontWeight: "800",
    color: COLORS.inkMuted,
    letterSpacing: 0.6,
    marginBottom: 8,
  },
  dateRibbon: {
    gap: 8,
  },
  datePill: {
    width: 58,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    alignItems: "center",
    backgroundColor: COLORS.surfaceBase,
  },
  datePillActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  dateDayName: {
    fontSize: 10,
    fontWeight: "700",
    color: COLORS.inkMuted,
  },
  dateDayNum: {
    fontSize: 16,
    fontWeight: "900",
    color: COLORS.inkPrimary,
    marginVertical: 1,
  },
  dateMonth: {
    fontSize: 10,
    fontWeight: "600",
    color: COLORS.inkMuted,
  },
  slotGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  slotBox: {
    width: "48.5%",
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    backgroundColor: COLORS.surfaceCanvas,
  },
  slotBooked: {
    backgroundColor: COLORS.surfaceMuted,
    borderColor: COLORS.borderSubtle,
  },
  slotMaintenance: {
    backgroundColor: "#F8FAFC",
    borderStyle: "dashed",
    borderColor: COLORS.borderStrong,
  },
  slotSelected: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  slotText: {
    fontSize: 11,
    fontWeight: "800",
    color: COLORS.inkPrimary,
  },
  slotStateLabel: {
    fontSize: 10,
    color: COLORS.inkMuted,
    marginTop: 2,
    fontWeight: "600",
  },
  proceedBtn: {
    marginTop: 14,
    backgroundColor: COLORS.primary,
    height: 46,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  proceedBtnText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "800",
  },
  emptyText: {
    fontSize: 12,
    color: COLORS.inkMuted,
    textAlign: "center",
  },
  bookingRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 10,
  },
  bookingTitle: {
    fontSize: 14,
    fontWeight: "800",
    color: COLORS.inkPrimary,
  },
  bookingMeta: {
    fontSize: 12,
    color: COLORS.inkMuted,
    marginTop: 2,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.55)",
    justifyContent: "flex-end",
  },
  bottomSheet: {
    backgroundColor: COLORS.surfaceCanvas,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
  },
  sheetHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 14,
  },
  sheetTitle: {
    fontSize: 17,
    fontWeight: "800",
    color: COLORS.inkPrimary,
  },
  summaryBox: {
    backgroundColor: COLORS.surfaceBase,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    marginBottom: 12,
  },
  summaryRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 5,
  },
  summaryLabel: {
    fontSize: 12,
    color: COLORS.inkMuted,
  },
  summaryVal: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.inkPrimary,
  },
  summaryTotalRow: {
    marginTop: 6,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: COLORS.borderSubtle,
  },
  summaryTotalLabel: {
    fontSize: 13,
    fontWeight: "800",
    color: COLORS.inkPrimary,
  },
  summaryTotalVal: {
    fontSize: 15,
    fontWeight: "900",
    color: COLORS.primary,
  },
  termsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  termsText: {
    flex: 1,
    fontSize: 12,
    color: COLORS.inkSecondary,
  },
});
