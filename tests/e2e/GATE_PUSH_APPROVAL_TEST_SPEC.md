# Smart Nivas — Gate Approval Push Notification & Full-Screen Ring Test Specification

**Feature Scope:** High-priority FCM data-only gate call alerts, rich photo push notifications with inline actions (`Allow` / `At Gate` / `Deny`), background/killed-app ringing, and lock-screen Full-Screen Intent (`GateApprovalRingModal`).

**Primary Code Under Test:**
- **Backend:**
  - `backend_api/services/fcm_push_notification_service.py` (`send_push_to_tokens` with `data_only=True`, `ttl_seconds=60`)
  - `backend_api/services/gate_security_operations_service.py` (`_notify_residents_of_walkin`, `decide_visitor_approval`)
  - `backend_api/controllers/resident_member_app_controller.py` (`POST /api/member/decide-visitor`)
  - `backend_api/controllers/mobile_push_notifications_controller.py` (`POST /api/notifications/register-token`)
- **Mobile (`mobile_application/`):**
  - `index.js` (`registerHeadlessGateNotificationHandlers`)
  - `src/services/gateNotificationHandler.js` (`displayGateApprovalNotification`, `handleGateNotificationAction`, `checkInitialGateNotificationLaunch`, `checkAndPromptFullScreenIntentPermission`)
  - `src/services/pushNotificationService.js` (`ensureGateRingChannel`, `registerDeviceForFcmPushNotifications`)
  - `src/components/member/GateApprovalRingModal.js`
  - `src/screens/member/ResidentMemberHomeScreen.js` (`subscribeToGateDecisionSync`, `dismissGateNotification`)
  - `android/app/src/main/AndroidManifest.xml` (`USE_FULL_SCREEN_INTENT`, `WAKE_LOCK`, `POST_NOTIFICATIONS`, `showWhenLocked`, `turnScreenOn`)

---

## 1. Test Environment & Preconditions

1. **Build Type:** Native Android APK built via `build_apk.bat` (`apk/SmartNivas-v1.0.0.apk`) or `npx expo run:android`. *(Expo Go cannot execute native `@notifee/react-native` or `@react-native-firebase/messaging` background handlers.)*
2. **Backend Configuration:** `FIREBASE_SERVICE_ACCOUNT_PATH` configured in `backend_api` with valid Firebase HTTP v1 credentials matching `mobile_application/google-services.json`.
3. **Devices & Accounts:**
   - **Device A (Resident):** Physical Android device (test across Android 10, 13, 14+, and OEM skins such as Samsung OneUI / Xiaomi MIUI). Logged in as `RESIDENT` on Flat `A-602`.
   - **Device B (Guard):** Logged in as `GUARD` for the same society.
4. **Device A Permissions:**
   - Notification permission (`POST_NOTIFICATIONS`) granted.
   - Full-Screen Intent permission (`USE_FULL_SCREEN_INTENT` on Android 14+) granted.
   - Battery Optimization set to **Unrestricted** (for OEM killed-app reliability tests).

---

## 2. Suite A — Backend API & FCM Payload Tests

| Test ID | Scenario | Steps / Input | Expected Result |
| :--- | :--- | :--- | :--- |
| **TC-BE-01** | Data-only high-priority FCM envelope for walk-in | Guard triggers `POST /api/guard/walkin-entry` with `visitor_full_name`, `visitor_phone_number`, `visitor_category`, `visitor_photo_url`, `company_brand_name`, `vehicle_registration_number`. | `FcmPushNotificationService.send_push_to_tokens` sends JSON with **no** top-level `notification` key, `android.priority == "HIGH"`, `android.ttl == "60s"`, and `data.event_type == "WALKIN_APPROVAL_REQUEST"` containing all visitor fields + `flat_label`. |
| **TC-BE-02** | Stale FCM token pruning | Mock FCM HTTP v1 returning `404` with `UNREGISTERED` for an expired token. | `DeviceFcmTokenRepository.delete_stale_device_token` removes the token; `delivery_summary["pruned"] == 1`. |
| **TC-BE-03** | Cross-flat IDOR protection on decision | Resident of Flat `B-101` calls `POST /api/member/decide-visitor` with `visit_log_id` belonging to `A-602`. | API rejects with `400` / `403`; visit status remains `PENDING`. |
| **TC-BE-04** | Atomic first-responder lock | Resident 1 approves (`APPROVED`); Resident 2 of same flat immediately submits `DENIED` for same `visit_log_id`. | First request returns `200`; second request is rejected (`400`) without overwriting `APPROVED`. |

---

## 3. Suite B — Mobile App Lifecycle & Display States (Physical Android)

