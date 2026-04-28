# GetKids — Product Requirements Document (PRD)

**Document version:** 0.2 (expanded "full-feature" draft)
**Author:** Devin (for `groxce/getkids`)
**Status:** Awaiting product approval
**Last updated:** 2026-04-27

---

## 1. Overview

### 1.1 Product summary
GetKids is a **comprehensive parental-control suite** inspired by FlashGet
Kids and best-in-class competitors (Qustodio, Bark, Family Link, mSpy
*defensive features only*). It pairs a child device with a parent device so
parents can supervise screen time, block apps and websites, see device
location, monitor activity, and receive deep usage analytics — while
respecting the child's basic dignity, applicable law, and anti-stalkerware
guidelines.

### 1.2 Vision
> *"The most complete parental-control product on the market — without
> becoming a stalkerware tool."*

GetKids is an **assistive** tool, not a covert spying tool. Every monitoring
feature must be (a) **disclosed visibly on the child device**, (b) something
a reasonable parent would feel comfortable explaining to the child, and (c)
compliant with the Coalition Against Stalkerware guidelines.

### 1.3 Goals (12-month horizon)
| # | Goal | Success metric |
| - | --- | --- |
| G1 | Ship feature-complete v1 across Android child + Web parent + iOS parent + Android parent | All §3 features GA |
| G2 | Pair → first-event flow ≤ 5 min for ≥ 90% households | Telemetry |
| G3 | Parent W4 retention ≥ 45% | Analytics |
| G4 | Child-device battery cost ≤ 5%/day with all features on | Device profiling |
| G5 | Compliance: COPPA, GDPR-K, UU PDP, Play Store policy, Apple Family Controls policy | 0 critical findings |

### 1.4 Non-goals
- Workplace / employee monitoring.
- Spying on adults / spouses / partners.
- Hidden / stealth installation (no "stealth mode" toggle ever).
- Bypassing OS security (no root/jailbreak required, no exploits).

---

## 2. Personas & key user stories

### 2.1 Personas
- **Parent (primary):** age 28-50, Android or iOS, 1-3 kids 6-15, moderate
  tech literacy, sensitive to battery cost and privacy press.
- **Child (secondary):** age 6-15, dedicated Android phone or tablet. May
  resist control; UI must be honest, not deceptive.
- **Co-parent / guardian (tertiary):** second adult with limited or full
  permissions on the same family.
- **Family admin:** the adult who set up billing.
- **School / counsellor (post-MVP, optional):** read-only view delegated by
  parent (e.g. school issues device).

### 2.2 Top user stories (full set)
1. *As a parent*, I register, add my child's device with a 6-digit code,
   and see the device come online within 60 s.
2. *As a parent*, I set a daily screen-time budget and bedtime, and the
   child device locks automatically.
3. *As a parent*, I block any app on my child's phone with one tap; it
   stops launching within 5 s.
4. *As a parent*, I see live GPS, recent locations, and get push alerts
   on geofence enter/exit.
5. *As a parent*, I lock the child device immediately ("dinner time").
6. *As a parent*, I get a daily report summarising usage and any flagged
   activity.
7. *As a parent*, I view a feed of my child's notifications (metadata),
   YouTube/TikTok watch time, and incoming/outgoing call log (metadata
   only — no content).
8. *As a parent*, I take a screen snapshot of my child's device on
   demand. The child sees a visible indicator + hears a tone before/after.
9. *As a parent*, I start a screen-mirror session. While the session is
   active, the child device shows a persistent red banner "Parent is
   viewing".
10. *As a parent*, I get an alert if the child is moving above 60 km/h
    (driving safety / kidnap detection) or if battery drops below 15%.
11. *As a parent*, I see which permissions each installed app holds
    (camera, mic, location) and revoke them remotely (where OS allows).
12. *As a parent*, I run a routine: "School Mode" 07:00-15:00 weekdays
    blocks games + social, allows only education apps.
13. *As a parent*, I set a reward: "30 min extra screen time if you
    finish 3 routines this week".
14. *As a parent*, I find my child's lost phone — make it ring loudly,
    see last location.
