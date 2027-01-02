import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Alert,
  Linking,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { COLORS, SHADOWS } from "../../../theme/enterpriseTheme";
import { StatusBadge } from "../../../components/member";
import { BASE_API_URL } from "../../../services/apiClient";
import {
  DEFAULT_POLLS,
  DEFAULT_DOCUMENTS,
} from "../../../services/memberFeatureData";

const DEFAULT_NOTICES = [
  {
    id: "n1",
    category: "AGM",
    pinned: true,
    date: "04 Dec 2026",
    title: "Annual General Meeting & Lift Maintenance",
    body: "Annual General Meeting is scheduled for Sunday 10:30 AM at the Clubhouse. Lift B2 servicing will run 2 PM – 4 PM.",
    pdfName: "AGM_Agenda_2026.pdf",
  },
  {
    id: "n2",
    category: "MAINTENANCE",
    pinned: false,
    date: "01 Dec 2026",
    title: "Overhead Water Tank Cleaning Schedule",
    body: "Water supply will be paused between 11:00 AM and 02:00 PM on Wednesday for quarterly tank sanitization.",
    pdfName: null,
  },
  {
    id: "n3",
    category: "EMERGENCY",
    pinned: false,
    date: "28 Nov 2026",
    title: "Basement Fire Drill & Evacuation Protocol",
    body: "Mandatory fire safety briefing for all residents and domestic helpers at the central lawn.",
    pdfName: "Fire_Safety_SOP.pdf",
  },
];

