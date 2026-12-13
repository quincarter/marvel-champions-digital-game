/**
 * What this game can do with LAN games (#956), without loading any of it (`platform/lan.ts`): the Title asks as it draws.
 */
import { detectPlatform, type Platform } from "./platform.js";

/**
 * Whether this is an Android app with the `LanDiscovery` plugin. The same build lets its page reach an `http:` server,
 * which an older one blocks (`capacitor.config.ts`, `network_security_config.xml`).
 */
export function hasLanPlugin(global: object = globalThis): boolean {
  const { Capacitor } = global as { Capacitor?: { PluginHeaders?: readonly { name?: string }[] } };
  const headers = Capacitor?.PluginHeaders;
  return Array.isArray(headers) && headers.some((header) => header?.name === "LanDiscovery");
}

/** Whether this game can look for LAN games: the desktop and Android apps. */
export const canFindLan = (platform: Platform = detectPlatform()): boolean =>
  platform === "tauri" || (platform === "capacitor" && hasLanPlugin());

/** Whether this game can host one: the desktop app. */
export const canHostLan = (platform: Platform = detectPlatform()): boolean => platform === "tauri";
