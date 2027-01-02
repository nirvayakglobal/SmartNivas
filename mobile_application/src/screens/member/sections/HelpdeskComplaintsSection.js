import React, { useEffect, useMemo, useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Image,
  Modal,
  StyleSheet,
  ActivityIndicator,
  Alert,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { COLORS, SHADOWS } from "../../../theme/enterpriseTheme";
import {
  StatusBadge,
  MediaAttachmentPicker,
  TimelineTracker,
  EmptyStateWidget,
} from "../../../components/member";
import { HELPDESK_DEFAULT_CATEGORIES } from "../../../services/memberFeatureData";

const PRIORITY_OPTIONS = [
  { key: "NORMAL", label: "Normal", description: "Standard community resolution" },
  { key: "HIGH", label: "High", description: "Urgent attention needed" },
  { key: "CRITICAL", label: "Critical", description: "Immediate safety or utility outage" },
];

function buildTicketTimeline(ticket) {
  if (Array.isArray(ticket.timeline) && ticket.timeline.length > 0) {
    return ticket.timeline;
  }
  const createdTime = ticket.created_at
    ? new Date(ticket.created_at).toLocaleString()
    : "Just now";
  const status = String(ticket.status || "OPEN").toUpperCase();
  const steps = [
    {
      id: "created",
      action: "Ticket Raised",
      actor: ticket.resident_name || "Resident",
      timestamp: createdTime,
      completed: true,
    },
  ];
  if (
    status === "ASSIGNED" ||
    status === "IN_PROGRESS" ||
    status === "RESOLVED" ||
    status === "CLOSED"
  ) {
    steps.push({
      id: "assigned",
      action: "Assigned to Technician",
      actor: ticket.assigned_to_name || "Facility Team",
      timestamp: ticket.updated_at
        ? new Date(ticket.updated_at).toLocaleString()
        : "Updated",
      completed: true,
    });
  }
  if (status === "RESOLVED" || status === "CLOSED") {
    steps.push({
      id: "resolved",
      action: "Issue Resolved",
      actor: ticket.assigned_to_name || "Maintenance Staff",
      timestamp: ticket.resolved_at || "Completed",
      completed: true,
    });
  }
  if (status === "CLOSED") {
    steps.push({
      id: "closed",
      action: `Closed (${ticket.rating || 5}★ Feedback)`,
      actor: "Resident",
      timestamp: "Verified",
      notes: ticket.feedback_text || null,
      completed: true,
    });
  }
  return steps;
}

export default function HelpdeskComplaintsSection({
  categories = [],
  tickets = [],
  loading = false,
  focusedTicketId = null,
  onCreateTicketOptimistic,
  onCloseResolvedTicket,
}) {
  const mergedCategories = useMemo(() => {
    if (categories && categories.length > 0) {
      const hasOther = categories.some(
        (c) => String(c.category_name || c.name || "").toLowerCase() === "other"
      );
      return hasOther
        ? categories
        : [...categories, { category_id: "other", category_name: "Other" }];
    }
    return HELPDESK_DEFAULT_CATEGORIES;
  }, [categories]);

  const [selectedCategoryId, setSelectedCategoryId] = useState(
    mergedCategories[0]?.category_id || mergedCategories[0]?.id || "civil"
  );
  const [categoryDropdownOpen, setCategoryDropdownOpen] = useState(false);
  const [priority, setPriority] = useState("NORMAL"); // NORMAL | HIGH | CRITICAL
  const [priorityDropdownOpen, setPriorityDropdownOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [attachments, setAttachments] = useState([]);
  const [expandedTicketId, setExpandedTicketId] = useState(focusedTicketId);
  const [feedbackDrafts, setFeedbackDrafts] = useState({});

  useEffect(() => {
    if (
      mergedCategories.length > 0 &&
      !mergedCategories.some(
        (c) => (c.category_id || c.id) === selectedCategoryId
      )
    ) {
      setSelectedCategoryId(
        mergedCategories[0].category_id || mergedCategories[0].id
      );
    }
  }, [mergedCategories, selectedCategoryId]);

  useEffect(() => {
    if (focusedTicketId) {
      setExpandedTicketId(focusedTicketId);
    }
  }, [focusedTicketId]);

  const activeCategoryObj = mergedCategories.find(
    (c) => (c.category_id || c.id) === selectedCategoryId
  );
  const activePriorityObj =
    PRIORITY_OPTIONS.find((p) => p.key === priority) || PRIORITY_OPTIONS[0];

  const handleSubmit = async () => {
    if (!title.trim()) {
      Alert.alert("Required", "Please enter an issue title.");
      return;
    }
    const payload = {
      title: title.trim(),
      description: description.trim() || title.trim(),
      category_id: selectedCategoryId,
      category_name:
        activeCategoryObj?.category_name || activeCategoryObj?.name || "Other",
      priority,
      attachments,
    };

    const result = await onCreateTicketOptimistic?.(payload);
    if (result?.ok !== false) {
      setTitle("");
      setDescription("");
      setAttachments([]);
      setPriority("NORMAL");
    }
  };

  return (
    <View>
      <Text style={styles.sectionTitle}>Raise a Complaint / Ticket</Text>
      <View style={[styles.card, SHADOWS.card]}>
        {/* Category Dropdown */}
        <Text style={styles.fieldLabel}>Category</Text>
        <TouchableOpacity
          testID="helpdesk-category-dropdown-btn"
          style={styles.dropdownTrigger}
          onPress={() => setCategoryDropdownOpen(true)}
          activeOpacity={0.8}
        >
          <View style={styles.dropdownValueRow}>
            <View style={styles.categoryIconBadge}>
              <Ionicons name="layers-outline" size={14} color={COLORS.primary} />
            </View>
            <Text style={styles.dropdownValueText} numberOfLines={1}>
              {activeCategoryObj?.category_name || activeCategoryObj?.name || "Select Category"}
            </Text>
          </View>
          <Ionicons name="chevron-down" size={18} color={COLORS.inkMuted} />
        </TouchableOpacity>

        {/* Issue Title */}
        <Text style={styles.fieldLabel}>Issue Title</Text>
        <TextInput
          testID="helpdesk-issue-title-input"
          style={styles.input}
          placeholder="Issue Title (e.g. Basement light not working)"
          placeholderTextColor={COLORS.inkPlaceholder}
          value={title}
          onChangeText={setTitle}
          maxLength={100}
        />

        {/* Description with character counter */}
        <Text style={styles.fieldLabel}>Description</Text>
        <View style={{ marginBottom: 10 }}>
          <TextInput
            testID="helpdesk-issue-description-input"
            style={[styles.input, styles.textArea]}
            placeholder="Describe the issue in detail..."
            placeholderTextColor={COLORS.inkPlaceholder}
            multiline
            value={description}
            onChangeText={(txt) => setDescription(txt.slice(0, 500))}
          />
          <Text testID="helpdesk-char-counter" style={styles.charCounter}>
            {description.length}/500
          </Text>
        </View>

        {/* Priority Dropdown */}
        <Text style={styles.fieldLabel}>Priority</Text>
        <TouchableOpacity
          testID="helpdesk-priority-dropdown-btn"
          style={styles.dropdownTrigger}
          onPress={() => setPriorityDropdownOpen(true)}
          activeOpacity={0.8}
        >
          <View style={styles.dropdownValueRow}>
            <StatusBadge status={priority} />
            <Text style={styles.dropdownLabelText}>
              {activePriorityObj.label} — {activePriorityObj.description}
            </Text>
          </View>
          <Ionicons name="chevron-down" size={18} color={COLORS.inkMuted} />
        </TouchableOpacity>

        {/* Media Attachment Picker (Camera & Photo Library, max 3) */}
        <MediaAttachmentPicker
          attachments={attachments}
          onChange={setAttachments}
          maxCount={3}
          label="Issue Photos"
        />

        <TouchableOpacity testID="helpdesk-submit-ticket-btn" style={styles.submitBtn} onPress={handleSubmit}>
          <Ionicons name="send-outline" size={16} color="#FFFFFF" />
          <Text style={styles.submitBtnText}>Submit Ticket</Text>
        </TouchableOpacity>
      </View>

      {/* Previous / My Tickets List */}
      <Text style={[styles.sectionTitle, { marginTop: 18 }]}>My Tickets</Text>
      {loading ? (
        <ActivityIndicator
          size="small"
          color={COLORS.primary}
          style={{ marginVertical: 16 }}
        />
      ) : tickets.length === 0 ? (
        <EmptyStateWidget
          icon="construct-outline"
          title="No Previous Tickets"
          description="Need Civil, Electric, Lift, Housekeeping, Plumbing, or Security support? Submit a ticket above."
        />
      ) : (
        tickets.map((t, idx) => {
          const tid = t.ticket_id || t.id || idx;
          const status = String(t.status || "OPEN").toUpperCase();
          const isExpanded = String(expandedTicketId) === String(tid);
          const draft = feedbackDrafts[tid] || { rating: 5, text: "" };

          return (
            <View
              key={String(tid)}
              testID={`helpdesk-ticket-card-${tid}`}
              style={[styles.card, SHADOWS.card]}
            >
              {/* Header */}
              <View style={styles.ticketHeader}>
                <Text style={styles.ticketIdText}>
                  #{t.ticket_number || `TKT-${tid}`}
                </Text>
                <View style={{ flexDirection: "row", gap: 6 }}>
                  <StatusBadge status={t.priority || "NORMAL"} />
                  <StatusBadge status={status} />
                </View>
              </View>

              {/* Body */}
              <Text style={styles.ticketTitle}>{t.title || t.subject}</Text>
              <Text style={styles.ticketSnippet} numberOfLines={2}>
                {t.description || t.title}
              </Text>
              <Text style={styles.ticketMeta}>
                {t.category_name || "General"} ·{" "}
                {t.created_at
                  ? new Date(t.created_at).toLocaleDateString()
                  : "Today"}
              </Text>

              {Array.isArray(t.attachments) && t.attachments.length > 0 && (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  style={{ marginTop: 8 }}
                >
                  {t.attachments.map((att, aIdx) => (
                    <Image
                      key={String(att?.id || aIdx)}
                      source={{ uri: typeof att === "string" ? att : att.uri }}
                      style={styles.previewThumb}
                    />
                  ))}
                </ScrollView>
              )}

              {/* Footer: Expandable TimelineTracker */}
              <TouchableOpacity
                testID={`helpdesk-ticket-timeline-toggle-${tid}`}
                style={styles.timelineToggle}
                onPress={() => setExpandedTicketId(isExpanded ? null : tid)}
              >
                <Text style={styles.timelineToggleText}>
                  {isExpanded ? "Hide Ticket Timeline" : "View Ticket Timeline"}
                </Text>
                <Ionicons
                  name={isExpanded ? "chevron-up" : "chevron-down"}
                  size={16}
                  color={COLORS.primary}
                />
              </TouchableOpacity>

              {isExpanded && (
                <View
                  testID={`helpdesk-ticket-timeline-box-${tid}`}
                  style={styles.timelineBox}
                >
                  <TimelineTracker steps={buildTicketTimeline(t)} />
                </View>
              )}

              {/* Resolution Feedback Bar when RESOLVED */}
              {status === "RESOLVED" && (
                <View style={styles.feedbackBar}>
                  <Text style={styles.feedbackTitle}>
                    Rate Resolution to Close Ticket
                  </Text>
                  <View style={styles.starsRow}>
                    {[1, 2, 3, 4, 5].map((star) => (
                      <TouchableOpacity
                        key={star}
                        testID={`helpdesk-feedback-star-${tid}-${star}`}
                        onPress={() =>
                          setFeedbackDrafts((prev) => ({
                            ...prev,
                            [tid]: { ...draft, rating: star },
                          }))
                        }
                      >
                        <Ionicons
                          name={star <= draft.rating ? "star" : "star-outline"}
                          size={22}
                          color="#F59E0B"
                        />
                      </TouchableOpacity>
                    ))}
                  </View>
                  <TextInput
                    testID={`helpdesk-feedback-input-${tid}`}
                    style={[styles.input, { marginBottom: 8 }]}
                    placeholder="Optional feedback..."
                    placeholderTextColor={COLORS.inkPlaceholder}
                    value={draft.text}
                    onChangeText={(txt) =>
                      setFeedbackDrafts((prev) => ({
                        ...prev,
                        [tid]: { ...draft, text: txt },
                      }))
                    }
                  />
                  <TouchableOpacity
                    testID={`helpdesk-close-ticket-btn-${tid}`}
                    style={styles.closeTicketBtn}
                    onPress={() =>
                      onCloseResolvedTicket?.(tid, draft.rating, draft.text)
                    }
                  >
                    <Text style={styles.closeTicketBtnText}>
                      Submit Feedback & Close Ticket
                    </Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>
          );
        })
      )}

      {/* Category Dropdown Modal */}
      <Modal
        visible={categoryDropdownOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setCategoryDropdownOpen(false)}
      >
        <TouchableOpacity
          style={styles.modalBackdrop}
          activeOpacity={1}
          onPress={() => setCategoryDropdownOpen(false)}
        >
          <View style={styles.dropdownSheet}>
            <View style={styles.dropdownSheetHeader}>
              <Text style={styles.dropdownSheetTitle}>Select Category</Text>
              <TouchableOpacity
                testID="helpdesk-category-modal-close-btn"
                onPress={() => setCategoryDropdownOpen(false)}
              >
                <Ionicons name="close" size={20} color={COLORS.inkMuted} />
              </TouchableOpacity>
            </View>
            <ScrollView style={{ maxHeight: 340 }}>
              {mergedCategories.map((cat) => {
                const cid = cat.category_id || cat.id;
                const selected = cid === selectedCategoryId;
                return (
                  <TouchableOpacity
                    key={String(cid)}
                    testID={`helpdesk-category-option-${cid}`}
                    style={[
                      styles.dropdownOption,
                      selected && styles.dropdownOptionActive,
                    ]}
                    onPress={() => {
                      setSelectedCategoryId(cid);
                      setCategoryDropdownOpen(false);
                    }}
                  >
                    <View style={styles.categoryIconBadge}>
                      <Ionicons
                        name="layers-outline"
                        size={15}
                        color={selected ? COLORS.primary : COLORS.inkMuted}
                      />
                    </View>
                    <Text
                      style={[
                        styles.dropdownOptionTitle,
                        { flex: 1, marginLeft: 10 },
                      ]}
                    >
                      {cat.category_name || cat.name}
                    </Text>
                    {selected ? (
                      <Ionicons
                        name="checkmark-circle"
                        size={20}
                        color={COLORS.primary}
                      />
                    ) : null}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        </TouchableOpacity>
      </Modal>

      {/* Priority Dropdown Modal */}
      <Modal
        visible={priorityDropdownOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setPriorityDropdownOpen(false)}
      >
        <TouchableOpacity
          style={styles.modalBackdrop}
          activeOpacity={1}
          onPress={() => setPriorityDropdownOpen(false)}
        >
          <View style={styles.dropdownSheet}>
            <View style={styles.dropdownSheetHeader}>
              <Text style={styles.dropdownSheetTitle}>Select Priority</Text>
              <TouchableOpacity
                testID="helpdesk-priority-modal-close-btn"
                onPress={() => setPriorityDropdownOpen(false)}
              >
                <Ionicons name="close" size={20} color={COLORS.inkMuted} />
              </TouchableOpacity>
            </View>
            {PRIORITY_OPTIONS.map((opt) => {
              const selected = opt.key === priority;
              return (
                <TouchableOpacity
                  key={opt.key}
                  testID={`helpdesk-priority-option-${opt.key.toLowerCase()}`}
                  style={[
                    styles.dropdownOption,
                    selected && styles.dropdownOptionActive,
                  ]}
                  onPress={() => {
                    setPriority(opt.key);
                    setPriorityDropdownOpen(false);
                  }}
                >
                  <StatusBadge status={opt.key} />
                  <View style={{ flex: 1, marginLeft: 10 }}>
                    <Text style={styles.dropdownOptionTitle}>{opt.label}</Text>
                    <Text style={styles.dropdownOptionDesc}>
                      {opt.description}
                    </Text>
                  </View>
                  {selected ? (
                    <Ionicons
                      name="checkmark-circle"
                      size={20}
                      color={COLORS.primary}
                    />
                  ) : null}
                </TouchableOpacity>
              );
            })}
          </View>
        </TouchableOpacity>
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
  card: {
    backgroundColor: COLORS.surfaceCanvas,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    marginBottom: 12,
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.inkSecondary,
    marginBottom: 6,
  },
  chipBtn: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    marginRight: 8,
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
  },
  chipBtnActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  chipText: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.inkSecondary,
  },
  chipTextActive: {
    color: "#FFFFFF",
  },
  input: {
    backgroundColor: COLORS.surfaceBase,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 44,
    fontSize: 13,
    color: COLORS.inkPrimary,
    marginBottom: 12,
  },
  textArea: {
    height: 86,
    textAlignVertical: "top",
    paddingTop: 10,
    marginBottom: 4,
  },
  charCounter: {
    fontSize: 11,
    color: COLORS.inkMuted,
    textAlign: "right",
  },
  dropdownTrigger: {
    backgroundColor: COLORS.surfaceBase,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 46,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 14,
  },
  dropdownValueRow: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  categoryIconBadge: {
    width: 26,
    height: 26,
    borderRadius: 8,
    backgroundColor: COLORS.primaryTint,
    alignItems: "center",
    justifyContent: "center",
  },
  dropdownValueText: {
    flex: 1,
    fontSize: 13,
    fontWeight: "700",
    color: COLORS.inkPrimary,
  },
  dropdownLabelText: {
    flex: 1,
    fontSize: 12,
    fontWeight: "600",
    color: COLORS.inkSecondary,
  },
  submitBtn: {
    backgroundColor: COLORS.primary,
    height: 46,
    borderRadius: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  submitBtnText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "700",
  },
  ticketHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  ticketIdText: {
    fontSize: 12,
    fontWeight: "800",
    color: COLORS.primary,
  },
  ticketTitle: {
    fontSize: 14,
    fontWeight: "800",
    color: COLORS.inkPrimary,
  },
  ticketSnippet: {
    fontSize: 12,
    color: COLORS.inkSecondary,
    marginTop: 4,
    lineHeight: 17,
  },
  ticketMeta: {
    fontSize: 11,
    color: COLORS.inkMuted,
    marginTop: 6,
  },
  previewThumb: {
    width: 52,
    height: 52,
    borderRadius: 10,
    marginRight: 8,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
  },
  timelineToggle: {
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.surfaceMuted,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  timelineToggleText: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.primary,
  },
  timelineBox: {
    marginTop: 10,
  },
  feedbackBar: {
    marginTop: 12,
    padding: 12,
    borderRadius: 12,
    backgroundColor: COLORS.successBg,
    borderWidth: 1,
    borderColor: COLORS.successBorder,
  },
  feedbackTitle: {
    fontSize: 12,
    fontWeight: "800",
    color: COLORS.inkPrimary,
    marginBottom: 6,
  },
  starsRow: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 10,
  },
  closeTicketBtn: {
    backgroundColor: COLORS.success,
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: "center",
  },
  closeTicketBtnText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "800",
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.45)",
    justifyContent: "center",
    paddingHorizontal: 20,
  },
  dropdownSheet: {
    backgroundColor: COLORS.surfaceCanvas,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
  },
  dropdownSheetHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  dropdownSheetTitle: {
    fontSize: 15,
    fontWeight: "800",
    color: COLORS.inkPrimary,
  },
  dropdownOption: {
    flexDirection: "row",
    alignItems: "center",
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    marginBottom: 8,
  },
  dropdownOptionActive: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.primaryTint,
  },
  dropdownOptionTitle: {
    fontSize: 13,
    fontWeight: "800",
    color: COLORS.inkPrimary,
  },
  dropdownOptionDesc: {
    fontSize: 11,
    color: COLORS.inkMuted,
    marginTop: 1,
  },
});
