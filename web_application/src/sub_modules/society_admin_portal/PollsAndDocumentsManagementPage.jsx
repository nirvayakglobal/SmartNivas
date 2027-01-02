import React, { useState, useEffect } from "react";
import { Vote, FolderLock, PhoneCall, PlusCircle, Trash2 } from "lucide-react";

function readFileAsDataUrl(fileObject) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = (err) => reject(err);
    reader.readAsDataURL(fileObject);
  });
}

export function PollsAndDocumentsManagementPage() {
  const [activeTab, setActiveTab] = useState("POLLS"); // POLLS | DOCUMENTS | CONTACTS
  const [pollsList, setPollsList] = useState([]);
  const [documentsList, setDocumentsList] = useState([]);
  const [contactsList, setContactsList] = useState([]);
  const [statusNotice, setStatusNotice] = useState(null);

  // Poll form
  const [pollTitle, setPollTitle] = useState("");
  const [pollDesc, setPollDesc] = useState("");
  const [pollType, setPollType] = useState("SINGLE");
  const [pollOptionsText, setPollOptionsText] = useState("Yes\nNo");

  // Document form
  const [docTitle, setDocTitle] = useState("");
  const [docFolder, setDocFolder] = useState("Bylaws");
  const [docScope, setDocScope] = useState("RESIDENT_TENANT");
  const [docFile, setDocFile] = useState(null);

  // Contact form
  const [contactTitle, setContactTitle] = useState("");
  const [contactSubtitle, setContactSubtitle] = useState("");
  const [contactPhone, setContactPhone] = useState("");

  const getAuthHeaders = () => ({
    "Content-Type": "application/json",
    Authorization: `Bearer ${localStorage.getItem("smart_nivas_auth_token")}`,
  });

  const loadData = async () => {
    try {
      const [pollsRes, docsRes, contactsRes] = await Promise.all([
        fetch("/api/community/polls", { headers: getAuthHeaders() }),
        fetch("/api/community/documents", { headers: getAuthHeaders() }),
        fetch("/api/community/emergency-contacts", { headers: getAuthHeaders() }),
      ]);
      const pollsJson = await pollsRes.json();
      const docsJson = await docsRes.json();
      const contactsJson = await contactsRes.json();
      if (pollsJson.success) setPollsList(pollsJson.data || []);
      if (docsJson.success) setDocumentsList(docsJson.data || []);
      if (contactsJson.success) setContactsList(contactsJson.data || []);
    } catch (err) {
      console.error("Failed to load community engagement data:", err);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleCreatePoll = async (e) => {
    e.preventDefault();
    const options = pollOptionsText
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean);
    const res = await fetch("/api/community/polls", {
      method: "POST",
      headers: getAuthHeaders(),
      body: JSON.stringify({
        title: pollTitle,
        description: pollDesc,
        poll_type: pollType,
        options,
      }),
    });
    const json = await res.json();
    if (json.success) {
      setPollTitle("");
      setPollDesc("");
      setStatusNotice({ type: "success", text: json.message });
      loadData();
    } else {
      setStatusNotice({ type: "error", text: json.message });
    }
  };

  const handleTogglePoll = async (pollId, nextStatus) => {
    const res = await fetch(`/api/community/polls/${pollId}/status`, {
      method: "PATCH",
      headers: getAuthHeaders(),
      body: JSON.stringify({ poll_status: nextStatus }),
    });
    const json = await res.json();
    if (json.success) loadData();
  };

  const handleUploadDocument = async (e) => {
    e.preventDefault();
    if (!docFile) return;
    const dataUrl = await readFileAsDataUrl(docFile);
    const sizeKb = Math.max(1, Math.round(docFile.size / 1024));
    const res = await fetch("/api/community/documents", {
      method: "POST",
      headers: getAuthHeaders(),
      body: JSON.stringify({
        document_title: docTitle,
        folder_name: docFolder,
        access_scope: docScope,
        file_name: docFile.name,
        file_data_url: dataUrl,
        file_size_label: sizeKb >= 1024 ? `${(sizeKb / 1024).toFixed(1)} MB` : `${sizeKb} KB`,
      }),
    });
    const json = await res.json();
    if (json.success) {
      setDocTitle("");
      setDocFile(null);
      setStatusNotice({ type: "success", text: json.message });
      loadData();
    } else {
      setStatusNotice({ type: "error", text: json.message });
    }
  };

  const handleDeleteDocument = async (documentId) => {
    const res = await fetch(`/api/community/documents/${documentId}`, {
      method: "DELETE",
      headers: getAuthHeaders(),
    });
    const json = await res.json();
    if (json.success) loadData();
  };

  const handleCreateContact = async (e) => {
    e.preventDefault();
    const res = await fetch("/api/community/emergency-contacts", {
      method: "POST",
      headers: getAuthHeaders(),
      body: JSON.stringify({
        title: contactTitle,
        subtitle: contactSubtitle,
        phone_number: contactPhone,
      }),
    });
    const json = await res.json();
    if (json.success) {
      setContactTitle("");
      setContactSubtitle("");
      setContactPhone("");
      setStatusNotice({ type: "success", text: json.message });
      loadData();
    } else {
      setStatusNotice({ type: "error", text: json.message });
    }
  };

  const handleDeleteContact = async (contactId) => {
    const res = await fetch(`/api/community/emergency-contacts/${contactId}`, {
      method: "DELETE",
      headers: getAuthHeaders(),
    });
    if ((await res.json()).success) loadData();
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2 bg-white border border-[#E2E8F0] rounded-lg px-4 py-2.5 shadow-[0_1px_3px_0_rgba(15,23,42,0.04)]">
        {[
          { key: "POLLS", label: `Polls & Voting (${pollsList.length})`, icon: Vote },
          { key: "DOCUMENTS", label: `Document Vault (${documentsList.length})`, icon: FolderLock },
          { key: "CONTACTS", label: `Emergency Contacts (${contactsList.length})`, icon: PhoneCall },
        ].map((tabItem) => {
          const IconComponent = tabItem.icon;
          const active = activeTab === tabItem.key;
          return (
            <button
              key={tabItem.key}
              type="button"
              onClick={() => setActiveTab(tabItem.key)}
              data-testid={`community-tab-${tabItem.key.toLowerCase()}`}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 ${
                active ? "bg-blue-600 text-white" : "text-[#334155] hover:bg-[#F1F5F9]"
              }`}
            >
              <IconComponent className="w-3.5 h-3.5" />
              {tabItem.label}
            </button>
          );
        })}
      </div>

      {statusNotice && (
        <div
          data-testid="community-status-notice"
          className={`px-4 py-2 rounded-md text-xs font-medium border ${
            statusNotice.type === "success"
              ? "bg-emerald-50 text-emerald-700 border-emerald-200"
              : "bg-rose-50 text-rose-700 border-rose-200"
          }`}
        >
          {statusNotice.text}
        </div>
      )}

      {activeTab === "POLLS" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <form data-testid="poll-create-form" onSubmit={handleCreatePoll} className="bg-white border border-[#E2E8F0] rounded-lg p-4 space-y-3 text-xs">
            <h3 className="font-bold text-sm text-[#0F172A] flex items-center gap-1.5">
              <PlusCircle className="w-4 h-4 text-blue-600" /> Publish Society Poll
            </h3>
            <input
              data-testid="poll-title-input"
              type="text"
              placeholder="Poll Question / Title"
              value={pollTitle}
              onChange={(e) => setPollTitle(e.target.value)}
              className="w-full border border-[#CBD5E1] rounded-md px-3 py-2"
              required
            />
            <textarea
              data-testid="poll-description-textarea"
              placeholder="Context / Description"
              value={pollDesc}
              onChange={(e) => setPollDesc(e.target.value)}
              className="w-full border border-[#CBD5E1] rounded-md px-3 py-2"
              rows={2}
            />
            <select
              data-testid="poll-type-select"
              value={pollType}
              onChange={(e) => setPollType(e.target.value)}
              className="w-full border border-[#CBD5E1] rounded-md px-3 py-2"
            >
              <option value="SINGLE">Single Choice (1 option per flat)</option>
              <option value="MULTIPLE">Multiple Choice</option>
            </select>
            <textarea
              data-testid="poll-options-textarea"
              placeholder="Options (one per line)"
              value={pollOptionsText}
              onChange={(e) => setPollOptionsText(e.target.value)}
              className="w-full border border-[#CBD5E1] rounded-md px-3 py-2 font-mono"
              rows={3}
              required
            />
            <button data-testid="poll-publish-btn" type="submit" className="w-full bg-blue-600 text-white py-2 rounded-md font-semibold">
              Publish Poll
            </button>
          </form>

          <div className="lg:col-span-2 space-y-3">
            {pollsList.map((poll) => (
              <div key={poll.poll_id} data-testid={`poll-card-${poll.poll_id}`} className="bg-white border border-[#E2E8F0] rounded-lg p-4 text-xs">
                <div className="flex justify-between items-start gap-2">
                  <div>
                    <h4 className="font-bold text-sm text-[#0F172A]">{poll.title}</h4>
                    <p className="text-[#64748B] mt-0.5">{poll.description}</p>
                  </div>
                  <button
                    data-testid={`poll-toggle-status-${poll.poll_id}`}
                    type="button"
                    onClick={() => handleTogglePoll(poll.poll_id, poll.poll_status === "OPEN" ? "CLOSED" : "OPEN")}
                    className="px-2.5 py-1 rounded border border-[#CBD5E1] font-semibold"
                  >
                    {poll.poll_status === "OPEN" ? "Close Poll" : "Reopen Poll"}
                  </button>
                </div>
                <div className="mt-3 space-y-1.5">
                  {(poll.options || []).map((opt) => (
                    <div key={opt.option_id} className="flex justify-between bg-[#F8FAFC] px-3 py-1.5 rounded border border-[#E2E8F0]">
                      <span>{opt.label}</span>
                      <span className="font-mono font-bold text-blue-600">{opt.votes} vote(s)</span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeTab === "DOCUMENTS" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <form data-testid="vault-doc-upload-form" onSubmit={handleUploadDocument} className="bg-white border border-[#E2E8F0] rounded-lg p-4 space-y-3 text-xs">
            <h3 className="font-bold text-sm text-[#0F172A]">Upload Society Document</h3>
            <input
              data-testid="vault-doc-title-input"
              type="text"
              placeholder="Document Title (e.g. Society Bye-Laws)"
              value={docTitle}
              onChange={(e) => setDocTitle(e.target.value)}
              className="w-full border border-[#CBD5E1] rounded-md px-3 py-2"
              required
            />
            <select
              data-testid="vault-doc-folder-select"
              value={docFolder}
              onChange={(e) => setDocFolder(e.target.value)}
              className="w-full border border-[#CBD5E1] rounded-md px-3 py-2"
            >
              <option value="Bylaws">Bylaws</option>
              <option value="Audit Reports">Audit Reports</option>
              <option value="AGM Minutes">AGM Minutes</option>
              <option value="General">General</option>
            </select>
            <select
              data-testid="vault-doc-scope-select"
              value={docScope}
              onChange={(e) => setDocScope(e.target.value)}
              className="w-full border border-[#CBD5E1] rounded-md px-3 py-2"
            >
              <option value="RESIDENT_TENANT">Visible to Owners & Tenants</option>
              <option value="OWNER_ONLY">Restricted to Owners Only</option>
            </select>
            <input
              data-testid="vault-doc-file-input"
              type="file"
              accept=".pdf,.png,.jpg,.jpeg"
              onChange={(e) => setDocFile(e.target.files?.[0] || null)}
              className="w-full text-xs"
              required
            />
            <button data-testid="vault-doc-upload-btn" type="submit" className="w-full bg-blue-600 text-white py-2 rounded-md font-semibold">
              Upload to Vault
            </button>
          </form>

          <div className="lg:col-span-2 bg-white border border-[#E2E8F0] rounded-lg overflow-hidden">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F8FAFC] text-[#64748B] uppercase border-b border-[#E2E8F0]">
                <tr>
                  <th className="px-4 py-3">Document</th>
                  <th className="px-4 py-3">Folder</th>
                  <th className="px-4 py-3">Access Scope</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {documentsList.map((doc) => (
                  <tr key={doc.document_id} data-testid={`vault-doc-row-${doc.document_id}`}>
                    <td className="px-4 py-3">
                      <a data-testid={`vault-doc-link-${doc.document_id}`} href={doc.file_url} target="_blank" rel="noreferrer" className="font-semibold text-blue-600 hover:underline">
                        {doc.document_title}
                      </a>
                    </td>
                    <td className="px-4 py-3">{doc.folder_name}</td>
                    <td className="px-4 py-3 font-mono">{doc.access_scope}</td>
                    <td className="px-4 py-3 text-right">
                      <button
                        data-testid={`vault-doc-delete-${doc.document_id}`}
                        type="button"
                        onClick={() => handleDeleteDocument(doc.document_id)}
                        className="text-rose-600 hover:text-rose-700"
                      >
                        <Trash2 className="w-4 h-4 inline" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === "CONTACTS" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <form data-testid="emergency-contact-form" onSubmit={handleCreateContact} className="bg-white border border-[#E2E8F0] rounded-lg p-4 space-y-3 text-xs">
            <h3 className="font-bold text-sm text-[#0F172A]">Add Emergency Contact</h3>
            <input
              data-testid="emergency-contact-title-input"
              type="text"
              placeholder="Title (e.g. Main Gate Security)"
              value={contactTitle}
              onChange={(e) => setContactTitle(e.target.value)}
              className="w-full border border-[#CBD5E1] rounded-md px-3 py-2"
              required
            />
            <input
              data-testid="emergency-contact-subtitle-input"
              type="text"
              placeholder="Subtitle (e.g. 24x7 Intercom Desk)"
              value={contactSubtitle}
              onChange={(e) => setContactSubtitle(e.target.value)}
              className="w-full border border-[#CBD5E1] rounded-md px-3 py-2"
            />
            <input
              data-testid="emergency-contact-phone-input"
              type="text"
              placeholder="Phone Number"
              value={contactPhone}
              onChange={(e) => setContactPhone(e.target.value)}
              className="w-full border border-[#CBD5E1] rounded-md px-3 py-2"
              required
            />
            <button data-testid="emergency-contact-add-btn" type="submit" className="w-full bg-blue-600 text-white py-2 rounded-md font-semibold">
              Add Contact
            </button>
          </form>

          <div className="lg:col-span-2 bg-white border border-[#E2E8F0] rounded-lg divide-y divide-[#E2E8F0]">
            {contactsList.map((contact) => (
              <div key={contact.contact_id} data-testid={`emergency-contact-row-${contact.contact_id}`} className="px-4 py-3 flex items-center justify-between text-xs">
                <div>
                  <p className="font-bold text-[#0F172A]">{contact.title}</p>
                  <p className="text-[#64748B]">{contact.subtitle}</p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-mono font-semibold text-blue-600">{contact.phone_number}</span>
                  <button data-testid={`emergency-contact-delete-${contact.contact_id}`} type="button" onClick={() => handleDeleteContact(contact.contact_id)} className="text-rose-600">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
