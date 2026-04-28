# GetKids — Implementation Plan

**Plan version:** 0.2 (expanded "full-feature" scope)
Companion to [`PRD.md`](./PRD.md). Covers **architecture, tech stack,
milestones, and risks** for a feature-complete parental-control product.

---

## 1. High-level architecture

```
┌──────────────────────┐         ┌─────────────────────────────────────┐
│  Parent web (React)  │   WSS   │  Backend                            │
│  Parent Android      │ ──────▶ │  Node 20 + TypeScript               │
│  Parent iOS          │ ◀────── │  Express + Zod + Socket.io          │
└──────────────────────┘         │  Prisma + Postgres + Redis (pubsub) │
                                 │  Object store (S3-compatible)       │
┌──────────────────────┐         │  FCM + APNs push                    │
│  Child Android       │   WSS   │  Cron / queue (BullMQ)              │
│  (React + Capacitor  │ ──────▶ │  OpenTelemetry + Sentry             │
│   + Kotlin plugins)  │ ◀────── │                                     │
│  Child iOS (post-MVP)│         └─────────────────────────────────────┘
└──────────────────────┘
```

### 1.1 Components
- **Backend** — single Node service: REST + Socket.io. Stateless. Deps:
  Postgres (data), Redis (sockets pub/sub, queue, rate limit), S3-compat
  (avatars, exported reports), FCM/APNs.
- **Parent apps**:
  - Web (Vite + React + Tailwind + shadcn/ui).
  - Android (React Native or Capacitor wrap of the web app — see §2).
  - iOS (same wrap).
- **Child Android agent** — React PWA wrapped with Capacitor + Kotlin
  plugins for system services:
  - `AccessibilityService` — foreground app detection, app block, web
    URL inspection (Chrome accessibility events as fallback when VPN is
    unavailable).
  - `DeviceAdminReceiver` / `DevicePolicyManager` — remote lock, remote
    reboot, optional remote wipe.
  - `NotificationListenerService` — notification metadata.
  - `FusedLocationProviderClient` — location, geofence, speed.
  - `VpnService` — no-op proxy that resolves URLs against policy.
  - Foreground service with persistent notification (anti-stalkerware
    indicator).
- **Child iOS agent (post-MVP)** — Family Controls + Screen Time APIs
  with a fraction of the feature surface; no accessibility-equivalent.

