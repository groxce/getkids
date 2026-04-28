# GetKids — Production Deployment Guide

This document walks through deploying the GetKids backend to Fly.io with a
managed Postgres database, and the parent dashboard / child agent as static
sites (Vercel / Netlify / Cloudflare Pages all work fine).

## 1. Prerequisites

- Fly.io account + `flyctl` installed (https://fly.io/docs/hands-on/install-flyctl/)
- A static-hosting provider for the parent + child web apps (Vercel/Netlify)
- A domain you control (e.g. `getkids.example.com`) with the ability to add
  CNAME records.
- A Google Firebase project if you want real push notifications (optional).
- A transactional email provider (Resend / SES / Postmark) for password
  resets and email notifications (optional but strongly recommended).

## 2. Switch the schema to Postgres

The dev schema uses SQLite. For prod, change the provider:

```diff
 datasource db {
-  provider = "sqlite"
+  provider = "postgresql"
   url      = env("DATABASE_URL")
 }
```

Then re-baseline migrations:

```bash
cd apps/backend
rm -rf prisma/migrations
DATABASE_URL=postgresql://localhost/getkids_local pnpm exec prisma migrate dev --name init
```

> The Dockerfile runs `prisma migrate deploy` at container start, so the
> first deploy will apply migrations against the Fly Postgres instance
> automatically.

## 3. Provision Fly resources

```bash
# Create the app and attach a Postgres cluster
flyctl apps create getkids-backend
flyctl postgres create --name getkids-pg --region sin
flyctl postgres attach getkids-pg --app getkids-backend

# Set production secrets
flyctl secrets set \
  JWT_SECRET=$(openssl rand -hex 32) \
  JWT_REFRESH_SECRET=$(openssl rand -hex 32) \
  DEVICE_TOKEN_SECRET=$(openssl rand -hex 32) \
  PARENT_ORIGIN=https://parent.getkids.example.com \
  CHILD_ORIGIN=https://child.getkids.example.com \
  --app getkids-backend

# Deploy
flyctl deploy --app getkids-backend --dockerfile apps/backend/Dockerfile
```

Fly will set `DATABASE_URL` automatically when you run `postgres attach`.

## 4. Deploy the web apps

For Vercel/Netlify:

- **Parent**: build command `pnpm --filter @getkids/parent build`, output
  `apps/parent/dist`, env `VITE_API_URL=https://getkids-backend.fly.dev`
- **Child**: build command `pnpm --filter @getkids/child build`, output
  `apps/child/dist`, env `VITE_API_URL=https://getkids-backend.fly.dev`

Add custom domains for both, e.g. `parent.getkids.example.com` and
`child.getkids.example.com`. Update the backend `PARENT_ORIGIN` and
`CHILD_ORIGIN` secrets to match exactly (including scheme).

## 5. Wire real notification channels

The current `apps/backend/src/notifier.ts` ships console-stub adapters. To
activate live channels, replace these three functions:

- `sendPush` → FCM HTTP v1 (server key) or APNs HTTP/2.
- `sendEmail` → SES, Resend, Postmark, or SMTP.
- `sendSms` → Twilio, Vonage, or a regional gateway.

Provider credentials should be set as Fly secrets, never committed.

For FCM specifically, you'll also need to plumb device-side token
registration: the child app should call `getToken()` on startup and POST
the token to a new `/api/agent/device/push-token` endpoint that updates
`Device.fcmToken`. That wiring is intentionally left out of this PR until
real Firebase project IDs are available.

## 6. Native Android distribution

Build the signed APK or AAB locally:

```bash
cd apps/child
pnpm build
npx cap sync android
cd android
./gradlew bundleRelease
```

Sign with your release keystore, upload to Play Console, and roll out as
internal testing first. Note that AccessibilityService and DeviceAdmin
permissions trigger Play Store policy review — be ready to provide the
disclosure language from PRD §3.9 and the privacy policy.

## 7. Backup & retention

Fly Postgres ships nightly snapshots (~7 days). For longer retention,
configure WAL-E or use the `flyctl postgres backup` workflow.

Per-record retention (foreground events, web hits, audit log) should be
enforced by a periodic job — landing in the next milestone (PR #7,
"M11 privacy + GDPR").

## 8. Monitoring & ops

- Fly's built-in metrics (`flyctl status`, `flyctl logs`) cover uptime
  and tail logs.
- Consider Sentry / Better Stack for error reporting.
- The backend exposes `/health` for liveness checks.
