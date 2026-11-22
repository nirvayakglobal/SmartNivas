import React, { useState, useEffect, useRef } from "react";
import { 
  UserPlus, KeyRound, Users, LogOut, CheckCircle, XCircle, 
  Clock, Shield, Car, Camera, AlertTriangle, RefreshCw, X, ChevronDown, User, Phone, Search, Check
} from "lucide-react";
import { mobileApiRequest } from "../../services/apiClient";

export default function SecurityGuardMainScreen() {
  const [activeTab, setActiveTab] = useState("walkin"); // walkin | passcode | active
  const [flats, setFlats] = useState([]);
  const [activeVisitors, setActiveVisitors] = useState([]);
  const [loading, setLoading] = useState(false);
  const [statusMessage, setStatusMessage] = useState({ text: "", type: "" });

  // Walk-in form state
  const [selectedFlatId, setSelectedFlatId] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [isFlatModalOpen, setIsFlatModalOpen] = useState(false);
  const [visitorName, setVisitorName] = useState("");
  const [visitorPhone, setVisitorPhone] = useState("");
  const [visitorCategory, setVisitorCategory] = useState("GUEST");
  const [companyBrand, setCompanyBrand] = useState("");
  const [vehicleReg, setVehicleReg] = useState("");
  const [photoBase64, setPhotoBase64] = useState(null);

  // Camera modal state
  const [isCameraActive, setIsCameraActive] = useState(false);
  const videoRef = useRef(null);
  const streamRef = useRef(null);

  // Passcode state
  const [passcodeInput, setPasscodeInput] = useState("");

  // Pending verification monitor
  const [lastLoggedVisit, setLastLoggedVisit] = useState(null);

  useEffect(() => {
    fetchFlats();
    fetchActiveVisitors();
  }, []);

  // Poll status of last logged visit if pending
  useEffect(() => {
    if (!lastLoggedVisit || lastLoggedVisit.approval_status !== "PENDING") return;
    const interval = setInterval(async () => {
      const res = await mobileApiRequest(`/api/guard/visit-status/${lastLoggedVisit.visit_log_id}`);
      if (res.ok && res.data?.data) {
        const updated = res.data.data;
        if (updated.approval_status !== "PENDING") {
          setLastLoggedVisit(updated);
          fetchActiveVisitors();

          // If APPROVED, clear the selection and form so guard is ready for the next visitor
          if (updated.approval_status === "APPROVED" || updated.approval_status === "LEAVE_AT_GATE") {
            setSelectedFlatId("");
            setVisitorName("");
            setVisitorPhone("");
            setVehicleReg("");
            setCompanyBrand("");
            setPhotoBase64(null);
            setStatusMessage({ 
              text: `Entry APPROVED for ${updated.visitor_full_name}! Form cleared.`, 
              type: "success" 
            });
          } else if (updated.approval_status === "DENIED") {
            // Keep the entered data and selection so the guard can edit or retry
            setStatusMessage({ 
              text: `Entry DENIED for ${updated.visitor_full_name}. Details retained.`, 
              type: "error" 
            });
          }
        }
      }
    }, 2500);
    return () => clearInterval(interval);
  }, [lastLoggedVisit]);

  const fetchFlats = async () => {
    const res = await mobileApiRequest("/api/guard/flats-lookup");
    if (res.ok && res.data?.data) {
      setFlats(res.data.data);
    }
  };

  const fetchActiveVisitors = async () => {
    const res = await mobileApiRequest("/api/guard/active-visitors");
    if (res.ok && res.data?.data) {
      setActiveVisitors(res.data.data);
    }
  };

  // Camera handling (WebRTC Camera Stream)
  const startCamera = async () => {
    setIsCameraActive(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment", width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
    } catch (err) {
      console.warn("Camera stream error, falling back to file input", err);
      const fileInput = document.getElementById("visitor-photo-file-fallback");
      if (fileInput) fileInput.click();
      setIsCameraActive(false);
    }
  };

  const capturePhoto = () => {
    if (!videoRef.current) return;
    const video = videoRef.current;
    const vidW = video.videoWidth || 640;
    const vidH = video.videoHeight || 480;

    // Crop to 1:1 square centered on face/visitor
    const cropSize = Math.min(vidW, vidH);
    const startX = (vidW - cropSize) / 2;
    const startY = (vidH - cropSize) / 2;

    const canvas = document.createElement("canvas");
    canvas.width = 400;
    canvas.height = 400;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(video, startX, startY, cropSize, cropSize, 0, 0, 400, 400);

    const dataUrl = canvas.toDataURL("image/jpeg", 0.75);
    setPhotoBase64(dataUrl);
    stopCamera();
  };

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setIsCameraActive(false);
  };

  const handleFileUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        // Crop square center to prevent stretching
        const cropSize = Math.min(img.width, img.height);
        const startX = (img.width - cropSize) / 2;
        const startY = (img.height - cropSize) / 2;

        const canvas = document.createElement("canvas");
        canvas.width = 400;
        canvas.height = 400;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, startX, startY, cropSize, cropSize, 0, 0, 400, 400);
        setPhotoBase64(canvas.toDataURL("image/jpeg", 0.75));
      };
      img.src = event.target.result;
    };
    reader.readAsDataURL(file);
  };

  const handleWalkinSubmit = async (e) => {
    e.preventDefault();
    if (!selectedFlatId || !visitorName.trim()) {
      setStatusMessage({ text: "Please select a flat and enter visitor name.", type: "error" });
      return;
    }

    setLoading(true);
    setStatusMessage({ text: "", type: "" });

    const res = await mobileApiRequest("/api/guard/walkin-entry", {
      method: "POST",
      body: JSON.stringify({
        flat_id: parseInt(selectedFlatId),
        visitor_full_name: visitorName.trim(),
        visitor_phone_number: visitorPhone.trim(),
        visitor_category: visitorCategory,
        company_brand_name: companyBrand.trim() || undefined,
        vehicle_registration_number: vehicleReg.trim() || undefined,
        visitor_photo_url: photoBase64,
      }),
    });

    setLoading(false);
    if (res.ok && res.data?.success) {
      setLastLoggedVisit(res.data.data);
      setStatusMessage({ text: "Request sent to resident! Awaiting approval...", type: "info" });
      // Keep selectedFlatId and form fields populated while pending.
      // If approved, the useEffect polling listener will automatically clear the selection.
      // If denied, they remain so the guard doesn't have to re-type.
    } else {
      setStatusMessage({ text: res.data?.message || "Failed to record entry.", type: "error" });
    }
  };

  const handlePasscodeVerify = async (e) => {
    e.preventDefault();
    if (passcodeInput.trim().length !== 6) {
      setStatusMessage({ text: "Enter a valid 6-digit passcode.", type: "error" });
      return;
    }

    setLoading(true);
    const res = await mobileApiRequest("/api/guard/verify-passcode", {
      method: "POST",
      body: JSON.stringify({ passcode: passcodeInput.trim() }),
    });
    setLoading(false);

    if (res.ok && res.data?.success) {
      setStatusMessage({ text: res.data.message, type: "success" });
      setPasscodeInput("");
      fetchActiveVisitors();
    } else {
      setStatusMessage({ text: res.data?.message || "Invalid or expired passcode.", type: "error" });
    }
  };

  const handleCheckout = async (visitLogId) => {
    const res = await mobileApiRequest(`/api/guard/checkout/${visitLogId}`, { method: "POST" });
    if (res.ok) {
      fetchActiveVisitors();
      setStatusMessage({ text: "Visitor checkout recorded.", type: "success" });
    }
  };

  const handleLogout = () => {
    localStorage.removeItem("smartnivas_mobile_token");
    localStorage.removeItem("smartnivas_mobile_user");
    window.location.href = "/login";
  };

  const filteredFlats = flats.filter((f) => {
    const query = searchQuery.toLowerCase();
    const flatStr = `${f.wing_name}-${f.flat_number}`.toLowerCase();
    const nameStr = (f.resident_name || "").toLowerCase();
    const phoneStr = (f.resident_phone || "").toLowerCase();
    return flatStr.includes(query) || nameStr.includes(query) || phoneStr.includes(query);
  });

  const selectedFlatObject = flats.find((f) => f.flat_id === parseInt(selectedFlatId));

  return (
    <div className="min-h-screen bg-slate-900 text-white flex flex-col max-w-md mx-auto select-none relative">
      {/* Hidden fallback file input for camera */}
      <input 
        id="visitor-photo-file-fallback" 
        type="file" 
        accept="image/*" 
        capture="environment" 
        className="hidden" 
        onChange={handleFileUpload} 
      />

      {/* Top Bar for Security Gate */}
      <header className="p-4 bg-slate-800 border-b border-slate-700 flex items-center justify-between sticky top-0 z-20 shadow-md">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-emerald-500/20 border border-emerald-500 flex items-center justify-center text-emerald-400">
            <Shield size={20} />
          </div>
          <div>
            <h1 className="text-sm font-bold tracking-tight">Smart Nivas Gate</h1>
            <p className="text-[10px] text-emerald-400 font-bold tracking-wide">GATE SECURITY ACTIVE</p>
          </div>
        </div>
        <button 
          onClick={handleLogout}
          className="p-2 text-slate-400 hover:text-red-400 active:scale-95 transition-all"
        >
          <LogOut size={18} />
        </button>
      </header>

      {/* Persona Tabs */}
      <nav className="flex border-b border-slate-800 bg-slate-800/80 p-1.5 gap-1.5">
        <button
          onClick={() => { setActiveTab("walkin"); setStatusMessage({ text: "", type: "" }); }}
          className={`flex-1 py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
            activeTab === "walkin" ? "bg-indigo-600 text-white shadow-lg shadow-indigo-600/30" : "text-slate-400 hover:bg-slate-800"
          }`}
        >
          <UserPlus size={16} /> Walk-in
        </button>
        <button
          onClick={() => { setActiveTab("passcode"); setStatusMessage({ text: "", type: "" }); }}
          className={`flex-1 py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
            activeTab === "passcode" ? "bg-indigo-600 text-white shadow-lg shadow-indigo-600/30" : "text-slate-400 hover:bg-slate-800"
          }`}
        >
          <KeyRound size={16} /> Passcode
        </button>
        <button
          onClick={() => { setActiveTab("active"); setStatusMessage({ text: "", type: "" }); fetchActiveVisitors(); }}
          className={`flex-1 py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
            activeTab === "active" ? "bg-indigo-600 text-white shadow-lg shadow-indigo-600/30" : "text-slate-400 hover:bg-slate-800"
          }`}
        >
          <Users size={16} /> Inside ({activeVisitors.length})
        </button>
      </nav>

      {/* Status banner */}
      {statusMessage.text && (
        <div className={`p-3 text-xs flex items-center gap-2 ${
          statusMessage.type === "error" ? "bg-red-500/20 text-red-300 border-b border-red-500/30" :
          statusMessage.type === "success" ? "bg-emerald-500/20 text-emerald-300 border-b border-emerald-500/30" :
          "bg-blue-500/20 text-blue-300 border-b border-blue-500/30"
        }`}>
          {statusMessage.type === "error" ? <AlertTriangle size={16} /> : <CheckCircle size={16} />}
          <span>{statusMessage.text}</span>
        </div>
      )}

      {/* Main Form & Content */}
      <main className="flex-1 p-4 overflow-y-auto pb-10">
        {/* Pending visitor notification card if any */}
        {lastLoggedVisit && lastLoggedVisit.approval_status === "PENDING" && (
          <div className="mb-4 p-4 rounded-2xl bg-amber-500/20 border border-amber-500/40 animate-pulse">
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs font-bold text-amber-400 uppercase tracking-wide">Waiting for Resident</span>
              <Clock size={16} className="text-amber-400 animate-spin" />
            </div>
            <p className="text-sm font-semibold">{lastLoggedVisit.visitor_full_name} ({lastLoggedVisit.visitor_category})</p>
            <p className="text-xs text-slate-300 mt-0.5">Calling Flat: {lastLoggedVisit.wing_name}-{lastLoggedVisit.flat_number} {lastLoggedVisit.resident_name ? `(${lastLoggedVisit.resident_name})` : ""}</p>
          </div>
        )}

        {lastLoggedVisit && lastLoggedVisit.approval_status === "APPROVED" && (
          <div className="mb-4 p-4 rounded-2xl bg-emerald-500/20 border border-emerald-500/40 flex items-center gap-3">
            <CheckCircle size={28} className="text-emerald-400 shrink-0" />
            <div>
              <p className="text-sm font-bold text-emerald-300">ENTRY APPROVED!</p>
              <p className="text-xs text-slate-300">Allow {lastLoggedVisit.visitor_full_name} inside campus.</p>
            </div>
          </div>
        )}

        {lastLoggedVisit && lastLoggedVisit.approval_status === "DENIED" && (
          <div className="mb-4 p-4 rounded-2xl bg-red-500/20 border border-red-500/40 flex items-center gap-3">
            <XCircle size={28} className="text-red-400 shrink-0" />
            <div>
              <p className="text-sm font-bold text-red-300">ENTRY DENIED BY RESIDENT</p>
              <p className="text-xs text-slate-300">Do not permit entry to {lastLoggedVisit.visitor_full_name}.</p>
            </div>
          </div>
        )}

        {/* TAB 1: Walk-in Entry Form */}
        {activeTab === "walkin" && (
          <form onSubmit={handleWalkinSubmit} className="space-y-4">
            {/* VISITOR PHOTO CAPTURE SECTION */}
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">Visitor Photo</label>
              {photoBase64 ? (
                <div className="flex items-center gap-4 p-3 bg-slate-800 border border-slate-700 rounded-2xl">
                  <div className="relative w-28 h-28 rounded-2xl overflow-hidden border-2 border-emerald-500 bg-black shrink-0 shadow-md">
                    <img src={photoBase64} alt="Visitor" className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={() => setPhotoBase64(null)}
                      className="absolute top-1.5 right-1.5 p-1 bg-red-600 hover:bg-red-700 rounded-full text-white shadow transition-all active:scale-95"
                    >
                      <X size={14} />
                    </button>
                  </div>
                  <div className="flex-1">
                    <span className="inline-block px-2.5 py-0.5 bg-emerald-500/20 border border-emerald-500/40 text-emerald-400 text-xs font-bold rounded-md mb-1.5">
                      ✓ Photo Captured
                    </span>
                    <p className="text-xs text-slate-400">Ready to send to resident</p>
                    <button
                      type="button"
                      onClick={() => { setPhotoBase64(null); startCamera(); }}
                      className="mt-2 text-xs text-indigo-400 font-bold hover:underline flex items-center gap-1"
                    >
                      <Camera size={14} /> Retake Photo
                    </button>
                  </div>
                </div>
              ) : isCameraActive ? (
                <div className="relative w-full h-64 rounded-2xl overflow-hidden bg-black border border-slate-700 flex flex-col items-center justify-center shadow-inner">
                  <video ref={videoRef} autoPlay playsInline className="w-full h-full object-cover" />
                  
                  {/* Circular Face Guide Overlay */}
                  <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
                    <div className="w-40 h-40 rounded-full border-2 border-dashed border-white/60"></div>
                  </div>

                  <div className="absolute bottom-3 flex items-center gap-3">
                    <button
                      type="button"
                      onClick={capturePhoto}
                      className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-xl shadow-lg flex items-center gap-1.5 active:scale-95 transition-all"
                    >
                      <Camera size={16} /> Snap Photo
                    </button>
                    <button
                      type="button"
                      onClick={stopCamera}
                      className="px-3 py-2.5 bg-slate-800 text-slate-300 hover:text-white font-semibold text-xs rounded-xl"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={startCamera}
                    className="py-3 px-3 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-2xl flex items-center justify-center gap-2 text-indigo-400 font-bold text-xs transition-all active:scale-95 shadow-sm"
                  >
                    <Camera size={18} /> Open Camera
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const fileInput = document.getElementById("visitor-photo-file-fallback");
                      if (fileInput) fileInput.click();
                    }}
                    className="py-3 px-3 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-2xl flex items-center justify-center gap-2 text-slate-300 font-bold text-xs transition-all active:scale-95 shadow-sm"
                  >
                    Upload Photo
                  </button>
                </div>
              )}
            </div>

            {/* FLAT & RESIDENT SELECTOR TILE */}
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">Destination Flat & Resident</label>
              
              <button
                type="button"
                onClick={() => {
                  setSearchQuery("");
                  setIsFlatModalOpen(true);
                }}
                className={`w-full p-3.5 rounded-2xl border text-left flex items-center justify-between transition-all active:scale-[0.99] ${
                  selectedFlatObject 
                    ? "bg-slate-800 border-indigo-500/80 shadow-md ring-1 ring-indigo-500/40" 
                    : "bg-slate-800 border-slate-700 text-slate-400 hover:border-slate-600"
                }`}
              >
                {selectedFlatObject ? (
                  <div className="flex-1 min-w-0 pr-2">
                    <div className="flex items-center gap-2">
                      <span className="px-2.5 py-0.5 bg-indigo-600 text-white font-black text-xs rounded-md">
                        {selectedFlatObject.wing_name}-{selectedFlatObject.flat_number}
                      </span>
                      <span className="font-bold text-white text-sm truncate">
                        {selectedFlatObject.resident_name || "Vacant Flat"}
                      </span>
                    </div>
                    {selectedFlatObject.resident_phone && (
                      <p className="text-[11px] text-slate-400 flex items-center gap-1 mt-1">
                        <Phone size={11} className="text-emerald-400" /> {selectedFlatObject.resident_phone}
                        {selectedFlatObject.resident_type && (
                          <span className="text-slate-500 ml-1">({selectedFlatObject.resident_type})</span>
                        )}
                      </p>
                    )}
                  </div>
                ) : (
                  <div className="flex items-center gap-2 text-slate-400 text-xs">
                    <Search size={16} />
                    <span>Tap to search flat or resident...</span>
                  </div>
                )}
                <ChevronDown size={18} className="text-slate-400 shrink-0" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">Visitor Full Name</label>
              <input
                type="text"
                required
                placeholder="e.g. Ramesh Patel"
                value={visitorName}
                onChange={(e) => setVisitorName(e.target.value)}
                className="w-full px-4 py-3 bg-slate-800 border border-slate-700 rounded-xl text-sm font-medium text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">Phone Number</label>
                <input
                  type="tel"
                  placeholder="10-digit number"
                  value={visitorPhone}
                  onChange={(e) => setVisitorPhone(e.target.value)}
                  className="w-full px-4 py-3 bg-slate-800 border border-slate-700 rounded-xl text-sm font-medium text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">Category</label>
                <select
                  value={visitorCategory}
                  onChange={(e) => setVisitorCategory(e.target.value)}
                  className="w-full px-3 py-3 bg-slate-800 border border-slate-700 rounded-xl text-sm font-medium text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  <option value="GUEST">Guest</option>
                  <option value="DELIVERY">Delivery</option>
                  <option value="CAB">Cab / Taxi</option>
                  <option value="SERVICE">Service</option>
                </select>
              </div>
            </div>

            {visitorCategory === "DELIVERY" && (
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">Company / Delivery App</label>
                <input
                  type="text"
                  placeholder="e.g. Zomato, Swiggy, Amazon, Zepto"
                  value={companyBrand}
                  onChange={(e) => setCompanyBrand(e.target.value)}
                  className="w-full px-4 py-3 bg-slate-800 border border-slate-700 rounded-xl text-sm font-medium text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">Vehicle Number (Optional)</label>
              <div className="relative">
                <Car size={18} className="absolute left-3.5 top-3.5 text-slate-500" />
                <input
                  type="text"
                  placeholder="e.g. GJ01AB1234"
                  value={vehicleReg}
                  onChange={(e) => setVehicleReg(e.target.value.toUpperCase())}
                  className="w-full pl-10 pr-4 py-3 bg-slate-800 border border-slate-700 rounded-xl text-sm font-medium text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 uppercase"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-4 bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 text-white font-bold rounded-2xl text-base shadow-xl shadow-emerald-950/60 flex items-center justify-center gap-2 transition-all disabled:opacity-50 mt-4"
            >
              {loading ? "Recording..." : "Notify Resident & Request Entry"}
            </button>
          </form>
        )}

        {/* TAB 2: Passcode Verification */}
        {activeTab === "passcode" && (
          <form onSubmit={handlePasscodeVerify} className="space-y-6 pt-4">
            <div className="text-center">
              <KeyRound size={40} className="mx-auto text-indigo-400 mb-2" />
              <h2 className="text-lg font-bold">Enter Pre-Approved Passcode</h2>
              <p className="text-xs text-slate-400">Visitor must provide the 6-digit PIN shared by resident</p>
            </div>

            <div>
              <input
                type="text"
                pattern="[0-9]*"
                inputMode="numeric"
                maxLength={6}
                required
                placeholder="• • • • • •"
                value={passcodeInput}
                onChange={(e) => setPasscodeInput(e.target.value)}
                className="w-full py-4 bg-slate-800 border border-slate-700 rounded-2xl text-center text-3xl font-extrabold tracking-widest text-indigo-300 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-4 bg-indigo-600 hover:bg-indigo-500 active:bg-indigo-700 text-white font-bold rounded-xl text-base shadow-lg shadow-indigo-900/50 flex items-center justify-center gap-2 transition-all disabled:opacity-50"
            >
              {loading ? "Verifying..." : "Verify Passcode & Grant Entry"}
            </button>
          </form>
        )}

        {/* TAB 3: Active Inside Campus */}
        {activeTab === "active" && (
          <div className="space-y-3">
            <div className="flex items-center justify-between pb-2">
              <span className="text-xs font-semibold text-slate-400">Visitors Currently Inside</span>
              <button onClick={fetchActiveVisitors} className="text-indigo-400 text-xs flex items-center gap-1">
                <RefreshCw size={12} /> Refresh
              </button>
            </div>

            {activeVisitors.length === 0 ? (
              <div className="p-8 text-center text-slate-500 text-sm">
                No active visitors inside campus.
              </div>
            ) : (
              activeVisitors.map((v) => (
                <div key={v.visit_log_id} className="p-3.5 bg-slate-800 border border-slate-700 rounded-2xl flex items-center justify-between gap-3 shadow-md">
                  <div className="flex items-center gap-3 min-w-0">
                    {v.visitor_photo_url ? (
                      <img src={v.visitor_photo_url} alt="Visitor" className="w-12 h-12 rounded-xl object-cover border border-slate-600 shrink-0" />
                    ) : (
                      <div className="w-12 h-12 rounded-xl bg-slate-700 flex items-center justify-center text-slate-400 shrink-0">
                        <User size={20} />
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-white truncate">{v.visitor_full_name}</p>
                      <p className="text-xs text-indigo-400 font-semibold truncate">
                        {v.wing_name} - {v.flat_number} {v.resident_name ? `(${v.resident_name})` : ""}
                      </p>
                      <p className="text-[10px] text-slate-400 mt-0.5">
                        {v.visitor_category} {v.vehicle_registration_number ? `• ${v.vehicle_registration_number}` : ""}
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => handleCheckout(v.visit_log_id)}
                    className="px-3.5 py-2 bg-slate-700 hover:bg-red-600 active:bg-red-700 text-white text-xs font-bold rounded-xl transition-all shrink-0 shadow"
                  >
                    Check Out
                  </button>
                </div>
              ))
            )}
          </div>
        )}
      </main>

      {/* FULL-SCREEN MODAL FOR CLEAN FLAT & RESIDENT SEARCH (Prevents UI overlap) */}
      {isFlatModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex flex-col max-w-md mx-auto">
          {/* Modal Header */}
          <div className="p-4 bg-slate-900 border-b border-slate-800 flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-white">Select Destination Flat</h2>
              <p className="text-xs text-slate-400">Search by wing, flat, or resident name</p>
            </div>
            <button
              onClick={() => setIsFlatModalOpen(false)}
              className="p-2 text-slate-400 hover:text-white rounded-full bg-slate-800"
            >
              <X size={18} />
            </button>
          </div>

          {/* Search Input */}
          <div className="p-3 bg-slate-900 border-b border-slate-800">
            <div className="relative">
              <Search size={18} className="absolute left-3.5 top-3.5 text-slate-400" />
              <input
                type="text"
                autoFocus
                placeholder="Search e.g. 101, Aarav, Patel..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-3 bg-slate-800 border border-slate-700 rounded-xl text-sm font-medium text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>

          {/* Flats List */}
          <div className="flex-1 overflow-y-auto divide-y divide-slate-800/80 p-2 bg-slate-900">
            {filteredFlats.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                No flats found matching "{searchQuery}".
              </div>
            ) : (
              filteredFlats.map((f) => {
                const isSelected = selectedFlatId === f.flat_id;
                return (
                  <div
                    key={f.flat_id}
                    onClick={() => {
                      setSelectedFlatId(f.flat_id);
                      setIsFlatModalOpen(false);
                    }}
                    className={`p-3.5 rounded-xl cursor-pointer flex items-center justify-between transition-all my-1 ${
                      isSelected 
                        ? "bg-indigo-600/30 border border-indigo-500 text-white" 
                        : "bg-slate-850 hover:bg-slate-800 text-slate-200 border border-transparent"
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className={`w-12 h-12 rounded-xl flex items-center justify-center font-black text-sm shrink-0 ${
                        isSelected ? "bg-indigo-600 text-white" : "bg-slate-800 text-indigo-400 border border-slate-700"
                      }`}>
                        {f.wing_name}-{f.flat_number}
                      </div>
                      <div className="min-w-0">
                        <p className="font-bold text-sm text-white truncate">
                          {f.resident_name || "Vacant Flat"}
                        </p>
                        <p className="text-xs text-slate-400 flex items-center gap-1.5 mt-0.5">
                          {f.resident_phone ? (
                            <span className="flex items-center gap-1 text-emerald-400 font-medium">
                              <Phone size={11} /> {f.resident_phone}
                            </span>
                          ) : (
                            <span className="text-slate-500">No phone</span>
                          )}
                          {f.resident_type && (
                            <span className="text-[10px] px-1.5 py-0.2 bg-slate-800 text-slate-400 rounded uppercase">
                              {f.resident_type}
                            </span>
                          )}
                        </p>
                      </div>
                    </div>
                    {isSelected && (
                      <div className="w-6 h-6 rounded-full bg-emerald-500 text-white flex items-center justify-center shrink-0">
                        <Check size={14} />
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