### 1.2 Data model (expanded)
```prisma
// --- accounts & family ---
model Family {
  id          String   @id @default(cuid())
  name        String
  createdAt   DateTime @default(now())
  parents     ParentMembership[]
  children    Child[]
  policies    Policy[]
}

model Parent {
  id            String   @id @default(cuid())
  email         String   @unique
  passwordHash  String
  name          String
  totpSecret    String?
  createdAt     DateTime @default(now())
  memberships   ParentMembership[]
  pushTokens    ParentPushToken[]
}

model ParentMembership {
  id        String  @id @default(cuid())
  parentId  String
  familyId  String
  role      String  // OWNER | ADMIN | VIEWER
  parent    Parent  @relation(fields: [parentId], references: [id])
  family    Family  @relation(fields: [familyId], references: [id])
  @@unique([parentId, familyId])
}

model ParentPushToken {
  id        String  @id @default(cuid())
  parentId  String
  platform  String  // android | ios | web
  token     String
  parent    Parent  @relation(fields: [parentId], references: [id])
}

// --- child & devices ---
model Child {
  id          String   @id @default(cuid())
  familyId    String
  family      Family   @relation(fields: [familyId], references: [id])
  name        String
  birthYear   Int?
  avatarUrl   String?
  devices     Device[]
  policy      Policy?
  routines    Routine[]
  rewards     Reward[]
}

model Device {
  id            String     @id @default(cuid())
  childId       String
  label         String
  platform      String     // android | ios | web
  fcmToken      String?
  apnsToken     String?
  lastSeenAt    DateTime?
  battery       Int?
  isCharging    Boolean?
  currentApp    String?
  network       String?    // wifi | mobile | offline
  permissions   Json       // map of permission → granted bool
  installedApps InstalledApp[]
  events        Event[]
  child         Child      @relation(fields: [childId], references: [id])
}

model InstalledApp {
  id          String  @id @default(cuid())
  deviceId    String
  pkg         String
  label       String
  version     String?
  category    String?
  ageRating   Int?
  installedAt DateTime?
  device      Device  @relation(fields: [deviceId], references: [id])
  @@unique([deviceId, pkg])
}

model PairingCode {
  code       String   @id          // 6 digits
  familyId   String
  childId    String
  expiresAt  DateTime
  consumedAt DateTime?
}

// --- policy & rules ---
model Policy {
  id            String     @id @default(cuid())
  childId       String     @unique
  child         Child      @relation(fields: [childId], references: [id])
  dailyMinutes  Int        @default(120)
  bedtimeStart  String     @default("21:00")
  bedtimeEnd    String     @default("06:00")
  studyStart    String?
  studyEnd      String?
  webCategories Json
  blockedUrls   String[]
  allowedUrls   String[]
  keywords      String[]
  speedAlertKmh Int        @default(60)
  batteryAlertPct Int      @default(15)
  geofences     Geofence[]
  appRules      AppRule[]
  routines      Routine[]
}

model AppRule {
  id        String  @id @default(cuid())
  policyId  String
  pkg       String
  label     String
  state     String  // ALLOW | BLOCK | TIME_LIMIT | SCHEDULE_ONLY
  minutes   Int?
  policy    Policy  @relation(fields: [policyId], references: [id])
  @@unique([policyId, pkg])
}

model Routine {
  id         String   @id @default(cuid())
  policyId   String
  childId    String
  name       String     // "School", "Bedtime", "Homework"
  daysOfWeek Int        // bitmask 0-127
  start      String
  end        String
  mode       String     // LOCK | WHITELIST | BLOCKLIST
  whitelist  String[]
  blocklist  String[]
  priority   Int        @default(0)
  policy     Policy     @relation(fields: [policyId], references: [id])
  child      Child      @relation(fields: [childId], references: [id])
}

model Geofence {
  id        String  @id @default(cuid())
  policyId  String
  name      String
  lat       Float
  lng       Float
  radiusM   Int
  color     String?
  policy    Policy  @relation(fields: [policyId], references: [id])
}

// --- engagement ---
model Reward {
  id          String   @id @default(cuid())
  childId     String
  title       String
  description String?
  bonusMinutes Int     @default(0)
  status      String   // OPEN | DONE | CLAIMED
  child       Child    @relation(fields: [childId], references: [id])
}

model FamilyMessage {
  id        String   @id @default(cuid())
  familyId  String
  fromId    String           // parent or device id
  fromKind  String           // parent | child
  text      String
  createdAt DateTime @default(now())
}

// --- events / activity ---
model Event {
  id        String   @id @default(cuid())
  deviceId  String
  device    Device   @relation(fields: [deviceId], references: [id])
  kind      String   // location | foreground | block | unlock | sos | webhit | notif | sms | call | install | uninstall | tamper | snapshot | mirror.start | mirror.end | speed | low-battery
  payload   Json
  severity  String   @default("info") // info | warn | critical
  createdAt DateTime @default(now())
  @@index([deviceId, createdAt])
  @@index([kind, createdAt])
  @@index([severity, createdAt])
}

model AuditLog {
  id        String   @id @default(cuid())
  familyId  String
  parentId  String
  action    String
  targetKind String
  targetId   String
  payload    Json
  createdAt  DateTime @default(now())
}
```

### 1.3 Realtime contract
Socket.io rooms:
- `family:<familyId>` — every parent in the family joins.
- `device:<deviceId>` — child agent connects.

| Direction | Event | Payload |
| --- | --- | --- |
| child → server | `heartbeat` | `{battery, charging, currentApp, network, ts}` |
| child → server | `event` | `{kind, payload, severity}` (see Event.kind) |
| child → server | `installedApps` | `[{pkg, label, version, category, ageRating}]` |
| child → server | `permissions` | `{<perm>: granted}` |
| server → child | `command` | `{kind: "lock"\|"unlock"\|"refreshPolicy"\|"snapshot"\|"mirror.start"\|"mirror.end"\|"ring"\|"reboot", ...}` |
| server → device-room | `policy.updated` | `Policy` object |
| server → family | `device.update` | `{deviceId, battery, currentApp, lastSeenAt, network}` |
| server → family | `event` | full `Event` row |
| server → family | `alert` | `{severity, title, text, deviceId}` |
| server → family | `chat` | `FamilyMessage` |

