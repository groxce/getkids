# Native integration points (Android)

This folder is the contract surface where the future Capacitor plugins (Kotlin) will be wired in.
None of this is required for the M0+M1 web simulator — the current `App.tsx` simulates events
via UI buttons.

Plugins planned (one PR per plugin):

| Plugin | Android API | Maps to event/command |
| --- | --- | --- |
| `accessibility` | `AccessibilityService` | `event:foreground`, blocking enforcement on `command:refreshPolicy` |
| `device-admin` | `DevicePolicyManager` | `command:lock`, `command:unlock`, `command:reboot` |
| `notification-listener` | `NotificationListenerService` | `event:notif` |
| `location` | `FusedLocationProviderClient` + Geofencing API | `event:location`, `event:geofence.enter|exit` |
| `vpn-filter` | `VpnService` | `event:webhit` and URL block enforcement |
| `foreground-service` | persistent notification | anti-stalkerware indicator |

Each plugin must:

1. Maintain a **visible disclosure** on the child device whenever it's active
   (status-bar notification, lock-screen banner, or both).
2. Refuse to run in "stealth mode" — no hidden launcher, no icon hiding.
3. Forward events through the existing socket envelopes in `apps/child/src/socket.ts`.
4. Honor the policy received via `command:refreshPolicy`.

Anything that captures the camera, microphone, or third-party message bodies is **out of scope
forever** per `docs/PRD.md` §5.
