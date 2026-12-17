/**
 * Media packs in native storage (issue #1486 spike): music and card pictures downloaded by the installed app after
 * first launch, instead of carried in its installer.
 *
 * The shell does the work: Rust on desktop (`src-tauri/src/media_packs.rs`), a Java plugin on Android
 * (`MediaPacksPlugin.java`). Each downloads up to three packs at once straight to disk, checks the checksum, unpacks
 * and records the pack, and reports progress. The page only asks, listens, and points the game's music and card art at
 * the installed files: `http://mcmedia.localhost/…` on Windows, `https://localhost/_capacitor_file_/…` on Android.
 *
 * The packs here are the existing media bundles on the content repo's GitHub releases (`assets/manifest.json`), so the
 * test needs no new hosting. The web build never calls any of this.
 */
import manifest from "../../../../assets/manifest.json";
import { detectPlatform } from "./platform.js";
import { setMediaArtBase } from "../art/art-source.js";
import { announceArtChange } from "../language-change.js";
import { parseMusicCatalog, setMusicCatalog } from "../audio/music-catalog.js";
import { appSession } from "../session.js";

export interface MediaPackRequest {
  readonly name: string;
  readonly url: string;
  readonly size: number;
  readonly sha256: string;
  readonly dir: string;
}

export interface InstalledMediaPack {
  readonly name: string;
  readonly sha256: string;
  readonly dir: string;
  readonly bytes: number;
  readonly files: readonly string[];
}

export interface MediaState {
  /** The media folder on disk. */
  readonly root: string;
  readonly installed: readonly InstalledMediaPack[];
  readonly running: boolean;
}

export interface MediaProgress {
  readonly name: string;
  readonly phase: "queued" | "download" | "verify" | "unpack" | "done" | "failed";
  readonly received: number;
  readonly total: number;
  readonly error?: string | null;
}

export interface NativeMediaBridge {
  state(): Promise<MediaState>;
  install(packs: readonly MediaPackRequest[]): Promise<void>;
  remove(name: string): Promise<void>;
  /** The URL the media root is served at, ending in `/`. */
  urlBase(state: MediaState): string;
  onProgress(listener: (progress: MediaProgress) => void): Promise<() => void>;
  onFinished(listener: () => void): Promise<() => void>;
}

function tauriBridge(): NativeMediaBridge {
  const core = () => import("@tauri-apps/api/core");
  const event = () => import("@tauri-apps/api/event");
  let base = "";
  void core().then((c) => (base = c.convertFileSrc("", "mcmedia")));
  return {
    state: async () => (await core()).invoke<MediaState>("media_packs_state"),
    install: async (packs) => (await core()).invoke("media_packs_install", { packs }),
    remove: async (name) => (await core()).invoke("media_packs_remove", { name }),
    urlBase: () => (base.endsWith("/") ? base : `${base}/`),
    onProgress: async (listener) =>
      (await event()).listen<MediaProgress>("media-packs-progress", (e) => listener(e.payload)),
    onFinished: async (listener) => (await event()).listen("media-packs-finished", () => listener()),
  };
}

interface CapacitorMediaPlugin {
  state(): Promise<MediaState>;
  install(options: { packs: readonly MediaPackRequest[] }): Promise<void>;
  remove(options: { name: string }): Promise<void>;
  addListener(event: string, listener: (data: unknown) => void): Promise<{ remove(): Promise<void> }>;
}

function capacitorBridge(): NativeMediaBridge {
  // Wrapped in an object: a Capacitor plugin proxy answers `then`, so awaiting it bare would call a native `then()`.
  let cached: { plugin: CapacitorMediaPlugin } | undefined;
  const holder = async () => {
    if (!cached) {
      const { registerPlugin } = await import("@capacitor/core");
      cached = { plugin: registerPlugin<CapacitorMediaPlugin>("MediaPacks") };
    }
    return cached;
  };
  return {
    state: async () => (await holder()).plugin.state(),
    install: async (packs) => (await holder()).plugin.install({ packs }),
    remove: async (name) => (await holder()).plugin.remove({ name }),
    urlBase: (state) => {
      const cap = (globalThis as { Capacitor?: { convertFileSrc(path: string): string } }).Capacitor;
      const url = cap?.convertFileSrc(`file://${state.root}`) ?? state.root;
      return url.endsWith("/") ? url : `${url}/`;
    },
    onProgress: async (listener) => {
      const handle = await (await holder()).plugin.addListener("progress", (data) => listener(data as MediaProgress));
      return () => void handle.remove();
    },
    onFinished: async (listener) => {
      const handle = await (await holder()).plugin.addListener("finished", () => listener());
      return () => void handle.remove();
    },
  };
}

