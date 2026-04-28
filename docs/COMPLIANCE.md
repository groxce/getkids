# GetKids — Anti-Stalkerware Compliance

GetKids is designed to be a transparent parental-control tool, not a
surveillance product. This document spells out the line and shows where the
codebase enforces it.

## 1. The Coalition Against Stalkerware criteria

The [Coalition Against Stalkerware](https://stopstalkerware.org/) defines an
app as stalkerware if it allows someone to monitor another person's device
**without their knowledge or consent**. The standard markers include:

| Marker                                                            | GetKids |
|-------------------------------------------------------------------|---------|
| Hidden from the home screen / app drawer                          | NO      |
| Disguised under another name or icon                              | NO      |
| Captures microphone / ambient audio                               | NO      |
| Captures camera silently                                          | NO      |
| Captures keystrokes / passwords                                   | NO      |
| Reads bodies of private messaging-app conversations               | NO      |
| Records phone calls                                               | NO      |
| Mirrors the screen without an indicator                           | NO      |
| Suppresses the device's standard permission prompts               | NO      |
| Targets adults who haven't agreed to be monitored                 | NO      |

Every row above is enforced both by product design and by the disclosure
controls in the running app.

## 2. Where transparency is enforced in code

- **Persistent supervision banner** — `apps/child/src/App.tsx` renders a
  green "👁️ Supervised by parent — GetKids is active" banner on every
  screen of the child app. It is not toggleable.
- **Mirror banner & chime** — when a parent starts live screen mirroring,
  the child app pins a red banner and plays a chime every 30 seconds for
  the duration of the session.
- **Snapshot flash** — every snapshot capture triggers a visible flash on
  the child device.
- **Native permission dialogs** — `AccessibilityService`, `DeviceAdmin`,
  `FusedLocation`, `NotificationListenerService`, and `VpnService` all use
  the OS's standard permission prompts. We never ask the user to disable
  Play Protect or grant `INSTALL_PACKAGES`.
- **Privacy Dashboard** — `apps/child/src/components/PrivacyDashboard.tsx`
  shows the child a per-device summary of what GetKids has on file:
  recent event counts, active rules, list of what we collect and what we
  never collect, and retention windows. Backed by
  `GET /api/agent/privacy/dashboard`.
- **Notification metadata, not bodies** — the backend never stores the
  body of a notification, only the sending package + sanitized title hash.
- **DNS-only web filter** — the VpnService plugin reads only DNS query
  names. It does not decrypt or proxy HTTPS payloads. See
  `apps/child/android/app/src/main/java/com/getkids/child/plugins/WebFilterPlugin.kt`.
- **Audit log** — every parent action that affects the family is recorded
  to `AuditLog` with the actor, target, timestamp, and payload. The log is
  visible at `/audit` and exported in `/privacy`.
- **GDPR export & erasure** — every parent has self-service export and
  erasure at `/privacy` (`POST /api/privacy/erase`).

## 3. Out of scope

The following will not be added to GetKids regardless of demand:

- Stealth / hidden mode.
- Remote camera or microphone capture.
- Keylogger.
- Reading the content of private messages on third-party apps.
- Recording phone calls.
- Bypassing OS permission prompts via accessibility abuse, fastboot
  injection, or rooted-only privileged services.
- Marketing the product to monitor adults who have not consented.

## 4. Reporting concerns

If you believe GetKids — either this open-source codebase or a downstream
deployment — has been misused to monitor someone without consent, please:

1. File an issue in this repository.
2. Contact the [Coalition Against Stalkerware](https://stopstalkerware.org/get-help/)
   for victim support.
3. If you are in immediate danger, contact local emergency services.
