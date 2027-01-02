import React, { useState, useEffect } from "react";
import { Car, CalendarCheck, PlusCircle, CheckCircle2, XCircle, Tag } from "lucide-react";

export function AmenitiesAndVehiclesManagementPage() {
  const [activeTab, setActiveTab] = useState("AMENITIES"); // AMENITIES | VEHICLES
  const [amenitiesCatalog, setAmenitiesCatalog] = useState([]);
  const [bookingsList, setBookingsList] = useState([]);
  const [vehiclesList, setVehiclesList] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [statusNotice, setStatusNotice] = useState(null);

  // Add/Edit Amenity Modal
  const [isAmenityModalOpen, setIsAmenityModalOpen] = useState(false);
  const [amenityForm, setAmenityForm] = useState({
    amenity_id: "",
    amenity_name: "",
    capacity_label: "20 Guests",
    rental_fee_inr: "500",
    deposit_inr: "1000",
    weekly_quota: "2",
    description: "",
  });

  // RFID Update Modal
  const [editingVehicle, setEditingVehicle] = useState(null);
  const [rfidStatusInput, setRfidStatusInput] = useState("ISSUED");
  const [assignedBayInput, setAssignedBayInput] = useState("");

  const getAuthHeaders = () => ({
    "Content-Type": "application/json",
    Authorization: `Bearer ${localStorage.getItem("smart_nivas_auth_token")}`,
  });

  const loadAllData = async () => {
    setIsLoading(true);
    try {
      const [amenitiesRes, bookingsRes, vehiclesRes] = await Promise.all([
        fetch("/api/community/amenities", { headers: getAuthHeaders() }),
        fetch("/api/admin/amenities/bookings", { headers: getAuthHeaders() }),
        fetch("/api/admin/vehicles", { headers: getAuthHeaders() }),
      ]);
      const amenitiesJson = await amenitiesRes.json();
      const bookingsJson = await bookingsRes.json();
      const vehiclesJson = await vehiclesRes.json();

      if (amenitiesJson.success) setAmenitiesCatalog(amenitiesJson.data || []);
      if (bookingsJson.success) setBookingsList(bookingsJson.data || []);
      if (vehiclesJson.success) setVehiclesList(vehiclesJson.data || []);
    } catch (fetchErr) {
      console.error("Failed to load amenities/vehicles:", fetchErr);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadAllData();
  }, []);

  const handleSaveAmenity = async (submitEvent) => {
    submitEvent.preventDefault();
    const res = await fetch("/api/community/amenities", {
      method: "POST",
      headers: getAuthHeaders(),
      body: JSON.stringify({
        amenity_id: amenityForm.amenity_id || undefined,
        amenity_name: amenityForm.amenity_name,
        capacity_label: amenityForm.capacity_label,
        rental_fee_inr: parseFloat(amenityForm.rental_fee_inr || "0"),
        deposit_inr: parseFloat(amenityForm.deposit_inr || "0"),
        weekly_quota: parseInt(amenityForm.weekly_quota || "2", 10),
        description: amenityForm.description,
      }),
    });
    const json = await res.json();
    if (json.success) {
      setIsAmenityModalOpen(false);
      setStatusNotice({ type: "success", text: json.message });
      loadAllData();
    } else {
      setStatusNotice({ type: "error", text: json.message || "Could not save amenity." });
    }
  };

  const handleBookingStatusUpdate = async (bookingId, nextStatus) => {
    const res = await fetch(`/api/community/amenities/bookings/${bookingId}/status`, {
      method: "PATCH",
      headers: getAuthHeaders(),
      body: JSON.stringify({ booking_status: nextStatus }),
    });
    const json = await res.json();
    if (json.success) {
      setStatusNotice({ type: "success", text: json.message });
      loadAllData();
    } else {
      setStatusNotice({ type: "error", text: json.message });
    }
  };

  const handleUpdateVehicleRfid = async (submitEvent) => {
    submitEvent.preventDefault();
    if (!editingVehicle) return;
    const targetVehicleId = editingVehicle.id ?? editingVehicle.vehicle_id;
    const res = await fetch(`/api/admin/vehicles/${targetVehicleId}/rfid-status`, {
      method: "PATCH",
      headers: getAuthHeaders(),
      body: JSON.stringify({
        rfid_status: rfidStatusInput,
        assigned_bay: assignedBayInput.trim() || editingVehicle.assigned_bay,
      }),
    });
    const json = await res.json();
    if (json.success) {
      setEditingVehicle(null);
      setStatusNotice({ type: "success", text: json.message });
      loadAllData();
    } else {
      setStatusNotice({ type: "error", text: json.message || "RFID update failed." });
    }
  };

  return (
    <div className="space-y-4" data-testid="amenities-vehicles-page">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-[#E2E8F0] rounded-lg px-4 py-2.5 shadow-[0_1px_3px_0_rgba(15,23,42,0.04)]">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab("AMENITIES")}
            data-testid="tab-amenities-bookings"
            className={`px-3 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 ${
              activeTab === "AMENITIES"
                ? "bg-blue-600 text-white"
                : "text-[#334155] hover:bg-[#F1F5F9]"
            }`}
          >
            <CalendarCheck className="w-3.5 h-3.5" />
            Amenities & Bookings ({bookingsList.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("VEHICLES")}
            data-testid="tab-vehicles-rfid"
            className={`px-3 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 ${
              activeTab === "VEHICLES"
                ? "bg-blue-600 text-white"
                : "text-[#334155] hover:bg-[#F1F5F9]"
            }`}
          >
            <Car className="w-3.5 h-3.5" />
            Vehicles & RFID Tags ({vehiclesList.length})
          </button>
        </div>

        {activeTab === "AMENITIES" && (
          <button
            type="button"
            onClick={() => {
              setAmenityForm({
                amenity_id: "",
                amenity_name: "",
                capacity_label: "20 Guests",
                rental_fee_inr: "500",
                deposit_inr: "1000",
                weekly_quota: "2",
                description: "",
              });
              setIsAmenityModalOpen(true);
            }}
            data-testid="add-amenity-btn"
            className="inline-flex items-center gap-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold px-3 py-1.5 rounded-md"
          >
            <PlusCircle className="w-3.5 h-3.5" />
            Configure Amenity
          </button>
        )}
      </div>

      {statusNotice && (
        <div
          data-testid="amenities-status-notice"
          className={`px-4 py-2.5 rounded-md text-xs font-medium border ${
            statusNotice.type === "success"
              ? "bg-emerald-50 text-emerald-700 border-emerald-200"
              : "bg-rose-50 text-rose-700 border-rose-200"
          }`}
        >
          {statusNotice.text}
        </div>
      )}

      {activeTab === "AMENITIES" && (
        <div className="space-y-4">
          {amenitiesCatalog.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3" data-testid="amenities-catalog-grid">
              {amenitiesCatalog.map((item) => (
                <div
                  key={item.amenity_id}
                  data-testid={`amenity-card-${item.amenity_id}`}
                  className="bg-white border border-[#E2E8F0] rounded-lg p-4 shadow-[0_1px_3px_0_rgba(15,23,42,0.04)]"
                >
                  <div className="flex justify-between items-start">
                    <h4 className="font-bold text-sm text-[#0F172A]">{item.amenity_name}</h4>
                    <span className="text-[11px] font-mono text-blue-600 bg-blue-50 px-2 py-0.5 rounded">
                      ₹{Number(item.rental_fee_inr).toLocaleString("en-IN")}
                    </span>
                  </div>
                  <p className="text-xs text-[#64748B] mt-1">{item.description || item.capacity_label}</p>
                </div>
              ))}
            </div>
          )}

          <div className="bg-white border border-[#E2E8F0] rounded-lg overflow-hidden shadow-[0_1px_3px_0_rgba(15,23,42,0.04)]">
            <table className="w-full text-left text-xs" data-testid="bookings-table">
              <thead className="bg-[#F8FAFC] text-[#64748B] uppercase border-b border-[#E2E8F0]">
                <tr>
                  <th className="px-4 py-3">Amenity</th>
                  <th className="px-4 py-3">Flat / Resident</th>
                  <th className="px-4 py-3">Date & Slot</th>
                  <th className="px-4 py-3">Fee</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {isLoading ? (
                  <tr data-testid="bookings-loading">
                    <td colSpan="6" className="py-8 text-center text-[#94A3B8]">Loading bookings...</td>
                  </tr>
                ) : bookingsList.length === 0 ? (
                  <tr data-testid="bookings-empty">
                    <td colSpan="6" className="py-8 text-center text-[#94A3B8]">No amenity bookings recorded yet.</td>
                  </tr>
                ) : (
                  bookingsList.map((booking) => {
                    const bookingId = booking.id ?? booking.booking_id;
                    const bookingStatus = booking.status ?? booking.booking_status;
                    const bookingDate = booking.date_iso ?? booking.booking_date;
                    const bookingSlot = booking.slot ?? booking.time_slot;
                    const bookingFee = booking.rental_fee ?? booking.rental_fee_inr ?? 0;
                    const bookedBy = booking.booked_by_name ?? booking.resident_name ?? "Resident";
                    return (
                    <tr key={bookingId} data-testid={`booking-row-${bookingId}`} className="hover:bg-[#F8FAFC]">
                      <td className="px-4 py-3 font-semibold text-[#0F172A]">{booking.amenity_name}</td>
                      <td className="px-4 py-3">
                        {booking.wing_name ? `${booking.wing_name}-` : ""}{booking.flat_number} · {bookedBy}
                      </td>
                      <td className="px-4 py-3 font-mono">{String(bookingDate || "").slice(0, 10)} · {bookingSlot}</td>
                      <td className="px-4 py-3">₹{Number(bookingFee).toLocaleString("en-IN")}</td>
                      <td className="px-4 py-3">
                        <span
                          data-testid={`booking-status-${bookingId}`}
                          className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-blue-50 text-blue-700 border border-blue-200"
                        >
                          {bookingStatus}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right space-x-2">
                        {bookingStatus !== "CONFIRMED" && (
                          <button
                            data-testid={`booking-confirm-btn-${bookingId}`}
                            type="button"
                            onClick={() => handleBookingStatusUpdate(bookingId, "CONFIRMED")}
                            className="inline-flex items-center gap-1 text-emerald-700 hover:underline font-semibold"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" /> Confirm
                          </button>
                        )}
                        {bookingStatus !== "CANCELLED" && (
                          <button
                            data-testid={`booking-cancel-btn-${bookingId}`}
                            type="button"
                            onClick={() => handleBookingStatusUpdate(bookingId, "CANCELLED")}
                            className="inline-flex items-center gap-1 text-rose-600 hover:underline font-semibold"
                          >
                            <XCircle className="w-3.5 h-3.5" /> Cancel
                          </button>
                        )}
                      </td>
                    </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === "VEHICLES" && (
        <div className="bg-white border border-[#E2E8F0] rounded-lg overflow-hidden shadow-[0_1px_3px_0_rgba(15,23,42,0.04)]">
          <table className="w-full text-left text-xs" data-testid="vehicles-table">
            <thead className="bg-[#F8FAFC] text-[#64748B] uppercase border-b border-[#E2E8F0]">
              <tr>
                <th className="px-4 py-3">Plate Number</th>
                <th className="px-4 py-3">Type & Model</th>
                <th className="px-4 py-3">Flat / Owner</th>
                <th className="px-4 py-3">Assigned Bay</th>
                <th className="px-4 py-3">RFID Status</th>
                <th className="px-4 py-3 text-right">Manage RFID</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {vehiclesList.length === 0 ? (
                <tr data-testid="vehicles-empty">
                  <td colSpan="6" className="py-8 text-center text-[#94A3B8]">No vehicles registered yet.</td>
                </tr>
              ) : (
                vehiclesList.map((veh) => {
                  const vehicleId = veh.id ?? veh.vehicle_id;
                  const ownerName = veh.owner_name ?? veh.resident_name ?? "Resident";
                  return (
                  <tr key={vehicleId} data-testid={`vehicle-row-${vehicleId}`} className="hover:bg-[#F8FAFC]">
                    <td className="px-4 py-3 font-mono font-bold text-[#0F172A]">{veh.plate_number}</td>
                    <td className="px-4 py-3">{veh.vehicle_type} · {veh.make_model}</td>
                    <td className="px-4 py-3">{veh.wing_name ? `${veh.wing_name}-` : ""}{veh.flat_number} · {ownerName}</td>
                    <td className="px-4 py-3 font-mono">{veh.assigned_bay}</td>
                    <td className="px-4 py-3">
                      <span
                        data-testid={`vehicle-rfid-status-${vehicleId}`}
                        className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                          veh.rfid_status === "ISSUED"
                            ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                            : veh.rfid_status === "REJECTED"
                            ? "bg-rose-50 text-rose-700 border-rose-200"
                            : "bg-amber-50 text-amber-700 border-amber-200"
                        }`}
                      >
                        {veh.rfid_status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingVehicle(veh);
                          setRfidStatusInput(veh.rfid_status || "ISSUED");
                          setAssignedBayInput(veh.assigned_bay || "");
                        }}
                        data-testid={`manage-rfid-${vehicleId}`}
                        className="inline-flex items-center gap-1 text-blue-600 font-semibold hover:underline"
                      >
                        <Tag className="w-3.5 h-3.5" /> Update RFID
                      </button>
                    </td>
                  </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      )}

      {isAmenityModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4" data-testid="amenity-modal">
          <div className="bg-white rounded-lg border border-[#CBD5E1] w-full max-w-md p-5 shadow-xl">
            <h3 className="text-base font-bold text-[#0F172A] mb-3 font-heading">Configure Society Amenity</h3>
            <form onSubmit={handleSaveAmenity} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-[#334155] mb-1">
                  Amenity Name *
                </label>
                <input
                  data-testid="amenity-name-input"
                  type="text"
                  placeholder="Amenity Name (e.g. Clubhouse)"
                  value={amenityForm.amenity_name}
                  onChange={(e) => setAmenityForm({ ...amenityForm, amenity_name: e.target.value })}
                  className="w-full border border-[#CBD5E1] rounded-md px-3 py-2"
                  required
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-semibold text-[#334155] mb-1">
                    Rental Fee (INR)
                  </label>
                  <input
                    data-testid="amenity-rental-fee-input"
                    type="number"
                    placeholder="Rental Fee (INR)"
                    value={amenityForm.rental_fee_inr}
                    onChange={(e) => setAmenityForm({ ...amenityForm, rental_fee_inr: e.target.value })}
                    className="w-full border border-[#CBD5E1] rounded-md px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#334155] mb-1">
                    Security Deposit (INR)
                  </label>
                  <input
                    data-testid="amenity-deposit-input"
                    type="number"
                    placeholder="Deposit (INR)"
                    value={amenityForm.deposit_inr}
                    onChange={(e) => setAmenityForm({ ...amenityForm, deposit_inr: e.target.value })}
                    className="w-full border border-[#CBD5E1] rounded-md px-3 py-2"
                  />
                </div>
              </div>
              <div>
                <label className="block font-semibold text-[#334155] mb-1">
                  Capacity
                </label>
                <input
                  data-testid="amenity-capacity-input"
                  type="text"
                  placeholder="Capacity (e.g. 25 Guests)"
                  value={amenityForm.capacity_label}
                  onChange={(e) => setAmenityForm({ ...amenityForm, capacity_label: e.target.value })}
                  className="w-full border border-[#CBD5E1] rounded-md px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#334155] mb-1">
                  Description
                </label>
                <textarea
                  data-testid="amenity-description-textarea"
                  placeholder="Description"
                  value={amenityForm.description}
                  onChange={(e) => setAmenityForm({ ...amenityForm, description: e.target.value })}
                  className="w-full border border-[#CBD5E1] rounded-md px-3 py-2"
                  rows={2}
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button data-testid="amenity-modal-cancel-btn" type="button" onClick={() => setIsAmenityModalOpen(false)} className="px-3 py-1.5 border rounded-md">
                  Cancel
                </button>
                <button data-testid="amenity-modal-save-btn" type="submit" className="px-3 py-1.5 bg-blue-600 text-white rounded-md font-semibold">
                  Save Amenity
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {editingVehicle && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4" data-testid="rfid-modal">
          <div className="bg-white rounded-lg border border-[#CBD5E1] w-full max-w-sm p-5 shadow-xl">
            <h3 className="text-base font-bold text-[#0F172A] mb-3 font-heading">
              RFID Tag — {editingVehicle.plate_number}
            </h3>
            <form onSubmit={handleUpdateVehicleRfid} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold mb-1">RFID Status</label>
                <select
                  data-testid="rfid-status-select"
                  value={rfidStatusInput}
                  onChange={(e) => setRfidStatusInput(e.target.value)}
                  className="w-full border border-[#CBD5E1] rounded-md px-3 py-2"
                >
                  <option value="ISSUED">ISSUED</option>
                  <option value="PENDING_VERIFICATION">PENDING_VERIFICATION</option>
                  <option value="REJECTED">REJECTED</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1">Assigned Parking Bay</label>
                <input
                  data-testid="rfid-assigned-bay-input"
                  type="text"
                  value={assignedBayInput}
                  onChange={(e) => setAssignedBayInput(e.target.value)}
                  placeholder="e.g. B1-P12"
                  className="w-full border border-[#CBD5E1] rounded-md px-3 py-2"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button data-testid="rfid-modal-cancel-btn" type="button" onClick={() => setEditingVehicle(null)} className="px-3 py-1.5 border rounded-md">
                  Cancel
                </button>
                <button data-testid="rfid-modal-save-btn" type="submit" className="px-3 py-1.5 bg-blue-600 text-white rounded-md font-semibold">
                  Save RFID
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
