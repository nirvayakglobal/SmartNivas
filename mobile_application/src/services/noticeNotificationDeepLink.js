/**
 * Pure helper utilities for parsing, deduplicating, and society-scoping
 * SOCIETY_NOTICE_PUBLISHED push notification deep-links (Android & iOS).
 * Kept free of React Native / Expo imports so it is directly unit-testable.
 */

export const SOCIETY_NOTICE_EVENT_TYPE = "SOCIETY_NOTICE_PUBLISHED";

const parsePositiveIntegerId = (rawValue) => {
  if (rawValue === null || rawValue === undefined || rawValue === "") {
    return null;
  }
  const numericValue = Number(String(rawValue).trim());
  if (!Number.isInteger(numericValue) || numericValue <= 0) {
    return null;
  }
  return numericValue;
};

/**
 * Returns true if the FCM/APNs notification data payload represents
 * a published society notice event.
 */
export function isSocietyNoticeNotificationData(rawData) {
  if (!rawData || typeof rawData !== "object") {
    return false;
  }
  return String(rawData.event_type || "").trim().toUpperCase() === SOCIETY_NOTICE_EVENT_TYPE;
}

/**
 * Extracts normalized deep-link metadata from a notification data payload.
 * Returns null if the payload is not a valid society notice event.
 */
export function extractNoticeNotificationPayload(rawData) {
  if (!isSocietyNoticeNotificationData(rawData)) {
    return null;
  }
  const noticeId = parsePositiveIntegerId(rawData.notice_id);
  const societyId = parsePositiveIntegerId(rawData.society_id);
  return {
    eventType: SOCIETY_NOTICE_EVENT_TYPE,
    noticeId,
    societyId,
  };
}

/**
 * Creates a lightweight deduplicator so cold-start and resume listeners do not
 * navigate twice for the same notification tap identifier.
 */
export function createNotificationTapDeduplicator() {
  const handledIdentifiers = new Set();

  return {
    shouldHandle(identifier) {
      if (!identifier || typeof identifier !== "string") {
        return true;
      }
      const trimmedId = identifier.trim();
      if (!trimmedId) {
        return true;
      }
      if (handledIdentifiers.has(trimmedId)) {
        return false;
      }
      handledIdentifiers.add(trimmedId);
      return true;
    },
    reset() {
      handledIdentifiers.clear();
    },
  };
}

/**
 * Resolves the target flat matching the notification's societyId.
 * Returns:
 * - { matched: true, flat: null } if no societyId is provided on payload
 * - { matched: true, flat } if the user has a flat belonging to that society
 * - { matched: false, flat: null } if the notification belongs to another society
 */
export function resolveTargetFlatForNoticeSociety(
  availableFlats = [],
  activeSocietyId = null,
  targetSocietyId = null
) {
  if (!targetSocietyId) {
    return { matched: true, flat: null };
  }
  const normalizedTarget = Number(targetSocietyId);
  if (Number(activeSocietyId) === normalizedTarget) {
    return { matched: true, flat: null };
  }
  const matchingFlat = (availableFlats || []).find(
    (flatItem) => Number(flatItem?.society_id) === normalizedTarget
  );
  if (matchingFlat) {
    return { matched: true, flat: matchingFlat };
  }
  return { matched: false, flat: null };
}
