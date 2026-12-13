/**
 * Android 17's local network permission, for a room server on the player's own network (docs/self-hosted-room-server.md).
 *
 * The Android app can't reach a device on the same network there until the player allows it, and a connection made
 * without it only times out. The app's `LocalNetwork` plugin (`android/.../LocalNetworkPlugin.java`) looks the server's
 * address up and asks the player when it is a local one; on an older Android, and for a server on the internet, it
 * answers yes without asking. The other shells and an older APK have no plugin, so nothing is asked there.
 *
 * On the web, Chrome and Edge ask by themselves (`browserAllows`).
 */
import { onOwnNetwork } from "../live/own-network.js";
import { detectPlatform, type Platform } from "./platform.js";

interface LocalNetworkPlugin {
  allow(options: { host: string; prompt: boolean }): Promise<{ allowed: boolean }>;
}

export interface LocalNetworkDeps {
  readonly platform: Platform;
  /** The page's `globalThis`, where Capacitor lists the plugins this app build has. */
  readonly global: object;
  readonly load: () => Promise<{ readonly plugin: LocalNetworkPlugin }>;
  readonly browser: (url: string, prompt: boolean) => Promise<boolean>;
}

/** How long a browser's question may stay unanswered. */
const BROWSER_QUESTION_MS = 60_000;

/**
 * A browser page (https) and a server on the player's own network (http): Chrome and Edge ask the player ("look for and
 * connect to any device on your local network") and then let the page through, for an address that says it is a local one.
 * Firefox and Safari block it as insecure content and never ask, so the permission stays unanswered: no, as a refusal is.
 */
async function browserAllows(url: string, prompt: boolean): Promise<boolean> {
  // An old browser has no such question, and none of them lets the page through.
  if (!navigator.permissions) return false;
  const granted = () =>
    navigator.permissions.query({ name: "local-network" as PermissionName }).then(
      ({ state }) => state === "granted",
      () => false,
    );
  if ((await granted()) || !prompt) return granted();
  // Any request brings the question up, and waits for the answer.
  await fetch(`${url}/health`, { mode: "no-cors", signal: AbortSignal.timeout(BROWSER_QUESTION_MS) }).catch(() => {});
  return granted();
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
  browser: browserAllows,
});

/** Whether this is an https page and `url` a plain http address that a browser lets it reach once the player allows it. */
export function needsBrowserLeave(url: string, page = globalThis.location?.protocol): boolean {
  if (page !== "https:" || !url.startsWith("http:") || !onOwnNetwork(url)) return false;
  // Only an address that says by itself that it is local: a name like `nas.lan` is blocked unasked.
  const { hostname } = new URL(url);
  // This computer itself is no insecure content, and needs no leave of this kind.
  if (hostname.startsWith("127.") || hostname === "[::1]") return false;
  return /^[\d.]+$|^\[|\.local$/.test(hostname);
}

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
  if (deps.platform === "web" && needsBrowserLeave(url)) return deps.browser(url, prompt);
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
