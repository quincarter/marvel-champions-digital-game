/**
 * A replay file (`.mcreplay`) opened from outside the game: double-clicked in Explorer, Finder or a Linux file manager,
 * or tapped in Android's or iOS's Files. Each shell registers the file type and hands the game what was opened:
 *  - desktop: `src-tauri/src/opened_file.rs` keeps the file's path and answers its bytes once;
 *  - Android: the `OpenedFile` plugin (`android/.../OpenedFilePlugin.java`) keeps the `content://` address and does the same;
 *  - iOS: `App.swift` copies the file into the app's own temporary folder and the App plugin reports the copy's `file://`
 *    address, which the webview can fetch.
 *
 * The file travels as a link does (`platform/app-links.ts`): its token goes on the address as `#openfile=<token>`, the
 * page starts again if the game was already running, and Boot opens it. The bytes stay with the shell until then, so
 * a reload in between loses nothing.
 */
import type { ReceiveLinkHistory, ReceiveLinkLocation } from "../save-data/receive-link.js";
import { detectPlatform } from "./platform.js";

/** The game's own scheme for an opened file among the shells' links. No shell registers it, so no outside link has it. */
const OPENED_FILE_SCHEME = "mc-opened-file:";

/** How an opened file's token stands on the address. */
export const OPENED_FILE_FRAGMENT = "#openfile=";

export const openedFileLinkOf = (token: string): string => `${OPENED_FILE_SCHEME}${encodeURIComponent(token)}`;

/** The `#openfile=` fragment of an opened file's link, or null for any other link. */
export function openedFileFragmentOf(link: string): string | null {
  const token = link.startsWith(OPENED_FILE_SCHEME) ? link.slice(OPENED_FILE_SCHEME.length) : "";
  return /^[^#\s]+$/.test(token) ? `${OPENED_FILE_FRAGMENT}${token}` : null;
}

/** The token in a `#openfile=` hash, or null. Any such hash is removed from the address, so a reload doesn't reopen it. */
export function takeOpenedFileLink(
  location: ReceiveLinkLocation = globalThis.location,
  history: ReceiveLinkHistory = globalThis.history,
): string | null {
  const match = /^#?openfile=(.+)$/.exec(location.hash);
  if (!match) return null;
  history.replaceState(history.state, "", `${location.pathname}${location.search}`);
  try {
    return decodeURIComponent(match[1]!);
  } catch {
    return null;
  }
}

/** What a shell answers about the file it was handed. */
export interface OpenedFiles {
  /** The file waiting to be read, or null. */
  readonly pending: () => Promise<string | null>;
  /** Hears of one opened while the game runs. */
  readonly listen: (onFile: (token: string) => void) => Promise<unknown>;
  /** The file's bytes, once. Rejects when it is gone, can't be read or is over `maxBytes`. */
  readonly take: (token: string, maxBytes: number) => Promise<Uint8Array>;
}

/** The desktop app's (`src-tauri/src/opened_file.rs`). */
export async function tauriOpenedFiles(): Promise<OpenedFiles> {
  const [{ invoke }, { listen }] = await Promise.all([import("@tauri-apps/api/core"), import("@tauri-apps/api/event")]);
  return {
    pending: () => invoke<string | null>("opened_file_pending"),
    listen: (onFile) => listen<string>("opened-file", (event) => onFile(event.payload)),
    take: async (token, maxBytes) => new Uint8Array(await invoke<ArrayBuffer>("opened_file_take", { token, maxBytes })),
  };
}

interface OpenedFilePlugin {
  pending(): Promise<{ token?: string }>;
  take(options: { token: string; maxBytes: number }): Promise<{ base64: string }>;
  addListener(event: "opened", listener: (file: { token: string }) => void): Promise<unknown>;
}

/** Whether this is an app build with the `OpenedFile` plugin (Android's), as the native bridge lists them. */
export function hasOpenedFilePlugin(global: object = globalThis): boolean {
  const headers = (global as { Capacitor?: { PluginHeaders?: readonly { name?: string }[] } }).Capacitor?.PluginHeaders;
  return headers?.some((header) => header.name === "OpenedFile") ?? false;
}

// Made once, and boxed: the proxy answers every property, `then` included.
let plugin: Promise<{ readonly openedFile: OpenedFilePlugin }> | null = null;

/** The Android app's (`OpenedFilePlugin.java`). */
export async function androidOpenedFiles(): Promise<OpenedFiles> {
  plugin ??= import("@capacitor/core").then(({ registerPlugin }) => ({
    openedFile: registerPlugin<OpenedFilePlugin>("OpenedFile"),
  }));
  const { openedFile } = await plugin;
  return {
    pending: async () => (await openedFile.pending()).token ?? null,
    listen: (onFile) => openedFile.addListener("opened", ({ token }) => onFile(token)),
    take: async (token, maxBytes) => {
      const { base64 } = await openedFile.take({ token, maxBytes });
      return Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
    },
  };
}

/** Whether a link the iOS app reports is a file it was handed. Its address is its token. */
export const isFileAddress = (link: string): boolean => link.startsWith("file://");

/** Reads the copy the iOS app made of the file (`App.swift`), through the address the webview serves the app's own files at. */
async function takeFileAddress(address: string, maxBytes: number): Promise<Uint8Array> {
  const { Capacitor } = await import("@capacitor/core");
  const response = await fetch(Capacitor.convertFileSrc(address));
  if (!response.ok) throw new Error(`The opened file could not be read (${response.status})`);
  const blob = await response.blob();
  if (blob.size > maxBytes) throw new Error("The opened file is too large");
  return new Uint8Array(await blob.arrayBuffer());
}

/** Reads the opened file `token` names. Rejects when it can't be read, and in a browser, which is never handed one. */
export async function takeOpenedFile(token: string, maxBytes: number): Promise<Uint8Array> {
  const platform = detectPlatform();
  if (platform === "tauri") return (await tauriOpenedFiles()).take(token, maxBytes);
  if (platform === "capacitor") {
    if (hasOpenedFilePlugin()) return (await androidOpenedFiles()).take(token, maxBytes);
    if (isFileAddress(token)) return takeFileAddress(token, maxBytes);
  }
  throw new Error("No opened file here");
}