export function nativeMediaBridge(): NativeMediaBridge | null {
  const platform = detectPlatform();
  if (platform === "tauri") return tauriBridge();
  if (platform === "capacitor") return capacitorBridge();
  return null;
}

interface ManifestBundle {
  readonly name: string;
  readonly group: string;
  readonly dir: string;
  readonly tag: string;
  readonly file: string;
  readonly size: number;
  readonly sha256: string;
}

/**
 * The media bundles of `groups`, as install requests. The spike's default is what the game plays and draws: English
 * card pictures and the music the catalog reads (not `music/soundtrack`, the players' download copy).
 */
export function mediaPacksFor(groups: readonly string[] = ["card-art", "music"]): MediaPackRequest[] {
  const { repo, bundles } = manifest as unknown as { repo: string; bundles: readonly ManifestBundle[] };
  return bundles
    .filter((b) => groups.includes(b.group) && b.dir !== "music/soundtrack")
    .map((b) => ({
      name: b.name,
      url: `https://github.com/${repo}/releases/download/${encodeURIComponent(b.tag)}/${encodeURIComponent(b.file)}`,
      size: b.size,
      sha256: b.sha256,
      dir: b.dir,
    }));
}

/** Points the music catalog and card art at the installed packs. */
export function applyMediaState(state: MediaState, base: string): void {
  const art = state.installed.some((p) => p.dir.startsWith("assets/card-art/"));
  setMediaArtBase(art ? `${base}assets/card-art/` : null);
  const files: Record<string, string> = {};
  for (const pack of state.installed) {
    if (!pack.dir.startsWith("music/")) continue;
    for (const file of pack.files) {
      const path = `${pack.dir}/${file}`;
      files[path] = `${base}${path.split("/").map(encodeURIComponent).join("/")}`;
    }
  }
  if (Object.keys(files).length > 0) {
    setMusicCatalog(parseMusicCatalog(files));
    appSession().music?.catalogChanged?.();
  }
  announceArtChange();
}

/** Frame times while something runs: the spike's stutter check. */
export function measureFrames(
  ms: number,
): Promise<{ frames: number; avg: number; p95: number; max: number; over50: number }> {
  return new Promise((resolve) => {
    const gaps: number[] = [];
    let last = performance.now();
    const start = last;
    const step = (now: number): void => {
      gaps.push(now - last);
      last = now;
      if (now - start < ms) requestAnimationFrame(step);
      else {
        const sorted = [...gaps].sort((a, b) => a - b);
        resolve({
          frames: gaps.length,
          avg: gaps.reduce((a, b) => a + b, 0) / gaps.length,
          p95: sorted[Math.floor(sorted.length * 0.95)] ?? 0,
          max: sorted[sorted.length - 1] ?? 0,
          over50: gaps.filter((g) => g > 50).length,
        });
      }
    };
    requestAnimationFrame(step);
  });
}

/**
 * Starts native media at launch: reads what is installed and points the game at it. Never waits on the network, and
 * never throws: with nothing installed the game runs as it does without media.
 */
export async function startNativeMedia(): Promise<void> {
  const bridge = nativeMediaBridge();
  if (!bridge) return;
  const log: MediaProgress[] = [];
  try {
    const state = await bridge.state();
    applyMediaState(state, bridge.urlBase(state));
    await bridge.onProgress((p) => {
      log.push(p);
      if (p.phase === "done") void bridge.state().then((s) => applyMediaState(s, bridge.urlBase(s)));
    });
  } catch (error) {
    console.warn("native media unavailable", error);
  }
  // The spike is driven from the debugger (scripts/media-spike.mjs).
  (globalThis as { __mediaSpike?: unknown }).__mediaSpike = {
    bridge,
    log,
    packs: mediaPacksFor,
    measureFrames,
    state: () => bridge.state(),
    base: async () => bridge.urlBase(await bridge.state()),
    installAll: (groups?: string[]) => bridge.install(mediaPacksFor(groups)),
  };
}
