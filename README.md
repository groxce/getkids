# GetKids

A **transparent** parental-control suite — FlashGet Kids–style controller
without the stalkerware. Monorepo with three apps:

- **`apps/backend`** — Node 20 + Express + Socket.io + Prisma (SQLite for
  dev). REST + realtime API.
- **`apps/parent`** — React/Vite parent dashboard.
- **`apps/child`** — React/Vite child agent (web simulator now;
  Capacitor-ready for Android).
- **`packages/shared`** — Shared TypeScript types + Zod schemas for the
  REST and WebSocket contracts.

See [`docs/PRD.md`](./docs/PRD.md) and [`docs/PLAN.md`](./docs/PLAN.md) for
the full product spec and implementation plan.

## What's in this initial release

This commit covers **M0 + M1 + slices of M2 / M5** from the plan:

| Area | Status |
| --- | --- |
| Monorepo, lint, typecheck, CI | done |
| Parent register / login (JWT + refresh) | done |
| Family + multi-child accounts | done |
| Device pairing (6-digit code, 10-min TTL) | done |
| Socket.io realtime rooms (family + device) | done |
| Heartbeat + battery + currentApp + network | done |
| Live event feed | done |
| Daily-quota + bedtime policy editor | done |
| Remote lock / unlock command | done |
| Map view + geofence draw / enter-exit alerts | done |
| Child agent simulator (no native code yet) | done |

Native Android plugins (accessibility, device-admin, notification listener,
location, vpn-filter) and the rest of milestones M3 / M4 / M6+ land in
follow-up PRs.

## What we explicitly do NOT build

In line with the PRD §5:

- No silent / hidden-icon mode.
- No remote camera or microphone capture.
- No screen mirror or snapshot without on-device disclosure (banner +
  audio cue).
- No reading the body of third-party private messages.
- No keylogging, password capture, banking-data interception.
- No bypassing OS security (root / jailbreak / exploits).

## Quick start

Requires Node 20+ and `pnpm`.

```bash
pnpm install
pnpm --filter @getkids/backend exec prisma generate
pnpm --filter @getkids/backend exec prisma migrate dev --name init
pnpm dev
```

Defaults:

- Backend: <http://localhost:4000>
- Parent dashboard: <http://localhost:5173>
- Child agent: <http://localhost:5174>

### Demo flow

1. Open the parent dashboard, register an account, log in.
2. **Add child** → copy the 6-digit pairing code.
3. Open the child agent, paste the code, name the device.
4. From the child agent, click "Start streaming events" — battery,
   foreground app, location updates flow live to the parent dashboard.
5. From the parent dashboard, set a daily quota or click **Lock now** —
   the child agent's lock-screen UI appears.
6. Draw a geofence on the map, drag the simulated location outside it —
   the parent gets an exit alert.

## Architecture (initial)

```
parent (React)               child (React/PWA, Capacitor-ready)
        \                       /
         \   REST + Socket.io  /
          \                   /
       backend (Express + Socket.io + Prisma + SQLite)
```

Native Android features (real app blocking via `AccessibilityService`,
real device-admin lock, real location service) plug into the same REST/WS
contract — see `apps/child/src/native` for the integration points
defined for follow-up work.

## Scripts

| Command | Description |
| --- | --- |
| `pnpm dev` | Run backend, parent, and child in parallel. |
| `pnpm build` | Build all packages. |
| `pnpm lint` | ESLint across the monorepo. |
| `pnpm typecheck` | `tsc --noEmit` across packages. |

## License

MIT.