15. *As a parent*, I delegate read-only access to my co-parent.
16. *As a parent*, I export all data my account holds (GDPR).
17. *As a child*, I see exactly what my parent can see ("Privacy
    Dashboard" inside the child app).
18. *As a child*, I press the SOS button and parent gets my live
    location + a push.
19. *As a child*, I request 15 extra minutes; parent approves on their
    phone with one tap.
20. *As a child*, I see my today's screen-time budget remaining and
    upcoming bedtime as a visible widget.

---

## 3. Feature catalog (FULL SET)

> Each feature lists scope. Native dependency notes use **[A]** Android,
> **[I]** iOS, **[W]** Web parent. *"Disclosure"* = how the child device
> shows the feature is active.

### 3.1 Account, family & access
- **3.1.1 Parent registration / login** — email + password, optional
  Google/Apple OAuth.
- **3.1.2 2-FA** — TOTP for the parent account.
- **3.1.3 Account recovery** — verified email, recovery code printout.
- **3.1.4 Multi-child** — one parent → many children.
- **3.1.5 Multi-device per child** — phone + tablet + iPad share policy.
- **3.1.6 Co-parent / guardian invite** — full or read-only role.
- **3.1.7 Family admin / billing role** — only one per family.
- **3.1.8 School / counsellor delegated view** *(post-MVP)* — read-only
  scope for school-issued devices.
- **3.1.9 Audit log** — parent can see every action (lock, block, policy
  change) with timestamp and which adult performed it.

### 3.2 Device pairing & onboarding
- **3.2.1 6-digit pairing code** — single-use, 10-min TTL, HMAC-bound to
  parent + child.
- **3.2.2 QR-code pairing fallback** — same payload.
- **3.2.3 Guided permission walkthrough on child device** — request each
  permission with plain-language reason. Saves a permission state.
- **3.2.4 Permission audit dashboard for parent** — which permissions are
  granted / denied; resend pairing if any critical permission missing.
- **3.2.5 Device labels & avatars** — "Adi's tablet", emoji avatar.
- **3.2.6 Tamper detection** — child agent reports if accessibility,
  device-admin, or notification access is revoked. Parent gets push.

### 3.3 Real-time device status
- **3.3.1 Online / offline indicator** — last-seen, presence dot.
- **3.3.2 Battery level + charging state**.
- **3.3.3 Current foreground app**.
- **3.3.4 Network type** (Wi-Fi name, mobile, none).
- **3.3.5 Storage / RAM** (post-MVP, low priority).
- **3.3.6 Recent location** with accuracy + timestamp.
- **3.3.7 Live activity stream** — chronological event feed across all
  features for that child.

### 3.4 Screen time
- **3.4.1 Daily quota (minutes)**.
- **3.4.2 Per-day-of-week schedules** — different limits Mon-Sun.
- **3.4.3 Bedtime window** — full lock between two times.
- **3.4.4 Study mode window** — only allow whitelisted apps.
- **3.4.5 School mode window** — separate weekday recurring profile.
- **3.4.6 Multiple custom routines** — e.g. "Sport practice 17-19",
  "Homework 20-21". Stack and conflict-resolve by priority.
- **3.4.7 Real-time countdown widget on child device**.
- **3.4.8 Quota request flow** — child asks +5/+15/+30 min; parent
  approves/denies on phone with one tap.
- **3.4.9 Reward extra time** — programmatic grant (see §3.13).
- **3.4.10 Auto-pause when phone is idle** — don't drain quota when
  screen off.

### 3.5 App management
- **3.5.1 Installed-app inventory** — package, label, icon, version,
  install date, category.
- **3.5.2 Per-app daily / weekly usage minutes** with charts.
- **3.5.3 Per-app rule:** allow / block / time-limit (mins/day) /
  schedule-only.
- **3.5.4 Bulk rules by category** — e.g. block all "Games", limit all
  "Social Media" to 30 min.
- **3.5.5 New-app-installed alert** — push to parent.
- **3.5.6 New-app uninstall alert** — push to parent.
- **3.5.7 Age-rating filter** — block apps rated above a chosen age.
- **3.5.8 Wi-Fi-only mode for selected apps** — block on mobile data.
- **3.5.9 In-app-purchase block** *(best-effort, OS-dependent)*.

### 3.6 Web & content filter
- **3.6.1 Category-based block** — adult, gambling, violence, drugs,
  social, gaming, dating, weapons, hate (pluggable list).
- **3.6.2 Custom URL block / allow lists**.
- **3.6.3 Browsing history** — `{ts, url, allowed}`.
- **3.6.4 Search-term monitoring** — Google/Bing/YouTube search queries
  (intercepted at URL level, not at keystroke level).
- **3.6.5 Safe-search enforcement** — force-on for Google, YouTube,
  DuckDuckGo where supported.
- **3.6.6 YouTube Restricted Mode enforcement** — set Restricted Mode
  cookie at VPN/DNS level.
- **3.6.7 Keyword watch list** — flag URLs / search terms / notification
  text matching parent-defined or default risky keywords (bullying,
  self-harm, drugs). Parent gets a high-priority push.

### 3.7 Location, safety & geofence
- **3.7.1 Live location + accuracy circle**.
- **3.7.2 Location history** *(retained 90 days)*.
- **3.7.3 Geofence zones** — circular, named, color-coded.
- **3.7.4 Enter / exit alerts** — push to parent.
- **3.7.5 Place-of-interest suggestions** — auto-suggest "Home /
  School" from clustering location history.
- **3.7.6 Speed alert** — push if speed > threshold (default 60 km/h);
  driving safety / kidnap detection.
- **3.7.7 Battery-low push** — when child battery < 15%.
- **3.7.8 Find phone** — make device ring loudly + flash even on
  silent mode.
- **3.7.9 Last seen on map** — last GPS point + battery.
- **3.7.10 SOS button on child** — current location + battery + push to
  all parents.
- **3.7.11 Safe-route check-in** *(post-MVP)* — child taps "I arrived
  home" and parent gets confirmation.

### 3.8 Communication-metadata visibility
> All of these are **metadata only** — we never expose message bodies of
> third-party messengers (WhatsApp, Telegram, etc.).

- **3.8.1 Notification feed** — `{appPkg, title, text, postedAt}` for
  *system / public* notifications (e.g. SMS body shows because Android
  SMS notification is plain text). Parent can filter and tag flagged.
- **3.8.2 SMS log metadata** *(Android)* — sender, timestamp, length.
  Body included **only** if OS exposes it via the SMS app's own
  notification. No carrier-level interception.
- **3.8.3 Call log metadata** *(Android)* — number, contact label,
  duration, direction. **No call recording.**
- **3.8.4 Contacts directory view** *(Android)* — read-only.
- **3.8.5 Block-contact** *(Android, best-effort)* — request OS to add
  to system block list; no covert call interception.

### 3.9 Live monitoring (with strict disclosure)
- **3.9.1 Snapshot — screen** — manual capture of child's screen.
  - **Disclosure:** child device plays a short tone + shows a
    full-screen banner "Screen snapshot taken by parent" for ≥ 3 s.
- **3.9.2 Screen-mirroring session** — short live view of child's
  screen.
  - **Disclosure:** while active, child device shows a persistent
    bright-red banner "Parent is viewing your screen" + a recurring
    audio chime every 30 s. Session capped at 5 min before re-consent.
- **Excluded:** snapshot / live capture from the device camera, mic, or
  ambient audio. See §5.

### 3.10 Remote control
- **3.10.1 Remote lock now** — full-screen lock until unlock command or
  schedule allows.
- **3.10.2 Remote unlock**.
- **3.10.3 Force refresh policy** — push the latest policy now.
- **3.10.4 Reboot device** *(Android, with DeviceAdmin)* — parent
  confirmation required.
- **3.10.5 Wipe device** *(post-MVP, DeviceAdmin)* — parent
  double-confirmation; intended for lost-stolen flow.

### 3.11 Reports & analytics
- **3.11.1 Daily report** — total screen time, top 5 apps, blocked
  attempts, location summary, geofence events, flagged items.
- **3.11.2 Weekly digest** — push + email.
- **3.11.3 Monthly digest**.
- **3.11.4 Trend charts** — daily/weekly/monthly per-app and
  per-category.
- **3.11.5 Heatmap of usage by hour-of-day**.
- **3.11.6 Comparison vs. age-cohort average** *(post-MVP, anonymised
  benchmarks)*.
- **3.11.7 Exportable PDF / CSV report**.

### 3.12 Notifications & alerts to parent
- **3.12.1 Push channel** — FCM/APNs.
- **3.12.2 In-app notification feed** with read/unread state.
- **3.12.3 Email** for daily/weekly digests + critical alerts.
- **3.12.4 Channels & severity** — info, warning, critical (e.g. SOS,
  speed alert, tamper).
- **3.12.5 Quiet hours** — parent can mute non-critical pushes overnight.

### 3.13 Engagement / incentive
- **3.13.1 Reward system** — parent defines tasks ("clean room"); upon
  approval child earns extra screen-time minutes.
- **3.13.2 Achievement badges for child** — "1 week within budget", etc.
- **3.13.3 Family chat (parent ↔ child)** — text + sticker; emergency
  badge if SOS active.
- **3.13.4 Pomodoro / focus timer for kids** — homework helper.
- **3.13.5 Family calendar** *(post-MVP)*.

### 3.14 Privacy, transparency & data rights
- **3.14.1 Persistent "Supervised by Parent" indicator on child UI**.
- **3.14.2 Child Privacy Dashboard** — exact list of what data is
  collected, retention, and which parent can see it.
- **3.14.3 Data export (per-child, per-account)** — JSON + CSV.
- **3.14.4 Data deletion (right to erasure)** — full account purge.
- **3.14.5 Per-feature on/off** — parent can disable any monitoring
  feature for that child.
- **3.14.6 Retention controls** — choose 7 / 30 / 90 days for events.

### 3.15 Settings & system
- **3.15.1 i18n** — `en`, `id` (Bahasa Indonesia) at launch; `es`,
  `pt`, `vi` post-MVP.
- **3.15.2 Theming** — light / dark / system.
- **3.15.3 Accessibility** — WCAG 2.1 AA on parent web, large-tap
  targets and color-blind-safe palette on child UI.
- **3.15.4 Subscription management** — free trial → freemium tiers +
  Pro (post-MVP); MVP can ship as free.
- **3.15.5 In-app help / KB** — articles + chat.
- **3.15.6 Backups** — encrypted nightly backup of family data.

### 3.16 Platforms
- **3.16.1 Parent web app** — full feature set.
- **3.16.2 Parent Android app** — full feature set.
- **3.16.3 Parent iOS app** — full feature set.
- **3.16.4 Child Android app** — full feature set.
- **3.16.5 Child iOS app** — limited (uses Apple Family Controls
  framework, fewer enforcement APIs).
- **3.16.6 Child desktop agent (Windows / macOS)** *(post-MVP)*.

### 3.17 Admin / B2B (post-MVP)
- **3.17.1 School-issued device fleet management** — bulk-pair, group
  policies.
- **3.17.2 Multi-tenant org accounts**.

---

## 4. Non-functional requirements

| Category | Requirement |
| --- | --- |
| **Performance** | Realtime event p50 ≤ 1s, p95 ≤ 3s on 4G. Parent dashboard TTI ≤ 2s. |
| **Battery** | Child agent ≤ 5% battery / 24h with all features active on Snapdragon 6-tier. |
| **Offline** | Child agent buffers up to 7 days of events; flushes on reconnect with idempotency. |
| **Security** | TLS 1.3 only. JWT 15-min access + rotating refresh. Pairing single-use ≤ 10 min. Per-IP and per-account rate limits. CSP, HSTS, signed payloads for `command` events. |
| **Privacy** | Configurable retention 7 / 30 / 90 days. No raw screen frames stored. Mic/camera off-limits per §5. |
| **Scalability** | 100k families MVP target. Horizontal scale via stateless API + Redis. |
| **Observability** | Structured JSON logs, request ID, OpenTelemetry, Sentry-style crash. |
| **Accessibility** | WCAG 2.1 AA on parent web; large-tap on child. |
| **i18n** | `en`, `id` at launch. |
| **Reliability** | 99.5% monthly uptime SLO for API. Graceful degradation when push fails. |
| **Compliance** | COPPA, GDPR-K, UU PDP 2022, Play Store Permissions Declaration approved, Apple Family Controls entitlement filed. |
| **Anti-tamper** | Child app uninstall requires parent confirmation; tamper events alert parent. |

---

## 5. Explicitly excluded (non-negotiable policy)

These features will **not** be built. Pull requests adding them will be
rejected.

- **Silent / hidden mode** — no toggle that hides the app icon, no
  "stealth" build.
- **Remote camera capture** — neither photo nor video, regardless of
  consent UX.
- **Remote microphone / one-way audio / ambient recording**.
- **Screen mirroring or snapshot without on-device disclosure** (visible
  banner + audio cue mandatory; see §3.9).
- **Reading the body of third-party private messages** — WhatsApp,
  Telegram, Signal, iMessage, Discord DMs, etc. We surface only what is
  exposed in OS public notifications, and we never bypass app
  encryption.
- **Keylogging, password capture, banking/payment data interception**.
- **Bypassing OS security** (no root/jailbreak required, no exploits).
- **Targeting non-consenting adults** (employees, spouses, partners).
- **Selling user data** to third parties.

These aligns with the [Coalition Against Stalkerware criteria](https://stopstalkerware.org/).

---

## 6. Compliance & legal

- **COPPA (US)** — parent consent flow recorded; child data
  minimisation; deletion endpoint.
- **GDPR / GDPR-K (EU)** — explicit lawful basis, DPIA documented,
  data export & erasure, sub-processor list.
- **UU PDP 2022 + PP 71/2019 (Indonesia)** — data residency option;
  data controller obligations documented.
- **Play Store** — Permissions Declaration for `BIND_ACCESSIBILITY_SERVICE`,
  `RECEIVE_SMS`, `READ_CALL_LOG`, `BIND_NOTIFICATION_LISTENER_SERVICE`,
  `BIND_DEVICE_ADMIN`, foreground service types.
- **App Store** — Family Controls entitlement; clear App Privacy labels.
- **Coalition Against Stalkerware** — visible icon, no stealth, child
  privacy dashboard, uninstall path documented.

---

## 7. Success metrics & analytics

| Metric | Target | Source |
| --- | --- | --- |
| Pairing success rate | ≥ 90% | backend events |
| Time-to-first-event after pairing | ≤ 5 min p90 | backend |
| Parent W4 retention | ≥ 45% | analytics |
| Parent NPS at 30 days | ≥ +30 | survey |
| Child app crash-free sessions | ≥ 99.5% | crash reporter |
| Child uninstall rate / week | ≤ 5% | child agent telemetry |
| Battery cost on child / day | ≤ 5% | device profiling |
| Push delivery latency p95 | ≤ 5 s | push provider stats |

---

## 8. Open questions
1. iOS support at MVP or after Android GA? *(default: parent iOS at MVP, child iOS post-MVP)*
2. Hosting region — Singapore (closest to Indonesia)? *(default: SG)*
3. Pricing model — free / freemium / one-time? *(default: free MVP, freemium later)*
4. Default i18n at launch — `en` + `id` only? *(default: yes)*
5. Should screen-mirror session require child re-tap to consent every
   session, or only the first? *(recommended: every session)*

---

## 9. Acceptance / "definition of done" for v1
- All §3 features delivered end-to-end and gated behind feature flags
  for staged rollout.
- 90% green CI on lint + typecheck + unit + integration tests.
- Manual E2E walkthrough of all top user stories on:
  - Backend deployed (Fly.io / equivalent).
  - Parent web deployed (Cloudflare Pages / Vercel).
  - Parent Android & iOS in TestFlight / Play Internal.
  - Child Android via Play Internal track.
- Privacy page published and linked from both apps.
- Permission Declarations approved by Play.
- Stalkerware self-audit checklist green.
- README + contributor docs up to date.