### 1.4 REST surface (full set)
```
# auth & accounts
POST   /api/auth/register
POST   /api/auth/login
POST   /api/auth/refresh
POST   /api/auth/2fa/enroll
POST   /api/auth/2fa/verify
GET    /api/me

# family & co-parents
GET    /api/family
PATCH  /api/family
POST   /api/family/invitations
POST   /api/family/invitations/:token/accept
DELETE /api/family/parents/:parentId

# children & devices
POST   /api/children
GET    /api/children
PATCH  /api/children/:id
DELETE /api/children/:id

GET    /api/devices/:id
PATCH  /api/devices/:id
GET    /api/devices/:id/events?cursor=&kind=
GET    /api/devices/:id/installedApps
POST   /api/devices/:id/commands

# pairing
POST   /api/pairing/start
POST   /api/pairing/complete
GET    /api/pairing/qr/:code

# policy
GET    /api/policies/:childId
PUT    /api/policies/:childId
POST   /api/policies/:childId/apps
PATCH  /api/policies/:childId/apps/:ruleId
DELETE /api/policies/:childId/apps/:ruleId
POST   /api/policies/:childId/geofences
PATCH  /api/policies/:childId/geofences/:id
DELETE /api/policies/:childId/geofences/:id
POST   /api/policies/:childId/routines
PATCH  /api/policies/:childId/routines/:id
DELETE /api/policies/:childId/routines/:id

# rewards & chat
POST   /api/children/:id/rewards
PATCH  /api/children/:id/rewards/:rewardId
GET    /api/family/messages?cursor=
POST   /api/family/messages

# reports
GET    /api/reports/:childId/daily?date=
GET    /api/reports/:childId/weekly?week=
GET    /api/reports/:childId/monthly?month=
GET    /api/reports/:childId/export?format=pdf|csv|json

# privacy
POST   /api/me/export
DELETE /api/me

# child quota requests
POST   /api/children/:id/quota-requests
PATCH  /api/children/:id/quota-requests/:reqId
```

---

## 2. Tech stack

| Layer | Choice | Rationale |
| --- | --- | --- |
| Backend lang | **Node 20 + TypeScript** | shared types with frontends |
| HTTP | Express + Zod | minimal, well-known |
| Realtime | Socket.io + Redis adapter | rooms, reconnect, scale-out |
| ORM | Prisma | typed queries, migrations |
| DB (dev) | SQLite | zero-setup |
| DB (prod) | Postgres 16 | mature, scales |
| Cache / pubsub / queue | Redis 7 + BullMQ | jobs (reports, push, retention) |
| Object store | S3-compatible (R2 / Backblaze) | cheap |
| Auth | JWT 15-min + rotating refresh + bcrypt + TOTP 2FA | standard, no vendor lock |
| Push | FCM (Android+web), APNs (iOS) | first-party |
| Email | Resend / Postmark | transactional |
| Parent web | React 18 + Vite + Tailwind + shadcn/ui + TanStack Query + Zustand | fast |
| Parent mobile | Capacitor wrap of parent web (MVP), React Native (v2) | reuse code |
| Child app | React + Vite + Tailwind, Capacitor (Android) | reuse stack |
| Native plugins | Kotlin (Capacitor plugin) | required for Android system APIs |
| Maps | Leaflet + OpenStreetMap (MVP), Mapbox (paid tier) | OSS first |
| Charts | Recharts | standard |
| Testing | Vitest (unit), Playwright (E2E parent), Detox (Android), JUnit (Kotlin) | one stack each |
| CI | GitHub Actions | matrix lint+test+build, APK artifact |
| Hosting | Fly.io (api), Cloudflare Pages (parent web), Play Internal & TestFlight | low-cost |
| Monitoring | OpenTelemetry → Grafana Cloud, Sentry SaaS | OSS-friendly |
| Feature flags | OpenFeature + GrowthBook | staged rollout |

---

## 3. Repository layout (monorepo)

