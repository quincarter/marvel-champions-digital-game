/**
 * Android 17's local network permission, for a room server on the player's own network (docs/self-hosted-room-server.md).
 *
 * The Android app can't reach a device on the same network there until the player allows it, and a connection made
 * without it only times out. The app's `LocalNetwork` plugin (`android/.../LocalNetworkPlugin.java`) looks the server's
 * address up and asks the player when it is a local one; on an older Android, and for a server on the internet, it
 * answers yes without asking. The web, the other shells and an older APK have no plugin, so nothing is asked there.
 */
import { detectPlatform, type Platform } from "./platform.js";

interface LocalNetworkPlugin {
  allow(options: { host: string; prompt: boolean }): Promise<{ allowed: boolean }>;
}

export interface LocalNetworkDeps {
  readonly platform: Platform;
  /** The page's `globalThis`, where Capacitor lists the plugins this app build has. */
  readonly global: object;
  readonly load: () => Promise<{ readonly plugin: LocalNetworkPlugin }>;
}

let loaded: { readonly plugin: LocalNetworkPlugin } | null = null;

const defaultDeps = (): LocalNetworkDeps => ({
  platform: detectPlatform(),
  global: globalThis,
  // Made once, and boxed, as `openExternal` does: the plugin proxy answers every property, `then` included.
  load: async () => {
    const { registerPlugin } = await import("@capacitor/core");
    return (loaded ??= { plugin: registerPlugin<LocalNetworkPlugin>("LocalNetwork") });
  },
});

function hasPlugin(global: object): boolean {
  const headers = (global as { Capacitor?: { PluginHeaders?: readonly { name?: string }[] } }).Capacitor?.PluginHeaders;
  return Array.isArray(headers) && headers.some((header) => header?.name === "LocalNetwork");
}

/**
 * False only when the player has refused the app their own network and `url` leads to an address on one. The server may
 * still answer, through a VPN. Without `prompt` the player is not asked: an unanswered question is then a refusal.
 */
export async function allowLocalNetwork(
  url: string,
  prompt = true,
  deps: LocalNetworkDeps = defaultDeps(),
): Promise<boolean> {
  if (deps.platform !== "capacitor" || !hasPlugin(deps.global)) return true;
  try {
    // An IPv6 address is in brackets in a URL, and without them everywhere else.
    const host = new URL(url).hostname.replace(/^\[|\]$/g, "");
    const { plugin } = await deps.load();
    return (await plugin.allow({ host, prompt })).allowed;
  } catch {
    // Not a refusal: the connection itself says what is wrong.
    return true;
  }
}
