import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { COLORS, SHADOWS } from "../../../theme/enterpriseTheme";
import {
  StatusBadge,
  MediaAttachmentPicker,
  EmptyStateWidget,
} from "../../../components/member";

export default function VehicleParkingSection({
  vehicles = [],
  visitorParkingPasses = [],
  onAddVehicle,
  onReserveVisitorParking,
}) {
  const [vehicleType, setVehicleType] = useState("4-Wheeler");
  const [makeModel, setMakeModel] = useState("");
  const [plateNumber, setPlateNumber] = useState("");
  const [requestedSlot, setRequestedSlot] = useState("");
  const [rcAttachments, setRcAttachments] = useState([]);

  const [guestName, setGuestName] = useState("");
  const [guestDate, setGuestDate] = useState("Today · 04:00 PM - 09:00 PM");

  const handleAddVehicle = () => {
    if (!plateNumber.trim() || !makeModel.trim()) {
      Alert.alert("Required", "Please enter vehicle make/model and license plate number.");
      return;
    }
    onAddVehicle?.({
      id: `veh_${Date.now()}`,
      vehicle_type: vehicleType,
      make_model: makeModel.trim(),
      plate_number: plateNumber.trim().toUpperCase(),
      assigned_bay: requestedSlot.trim().toUpperCase() || "PENDING",
      rfid_status: "PENDING_VERIFICATION",
      rc_photo: rcAttachments[0]?.dataUrl || rcAttachments[0]?.uri || null,
    });
    setMakeModel("");
    setPlateNumber("");
    setRequestedSlot("");
    setRcAttachments([]);
  };

  const handleReserveGuestParking = () => {
    if (!guestName.trim()) {
      Alert.alert("Required", "Enter guest name for visitor parking pass.");
      return;
    }
    onReserveVisitorParking?.({
      id: `vpark_${Date.now()}`,
      guest_name: guestName.trim(),
      slot_window: guestDate,
      bay_code: `VP-${Math.floor(10 + Math.random() * 89)}`,
    });
    setGuestName("");
  };

  return (
    <View testID="vehicle-parking-section">
      <Text style={styles.sectionTitle}>Registered Vehicles</Text>
      {vehicles.length === 0 ? (
        <EmptyStateWidget
          icon="car-outline"
          title="No Vehicles Registered"
          description="Register your 2-wheeler or 4-wheeler below to request an RFID sticker and parking bay."
        />
      ) : (
        vehicles.map((veh) => (
          <View key={String(veh.id)} testID={`vehicle-card-${veh.id}`} style={[styles.card, SHADOWS.card]}>
            <View style={styles.vehRow}>
              <View style={styles.vehIconBox}>
                <Ionicons
                  name={
                    veh.vehicle_type === "2-Wheeler"
                      ? "bicycle-outline"
                      : "car-sport-outline"
                  }
                  size={22}
                  color={COLORS.primary}
                />
              </View>
              <View style={{ flex: 1 }}>
                <View style={styles.plateBadge}>
                  <Text style={styles.plateText}>{veh.plate_number}</Text>
                </View>
                <Text style={styles.vehModel}>
                  {veh.make_model} · {veh.vehicle_type}
                </Text>
                <Text style={styles.vehBay}>
                  Assigned Bay: {veh.assigned_bay || "B2-P14"}
                </Text>
              </View>
              <StatusBadge status={veh.rfid_status || "ISSUED"} />
            </View>
          </View>
        ))
      )}

      {/* Vehicle Addition Form */}
      <Text style={[styles.sectionTitle, { marginTop: 14 }]}>Register New Vehicle</Text>
      <View style={[styles.card, SHADOWS.card]}>
        <View style={styles.typeRow}>
          {["4-Wheeler", "2-Wheeler"].map((type) => {
            const active = vehicleType === type;
            return (
              <TouchableOpacity
                testID={`vehicle-type-${type.toLowerCase()}`}
                key={type}
                style={[styles.typeBtn, active && styles.typeBtnActive]}
                onPress={() => setVehicleType(type)}
              >
                <Text style={[styles.typeText, active && styles.typeTextActive]}>
                  {type}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
        <TextInput
          testID="vehicle-make-model-input"
          style={styles.input}
          placeholder="Make & Model (e.g. Hyundai Creta)"
          placeholderTextColor={COLORS.inkPlaceholder}
          value={makeModel}
          onChangeText={setMakeModel}
        />
        <TextInput
          testID="vehicle-plate-input"
          style={styles.input}
          placeholder="License Plate (e.g. GJ01AB1234)"
          placeholderTextColor={COLORS.inkPlaceholder}
          autoCapitalize="characters"
          value={plateNumber}
          onChangeText={setPlateNumber}
        />
        <TextInput
          testID="vehicle-preferred-bay-input"
          style={styles.input}
          placeholder="Preferred Bay / Slot Request (optional, e.g. B2-P14)"
          placeholderTextColor={COLORS.inkPlaceholder}
          value={requestedSlot}
          onChangeText={setRequestedSlot}
        />
        <MediaAttachmentPicker
          attachments={rcAttachments}
          onChange={setRcAttachments}
          maxCount={1}
          label="RC Book / Smart Card Photo"
        />
        <TouchableOpacity testID="vehicle-submit-btn" style={styles.primaryBtn} onPress={handleAddVehicle}>
          <Text style={styles.primaryBtnText}>Submit Vehicle & Request RFID</Text>
        </TouchableOpacity>
      </View>

      {/* Visitor Parking Pass Widget */}
      <Text style={[styles.sectionTitle, { marginTop: 14 }]}>Visitor Parking Pass</Text>
      <View style={[styles.card, SHADOWS.card]}>
        <TextInput
          testID="visitor-parking-guest-name-input"
          style={styles.input}
          placeholder="Incoming Guest Name"
          placeholderTextColor={COLORS.inkPlaceholder}
          value={guestName}
          onChangeText={setGuestName}
        />
        <View style={styles.slotRow}>
          {[
            "Today · 04:00 PM - 09:00 PM",
            "Tomorrow · 10:00 AM - 04:00 PM",
          ].map((slot) => {
            const active = guestDate === slot;
            return (
              <TouchableOpacity
                key={slot}
                testID={
                  slot.startsWith("Today")
                    ? "visitor-parking-slot-today"
                    : "visitor-parking-slot-tomorrow"
                }
                style={[styles.slotChip, active && styles.slotChipActive]}
                onPress={() => setGuestDate(slot)}
              >
                <Text
                  style={[
                    styles.slotChipText,
                    active && { color: COLORS.primary, fontWeight: "800" },
                  ]}
                >
                  {slot}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
        <TouchableOpacity
          testID="visitor-parking-reserve-btn"
          style={styles.secondaryBtn}
          onPress={handleReserveGuestParking}
        >
          <Ionicons name="ticket-outline" size={16} color="#FFFFFF" />
          <Text style={styles.primaryBtnText}>Reserve Visitor Parking Slot</Text>
        </TouchableOpacity>

        {visitorParkingPasses.map((vp) => (
          <View key={String(vp.id)} testID={`visitor-parking-card-${vp.id}`} style={styles.vpRow}>
            <View>
              <Text style={styles.vpGuest}>{vp.guest_name}</Text>
              <Text style={styles.vpMeta}>{vp.slot_window}</Text>
            </View>
            <StatusBadge status="CONFIRMED" label={`Bay ${vp.bay_code}`} />
          </View>
        ))}
      </View>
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
  card: {
    backgroundColor: COLORS.surfaceCanvas,
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    marginBottom: 12,
  },
  vehRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  vehIconBox: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: COLORS.primaryTint,
    alignItems: "center",
    justifyContent: "center",
  },
  plateBadge: {
    alignSelf: "flex-start",
    backgroundColor: "#FEFCE8",
    borderWidth: 1.5,
    borderColor: "#0F172A",
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 2,
    marginBottom: 4,
  },
  plateText: {
    fontSize: 13,
    fontWeight: "900",
    color: "#0F172A",
    letterSpacing: 1,
  },
  vehModel: {
    fontSize: 13,
    fontWeight: "700",
    color: COLORS.inkPrimary,
  },
  vehBay: {
    fontSize: 11,
    color: COLORS.inkMuted,
    marginTop: 2,
  },
  typeRow: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 10,
  },
  typeBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    alignItems: "center",
  },
  typeBtnActive: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.primaryTint,
  },
  typeText: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.inkMuted,
  },
  typeTextActive: {
    color: COLORS.primary,
  },
  input: {
    backgroundColor: COLORS.surfaceBase,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    borderRadius: 12,
    height: 44,
    paddingHorizontal: 12,
    fontSize: 13,
    color: COLORS.inkPrimary,
    marginBottom: 10,
  },
  primaryBtn: {
    backgroundColor: COLORS.primary,
    height: 44,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  secondaryBtn: {
    backgroundColor: COLORS.inkPrimary,
    height: 44,
    borderRadius: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  primaryBtnText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "800",
  },
  slotRow: {
    gap: 8,
    marginBottom: 12,
  },
  slotChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
  },
  slotChipActive: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.primaryTint,
  },
  slotChipText: {
    fontSize: 12,
    color: COLORS.inkSecondary,
  },
  vpRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.surfaceMuted,
  },
  vpGuest: {
    fontSize: 13,
    fontWeight: "700",
    color: COLORS.inkPrimary,
  },
  vpMeta: {
    fontSize: 11,
    color: COLORS.inkMuted,
  },
});
