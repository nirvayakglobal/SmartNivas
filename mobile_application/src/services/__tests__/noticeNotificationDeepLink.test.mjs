import test from "node:test";
import assert from "node:assert/strict";

import {
  SOCIETY_NOTICE_EVENT_TYPE,
  isSocietyNoticeNotificationData,
  extractNoticeNotificationPayload,
  createNotificationTapDeduplicator,
  resolveTargetFlatForNoticeSociety,
} from "../noticeNotificationDeepLink.js";

test("isSocietyNoticeNotificationData accepts valid notice event only", () => {
  assert.equal(
    isSocietyNoticeNotificationData({ event_type: SOCIETY_NOTICE_EVENT_TYPE }),
    true
  );
  assert.equal(
    isSocietyNoticeNotificationData({ event_type: "  society_notice_published  " }),
    true
  );
  assert.equal(
    isSocietyNoticeNotificationData({ event_type: "GATE_VISITOR_ALERT" }),
    false
  );
  assert.equal(
    isSocietyNoticeNotificationData({ event_type: "DAILY_STAFF_CHECKIN" }),
    false
  );
  assert.equal(isSocietyNoticeNotificationData(null), false);
  assert.equal(isSocietyNoticeNotificationData(undefined), false);
  assert.equal(isSocietyNoticeNotificationData({}), false);
});

test("extractNoticeNotificationPayload normalizes string and numeric IDs", () => {
  assert.deepEqual(
    extractNoticeNotificationPayload({
      event_type: "SOCIETY_NOTICE_PUBLISHED",
      notice_id: "321",
      society_id: "10",
    }),
    {
      eventType: "SOCIETY_NOTICE_PUBLISHED",
      noticeId: 321,
      societyId: 10,
    }
  );

  assert.deepEqual(
    extractNoticeNotificationPayload({
      event_type: "SOCIETY_NOTICE_PUBLISHED",
      notice_id: 45,
      society_id: 7,
    }),
    {
      eventType: "SOCIETY_NOTICE_PUBLISHED",
      noticeId: 45,
      societyId: 7,
    }
  );
});

test("extractNoticeNotificationPayload handles invalid IDs safely", () => {
  assert.deepEqual(
    extractNoticeNotificationPayload({
      event_type: "SOCIETY_NOTICE_PUBLISHED",
      notice_id: "abc",
      society_id: "-5",
    }),
    {
      eventType: "SOCIETY_NOTICE_PUBLISHED",
      noticeId: null,
      societyId: null,
    }
  );

  assert.equal(
    extractNoticeNotificationPayload({ event_type: "OTHER_EVENT" }),
    null
  );
});

test("createNotificationTapDeduplicator prevents duplicate navigation", () => {
  const deduplicator = createNotificationTapDeduplicator();
  assert.equal(deduplicator.shouldHandle("notif-1"), true);
  assert.equal(deduplicator.shouldHandle("notif-1"), false);
  assert.equal(deduplicator.shouldHandle("notif-2"), true);
  assert.equal(deduplicator.shouldHandle("  notif-2  "), false);
  assert.equal(deduplicator.shouldHandle(null), true);

  deduplicator.reset();
  assert.equal(deduplicator.shouldHandle("notif-1"), true);
});

test("resolveTargetFlatForNoticeSociety enforces strict society isolation", () => {
  const flats = [
    { flat_id: 11, society_id: 101, wing_name: "A", flat_number: "101" },
    { flat_id: 22, society_id: 202, wing_name: "B", flat_number: "202" },
  ];

  // Same active society
  assert.deepEqual(resolveTargetFlatForNoticeSociety(flats, 101, 101), {
    matched: true,
    flat: null,
  });

  // Matches another flat belonging to the user in target society
  assert.deepEqual(resolveTargetFlatForNoticeSociety(flats, 101, 202), {
    matched: true,
    flat: flats[1],
  });

  // Unknown society -> blocked (no cross-society navigation)
  assert.deepEqual(resolveTargetFlatForNoticeSociety(flats, 101, 999), {
    matched: false,
    flat: null,
  });

  // No societyId on payload -> allow
  assert.deepEqual(resolveTargetFlatForNoticeSociety(flats, 101, null), {
    matched: true,
    flat: null,
  });
});