| Test ID | Device / App State | Steps | Expected Result |
| :--- | :--- | :--- | :--- |
| **TC-MOB-01** | **Foreground** (App open on any tab) | Guard submits walk-in visitor with photo for `A-602`. | `messaging().onMessage` triggers `GateApprovalRingModal` immediately; phone rings/vibrates; visitor photo, name, category pill, phone, and `A-602` badge render; `Allow` / `At Gate` / `Deny` buttons work. |
| **TC-MOB-02** | **Background & Unlocked** (User in another app) | Minimize SmartNivas; Guard submits walk-in visitor with photo. | Heads-up notification drops down on channel `visitor_gate_ring` showing visitor photo (`largeIcon` + expanded `BigPictureStyle`), name, category, phone, and 3 action buttons: `✓ Allow`, `At Gate`, `✕ Deny`. |
| **TC-MOB-03** | **Background — Direct Shade Action** | On the heads-up/shade notification from `TC-MOB-02`, tap `✓ Allow` (repeat with `At Gate` and `✕ Deny`). | `notifee.onBackgroundEvent` calls `POST /api/member/decide-visitor` in the background; ringtone stops immediately; notification dismisses; app does **not** force-open; Guard screen updates with the decision. |
| **TC-MOB-04** | **App Completely Closed (Killed)** | Swipe SmartNivas out of Android Recents; Guard submits walk-in visitor. | `messaging().setBackgroundMessageHandler` wakes headless JS; device rings continuously (`loopSound: true`) and launches `GateApprovalRingModal` via `fullScreenAction`. |
| **TC-MOB-05** | **Screen Locked & Sleeping** | Lock Device A and turn screen off; Guard submits walk-in visitor. | `fullScreenAction` + `showWhenLocked="true"` + `turnScreenOn="true"` wakes the screen and displays `GateApprovalRingModal` directly over the lock screen; resident can tap `Allow` / `At Gate` / `Deny` without unlocking. |

---

## 4. Suite C — Edge Cases, Sync & Fallbacks

| Test ID | Scenario | Steps | Expected Result |
| :--- | :--- | :--- | :--- |
| **TC-EDGE-01** | **Visitor without photo** | Guard submits walk-in without capturing photo (`visitor_photo_url` empty). | Notification renders cleanly without `BigPictureStyle`; `GateApprovalRingModal` shows the fallback person icon placeholder. |
| **TC-EDGE-02** | **Delivery / Cab metadata** | Guard submits `DELIVERY` with `company_brand_name="Swiggy"` and `vehicle_registration_number="GJ01AB1234"`. | Notification summary includes `DELIVERY • Swiggy`; `GateApprovalRingModal` displays Company and Vehicle rows. |
| **TC-EDGE-03** | **Mute & Minimize** | On `GateApprovalRingModal`, tap `Mute & Minimize`. | Ringtone stops, notification is cancelled, modal closes, and the visitor remains in the Home tab's **Visitor at the Gate** card (`PENDING`). |
| **TC-EDGE-04** | **60s Ring Timeout & Offline TTL** | 1) Leave `GateApprovalRingModal` unanswered for 60s.<br>2) Put Device A in Airplane Mode, submit walk-in, wait > 60s, reconnect. | 1) Notification auto-cancels and stops ringing at 60s (`timeoutAfter: 60000`).<br>2) Expired FCM (`ttl: 60s`) does not ring after 60s. |
| **TC-EDGE-05** | **Bi-directional UI & Notification Sync** | 1) Approve from `GateApprovalRingModal` while Home tab is mounted.<br>2) Approve from Home tab's in-app card while notification is ringing. | 1) `subscribeToGateDecisionSync` immediately removes the visitor from `pendingVisitors` and refreshes history.<br>2) `dismissGateNotification` cancels the ringing notification immediately. |
| **TC-EDGE-06** | **Android 14+ Full-Screen Intent Denied** | Revoke "Full screen notifications" in Android App Info, then log in. | `checkAndPromptFullScreenIntentPermission` opens Android Full-Screen Intent settings; if kept denied, rich heads-up notification with photo and `Allow`/`At Gate`/`Deny` buttons still functions as fallback. |
| **TC-EDGE-07** | **Guard Role Isolation** | Log in as `GUARD` on a device that previously had a `RESIDENT` token. | `GateApprovalRingModal` never renders for `user_role === "GUARD"`. |

---

## 5. Automated Verification Commands

```powershell
# 1. Backend syntax & FCM data-only envelope verification
python -c "import py_compile; py_compile.compile('backend_api/services/fcm_push_notification_service.py', doraise=True); py_compile.compile('backend_api/services/gate_security_operations_service.py', doraise=True)"

# 2. Mobile Android JS bundle verification
cd d:\Projects\Nirvayak\SmartNivas\mobile_application
npx expo export --platform android --output-dir .expo/verify-bundle --no-minify

# 3. Build local Release APK (no Git commit required)
cd d:\Projects\Nirvayak\SmartNivas
.\build_apk.bat
```