```
getkids/
├── apps/
│   ├── backend/          # Node + Express + Prisma
│   ├── parent/           # React parent dashboard (Vite)
│   ├── parent-mobile/    # Capacitor wrap of parent web (post-MVP slice)
│   └── child/            # React child agent (Vite + Capacitor)
├── packages/
│   ├── shared/           # TS types, zod schemas, REST/WS contracts
│   ├── ui/               # shared React components
│   └── policy-engine/    # framework-agnostic schedule/quota resolver
├── android/              # Capacitor-generated; native plugins live here
│   └── plugins/
│       ├── accessibility/
│       ├── device-admin/
│       ├── notification-listener/
│       ├── location/
│       ├── vpn-filter/
│       └── foreground-service/
├── docs/
│   ├── PRD.md
│   └── PLAN.md
├── .github/workflows/
│   ├── ci.yml
│   └── android.yml       # APK build on tag
├── package.json
├── pnpm-workspace.yaml
└── README.md
```

`pnpm` workspaces. Root scripts: `pnpm dev`, `pnpm build`, `pnpm lint`,
`pnpm typecheck`, `pnpm test`, `pnpm android`.

---

## 4. Milestones

> Each milestone = a deployable build + checklist of PRD stories that work
> end-to-end. Targets are calendar weeks, single full-time engineer pace.

### M0 — Foundations *(week 1)*
- pnpm workspace + tsconfig + ESLint + Prettier.
- `packages/shared` zod schemas + ts types.
- `apps/backend` skeleton: health, auth, prisma sqlite, hot reload.
- `apps/parent` skeleton: login + dashboard shell.
- `apps/child` skeleton: pairing screen.
- GitHub Actions: lint + typecheck + build matrix.

### M1 — Pairing & realtime status *(week 2)*
- §3.1.1, §3.1.4-5, §3.2.1-2, §3.2.5-6, §3.3.1-7.
- Parent register/login. Child create. Pairing code + QR.
- Socket.io rooms wired; heartbeat → live status.
- Live activity stream UI.

### M2 — Screen time + remote lock *(week 3)*
- §3.4 entire, §3.10.1-3.
- Policy CRUD (daily limit, bedtime, study).
- Quota counter on child.
- Remote lock command + child lock screen UI.

### M3 — App management + installed apps *(week 4-5)*
- §3.5 entire.
- Capacitor Android skeleton + native foreground service +
  AccessibilityService plugin.
- Inventory upload, per-app rules, bulk-by-category.
- Block enforcement on child (native).
- New-install / uninstall alerts.

### M4 — Web filter + browsing history + keywords *(week 6)*
- §3.6 entire.
- VpnService no-op plugin.
- Category list + custom URL list.
- Keyword watchlist + flag pipeline.
- Browsing history feed UI.

### M5 — Location, geofence, safety *(week 7)*
- §3.7 entire.
- Native location plugin with adaptive cadence.
- Map UI on parent (Leaflet).
- Geofence draw + enter/exit push.
- Speed + low-battery alerts.
- Find phone (ring + flash).
- SOS button.

### M6 — Notifications, calls, SMS metadata *(week 8)*
- §3.8 entire.
- NotificationListenerService plugin.
- Call log + SMS metadata reader (Android, with Permission Declaration
  flow ready for Play submission).
- Parent feed + tagging.

### M7 — Live monitoring with disclosure *(week 9)*
- §3.9.
- Snapshot screen capture (with on-device tone + banner).
- Screen-mirroring session (with persistent banner + audio chime).
- Re-consent flow each session.

### M8 — Reports, analytics, exports *(week 10)*
- §3.11 entire, §3.12 entire.
- Daily/weekly/monthly digest jobs (BullMQ cron).
- Trend charts + heatmaps.
- PDF + CSV + JSON export.
- Email digests via Resend.

### M9 — Engagement: rewards, chat, focus *(week 11)*
- §3.13 entire.
- Reward CRUD + claim flow.
- Achievement badges.
- Family chat realtime.
- Pomodoro timer.

### M10 — Privacy dashboard, audit log, retention *(week 12)*
- §3.14 entire, §3.1.9 audit log.
- Child Privacy Dashboard.
- Parent audit log.
- Retention controls + scheduled purge job.
- Per-feature on/off toggles per child.

