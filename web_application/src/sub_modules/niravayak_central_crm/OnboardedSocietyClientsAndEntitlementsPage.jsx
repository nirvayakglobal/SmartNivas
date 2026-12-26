import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import {
  Building2,
  Sliders,
  Copy,
  Check,
  UserPlus,
  ToggleLeft,
  ToggleRight,
  Layers,
  FileText,
  Upload,
  Trash2,
  ExternalLink,
  Sparkles,
} from "lucide-react";

const ONBOARDING_DOCUMENT_TYPE_OPTIONS = [
  { value: "SIGNED_CONTRACT", label: "Signed Contract / Agreement" },
  { value: "REGISTRATION_CERTIFICATE", label: "Society Registration Certificate" },
  { value: "GST_CERTIFICATE", label: "GST Certificate" },
  { value: "PAN_CARD", label: "Society PAN Card" },
  { value: "AUTHORIZATION_LETTER", label: "Committee Authorization Letter" },
  { value: "OTHER", label: "Other Onboarding Document" },
];

const NUMBERING_FORMAT_OPTIONS = [
  { value: "FLOOR_PREFIX_3DIGIT", label: "Floor + Flat (3-Digit: 101, 102)" },
  { value: "FLOOR_PREFIX_4DIGIT", label: "Floor + Flat (4-Digit: 1001, 1002)" },
  { value: "SEQUENTIAL", label: "Sequential (1, 2... / 1001, 1002...)" },
];

function computeWingFlatPreview(wingConfigItem, numberingFormat, includeWingPrefix, startingSequenceNumber) {
  const cleanedWing = (wingConfigItem.wing_name || "").trim().toUpperCase();
  if (!cleanedWing) {
    return { count: 0, sampleText: "Enter wing name" };
  }
  const startFloor = Math.max(0, parseInt(wingConfigItem.start_floor_number, 10) || 1);
  const flatsPerFloor = Math.max(1, parseInt(wingConfigItem.flats_per_floor_count, 10) || 1);
  const totalOverride = parseInt(wingConfigItem.total_flats, 10);
  const hasOverride = !Number.isNaN(totalOverride) && totalOverride > 0;
  const parsedEndFloor = parseInt(wingConfigItem.end_floor_number, 10);
  const effectiveEndFloor = hasOverride
    ? Math.max(
        !Number.isNaN(parsedEndFloor) ? parsedEndFloor : startFloor,
        startFloor + Math.ceil(totalOverride / flatsPerFloor) - 1
      )
    : !Number.isNaN(parsedEndFloor)
    ? parsedEndFloor
    : startFloor;

  if (startFloor > effectiveEndFloor) {
    return { count: 0, sampleText: "Invalid floor range" };
  }

  const generatedNumbers = [];
  let sequenceCounter = Math.max(1, parseInt(startingSequenceNumber, 10) || 1);
  const floorFlatsMap = wingConfigItem.floor_flats_map || {};

  for (let floorIndex = startFloor; floorIndex <= effectiveEndFloor; floorIndex += 1) {
    const overrideForFloor = floorFlatsMap[floorIndex] ?? floorFlatsMap[String(floorIndex)];
    const unitsOnCurrentFloor =
      overrideForFloor !== undefined && overrideForFloor !== ""
        ? Math.max(0, parseInt(overrideForFloor, 10) || 0)
        : flatsPerFloor;
    for (let unitIndex = 1; unitIndex <= unitsOnCurrentFloor; unitIndex += 1) {
      if (hasOverride && generatedNumbers.length >= totalOverride) break;
      let baseNumber = "";
      if (numberingFormat === "FLOOR_PREFIX_4DIGIT") {
        baseNumber = `${floorIndex}${String(unitIndex).padStart(3, "0")}`;
      } else if (numberingFormat === "SEQUENTIAL") {
        baseNumber = String(sequenceCounter);
        sequenceCounter += 1;
      } else {
        baseNumber = `${floorIndex}${String(unitIndex).padStart(2, "0")}`;
      }
      generatedNumbers.push(includeWingPrefix ? `${cleanedWing}-${baseNumber}` : baseNumber);
    }
    if (hasOverride && generatedNumbers.length >= totalOverride) break;
  }

  if (generatedNumbers.length === 0) {
    return { count: 0, sampleText: "0 flats" };
  }
  const firstFlat = generatedNumbers[0];
  const lastFlat = generatedNumbers[generatedNumbers.length - 1];
  return {
    count: generatedNumbers.length,
    sampleText: generatedNumbers.length === 1 ? firstFlat : `${firstFlat} … ${lastFlat}`,
  };
}

function readFileAsBase64DataUrl(selectedFile) {
  return new Promise((resolvePromise, rejectPromise) => {
    const fileReaderInstance = new FileReader();
    fileReaderInstance.onload = () => resolvePromise(fileReaderInstance.result);
    fileReaderInstance.onerror = (readError) => rejectPromise(readError);
    fileReaderInstance.readAsDataURL(selectedFile);
  });
}

