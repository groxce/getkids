import {
  AppMonitor,
  DeviceAdmin,
  GpsLocation,
  NotificationFeed,
  Supervision,
  WebFilter,
  isNative,
} from "./bridge";

export type PermissionId =
  | "accessibility"
  | "deviceAdmin"
  | "location"
  | "notifications"
  | "webFilter"
  | "supervisionService";

export interface PermissionStatus {
  id: PermissionId;
  label: string;
  rationale: string;
  granted: boolean;
  required: boolean;
}

const labels: Record<PermissionId, { label: string; rationale: string; required: boolean }> = {
  accessibility: {
    label: "Accessibility — App monitoring",
    rationale:
      "Lets GetKids see which app is in the foreground so a parent can apply screen-time limits and app blocks. Does NOT read passwords or message bodies.",
    required: true,
  },
  deviceAdmin: {
    label: "Device Admin — Remote lock",
    rationale:
      "Lets a parent remotely lock this device when needed. Required only for the lock feature.",
    required: false,
  },
  location: {
    label: "Location — GPS",
    rationale:
      "Sends current location to the parent dashboard so they can see where the device is and apply geofences.",
    required: true,
  },
  notifications: {
    label: "Notification Listener — metadata",
    rationale:
      "Forwards notification metadata (app, post time, category) to the parent. Body text is NOT forwarded.",
    required: false,
  },
  webFilter: {
    label: "VPN — Web filter",
    rationale:
      "Local DNS filter that blocks domains on the parent's blocklist. Web traffic is NOT inspected or sent anywhere.",
    required: false,
  },
  supervisionService: {
    label: "Supervision notification",
    rationale:
      "Persistent notification that always shows GetKids is supervising this device — required for transparency.",
    required: true,
  },
};

export async function fetchPermissionStatuses(): Promise<PermissionStatus[]> {
  if (!isNative) {
    return Object.entries(labels).map(([id, l]) => ({
      id: id as PermissionId,
      label: l.label,
      rationale: l.rationale,
      required: l.required,
      granted: id === "supervisionService", // pretend the FG service is "on" in the web simulator
    }));
  }
  const [a11y, admin, loc, notif, vpn, fg] = await Promise.all([
    AppMonitor.isEnabled().catch(() => ({ enabled: false })),
    DeviceAdmin.isAdminActive().catch(() => ({ active: false })),
    GpsLocation.hasPermission().catch(() => ({ fine: false, coarse: false })),
    NotificationFeed.isEnabled().catch(() => ({ enabled: false })),
    WebFilter.isPrepared().catch(() => ({ prepared: false })),
    Supervision.status().catch(() => ({ running: false })),
  ]);
  return [
    { id: "accessibility", ...labels.accessibility, granted: a11y.enabled },
    { id: "deviceAdmin", ...labels.deviceAdmin, granted: admin.active },
    { id: "location", ...labels.location, granted: loc.fine || loc.coarse },
    { id: "notifications", ...labels.notifications, granted: notif.enabled },
    { id: "webFilter", ...labels.webFilter, granted: vpn.prepared },
    { id: "supervisionService", ...labels.supervisionService, granted: fg.running },
  ];
}

export async function requestPermission(id: PermissionId): Promise<void> {
  if (!isNative) return;
  switch (id) {
    case "accessibility":
      await AppMonitor.openAccessibilitySettings();
      return;
    case "deviceAdmin":
      await DeviceAdmin.requestAdmin();
      return;
    case "location":
      // Capacitor permission UI for Geolocation is handled by an OS prompt
      // when GpsLocation.startStream() is called. We surface that here.
      try {
        await GpsLocation.startStream({ intervalMs: 30_000 });
      } catch {
        // permission denied — caller will see status not change
      }
      return;
    case "notifications":
      await NotificationFeed.openSettings();
      return;
    case "webFilter":
      await WebFilter.prepareVpn();
      return;
    case "supervisionService":
      await Supervision.start();
      return;
  }
}
