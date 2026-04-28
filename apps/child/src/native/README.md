# Native Android integration (M3 + M4 + M6)

This folder is the **TypeScript bridge** to the six Capacitor plugins implemented
in Kotlin under `apps/child/android/app/src/main/java/com/getkids/child/`.

| Plugin (TS)         | JS API surface                                                       | Android source                                            | Maps to                                                                    |
| ------------------- | -------------------------------------------------------------------- | --------------------------------------------------------- | -------------------------------------------------------------------------- |
| `AppMonitor`        | `isEnabled / openAccessibilitySettings / set{Blocked,Allowed}Apps`   | `services/AppMonitorAccessibilityService.kt`              | `event:foreground`, `event:block`                                          |
| `DeviceAdmin`       | `requestAdmin / lockNow / unlock / isAdminActive`                    | `admin/GetKidsDeviceAdminReceiver.kt`                     | `command:lock`, `command:unlock`                                           |
| `GpsLocation`       | `startStream / stopStream / hasPermission`                           | `plugins/LocationBridgePlugin.kt` (FusedLocation)         | `event:location`                                                           |
| `NotificationFeed`  | `isEnabled / openSettings`                                           | `services/NotifListenerService.kt`                        | `event:notif` (metadata only, body redacted to a SHA-256 prefix)           |
| `WebFilter`         | `prepareVpn / start / stop / setBlockedDomains / setAllowedDomains`  | `services/DnsFilterVpnService.kt`                         | `event:webhit` (DNS-only, never inspects HTTPS payloads)                   |
| `Supervision`       | `start / stop / status`                                              | `services/MonitorForegroundService.kt`                    | persistent foreground notification (anti-stalkerware indicator)            |

Every plugin honors the PRD §5 boundaries:

1. **Visible disclosure always**: child sees a persistent foreground
   notification + the green "Supervised" banner in the React UI.
2. **No stealth mode**: app icon stays in the launcher, the package name is
   `com.getkids.child`, and a11y/notif-listener service descriptions name the
   feature in plain language ("App monitoring", "Notification metadata").
3. **No content interception**: the AccessibilityService inspects only the
   `packageName` of `TYPE_WINDOW_STATE_CHANGED` events. The
   NotificationListenerService forwards `packageName + category + post time +
   sha256(title)[0..6]`. The VpnService inspects DNS QNAMEs only and never
   reads HTTP/HTTPS bodies.
4. **No camera, no mic, no keylogger, no call recording**: not present in any
   plugin and rejected by review.

## Building

The Capacitor scaffold lives at `apps/child/android/`. To produce a debug APK:

```sh
cd apps/child
pnpm build               # Vite build → dist/
pnpm exec cap sync android
cd android
./gradlew assembleDebug  # → app/build/outputs/apk/debug/app-debug.apk
```

You need:

- JDK 17
- Android Studio Hedgehog (or `cmdline-tools` ≥ 11.0) with the SDK platforms
  21 & 34 installed
- The first build pulls Gradle ~8.4 + Kotlin 1.9.22 + Play Services 21.x

## Permission flow

On first launch the React UI shows a `PermissionsPanel` that lists each
permission, its plain-language rationale, and a Grant button. Each Grant
button opens the relevant OS settings page:

| Permission           | OS surface                                                   |
| -------------------- | ------------------------------------------------------------ |
| Accessibility        | Settings → Accessibility → Installed apps → GetKids          |
| Device Admin         | "Activate device admin?" system dialog                       |
| Location             | Foreground location runtime permission dialog                |
| Notification listen  | Settings → Notifications → Special app access → Notification access |
| VPN                  | "Set up a VPN connection?" system dialog                     |
| Supervision FGS      | Posted automatically when the app starts                     |

## Web fallback

When the JS layer detects `Capacitor.isNativePlatform() === false` (i.e. the
parent runs the child app in a browser tab for testing), every plugin call
becomes a no-op resolved promise. The existing simulator UI in `App.tsx`
keeps generating events the same way it did in PR #1 so the parent dashboard
demo stays usable without an Android device.