export default function NoticesPollsDocsSection({
  initialSection = "notices", // notices | polls | documents
  forceNoticesSignal = 0,
  focusedNoticeId = null,
  societyNotices = [],
  societyPolls = [],
  societyDocuments = [],
  residentType = "OWNER",
  pollVotes = {},
  onCastVote,
  activeFlatLabel = "A-101",
}) {
  const [subTab, setSubTab] = useState(initialSection);
  const [draftSelections, setDraftSelections] = useState({});

  const openRemoteAttachment = async (rawUrl, fallbackTitle) => {
    if (!rawUrl) {
      Alert.alert("Attachment", `No file URL available for ${fallbackTitle}.`);
      return;
    }
    const resolvedUrl = rawUrl.startsWith("http") ? rawUrl : `${BASE_API_URL}${rawUrl}`;
    try {
      await Linking.openURL(resolvedUrl);
    } catch (err) {
      Alert.alert("Unable to Open", `Could not open ${fallbackTitle}.`);
    }
  };

  useEffect(() => {
    if (initialSection) {
      setSubTab(initialSection);
    }
  }, [initialSection]);

  useEffect(() => {
    if (forceNoticesSignal > 0) {
      setSubTab("notices");
    }
  }, [forceNoticesSignal]);

  const mergedNotices =
    societyNotices.length > 0
      ? societyNotices.map((n, idx) => ({
          id: n.notice_id || idx,
          category: n.category || "MAINTENANCE",
          pinned: idx === 0,
          date: n.created_at ? new Date(n.created_at).toLocaleDateString() : "Recent",
          title: n.notice_title || n.title,
          body: n.notice_body_content || n.body,
          pdfName: n.attachments?.[0]?.file_name || null,
          pdfUrl: n.attachments?.[0]?.file_path_or_url || null,
        }))
      : DEFAULT_NOTICES;

  const activePolls = societyPolls.length > 0 ? societyPolls : DEFAULT_POLLS;
  const isTenantUser = String(residentType || "").toUpperCase().includes("TENANT");
  const visibleDocuments = (societyDocuments.length > 0
    ? societyDocuments.map((d) => ({
        id: String(d.document_id || d.id),
        folder: d.folder_name || d.folder || "General",
        title: d.document_title || d.title,
        updatedAt: d.created_at ? new Date(d.created_at).toLocaleDateString() : "Recent",
        fileSize: d.file_size_label || d.fileSize || "Document",
        accessScope: d.access_scope || d.accessScope || "RESIDENT_TENANT",
        fileUrl: d.file_url || null,
      }))
    : DEFAULT_DOCUMENTS
  ).filter((doc) => !(isTenantUser && doc.accessScope === "OWNER_ONLY"));

  const toggleOption = (poll, optId) => {
    if (pollVotes[poll.id]) return;
    setDraftSelections((prev) => {
      const current = prev[poll.id] || [];
      if (poll.type === "SINGLE") {
        return { ...prev, [poll.id]: [optId] };
      }
      const exists = current.includes(optId);
      return {
        ...prev,
        [poll.id]: exists
          ? current.filter((x) => x !== optId)
          : [...current, optId],
      };
    });
  };

  return (
    <View testID="notices-polls-docs-section">
      {/* Sub-navigation */}
      <View style={styles.subTabs}>
        {[
          { key: "notices", label: "Notices" },
          { key: "polls", label: "Polls" },
          { key: "documents", label: "Documents" },
        ].map((item) => {
          const active = subTab === item.key;
          return (
            <TouchableOpacity
              testID={`community-subtab-${item.key}`}
              key={item.key}
              style={[styles.subTabBtn, active && styles.subTabBtnActive]}
              onPress={() => setSubTab(item.key)}
            >
              <Text style={[styles.subTabText, active && styles.subTabTextActive]}>
                {item.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* 1. Notice Board Feed */}
      {subTab === "notices" && (
        <View testID="notices-feed-list">
          {mergedNotices.map((notice) => (
            <View
              testID={`notice-card-${notice.id}`}
              key={String(notice.id)}
              style={[
                styles.card,
                SHADOWS.card,
                notice.pinned && styles.pinnedCard,
              ]}
            >
              {notice.pinned && (
                <View
                  testID={`notice-pinned-banner-${notice.id}`}
                  style={styles.pinnedBanner}
                >
                  <Ionicons name="pin" size={12} color={COLORS.primary} />
                  <Text style={styles.pinnedText}>PINNED ANNOUNCEMENT</Text>
                </View>
              )}
              <View style={styles.noticeTopRow}>
                <StatusBadge status={notice.category} />
                <Text style={styles.dateText}>{notice.date}</Text>
              </View>
              <Text style={styles.cardTitle}>{notice.title}</Text>
              <Text style={styles.cardBody}>{notice.body}</Text>
              {notice.pdfName && (
                <TouchableOpacity
                  testID={`notice-pdf-btn-${notice.id}`}
                  style={styles.pdfBtn}
                  onPress={() => openRemoteAttachment(notice.pdfUrl, notice.pdfName)}
                >
                  <Ionicons name="document-text-outline" size={15} color={COLORS.primary} />
                  <Text style={styles.pdfBtnText}>View {notice.pdfName}</Text>
                </TouchableOpacity>
              )}
            </View>
          ))}
        </View>
      )}

      {/* 2. Polling / Voting Cards */}
      {subTab === "polls" && (
        <View testID="polls-feed-list">
          {activePolls.map((poll) => {
            const castVoteIds =
              (Array.isArray(poll.my_flat_votes) && poll.my_flat_votes.length > 0
                ? poll.my_flat_votes
                : pollVotes[poll.id]);
            const hasVoted = Array.isArray(castVoteIds) && castVoteIds.length > 0;
            const selected = hasVoted ? castVoteIds : draftSelections[poll.id] || [];
            const totalVotes = poll.options.reduce(
              (acc, o) => acc + o.votes + (hasVoted && castVoteIds.includes(o.id) ? 1 : 0),
              0
            );

            return (
              <View
                testID={`poll-card-${poll.id}`}
                key={poll.id}
                style={[styles.card, SHADOWS.card]}
              >
                {/* One Vote Per Flat Validation Banner */}
                <View
                  testID={`poll-vote-guard-${poll.id}`}
                  style={[
                    styles.voteGuardBanner,
                    hasVoted && {
                      backgroundColor: COLORS.successBg,
                      borderColor: COLORS.successBorder,
                    },
                  ]}
                >
                  <Ionicons
                    name={hasVoted ? "lock-closed" : "shield-checkmark-outline"}
                    size={14}
                    color={hasVoted ? COLORS.success : COLORS.primary}
                  />
                  <Text
                    style={[
                      styles.voteGuardText,
                      hasVoted && { color: COLORS.success },
                    ]}
                  >
                    {hasVoted
                      ? `Ballot cast for Flat ${activeFlatLabel} · Inputs Locked`
                      : `One Vote Per Flat (${activeFlatLabel}) · Closes ${poll.closesAt}`}
                  </Text>
                </View>

                <Text style={styles.cardTitle}>{poll.title}</Text>
                <Text style={styles.cardBody}>{poll.description}</Text>

                <View style={{ marginTop: 10, gap: 8 }}>
                  {poll.options.map((opt) => {
                    const isChecked = selected.includes(opt.id);
                    const optVotes =
                      opt.votes + (hasVoted && !poll.hasVoted && castVoteIds.includes(opt.id) ? 1 : 0);
                    const pct =
                      totalVotes > 0 ? Math.round((optVotes / totalVotes) * 100) : 0;

                    return (
                      <TouchableOpacity
                        testID={`poll-option-${opt.id}`}
                        key={opt.id}
                        disabled={hasVoted}
                        onPress={() => toggleOption(poll, opt.id)}
                        style={[
                          styles.pollOption,
                          isChecked && styles.pollOptionSelected,
                        ]}
                      >
                        <View style={styles.pollOptionTop}>
                          <Ionicons
                            name={
                              poll.type === "SINGLE"
                                ? isChecked
                                  ? "radio-button-on"
                                  : "radio-button-off"
                                : isChecked
                                ? "checkbox"
                                : "square-outline"
                            }
                            size={17}
                            color={isChecked ? COLORS.primary : COLORS.inkMuted}
                          />
                          <Text style={styles.pollOptionLabel}>{opt.label}</Text>
                          {(hasVoted || poll.isPublicResults) && (
                            <Text
                              testID={`poll-option-pct-${opt.id}`}
                              style={styles.pollPctText}
                            >
                              {pct}%
                            </Text>
                          )}
                        </View>
                        {(hasVoted || poll.isPublicResults) && (
                          <View style={styles.resultTrack}>
                            <View
                              style={[styles.resultFill, { width: `${pct}%` }]}
                            />
                          </View>
                        )}
                      </TouchableOpacity>
                    );
                  })}
                </View>

                {!hasVoted && (
                  <TouchableOpacity
                    testID={`poll-cast-vote-btn-${poll.id}`}
                    style={styles.voteSubmitBtn}
                    onPress={() => {
                      if (selected.length === 0) {
                        Alert.alert("Select Option", "Please choose an option to vote.");
                        return;
                      }
                      onCastVote?.(poll.id, selected);
                    }}
                  >
                    <Text style={styles.voteSubmitText}>Cast Flat Vote</Text>
                  </TouchableOpacity>
                )}
              </View>
            );
          })}
        </View>
      )}

      {/* 3. Society Document Vault */}
      {subTab === "documents" && (
        <View testID="documents-vault-list">
          {visibleDocuments.map((doc) => (
            <TouchableOpacity
              testID={`document-card-${doc.id}`}
              key={doc.id}
              style={[styles.docCard, SHADOWS.card]}
              onPress={() => openRemoteAttachment(doc.fileUrl, doc.title)}
            >
              <View style={styles.docIconBox}>
                <Ionicons name="folder-open" size={20} color={COLORS.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.docFolder}>{doc.folder}</Text>
                <Text style={styles.docTitle}>{doc.title}</Text>
                <Text style={styles.docMeta}>
                  Updated {doc.updatedAt} · {doc.fileSize}
                </Text>
              </View>
              <StatusBadge status={doc.accessScope} />
            </TouchableOpacity>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  subTabs: {
    flexDirection: "row",
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: 12,
    padding: 4,
    marginBottom: 14,
  },
  subTabBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 9,
    alignItems: "center",
  },
  subTabBtnActive: {
    backgroundColor: COLORS.surfaceCanvas,
  },
  subTabText: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.inkMuted,
  },
  subTabTextActive: {
    color: COLORS.primary,
  },
  card: {
    backgroundColor: COLORS.surfaceCanvas,
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    marginBottom: 12,
  },
  pinnedCard: {
    borderColor: "#93C5FD",
    borderLeftWidth: 4,
    borderLeftColor: COLORS.primary,
  },
  pinnedBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    marginBottom: 8,
  },
  pinnedText: {
    fontSize: 10,
    fontWeight: "900",
    color: COLORS.primary,
    letterSpacing: 0.6,
  },
  noticeTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  dateText: {
    fontSize: 11,
    color: COLORS.inkMuted,
    fontWeight: "600",
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: "800",
    color: COLORS.inkPrimary,
    marginBottom: 4,
  },
  cardBody: {
    fontSize: 13,
    color: COLORS.inkSecondary,
    lineHeight: 19,
  },
  pdfBtn: {
    marginTop: 10,
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: COLORS.primaryTint,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
  },
  pdfBtnText: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.primary,
  },
  voteGuardBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: COLORS.primaryTint,
    borderWidth: 1,
    borderColor: "#BFDBFE",
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
    marginBottom: 10,
  },
  voteGuardText: {
    fontSize: 11,
    fontWeight: "700",
    color: COLORS.primary,
  },
  pollOption: {
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    borderRadius: 12,
    padding: 10,
    backgroundColor: COLORS.surfaceBase,
  },
  pollOptionSelected: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.primaryTint,
  },
  pollOptionTop: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  pollOptionLabel: {
    flex: 1,
    fontSize: 13,
    fontWeight: "700",
    color: COLORS.inkPrimary,
  },
  pollPctText: {
    fontSize: 12,
    fontWeight: "800",
    color: COLORS.primary,
  },
  resultTrack: {
    height: 5,
    backgroundColor: "#E2E8F0",
    borderRadius: 999,
    marginTop: 8,
    overflow: "hidden",
  },
  resultFill: {
    height: "100%",
    backgroundColor: COLORS.primary,
    borderRadius: 999,
  },
  voteSubmitBtn: {
    marginTop: 12,
    backgroundColor: COLORS.primary,
    height: 44,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  voteSubmitText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "800",
  },
  docCard: {
    backgroundColor: COLORS.surfaceCanvas,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    marginBottom: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  docIconBox: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: COLORS.primaryTint,
    alignItems: "center",
    justifyContent: "center",
  },
  docFolder: {
    fontSize: 10,
    fontWeight: "800",
    color: COLORS.primary,
    textTransform: "uppercase",
  },
  docTitle: {
    fontSize: 13,
    fontWeight: "800",
    color: COLORS.inkPrimary,
    marginTop: 1,
  },
  docMeta: {
    fontSize: 11,
    color: COLORS.inkMuted,
    marginTop: 2,
  },
});