### M11 — Co-parent, 2FA, settings *(week 13)*
- §3.1.2-3, §3.1.6-7, §3.15 entire.
- TOTP 2FA enroll/verify.
- Co-parent invite/role.
- i18n (en, id), themes, accessibility audit.

### M12 — Parent mobile (Android + iOS) *(week 14-15)*
- §3.16.2-3.
- Capacitor wrap of parent web.
- Push registration on each platform.
- TestFlight + Play Internal.

### M13 — Hardening, store submission *(week 16)*
- Battery profiling.
- Pen-test / OWASP ASVS pass.
- Stalkerware self-audit.
- Play Permissions Declaration submission.
- Privacy policy publish.
- Crash reporter wired.
- Beta to 50 households.

> **First-session deliverable (this initial PR):** **M0 in full** + the
> auth/pairing/realtime slice from **M1** working end-to-end with a
> web-based child simulator. Subsequent milestones land in follow-up PRs
> to keep diffs reviewable. The full PRD scope is committed but delivery
> is staged.

---

## 5. Risks & mitigations

| Risk | Likelihood | Impact | Mitigation |
| --- | --- | --- | --- |
| Native Android plugins flaky across OEMs (Xiaomi, Oppo, Vivo, Realme) | High | High | Per-OEM compatibility matrix; soft-enforcement fallback; OEM-specific permission helpers (e.g. MIUI auto-start). |
| Battery drain | High | High | Adaptive heartbeat, FusedLocation balanced power, batched event upload, doze-mode-aware scheduler. |
| Child uninstalls the agent | Medium | High | DeviceAdmin requires parent confirmation; alert on tamper events > 30 min silence. |
| Play Store rejects accessibility / SMS / call-log usage | High | High | File Permissions Declarations early, document intended use, offer feature-flag rollback. |
| iOS feature parity gap | High | Medium | Be honest in marketing; ship parent iOS first, child iOS limited subset post-MVP. |
| Privacy / press backlash | Medium | High | Visible child indicator, no stealth, strict §5 exclusions, public privacy doc. |
| Realtime scale (100k families) | Medium | Medium | Redis adapter + sticky sessions; load test at M13. |
| GDPR / COPPA non-compliance | Medium | High | Privacy review at M2 / M10 / M13; export & erasure endpoints by M10. |
| Map provider cost spike | Low | Medium | Start on OSM tiles; cache aggressively; switch to paid when MAU > 10k. |
| Push delivery loss | Medium | Low | Fallback to socket + offline queue replay. |

---

## 6. Open dependencies on user
1. **Approval of this expanded PRD/Plan** — required before code begins.
2. Brand name confirmation (`GetKids` placeholder).
3. Hosting region (default: Singapore).
4. iOS scope at MVP (default: parent iOS yes, child iOS post-MVP).
5. Default i18n at launch (`en` + `id`).
6. Pricing model — out of scope for v1 PRD.

---

## 7. First-session scope (what I'll do as soon as you approve)

This is one reviewable PR — the rest of the milestones land in follow-up
PRs.

1. **Monorepo init** — pnpm, tsconfig base, ESLint, Prettier, CI.
2. **`packages/shared`** — Zod schemas + TS types for the contracts above.
3. **`apps/backend`**:
   - Auth (register, login, JWT + refresh).
   - Family + child + co-parent membership scaffolding.
   - Pairing code (6-digit + QR).
   - Socket.io rooms + heartbeat ingestion + event ingestion.
   - Prisma + SQLite for dev, Postgres-ready.
4. **`apps/parent`**:
   - Login / register, dashboard shell, child list, pairing modal,
     live status card with realtime updates, "Lock now" button,
     activity feed (read-only of incoming events), basic policy editor
     (daily quota + bedtime).
5. **`apps/child`** — web simulator:
   - Pairing screen.
   - Status home with persistent "Supervised by Parent" banner
     (anti-stalkerware indicator).
   - Buttons to fire mock events (battery change, foreground app,
     location, SOS) so the parent flow can be demoed end-to-end without
     native code.
   - Lock-screen UI when commanded.
6. **GitHub Actions CI** — lint + typecheck + build all packages.
7. **PR description** with screenshots + a short usage walkthrough.

After approval and merge, subsequent PRs deliver M2 → M13 in order.