export function OnboardedSocietyClientsAndEntitlementsPage() {
  const [onboardedSocietyRecords, setOnboardedSocietyRecords] = useState([]);
  const [availableSubscriptionPlans, setAvailableSubscriptionPlans] = useState([]);
  const [isLoadingSocietyClients, setIsLoadingSocietyClients] = useState(true);
  const [copiedTokenSocietyId, setCopiedTokenSocietyId] = useState(null);

  // Onboard New Society Modal State
  const [isOnboardingModalOpen, setIsOnboardingModalOpen] = useState(false);
  const [societyLegalName, setSocietyLegalName] = useState("");
  const [societyUniqueCode, setSocietyUniqueCode] = useState("");
  const [areaName, setAreaName] = useState("");
  const [pinCode, setPinCode] = useState("");
  const [cityName, setCityName] = useState("Ahmedabad");
  const [stateName, setStateName] = useState("Gujarat");
  const [rwaContactPersonName, setRwaContactPersonName] = useState("");
  const [rwaContactPhoneNumber, setRwaContactPhoneNumber] = useState("");
  const [rwaContactEmailAddress, setRwaContactEmailAddress] = useState("");
  const [rwaContactWingName, setRwaContactWingName] = useState("A");
  const [rwaContactFlatNumber, setRwaContactFlatNumber] = useState("");
  const [selectedPlanId, setSelectedPlanId] = useState("");
  const [pendingDocumentType, setPendingDocumentType] = useState("SIGNED_CONTRACT");
  const [pendingDocumentTitle, setPendingDocumentTitle] = useState("");
  const [pendingOnboardingDocuments, setPendingOnboardingDocuments] = useState([]);
  const [numberingFormat, setNumberingFormat] = useState("FLOOR_PREFIX_3DIGIT");
  const [includeWingPrefix, setIncludeWingPrefix] = useState(true);
  const [startingSequenceNumber, setStartingSequenceNumber] = useState(1);
  const [wingConfigs, setWingConfigs] = useState([
    {
      local_id: "wing_default_a",
      wing_name: "A",
      start_floor_number: 1,
      end_floor_number: 5,
      flats_per_floor_count: 4,
      total_flats: "",
      floor_flats_map: {},
      is_floor_customization_open: false,
    },
  ]);
  const [isOnboardingSubmitting, setIsOnboardingSubmitting] = useState(false);
  const [onboardingFeedbackMessage, setOnboardingFeedbackMessage] = useState("");

  // Documents Drawer/Modal State for existing societies
  const [documentsSocietyRecord, setDocumentsSocietyRecord] = useState(null);
  const [societyDocumentsList, setSocietyDocumentsList] = useState([]);
  const [isLoadingDocuments, setIsLoadingDocuments] = useState(false);
  const [modalDocumentType, setModalDocumentType] = useState("SIGNED_CONTRACT");
  const [modalDocumentTitle, setModalDocumentTitle] = useState("");
  const [isUploadingDocument, setIsUploadingDocument] = useState(false);
  const [documentModalFeedback, setDocumentModalFeedback] = useState("");

  // Edit Entitlements Drawer/Modal State
  const [editingSocietyRecord, setEditingSocietyRecord] = useState(null);
  const [isUpdatingEntitlements, setIsUpdatingEntitlements] = useState(false);
  const [entitlementsErrorMessage, setEntitlementsErrorMessage] = useState("");

  const formatDateForInput = (rawDateValue) => {
    if (!rawDateValue) return "";
    if (/^\d{4}-\d{2}-\d{2}/.test(String(rawDateValue))) {
      return String(rawDateValue).slice(0, 10);
    }
    const parsedDate = new Date(rawDateValue);
    if (Number.isNaN(parsedDate.getTime())) return "";
    return parsedDate.toISOString().slice(0, 10);
  };

  const fetchSocietiesAndPlans = async () => {
    setIsLoadingSocietyClients(true);
    try {
      const storedAuthToken = localStorage.getItem("smart_nivas_auth_token");
      const [clientsResponse, plansResponse] = await Promise.all([
        fetch("/api/central/clients", {
          headers: { Authorization: `Bearer ${storedAuthToken}` },
        }),
        fetch("/api/central/plans", {
          headers: { Authorization: `Bearer ${storedAuthToken}` },
        }),
      ]);

      const clientsJson = await clientsResponse.json();
      const plansJson = await plansResponse.json();

      if (clientsJson.success) {
        setOnboardedSocietyRecords(clientsJson.data);
      }
      if (plansJson.success) {
        setAvailableSubscriptionPlans(plansJson.data);
        if (Array.isArray(plansJson.data) && plansJson.data.length > 0) {
          setSelectedPlanId((prev) => prev || plansJson.data[0].plan_id);
        }
      }
    } catch (networkFetchError) {
      console.error("Failed to load societies or plans:", networkFetchError);
    } finally {
      setIsLoadingSocietyClients(false);
    }
  };

  useEffect(() => {
    fetchSocietiesAndPlans();
  }, []);

  useEffect(() => {
    if (!isOnboardingModalOpen) return;
    if (!societyLegalName.trim()) {
      setSocietyUniqueCode("");
      return;
    }

    const previewDebounceTimer = setTimeout(async () => {
      try {
        const storedAuthToken = localStorage.getItem("smart_nivas_auth_token");
        const previewResponse = await fetch("/api/central/clients/preview-code", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${storedAuthToken}`,
          },
          body: JSON.stringify({
            society_legal_name: societyLegalName,
            area_name: areaName,
            pin_code: pinCode,
            city_name: cityName,
          }),
        });
        const previewJson = await previewResponse.json();
        if (previewJson.success && previewJson.data?.society_unique_code !== undefined) {
          setSocietyUniqueCode(previewJson.data.society_unique_code);
        }
      } catch (previewError) {
        console.error("Failed to preview society unique code:", previewError);
      }
    }, 250);

    return () => clearTimeout(previewDebounceTimer);
  }, [isOnboardingModalOpen, societyLegalName, areaName, pinCode, cityName]);

  const handleStageOnboardingFiles = async (fileChangeEvent) => {
    const selectedFiles = Array.from(fileChangeEvent.target.files || []);
    if (selectedFiles.length === 0) return;

    try {
      const stagedDocuments = await Promise.all(
        selectedFiles.map(async (selectedFile) => {
          const base64DataUrl = await readFileAsBase64DataUrl(selectedFile);
          return {
            local_id: `${Date.now()}_${selectedFile.name}`,
            document_type: pendingDocumentType,
            document_title: pendingDocumentTitle.trim() || selectedFile.name,
            file_name: selectedFile.name,
            file_size_bytes: selectedFile.size,
            file_data_url: base64DataUrl,
          };
        })
      );
      setPendingOnboardingDocuments((previousDocuments) => [
        ...previousDocuments,
        ...stagedDocuments,
      ]);
      setPendingDocumentTitle("");
      fileChangeEvent.target.value = "";
    } catch (fileReadError) {
      setOnboardingFeedbackMessage("Failed to read selected contract/document file.");
    }
  };

  const handleRemoveStagedDocument = (targetLocalId) => {
    setPendingOnboardingDocuments((previousDocuments) =>
      previousDocuments.filter((docItem) => docItem.local_id !== targetLocalId)
    );
  };

  const handleAddWingConfigRow = () => {
    const nextLetterCode = 65 + wingConfigs.length;
    const nextWingLabel =
      nextLetterCode <= 90 ? String.fromCharCode(nextLetterCode) : `W${wingConfigs.length + 1}`;
    setWingConfigs((previousWings) => [
      ...previousWings,
      {
        local_id: `wing_${Date.now()}_${wingConfigs.length}`,
        wing_name: nextWingLabel,
        start_floor_number: 1,
        end_floor_number: 5,
        flats_per_floor_count: 4,
        total_flats: "",
        floor_flats_map: {},
        is_floor_customization_open: false,
      },
    ]);
  };

  const handleUpdateWingFloorFlatCount = (targetLocalId, floorNumber, newCountValue) => {
    setWingConfigs((previousWings) =>
      previousWings.map((wingRow) => {
        if (wingRow.local_id !== targetLocalId) return wingRow;
        const updatedFloorMap = { ...(wingRow.floor_flats_map || {}) };
        if (newCountValue === "" || newCountValue === null) {
          delete updatedFloorMap[floorNumber];
        } else {
          updatedFloorMap[floorNumber] = newCountValue;
        }
        return { ...wingRow, floor_flats_map: updatedFloorMap };
      })
    );
  };

  const handleUpdateWingConfigRow = (targetLocalId, fieldName, fieldValue) => {
    setWingConfigs((previousWings) =>
      previousWings.map((wingRow) =>
        wingRow.local_id === targetLocalId
          ? { ...wingRow, [fieldName]: fieldValue }
          : wingRow
      )
    );
  };

  const handleRemoveWingConfigRow = (targetLocalId) => {
    setWingConfigs((previousWings) =>
      previousWings.length > 1
        ? previousWings.filter((wingRow) => wingRow.local_id !== targetLocalId)
        : previousWings
    );
  };

  const handleOpenDocumentsModal = async (societyRecord) => {
    setDocumentsSocietyRecord(societyRecord);
    setDocumentModalFeedback("");
    setIsLoadingDocuments(true);
    try {
      const storedAuthToken = localStorage.getItem("smart_nivas_auth_token");
      const docsResponse = await fetch(
        `/api/central/clients/${societyRecord.society_id}/documents`,
        {
          headers: { Authorization: `Bearer ${storedAuthToken}` },
        }
      );
      const docsJson = await docsResponse.json();
      if (docsJson.success) {
        setSocietyDocumentsList(docsJson.data || []);
      }
    } catch (fetchDocsError) {
      setDocumentModalFeedback("Failed to load society onboarding documents.");
    } finally {
      setIsLoadingDocuments(false);
    }
  };

  const handleUploadSocietyDocumentInModal = async (fileChangeEvent) => {
    const selectedFile = fileChangeEvent.target.files?.[0];
    if (!selectedFile || !documentsSocietyRecord) return;

    setIsUploadingDocument(true);
    setDocumentModalFeedback("");
    try {
      const base64DataUrl = await readFileAsBase64DataUrl(selectedFile);
      const storedAuthToken = localStorage.getItem("smart_nivas_auth_token");
      const uploadResponse = await fetch(
        `/api/central/clients/${documentsSocietyRecord.society_id}/documents`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${storedAuthToken}`,
          },
          body: JSON.stringify({
            document_type: modalDocumentType,
            document_title: modalDocumentTitle.trim() || selectedFile.name,
            file_name: selectedFile.name,
            file_size_bytes: selectedFile.size,
            file_data_url: base64DataUrl,
          }),
        }
      );
      const uploadJson = await uploadResponse.json();
      if (uploadJson.success && uploadJson.data) {
        setSocietyDocumentsList((previousList) => [uploadJson.data, ...previousList]);
        setModalDocumentTitle("");
        fetchSocietiesAndPlans();
      } else {
        setDocumentModalFeedback(uploadJson.message || "Document upload failed.");
      }
    } catch (uploadError) {
      setDocumentModalFeedback("Network error while uploading document.");
    } finally {
      setIsUploadingDocument(false);
      fileChangeEvent.target.value = "";
    }
  };

  const handleDeleteSocietyDocumentInModal = async (targetDocumentId) => {
    if (!documentsSocietyRecord) return;
    try {
      const storedAuthToken = localStorage.getItem("smart_nivas_auth_token");
      const deleteResponse = await fetch(
        `/api/central/clients/${documentsSocietyRecord.society_id}/documents/${targetDocumentId}`,
        {
          method: "DELETE",
          headers: { Authorization: `Bearer ${storedAuthToken}` },
        }
      );
      const deleteJson = await deleteResponse.json();
      if (deleteJson.success) {
        setSocietyDocumentsList((previousList) =>
          previousList.filter((docItem) => docItem.document_id !== targetDocumentId)
        );
        fetchSocietiesAndPlans();
      } else {
        setDocumentModalFeedback(deleteJson.message || "Failed to delete document.");
      }
    } catch (deleteError) {
      setDocumentModalFeedback("Network error while deleting document.");
    }
  };

  const handleCopyActivationLink = (societyRecord) => {
    const activationToken = societyRecord.bootstrap_activation_token;
    if (!activationToken) return;

    const fullActivationUrl = `${window.location.origin}/Society/Admin/activate?token=${activationToken}`;
    navigator.clipboard.writeText(fullActivationUrl);
    setCopiedTokenSocietyId(societyRecord.society_id);
    setTimeout(() => setCopiedTokenSocietyId(null), 2500);
  };

  const handleOnboardSocietySubmit = async (formSubmitEvent) => {
    formSubmitEvent.preventDefault();
    setIsOnboardingSubmitting(true);
    setOnboardingFeedbackMessage("");

    try {
      const storedAuthToken = localStorage.getItem("smart_nivas_auth_token");
      const httpApiResponse = await fetch("/api/central/clients", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${storedAuthToken}`,
        },
        body: JSON.stringify({
          society_legal_name: societyLegalName,
          society_unique_code: societyUniqueCode ? societyUniqueCode.toUpperCase() : null,
          area_name: areaName,
          pin_code: pinCode,
          city_name: cityName,
          state_name: stateName,
          rwa_contact_person_name: rwaContactPersonName,
          rwa_contact_phone_number: rwaContactPhoneNumber,
          rwa_contact_email_address: rwaContactEmailAddress || null,
          rwa_contact_wing_name: rwaContactWingName,
          rwa_contact_flat_number: rwaContactFlatNumber,
          subscribed_plan_id: selectedPlanId,
          onboarding_documents: pendingOnboardingDocuments.map((docItem) => ({
            document_type: docItem.document_type,
            document_title: docItem.document_title,
            file_name: docItem.file_name,
            file_size_bytes: docItem.file_size_bytes,
            file_data_url: docItem.file_data_url,
          })),
          topology_config: {
            numbering_format: numberingFormat,
            include_wing_prefix: includeWingPrefix,
            starting_sequence_number: Number(startingSequenceNumber) || 1,
            wings_config: wingConfigs
              .filter((wingRow) => (wingRow.wing_name || "").trim().length > 0)
              .map((wingRow) => ({
                wing_name: wingRow.wing_name.trim().toUpperCase(),
                start_floor_number:
                  wingRow.start_floor_number === "" || wingRow.start_floor_number === undefined
                    ? 1
                    : Number(wingRow.start_floor_number),
                end_floor_number:
                  wingRow.end_floor_number === "" || wingRow.end_floor_number === undefined
                    ? 1
                    : Number(wingRow.end_floor_number),
                flats_per_floor_count: Number(wingRow.flats_per_floor_count) || 1,
                total_flats: wingRow.total_flats ? Number(wingRow.total_flats) : null,
                floor_flats_map: wingRow.floor_flats_map || {},
              })),
          },
        }),
      });

      const responseJsonData = await httpApiResponse.json();
      if (responseJsonData.success) {
        setIsOnboardingModalOpen(false);
        setSocietyLegalName("");
        setSocietyUniqueCode("");
        setAreaName("");
        setPinCode("");
        setRwaContactPersonName("");
        setRwaContactPhoneNumber("");
        setRwaContactEmailAddress("");
        setRwaContactWingName("A");
        setRwaContactFlatNumber("");
        setPendingOnboardingDocuments([]);
        setWingConfigs([
          {
            local_id: "wing_default_a",
            wing_name: "A",
            start_floor_number: 1,
            end_floor_number: 5,
            flats_per_floor_count: 4,
            total_flats: "",
          },
        ]);
        fetchSocietiesAndPlans();
      } else {
        setOnboardingFeedbackMessage(responseJsonData.message || "Onboarding failed.");
      }
    } catch (networkError) {
      setOnboardingFeedbackMessage("Network error during onboarding.");
    } finally {
      setIsOnboardingSubmitting(false);
    }
  };

  const handleUpdateEntitlementsSubmit = async (formSubmitEvent) => {
    formSubmitEvent.preventDefault();
    if (!editingSocietyRecord) return;
    setIsUpdatingEntitlements(true);
    setEntitlementsErrorMessage("");

    try {
      const storedAuthToken = localStorage.getItem("smart_nivas_auth_token");
      const httpApiResponse = await fetch(
        `/api/central/clients/${editingSocietyRecord.society_id}/entitlements`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${storedAuthToken}`,
          },
          body: JSON.stringify({
            max_gates_allowed: Number(editingSocietyRecord.max_gates_allowed),
            photo_retention_days: Number(editingSocietyRecord.photo_retention_days),
            enable_walkin_approval: Boolean(editingSocietyRecord.enable_walkin_approval),
            enable_preapproval_passcode: Boolean(editingSocietyRecord.enable_preapproval_passcode),
            enable_visitor_photo: Boolean(editingSocietyRecord.enable_visitor_photo),
            enable_leave_at_gate: Boolean(editingSocietyRecord.enable_leave_at_gate),
            enable_notice_board: Boolean(editingSocietyRecord.enable_notice_board),
            license_status: editingSocietyRecord.license_status,
            subscription_expiry_date: formatDateForInput(
              editingSocietyRecord.subscription_expiry_date
            ),
          }),
        }
      );

      const responseJson = await httpApiResponse.json();
      if (responseJson.success) {
        setEditingSocietyRecord(null);
        fetchSocietiesAndPlans();
      } else {
        setEntitlementsErrorMessage(
          responseJson.message || "Failed to update society entitlements."
        );
      }
    } catch (updateError) {
      console.error("Failed to update entitlements:", updateError);
      setEntitlementsErrorMessage("Network error updating society entitlements.");
    } finally {
      setIsUpdatingEntitlements(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-[#0F172A] font-heading flex items-center gap-2">
            <Building2 className="w-6 h-6 text-blue-600" />
            Society Clients & Feature Entitlements
          </h2>
          <p className="text-sm text-[#64748B] mt-0.5">
            Manage society tenants, configure gated security feature flags, and issue zero-knowledge Admin setup links.
          </p>
        </div>

        <button
          onClick={() => setIsOnboardingModalOpen(true)}
          className="flex items-center space-x-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold px-4 py-2 rounded-md shadow-sm transition-all text-sm active:scale-[0.98]"
        >
          <UserPlus className="w-4 h-4" />
          <span>Onboard New Society Client</span>
        </button>
      </div>

      {/* Society Table (Resting Card Level 1) */}
      <div className="bg-white border border-[#E2E8F0] rounded-lg overflow-hidden shadow-[0_1px_3px_0_rgba(15,23,42,0.04)]">
        <div className="p-4 border-b border-[#E2E8F0] bg-[#F8FAFC] flex items-center justify-between">
          <span className="text-sm font-semibold text-[#0F172A] font-heading">
            Active Society Tenants ({onboardedSocietyRecords.length})
          </span>
          <span className="text-xs text-[#64748B]">
            Strict Multi-Tenant Row Isolation Guaranteed
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-[#F8FAFC] text-[#64748B] font-semibold uppercase text-[11px] tracking-wider border-b border-[#E2E8F0]">
              <tr>
                <th className="px-6 py-3.5">Society Name & Code</th>
                <th className="px-6 py-3.5">Subscription Plan</th>
                <th className="px-6 py-3.5">Gates / Photo Retention</th>
                <th className="px-6 py-3.5">License Status</th>
                <th className="px-6 py-3.5">Admin Onboarding Link</th>
                <th className="px-6 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0] text-[#334155] font-medium">
              {isLoadingSocietyClients ? (
                <tr>
                  <td colSpan="6" className="text-center py-12 text-[#94A3B8]">
                    Loading society clients...
                  </td>
                </tr>
              ) : onboardedSocietyRecords.length === 0 ? (
                <tr>
                  <td colSpan="6" className="text-center py-12 text-[#94A3B8] italic">
                    No societies onboarded yet. Click "Onboard New Society Client" to start.
                  </td>
                </tr>
              ) : (
                onboardedSocietyRecords.map((societyRecord) => (
                  <tr
                    key={societyRecord.society_id}
                    className="hover:bg-[#F8FAFC] transition-colors"
                  >
                    <td className="px-6 py-4">
                      <div className="font-bold text-[#0F172A] font-heading">
                        {societyRecord.society_legal_name}
                      </div>
                      <div className="text-xs text-blue-600 font-mono mt-0.5">
                        Code: {societyRecord.society_unique_code} •{" "}
                        {[societyRecord.area_name, societyRecord.city_name, societyRecord.pin_code]
                          .filter(Boolean)
                          .join(", ")}
                      </div>
                      <div className="text-[11px] text-[#64748B] mt-1">
                        {societyRecord.rwa_contact_person_name} ({societyRecord.rwa_contact_phone_number})
                        {societyRecord.rwa_contact_flat_number && (
                          <span className="ml-1.5 px-1.5 py-0.5 rounded bg-slate-100 border border-slate-200 text-[#0F172A] font-mono">
                            {societyRecord.rwa_contact_wing_name
                              ? `${societyRecord.rwa_contact_wing_name}-${societyRecord.rwa_contact_flat_number}`
                              : societyRecord.rwa_contact_flat_number}
                          </span>
                        )}
                      </div>
                    </td>

                    <td className="px-6 py-4">
                      <span className="px-2.5 py-1 rounded-md bg-blue-50 border border-blue-200 text-blue-700 text-xs font-semibold">
                        {societyRecord.plan_name}
                      </span>
                    </td>

                    <td className="px-6 py-4 text-xs text-[#334155]">
                      <div>Max Gates: <span className="font-bold text-[#0F172A]">{societyRecord.max_gates_allowed}</span></div>
                      <div>Photos: <span className="font-bold text-[#0F172A]">{societyRecord.photo_retention_days} Days</span></div>
                    </td>

                    <td className="px-6 py-4">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                          societyRecord.license_status === "ACTIVE"
                            ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                            : societyRecord.license_status === "TRIAL"
                            ? "bg-amber-50 text-amber-700 border-amber-200"
                            : "bg-rose-50 text-rose-700 border-rose-200"
                        }`}
                      >
                        {societyRecord.license_status}
                      </span>
                    </td>

                    <td className="px-6 py-4">
                      {societyRecord.is_bootstrap_pending ? (
                        <button
                          onClick={() => handleCopyActivationLink(societyRecord)}
                          className="flex items-center space-x-1.5 px-3 py-1 bg-white hover:bg-[#F8FAFC] text-[#334155] rounded-sm text-xs font-semibold border border-[#CBD5E1] transition-colors shadow-sm"
                        >
                          {copiedTokenSocietyId === societyRecord.society_id ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-emerald-600" />
                              <span className="text-emerald-600 font-bold">Link Copied!</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5 text-[#64748B]" />
                              <span>Copy Setup Link</span>
                            </>
                          )}
                        </button>
                      ) : (
                        <span className="text-xs text-emerald-700 font-semibold flex items-center gap-1">
                          <Check className="w-4 h-4 text-emerald-600" /> Activated
                        </span>
                      )}
                    </td>

                    <td className="px-6 py-4 text-right space-x-2">
                      <button
                        onClick={() => handleOpenDocumentsModal(societyRecord)}
                        className="inline-flex items-center space-x-1 px-3 py-1 bg-white hover:bg-slate-100 text-[#334155] hover:text-blue-600 rounded-sm text-xs font-semibold border border-[#CBD5E1] hover:border-blue-300 transition-colors"
                      >
                        <FileText className="w-3.5 h-3.5 text-blue-600" />
                        <span>Docs ({societyRecord.onboarding_documents_count || 0})</span>
                      </button>
                      <Link
                        to="/CRM/provisioner"
                        className="inline-flex items-center space-x-1 px-3 py-1 bg-white hover:bg-slate-100 text-[#334155] hover:text-blue-600 rounded-sm text-xs font-semibold border border-[#CBD5E1] hover:border-blue-300 transition-colors"
                      >
                        <Layers className="w-3.5 h-3.5 text-blue-600" />
                        <span>Flats</span>
                      </Link>
                      <button
                        onClick={() => setEditingSocietyRecord({ ...societyRecord })}
                        className="inline-flex items-center space-x-1 px-3 py-1 bg-white hover:bg-blue-50 text-[#334155] hover:text-blue-600 rounded-sm text-xs font-semibold border border-[#CBD5E1] hover:border-blue-300 transition-colors"
                      >
                        <Sliders className="w-3.5 h-3.5" />
                        <span>Entitlements</span>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Onboard Client Modal */}
      {isOnboardingModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="bg-white border border-[#CBD5E1] rounded-lg w-full max-w-2xl p-6 space-y-4 shadow-[0_20px_25px_-5px_rgba(15,23,42,0.08)] my-auto max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
              <h3 className="text-lg font-bold text-[#0F172A] font-heading flex items-center gap-2">
                <UserPlus className="w-5 h-5 text-blue-600" />
                Onboard New Society Client
              </h3>
              <button
                onClick={() => setIsOnboardingModalOpen(false)}
                className="text-[#64748B] hover:text-[#0F172A]"
              >
                ✕
              </button>
            </div>

            {onboardingFeedbackMessage && (
              <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-md text-xs font-semibold">
                {onboardingFeedbackMessage}
              </div>
            )}

            <form onSubmit={handleOnboardSocietySubmit} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-[#334155] uppercase block mb-1">
                    Society Legal Name *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Shaligram Prime RWA"
                    value={societyLegalName}
                    onChange={(inputEvent) =>
                      setSocietyLegalName(inputEvent.target.value)
                    }
                    className="w-full bg-white border border-[#CBD5E1] rounded-sm px-3 py-2 text-sm text-[#0F172A] focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-[#334155] uppercase flex items-center justify-between mb-1">
                    <span>Unique Society Code</span>
                    <span className="text-[10px] text-blue-600 font-semibold flex items-center gap-1 normal-case">
                      <Sparkles className="w-3 h-3" /> Auto-Generated
                    </span>
                  </label>
                  <input
                    type="text"
                    readOnly
                    placeholder="Auto-generated from name, area & pin"
                    value={societyUniqueCode}
                    className="w-full bg-[#F8FAFC] border border-[#CBD5E1] rounded-sm px-3 py-2 text-sm text-blue-700 font-mono font-bold uppercase focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="text-xs font-semibold text-[#334155] uppercase block mb-1">
                    Area / Locality *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Bopal"
                    value={areaName}
                    onChange={(inputEvent) => setAreaName(inputEvent.target.value)}
                    className="w-full bg-white border border-[#CBD5E1] rounded-sm px-3 py-2 text-sm text-[#0F172A] focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-[#334155] uppercase block mb-1">
                    Pin Code *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. 380058"
                    maxLength={10}
                    value={pinCode}
                    onChange={(inputEvent) => setPinCode(inputEvent.target.value)}
                    className="w-full bg-white border border-[#CBD5E1] rounded-sm px-3 py-2 text-sm text-[#0F172A] font-mono focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-[#334155] uppercase block mb-1">
                    City Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={cityName}
                    onChange={(inputEvent) => setCityName(inputEvent.target.value)}
                    className="w-full bg-white border border-[#CBD5E1] rounded-sm px-3 py-2 text-sm text-[#0F172A] focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-[#334155] uppercase block mb-1">
                    RWA Contact Person *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Ketanbhai Shah"
                    value={rwaContactPersonName}
                    onChange={(inputEvent) =>
                      setRwaContactPersonName(inputEvent.target.value)
                    }
                    className="w-full bg-white border border-[#CBD5E1] rounded-sm px-3 py-2 text-sm text-[#0F172A] focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-[#334155] uppercase block mb-1">
                    RWA Contact Phone *
                  </label>
                  <input
                    type="tel"
                    required
                    placeholder="9825000000"
                    value={rwaContactPhoneNumber}
                    onChange={(inputEvent) =>
                      setRwaContactPhoneNumber(inputEvent.target.value)
                    }
                    className="w-full bg-white border border-[#CBD5E1] rounded-sm px-3 py-2 text-sm text-[#0F172A] focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="text-xs font-semibold text-[#334155] uppercase block mb-1">
                    Contact Wing *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. A"
                    value={rwaContactWingName}
                    onChange={(inputEvent) =>
                      setRwaContactWingName(inputEvent.target.value.toUpperCase())
                    }
                    className="w-full bg-white border border-[#CBD5E1] rounded-sm px-3 py-2 text-sm text-[#0F172A] font-mono uppercase focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-[#334155] uppercase block mb-1">
                    Contact Flat(s) *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. 101 or 101, 102"
                    value={rwaContactFlatNumber}
                    onChange={(inputEvent) =>
                      setRwaContactFlatNumber(inputEvent.target.value.toUpperCase())
                    }
                    className="w-full bg-white border border-[#CBD5E1] rounded-sm px-3 py-2 text-sm text-[#0F172A] font-mono uppercase focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-[#334155] uppercase block mb-1">
                    Subscribed Plan *
                  </label>
                  <select
                    value={selectedPlanId}
                    onChange={(inputEvent) =>
                      setSelectedPlanId(Number(inputEvent.target.value))
                    }
                    className="w-full bg-white border border-[#CBD5E1] rounded-sm px-3 py-2 text-sm text-[#0F172A] font-semibold focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
                  >
                    {availableSubscriptionPlans.map((planItem) => (
                      <option key={planItem.plan_id} value={planItem.plan_id}>
                        {planItem.plan_name} (₹{planItem.base_price_inr})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Wings & Flat Topology Setup */}
              <div className="p-3.5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-md space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#0F172A] uppercase flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5 text-blue-600" />
                    Wings &amp; Base Flat Topology
                  </span>
                  <span className="text-[11px] font-semibold text-blue-700 bg-blue-50 border border-blue-200 px-2 py-0.5 rounded-full">
                    Total:{" "}
                    {wingConfigs.reduce(
                      (runningSum, wingRow) =>
                        runningSum +
                        computeWingFlatPreview(
                          wingRow,
                          numberingFormat,
                          includeWingPrefix,
                          startingSequenceNumber
                        ).count,
                      0
                    )}{" "}
                    Flats
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 items-center">
                  <select
                    value={numberingFormat}
                    onChange={(inputEvent) => setNumberingFormat(inputEvent.target.value)}
                    className="bg-white border border-[#CBD5E1] rounded-sm px-2.5 py-1.5 text-xs text-[#0F172A] font-medium focus:outline-none focus:border-blue-600"
                  >
                    {NUMBERING_FORMAT_OPTIONS.map((formatOption) => (
                      <option key={formatOption.value} value={formatOption.value}>
                        {formatOption.label}
                      </option>
                    ))}
                  </select>

                  <div className="flex items-center justify-between gap-2">
                    <label className="flex items-center gap-1.5 text-xs text-[#334155] font-medium cursor-pointer">
                      <input
                        type="checkbox"
                        checked={includeWingPrefix}
                        onChange={(inputEvent) => setIncludeWingPrefix(inputEvent.target.checked)}
                        className="rounded border-slate-300 text-blue-600"
                      />
                      <span>Prefix Wing (e.g. A-101)</span>
                    </label>
                    {numberingFormat === "SEQUENTIAL" && (
                      <input
                        type="number"
                        min="1"
                        title="Starting number (e.g. 1 or 1001)"
                        placeholder="Start #"
                        value={startingSequenceNumber}
                        onChange={(inputEvent) =>
                          setStartingSequenceNumber(inputEvent.target.value)
                        }
                        className="w-20 bg-white border border-[#CBD5E1] rounded-sm px-2 py-1 text-xs font-mono text-[#0F172A]"
                      />
                    )}
                  </div>
                </div>

                <div className="space-y-2 max-h-40 overflow-y-auto pr-1">
                  {wingConfigs.map((wingRow) => {
                    const wingPreview = computeWingFlatPreview(
                      wingRow,
                      numberingFormat,
                      includeWingPrefix,
                      startingSequenceNumber
                    );
                    return (
                      <div
                        key={wingRow.local_id}
                        className="p-2 bg-white border border-[#E2E8F0] rounded space-y-1.5"
                      >
                        <div className="grid grid-cols-12 gap-1.5 items-center">
                          <div className="col-span-2">
                            <label className="text-[10px] font-semibold text-[#64748B] block">
                              Wing
                            </label>
                            <input
                              type="text"
                              required
                              value={wingRow.wing_name}
                              onChange={(inputEvent) =>
                                handleUpdateWingConfigRow(
                                  wingRow.local_id,
                                  "wing_name",
                                  inputEvent.target.value.toUpperCase()
                                )
                              }
                              className="w-full bg-white border border-[#CBD5E1] rounded-sm px-2 py-1 text-xs font-mono uppercase text-[#0F172A]"
                            />
                          </div>
                          <div className="col-span-2">
                            <label className="text-[10px] font-semibold text-[#64748B] block">
                              From Flr
                            </label>
                            <input
                              type="number"
                              min="0"
                              value={wingRow.start_floor_number}
                              onChange={(inputEvent) =>
                                handleUpdateWingConfigRow(
                                  wingRow.local_id,
                                  "start_floor_number",
                                  inputEvent.target.value
                                )
                              }
                              className="w-full bg-white border border-[#CBD5E1] rounded-sm px-2 py-1 text-xs font-mono text-[#0F172A]"
                            />
                          </div>
                          <div className="col-span-2">
                            <label className="text-[10px] font-semibold text-[#64748B] block">
                              To Flr
                            </label>
                            <input
                              type="number"
                              min="0"
                              value={wingRow.end_floor_number}
                              onChange={(inputEvent) =>
                                handleUpdateWingConfigRow(
                                  wingRow.local_id,
                                  "end_floor_number",
                                  inputEvent.target.value
                                )
                              }
                              className="w-full bg-white border border-[#CBD5E1] rounded-sm px-2 py-1 text-xs font-mono text-[#0F172A]"
                            />
                          </div>
                          <div className="col-span-2">
                            <label className="text-[10px] font-semibold text-[#64748B] block">
                              Flats/Flr
                            </label>
                            <input
                              type="number"
                              min="1"
                              max="50"
                              value={wingRow.flats_per_floor_count}
                              onChange={(inputEvent) =>
                                handleUpdateWingConfigRow(
                                  wingRow.local_id,
                                  "flats_per_floor_count",
                                  inputEvent.target.value
                                )
                              }
                              className="w-full bg-white border border-[#CBD5E1] rounded-sm px-2 py-1 text-xs font-mono text-[#0F172A]"
                            />
                          </div>
                          <div className="col-span-3">
                            <label className="text-[10px] font-semibold text-[#64748B] block">
                              Exact Total (Opt.)
                            </label>
                            <input
                              type="number"
                              min="1"
                              placeholder="Auto"
                              value={wingRow.total_flats}
                              onChange={(inputEvent) =>
                                handleUpdateWingConfigRow(
                                  wingRow.local_id,
                                  "total_flats",
                                  inputEvent.target.value
                                )
                              }
                              className="w-full bg-white border border-[#CBD5E1] rounded-sm px-2 py-1 text-xs font-mono text-[#0F172A]"
                            />
                          </div>
                          <div className="col-span-1 flex justify-end pt-3">
                            {wingConfigs.length > 1 && (
                              <button
                                type="button"
                                onClick={() => handleRemoveWingConfigRow(wingRow.local_id)}
                                className="text-rose-600 hover:text-rose-700 p-1"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <div className="text-[11px] text-[#64748B] font-mono">
                            Preview: <strong className="text-[#0F172A]">{wingPreview.count} flats</strong> ({wingPreview.sampleText})
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              handleUpdateWingConfigRow(
                                wingRow.local_id,
                                "is_floor_customization_open",
                                !wingRow.is_floor_customization_open
                              )
                            }
                            className="text-[11px] font-semibold text-blue-600 hover:text-blue-700 shrink-0"
                          >
                            {wingRow.is_floor_customization_open
                              ? "Hide Floor Overrides"
                              : "Customize Per Floor"}
                          </button>
                        </div>

                        {wingRow.is_floor_customization_open && (
                          <div className="pt-2 mt-1 border-t border-slate-100">
                            <div className="text-[10px] font-semibold text-[#64748B] uppercase mb-1.5">
                              Flats per floor (leave blank to use default {wingRow.flats_per_floor_count || 4}):
                            </div>
                            <div className="grid grid-cols-5 gap-1.5">
                              {Array.from(
                                {
                                  length: Math.max(
                                    0,
                                    Math.min(
                                      50,
                                      (parseInt(wingRow.end_floor_number, 10) || 1) -
                                        (parseInt(wingRow.start_floor_number, 10) || 1) +
                                        1
                                    )
                                  ),
                                },
                                (_, offsetIndex) =>
                                  (parseInt(wingRow.start_floor_number, 10) || 1) + offsetIndex
                              ).map((floorNumber) => {
                                const customCount =
                                  (wingRow.floor_flats_map || {})[floorNumber] ?? "";
                                return (
                                  <div
                                    key={floorNumber}
                                    className="flex items-center justify-between bg-[#F8FAFC] border border-[#E2E8F0] rounded px-1.5 py-1"
                                  >
                                    <span className="text-[10px] font-mono text-[#475569]">
                                      F{floorNumber}
                                    </span>
                                    <input
                                      type="number"
                                      min="0"
                                      max="50"
                                      placeholder={String(wingRow.flats_per_floor_count || 4)}
                                      value={customCount}
                                      onChange={(inputEvent) =>
                                        handleUpdateWingFloorFlatCount(
                                          wingRow.local_id,
                                          floorNumber,
                                          inputEvent.target.value
                                        )
                                      }
                                      className="w-10 bg-white border border-[#CBD5E1] rounded px-1 py-0.5 text-[11px] font-mono text-right text-[#0F172A]"
                                    />
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={handleAddWingConfigRow}
                  className="text-xs font-semibold text-blue-600 hover:text-blue-700"
                >
                  + Add Another Wing (Different Flat Count)
                </button>
              </div>

              {/* Contracts & Onboarding Documents Upload */}
              <div className="p-3.5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-md space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#0F172A] uppercase flex items-center gap-1.5">
                    <FileText className="w-3.5 h-3.5 text-blue-600" />
                    Signed Contracts & Onboarding Documents
                  </span>
                  <span className="text-[11px] text-[#64748B]">
                    PDF, Image, DOC supported
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <select
                    value={pendingDocumentType}
                    onChange={(inputEvent) => setPendingDocumentType(inputEvent.target.value)}
                    className="bg-white border border-[#CBD5E1] rounded-sm px-2.5 py-1.5 text-xs text-[#0F172A] focus:outline-none focus:border-blue-600"
                  >
                    {ONBOARDING_DOCUMENT_TYPE_OPTIONS.map((typeOption) => (
                      <option key={typeOption.value} value={typeOption.value}>
                        {typeOption.label}
                      </option>
                    ))}
                  </select>

                  <input
                    type="text"
                    placeholder="Document title (optional)"
                    value={pendingDocumentTitle}
                    onChange={(inputEvent) => setPendingDocumentTitle(inputEvent.target.value)}
                    className="bg-white border border-[#CBD5E1] rounded-sm px-2.5 py-1.5 text-xs text-[#0F172A] focus:outline-none focus:border-blue-600"
                  />

                  <label className="flex items-center justify-center gap-1.5 px-3 py-1.5 bg-white hover:bg-blue-50 text-blue-700 border border-blue-300 rounded-sm text-xs font-semibold cursor-pointer transition-colors">
                    <Upload className="w-3.5 h-3.5" />
                    <span>Attach File(s)</span>
                    <input
                      type="file"
                      multiple
                      accept=".pdf,.png,.jpg,.jpeg,.webp,.doc,.docx"
                      onChange={handleStageOnboardingFiles}
                      className="hidden"
                    />
                  </label>
                </div>

                {pendingOnboardingDocuments.length > 0 && (
                  <div className="space-y-1.5 max-h-28 overflow-y-auto">
                    {pendingOnboardingDocuments.map((stagedDocument) => (
                      <div
                        key={stagedDocument.local_id}
                        className="flex items-center justify-between px-2.5 py-1.5 bg-white border border-[#E2E8F0] rounded text-xs"
                      >
                        <div className="truncate">
                          <span className="font-semibold text-[#0F172A]">
                            {stagedDocument.document_title}
                          </span>
                          <span className="ml-2 text-[10px] px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 font-semibold">
                            {stagedDocument.document_type}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRemoveStagedDocument(stagedDocument.local_id)}
                          className="text-rose-600 hover:text-rose-700 p-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="p-3 bg-blue-50 border border-blue-200 rounded-md text-xs text-blue-800">
                <p className="font-bold">Automated Setup Pipeline:</p>
                <p className="mt-0.5 text-blue-700">
                  1. Auto-generates unique society code • 2. Stores signed contracts • 3. Syncs contact flat(s) on first-time Admin login • 4. Generates initial GST invoice.
                </p>
              </div>

              <div className="flex items-center justify-end space-x-3 pt-3 border-t border-[#E2E8F0]">
                <button
                  type="button"
                  onClick={() => setIsOnboardingModalOpen(false)}
                  className="px-4 py-2 text-sm font-semibold text-[#64748B] hover:text-[#0F172A]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isOnboardingSubmitting}
                  className="bg-blue-600 hover:bg-blue-700 text-white font-semibold px-5 py-2 rounded-sm shadow-sm transition-all text-sm active:scale-[0.98]"
                >
                  {isOnboardingSubmitting ? "Onboarding..." : "Execute Onboarding"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Society Onboarding Documents & Contracts Modal */}
      {documentsSocietyRecord && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4">
          <div className="bg-white border border-[#CBD5E1] rounded-lg w-full max-w-xl p-6 space-y-4 shadow-[0_20px_25px_-5px_rgba(15,23,42,0.08)]">
            <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
              <div>
                <h3 className="text-lg font-bold text-[#0F172A] font-heading flex items-center gap-2">
                  <FileText className="w-5 h-5 text-blue-600" />
                  Contracts & Onboarding Documents
                </h3>
                <p className="text-xs text-[#64748B]">
                  {documentsSocietyRecord.society_legal_name} ({documentsSocietyRecord.society_unique_code})
                </p>
              </div>
              <button
                onClick={() => setDocumentsSocietyRecord(null)}
                className="text-[#64748B] hover:text-[#0F172A]"
              >
                ✕
              </button>
            </div>

            {documentModalFeedback && (
              <div className="p-2.5 bg-rose-50 border border-rose-200 text-rose-700 rounded text-xs font-semibold">
                {documentModalFeedback}
              </div>
            )}

            <div className="p-3 bg-[#F8FAFC] border border-[#E2E8F0] rounded-md grid grid-cols-3 gap-2">
              <select
                value={modalDocumentType}
                onChange={(inputEvent) => setModalDocumentType(inputEvent.target.value)}
                className="bg-white border border-[#CBD5E1] rounded-sm px-2.5 py-1.5 text-xs text-[#0F172A]"
              >
                {ONBOARDING_DOCUMENT_TYPE_OPTIONS.map((typeOption) => (
                  <option key={typeOption.value} value={typeOption.value}>
                    {typeOption.label}
                  </option>
                ))}
              </select>

              <input
                type="text"
                placeholder="Document title (optional)"
                value={modalDocumentTitle}
                onChange={(inputEvent) => setModalDocumentTitle(inputEvent.target.value)}
                className="bg-white border border-[#CBD5E1] rounded-sm px-2.5 py-1.5 text-xs text-[#0F172A]"
              />

              <label className="flex items-center justify-center gap-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-sm text-xs font-semibold cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                <span>{isUploadingDocument ? "Uploading..." : "Upload File"}</span>
                <input
                  type="file"
                  disabled={isUploadingDocument}
                  accept=".pdf,.png,.jpg,.jpeg,.webp,.doc,.docx"
                  onChange={handleUploadSocietyDocumentInModal}
                  className="hidden"
                />
              </label>
            </div>

            <div className="space-y-2 max-h-72 overflow-y-auto">
              {isLoadingDocuments ? (
                <div className="text-center py-8 text-xs text-[#94A3B8]">
                  Loading documents...
                </div>
              ) : societyDocumentsList.length === 0 ? (
                <div className="text-center py-8 text-xs text-[#94A3B8] italic">
                  No signed contracts or onboarding documents uploaded yet.
                </div>
              ) : (
                societyDocumentsList.map((documentItem) => (
                  <div
                    key={documentItem.document_id}
                    className="flex items-center justify-between p-3 bg-white border border-[#E2E8F0] rounded-md"
                  >
                    <div className="min-w-0 pr-3">
                      <div className="text-xs font-bold text-[#0F172A] truncate">
                        {documentItem.document_title}
                      </div>
                      <div className="text-[11px] text-[#64748B] flex items-center gap-2 mt-0.5">
                        <span className="px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 font-semibold text-[10px]">
                          {documentItem.document_type}
                        </span>
                        <span className="truncate">{documentItem.file_name}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <a
                        href={documentItem.file_path_or_url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 px-2.5 py-1 bg-slate-100 hover:bg-blue-50 text-[#334155] hover:text-blue-700 rounded text-xs font-semibold"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>View</span>
                      </a>
                      <button
                        type="button"
                        onClick={() =>
                          handleDeleteSocietyDocumentInModal(documentItem.document_id)
                        }
                        className="p-1.5 text-rose-600 hover:bg-rose-50 rounded"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Edit Entitlements Modal */}
      {editingSocietyRecord && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4">
          <div className="bg-white border border-[#CBD5E1] rounded-lg w-full max-w-lg p-6 space-y-4 shadow-[0_20px_25px_-5px_rgba(15,23,42,0.08)]">
            <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
              <div>
                <h3 className="text-lg font-bold text-[#0F172A] font-heading flex items-center gap-2">
                  <Sliders className="w-5 h-5 text-blue-600" />
                  Configure Entitlements & License
                </h3>
                <p className="text-xs text-[#64748B]">
                  {editingSocietyRecord.society_legal_name} ({editingSocietyRecord.society_unique_code})
                </p>
              </div>
              <button
                onClick={() => setEditingSocietyRecord(null)}
                className="text-[#64748B] hover:text-[#0F172A]"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleUpdateEntitlementsSubmit} className="space-y-4">
              {entitlementsErrorMessage && (
                <div className="p-2.5 rounded-sm bg-rose-50 border border-rose-200 text-xs text-rose-700 font-medium">
                  {entitlementsErrorMessage}
                </div>
              )}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-[#334155] uppercase block mb-1">
                    Max Gates Allowed
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="20"
                    value={editingSocietyRecord.max_gates_allowed}
                    onChange={(inputEvent) =>
                      setEditingSocietyRecord({
                        ...editingSocietyRecord,
                        max_gates_allowed: inputEvent.target.value,
                      })
                    }
                    className="w-full bg-white border border-[#CBD5E1] rounded-sm px-3 py-2 text-sm text-[#0F172A] focus:outline-none focus:border-blue-600"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-[#334155] uppercase block mb-1">
                    Photo Retention Days
                  </label>
                  <input
                    type="number"
                    min="7"
                    max="365"
                    value={editingSocietyRecord.photo_retention_days}
                    onChange={(inputEvent) =>
                      setEditingSocietyRecord({
                        ...editingSocietyRecord,
                        photo_retention_days: inputEvent.target.value,
                      })
                    }
                    className="w-full bg-white border border-[#CBD5E1] rounded-sm px-3 py-2 text-sm text-[#0F172A] focus:outline-none focus:border-blue-600"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-[#334155] uppercase block mb-1">
                    License Status
                  </label>
                  <select
                    value={editingSocietyRecord.license_status}
                    onChange={(inputEvent) =>
                      setEditingSocietyRecord({
                        ...editingSocietyRecord,
                        license_status: inputEvent.target.value,
                      })
                    }
                    className="w-full bg-white border border-[#CBD5E1] rounded-sm px-3 py-2 text-sm text-[#0F172A] font-semibold focus:outline-none focus:border-blue-600"
                  >
                    <option value="ACTIVE">ACTIVE</option>
                    <option value="TRIAL">TRIAL</option>
                    <option value="GRACE_PERIOD">GRACE_PERIOD</option>
                    <option value="SUSPENDED">SUSPENDED</option>
                  </select>
                </div>

                <div>
                  <label className="text-xs font-semibold text-[#334155] uppercase block mb-1">
                    Expiry Date
                  </label>
                  <input
                    type="date"
                    value={formatDateForInput(editingSocietyRecord.subscription_expiry_date)}
                    onChange={(inputEvent) =>
                      setEditingSocietyRecord({
                        ...editingSocietyRecord,
                        subscription_expiry_date: inputEvent.target.value,
                      })
                    }
                    className="w-full bg-white border border-[#CBD5E1] rounded-sm px-3 py-2 text-sm text-[#0F172A] focus:outline-none focus:border-blue-600"
                  />
                </div>
              </div>

              {/* Feature Flags Toggles */}
              <div className="space-y-2 pt-2 border-t border-[#E2E8F0]">
                <span className="text-xs font-semibold text-[#64748B] uppercase block mb-1">
                  Feature Entitlement Flags
                </span>

                {[
                  { key: "enable_walkin_approval", label: "Walk-In Visitor Approval" },
                  { key: "enable_preapproval_passcode", label: "Pre-Approval 6-Digit Passcodes" },
                  { key: "enable_visitor_photo", label: "Visitor Camera Snapshot" },
                  { key: "enable_leave_at_gate", label: "Parcel Leave-At-Gate & OTP" },
                  { key: "enable_notice_board", label: "Digital Notice Board" },
                ].map((featureItem) => {
                  const isFeatureActive = Boolean(
                    editingSocietyRecord[featureItem.key]
                  );
                  return (
                    <div
                      key={featureItem.key}
                      onClick={() =>
                        setEditingSocietyRecord({
                          ...editingSocietyRecord,
                          [featureItem.key]: !isFeatureActive,
                        })
                      }
                      className="flex items-center justify-between p-2 rounded-md bg-[#F8FAFC] border border-[#E2E8F0] hover:border-blue-300 cursor-pointer select-none transition-colors"
                    >
                      <span className="text-xs font-medium text-[#0F172A]">
                        {featureItem.label}
                      </span>
                      {isFeatureActive ? (
                        <ToggleRight className="w-5 h-5 text-blue-600" />
                      ) : (
                        <ToggleLeft className="w-5 h-5 text-[#94A3B8]" />
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="flex items-center justify-end space-x-3 pt-3 border-t border-[#E2E8F0]">
                <button
                  type="button"
                  onClick={() => setEditingSocietyRecord(null)}
                  className="px-4 py-2 text-sm font-semibold text-[#64748B] hover:text-[#0F172A]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isUpdatingEntitlements}
                  className="bg-blue-600 hover:bg-blue-700 text-white font-semibold px-5 py-2 rounded-sm shadow-sm transition-all text-sm active:scale-[0.98]"
                >
                  {isUpdatingEntitlements ? "Saving..." : "Save Entitlements"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
