import { Capacitor, registerPlugin, type PluginListenerHandle } from "@capacitor/core";

/**
 * GetKids native bridge — TypeScript surface for the six Capacitor
 * plugins implemented in Kotlin under
 * `apps/child/android/app/src/main/java/com/getkids/child/plugins/`.
 *
 * On native (Android), each call goes through Capacitor and reaches
 * the matching `*BridgePlugin.kt`. On web, the calls fall back to
 * sensible no-ops so the existing browser simulator UI (`App.tsx`)
 * keeps working without an emulator.
 */

export interface ForegroundAppEvent {
  packageName: string;
  ts: number;
}

export interface BlockEvent {
  packageName: string;
  ts: number;
}

export interface InstalledApp {
  packageName: string;
  versionName: string;
  appName: string;
}

export interface AppMonitorPlugin {
  isEnabled(): Promise<{ enabled: boolean }>;
  openAccessibilitySettings(): Promise<void>;
  setBlockedApps(opts: { packages: string[] }): Promise<void>;
  setAllowedApps(opts: { packages: string[] }): Promise<void>;
  setBedtime(opts: { startMinuteOfDay: number; endMinuteOfDay: number }): Promise<void>;
  setDailyQuota(opts: { minutes: number }): Promise<void>;
  listInstalledApps(): Promise<{ apps: InstalledApp[] }>;
  addListener(
    event: "foreground",
    handler: (e: ForegroundAppEvent) => void,
  ): Promise<PluginListenerHandle>;
  addListener(
    event: "block",
    handler: (e: BlockEvent) => void,
  ): Promise<PluginListenerHandle>;
}

export interface DeviceAdminPlugin {
  isAdminActive(): Promise<{ active: boolean }>;
  requestAdmin(): Promise<void>;
  lockNow(): Promise<void>;
  unlock(): Promise<void>;
}

export interface GpsLocationEvent {
  lat: number;
  lng: number;
  accuracy: number;
  speed: number;
  ts: number;
}

export interface GpsLocationPlugin {
  hasPermission(): Promise<{ fine: boolean; coarse: boolean }>;
  startStream(opts?: { intervalMs?: number }): Promise<void>;
  stopStream(): Promise<void>;
  addListener(
    event: "location",
    handler: (e: GpsLocationEvent) => void,
  ): Promise<PluginListenerHandle>;
}

export interface NotificationFeedEvent {
  packageName: string;
  postTimeMs: number;
  category: string;
  titleHash: string;
  ts: number;
}

export interface NotificationFeedPlugin {
  isEnabled(): Promise<{ enabled: boolean }>;
  openSettings(): Promise<void>;
  addListener(
    event: "notification",
    handler: (e: NotificationFeedEvent) => void,
  ): Promise<PluginListenerHandle>;
}

export interface WebFilterEvent {
  host: string;
  ts: number;
}

export interface WebFilterPlugin {
  isPrepared(): Promise<{ prepared: boolean }>;
  prepareVpn(): Promise<{ prepared: boolean }>;
  start(): Promise<void>;
  stop(): Promise<void>;
  setUpstream(opts: { host: string }): Promise<void>;
  setBlockedDomains(opts: { domains: string[] }): Promise<void>;
  setAllowedDomains(opts: { domains: string[] }): Promise<void>;
  addListener(
    event: "web.block" | "web.allow",
    handler: (e: WebFilterEvent) => void,
  ): Promise<PluginListenerHandle>;
}

export interface SupervisionPlugin {
  start(): Promise<void>;
  stop(): Promise<void>;
  status(): Promise<{ running: boolean }>;
}

export const isNative = Capacitor.isNativePlatform();

const noopHandle: PluginListenerHandle = { remove: async () => undefined };

function stub<T>(label: string): T {
  // Returns a Proxy whose every method resolves to a sensible default.
  // Keeps the web simulator usable without rewriting the existing UI.
  return new Proxy(
    {},
    {
      get(_t, prop: string) {
        if (prop === "addListener") {
          return async () => noopHandle;
        }
        return async () => {
          if (prop === "isEnabled" || prop === "isAdminActive" || prop === "isPrepared") {
            return { enabled: false, active: false, prepared: false };
          }
          if (prop === "hasPermission") return { fine: false, coarse: false };
          if (prop === "listInstalledApps") return { apps: [] };
          if (prop === "status") return { running: false };
          // eslint-disable-next-line no-console
          console.debug(`[native:${label}] ${prop} (web stub)`);
          return undefined;
        };
      },
    },
  ) as T;
}

export const AppMonitor: AppMonitorPlugin = isNative
  ? registerPlugin<AppMonitorPlugin>("AppMonitor")
  : stub<AppMonitorPlugin>("AppMonitor");

export const DeviceAdmin: DeviceAdminPlugin = isNative
  ? registerPlugin<DeviceAdminPlugin>("DeviceAdmin")
  : stub<DeviceAdminPlugin>("DeviceAdmin");

export const GpsLocation: GpsLocationPlugin = isNative
  ? registerPlugin<GpsLocationPlugin>("GpsLocation")
  : stub<GpsLocationPlugin>("GpsLocation");

export const NotificationFeed: NotificationFeedPlugin = isNative
  ? registerPlugin<NotificationFeedPlugin>("NotificationFeed")
  : stub<NotificationFeedPlugin>("NotificationFeed");

export const WebFilter: WebFilterPlugin = isNative
  ? registerPlugin<WebFilterPlugin>("WebFilter")
  : stub<WebFilterPlugin>("WebFilter");

export const Supervision: SupervisionPlugin = isNative
  ? registerPlugin<SupervisionPlugin>("Supervision")
  : stub<SupervisionPlugin>("Supervision");
