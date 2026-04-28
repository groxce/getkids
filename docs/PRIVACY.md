# GetKids — Privacy Policy

_Last updated: 2026-04-27_

GetKids is a parental-control product. The whole point of the service is to
make a child's device usage transparent to their parents — so this policy is
about being equally transparent with both parents and children about what we
do and don't collect.

## 1. Who we are

GetKids is operated by the family that owns the deployment. In the open-source
version (this repository), there is no central operator — each family runs
their own backend on their own infrastructure (e.g. Fly.io). The data never
leaves that infrastructure.

If you are using a hosted GetKids service, the operator's contact details
should be in the dashboard footer.

## 2. What we collect from a paired child device

When a child device is paired and consents to monitoring, GetKids collects:

- **Foreground app metadata** — package name (e.g. `com.youtube.android`)
  and timestamp. We do NOT capture screen contents.
- **Web hostnames** — the hostname of sites visited (e.g. `youtube.com`).
  We do NOT capture URLs, query strings, page contents, or HTTPS payloads.
- **Approximate location** — GPS coordinates, only when the child has
  granted location permission.
- **Battery & charging state**.
- **Notification metadata** — sending app and a sanitized title. We do NOT
  store notification body contents.
- **Pairing-time device info** — model, OS, label.

## 3. What we never collect

The following are explicitly out of scope, regardless of any UI toggle:

- Microphone or camera recordings.
- Bodies of private chat messages from third-party apps (WhatsApp, Telegram,
  Signal, Discord, etc.).
- Keystrokes, passwords, or paste-buffer contents.
- Phone-call audio.
- Anything captured while GetKids is hidden or disguised — the agent
  always shows a persistent "Supervised by parent" banner; live screen
  mirroring shows a red banner and chimes every 30 seconds; snapshots
  trigger a flash. There is no stealth mode.

## 4. What the parent sees

Each parent in a family sees, for the children in their family:

- Realtime device status (online, battery, current foreground app).
- Daily / weekly / monthly reports of app and web activity.
- Geofence enter/exit alerts.
- Notification history.
- Time-extension requests, family chat, and earned badges.
- Audit log of every parent-side action that affected the family.

## 5. Retention

We delete data automatically:

| Data                                | Default retention |
|-------------------------------------|-------------------|
| Foreground events                   | 90 days           |
| Web hits                            | 90 days           |
| Notifications                       | 60 days           |
| Audit log                           | 365 days          |
| Resolved time requests              | 30 days           |
| Expired pairing codes               | immediately       |
| Used / expired password-reset tokens| immediately       |
| Revoked refresh tokens              | 7 days            |

Operators can lower these defaults but should not raise them without a
documented reason. Live retention is enforced by `apps/backend/src/retention.ts`,
which runs once per day.

## 6. Children's rights

A paired child can, at any time:

- Open the **Privacy Dashboard** in the child app to see exactly what's
  on file about their device, the active rules, and our collection
  scope (`/api/agent/privacy/dashboard`).
- See a persistent "Supervised by parent — GetKids is active" indicator
  on every screen.
- See a banner and hear a chime whenever live screen mirroring is on,
  and a flash whenever a snapshot is taken.
- Send time-extension requests, chat messages, and SOS alerts back to
  their parent.

## 7. Parents' rights

A parent can, at any time:

- **Export** every byte of family data as a single JSON file
  (`/privacy` page → "Download family export", or `GET /api/privacy/export`).
- **Erase** the entire family — every parent, child, device, event,
  message, audit row — from the database. Erasure is irreversible
  (`/privacy` page → "Permanently delete my family", or
  `POST /api/privacy/erase {"confirm":"DELETE_MY_FAMILY"}`).
- Reset their password (`/password-reset`).
- Revoke their session (`/auth/logout`) — refresh token rotation makes
  any earlier-issued refresh tokens unusable.

## 8. Legal frameworks

We operate consistent with:

- **COPPA** (US) — children under 13 require verifiable parental consent.
  In GetKids, the parent is the controller, the child is the supervised
  data subject, and pairing is the consent action.
- **GDPR / GDPR-K** (EU) — articles 15 (access), 17 (erasure), and 20
  (portability) are honored via the Privacy Page.
- **UU PDP No. 27/2022** (Indonesia) — consent, transparency, and
  retention obligations are met by the disclosure flow, the privacy
  dashboard, and the retention scheduler.
- **Coalition Against Stalkerware** principles — see `docs/COMPLIANCE.md`.

## 9. Changes

Changes to this policy will be committed to this repository and visible
in the audit log when an operator deploys a new build.

## 10. Contact

For questions, file an issue in this repository.
