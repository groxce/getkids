# GetKids — E2E Test Plan (PR #1)

Servers running locally:
- backend `:4000` (Express + Socket.io + Prisma/SQLite)
- parent  `:5173` (React/Vite dashboard)
- child   `:5174` (React/Vite simulator)

Code paths informing this plan:
- `apps/parent/src/pages/RegisterPage.tsx`, `LoginPage.tsx`, `DashboardPage.tsx`, `ChildPage.tsx`
- `apps/child/src/App.tsx`
- `apps/backend/src/routes/{auth,children,pairing,devices,policies}.ts`
- `apps/backend/src/socket.ts` (heartbeat → `device.update`, location → geofence haversine)

This is the primary end-to-end flow. A single happy-path test that
exercises every major surface — auth, pairing, realtime, policy,
remote command, and geofence — and would visibly fail if any of those
surfaces were broken.

## Test 1 — Register + add child + generate pairing code

**Steps**
1. Open `http://localhost:5173/register`.
2. Fill name="Test Parent", email=`testparent+<ts>@example.com`, password="password123" (≥8).
3. Submit.
4. Click "+ Add child", name="Adi", create.
5. Click "Pair device" on the new child card.

**Pass/fail**
- After register, dashboard URL shows `/`, header right-side shows the entered email.
  - **Fail criterion**: still on `/register`, or shows generic "Sign in" links.
- Adding child: dashboard renders a card with title `Adi` and "0 devices".
  - **Fail criterion**: page reloads without the new card OR card has different name.
- Pair-device modal shows a 6-digit numeric code in 4xl mono font, plus "Expires <time>" line where `<time>` is ~10 minutes ahead.
  - **Fail criterion**: code is not 6 digits, or expiry text missing/wrong.

## Test 2 — Pair child agent and confirm device appears on parent

**Steps**
1. Open `http://localhost:5174/` in a new tab.
2. Type the 6-digit code from Test 1 into the code input.
3. Label = "Adi's tablet".
4. Click "Pair this device".

**Pass/fail**
- Child agent transitions from pair form to home with a green banner reading exactly `👁️ Supervised by parent — GetKids is active`.
  - **Fail criterion**: still on pair form, or banner text differs (proves disclosure indicator works).
- Within ~5 s the parent dashboard updates: child "Adi" card now shows "1 device" and lists "Adi's tablet" with battery (e.g. `86%`) and `idle`/app text.
  - **Fail criterion**: device still 0; battery `—`; or stale text. Proves Socket.io `device.update` works.

## Test 3 — Realtime stream + foreground app + battery

**Steps**
1. Click "Start streaming events" on the child agent.
2. Wait ~10 s.
3. Switch to parent dashboard and click into the child detail page (`/children/:childId`).

**Pass/fail**
- Child agent button text changes from "Start streaming events" to "Stop streaming events" (color amber).
- Parent dashboard child card: device's `App: ...` row updates to one of `com.youtube.android | com.tiktok | com.duolingo | com.minecraft | com.chrome` (from `SAMPLE_APPS` array). Battery percentage ticks down by ≥1.
  - **Fail criterion**: app stays at `idle`/`com.chrome` (initial), or battery unchanged. Proves heartbeat → `device.update` and `event` ingestion both flow.
- On child detail page "Live activity" list shows recent rows with kinds `foreground` (with one of the sample app names) and `location` (with two coordinates). At least 3 rows appear within ~12 s.
  - **Fail criterion**: empty list or only a single kind. Proves event broadcast to `family:<id>` room.

## Test 4 — Remote lock + unlock command

**Steps**
1. On parent child detail page, click "Lock now".
2. Switch to child agent tab.
3. After confirming, switch back to parent and click "Unlock".

**Pass/fail**
- Parent shows toast/text "Lock command sent.".
- Child agent main view replaces with a dark lock screen showing 🔒 and the text "Device locked by parent".
  - **Fail criterion**: nothing happens, or banner persists with normal UI. Proves `command:lock` over Socket.io reaches `device:<id>` room.
- After "Unlock", child returns to normal home (battery row + Simulator controls section visible again).
  - **Fail criterion**: lock screen persists.

## Test 5 — Geofence draw + exit alert

**Steps**
1. On parent child detail page, click on the Leaflet map at a point clearly distant (>500 m) from the child's last simulated location (the green Marker). Name the prompt "Home" → confirm.
2. The new circle should render on the map. Geofence list should show the new entry with name "Home" and `200 m`.
3. With streaming still on (Test 3), wait ~10 s for the simulated GPS to drift; OR temporarily click "Drain 5%" to force a heartbeat without changing the test logic. (Drift alone may be too small; for a stronger test, click a far-away map point so the child's simulated coords are already outside the fence — then the very next location event triggers `geofence.exit`.)
4. Watch parent dashboard top of "Live activity" feed AND main dashboard "Recent alerts" section.

**Pass/fail**
- After click, geofence list shows new entry; map shows a teal circle.
  - **Fail criterion**: no entry appears, or POST `/api/policies/:childId/geofences` returns non-2xx (network tab).
- Within ~10 s of streaming, "Live activity" list shows a row with kind `geofence.exit` (or `geofence.enter` if the click landed near simulated coords) and payload text "Home".
  - **Fail criterion**: no geofence event appears even after 30 s. Proves backend haversine + state-transition detection in `socket.ts:processGeofences`.
- "Recent alerts" panel on `/` (dashboard) shows an entry titled "Left zone" or "Entered zone" with text "Home", styled amber.
  - **Fail criterion**: no alert. Proves `emitAlert` reaches parent room.

## Test 6 — Persistence (regression)

**Steps**
1. Refresh the parent dashboard (Cmd-R / F5).
2. Refresh the child agent.

**Pass/fail**
- Parent: still authenticated, still sees "Adi" with 1 device. (Local-storage auth survives reload.)
- Child: still paired, still shows green banner; not back to pair form.
  - **Fail criterion**: either side returns to login/pair form. Proves `localStorage` session persistence on both apps.

---

If all 6 tests pass, the PR is verified end-to-end for M0 + M1 + slices of M2 + M5.
