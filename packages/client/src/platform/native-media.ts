/**
 * Media packs in native storage (#1486): music, card pictures and `art/` pictures the installed app downloads after first launch,
 * instead of carrying them in its installer.
 *
 * The shell does the work: Rust on desktop (`src-tauri/src/media_packs.rs`), a Java plugin on Android
 * (`MediaPacksPlugin.java`) and a Swift one on iOS (`ios/App/App/MediaPacksPlugin.swift`). Each downloads up to three
 * packs at once straight to disk, tries a failed one again, checks the checksum, unpacks and records the pack, and
 * reports progress. The page only asks, listens, and points the game's music, card art and art at the installed files:
 * `http://mcmedia.localhost/…` on Windows, `https://localhost/_capacitor_file_/…` on Android and
 * `capacitor://localhost/_capacitor_file_/…` on iOS. A file not downloaded yet keeps the bundle's copy, so this works
 * beside an installer that still carries its media.
 *
 * The packs are the media bundles of `assets/manifest.json` on the content repo's GitHub releases. A bundle's release
 * is named by its checksum, so an update that changes no media downloads nothing, and a changed bundle is the only
 * thing fetched again. Nothing here starts a download by itself: the first-launch screens ask the player first. The
 * web build never calls any of this.
 */
import { V2_SCAN_DIR } from "../art/v2-scans.js";
import manifest from "../../../../assets/manifest.json";
import { mediaBundled, musicBundled, partBundled } from "./media-bundled.js";
import { detectPlatform } from "./platform.js";
import { refreshArtLanguage, setNativeCardArt } from "../art/art-source.js";
import {
  BASE_CARD_LANGUAGE,
  isCardLanguage,
  setCardLanguagesDownloadable,
  setInstalledCardLanguages,
  type CardLanguage,
} from "../art/card-language.js";
import { setInstalledArt } from "../art/art-url.js";
import { PICTURE_EXTENSIONS } from "../art/pictures.js";
import { announceArtChange } from "../language-change.js";
import { MUSIC_EXTENSIONS, setInstalledMusic } from "../audio/music-catalog.js";
import { appSession } from "../session.js";

export interface MediaPackRequest {
  readonly name: string;
  readonly url: string;
  readonly size: number;
  readonly sha256: string;
  readonly dir: string;
  /** What the pack's unpacked files add up to (`assets/manifest.json` `contents`), for `check`; a bundle may have none. */
  readonly contents?: string;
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
  /** What runs is a check (Repair): it downloads nothing. */
  readonly checking?: boolean;
  /** Free space on the media folder's drive, in bytes; null when the system cannot say (never read as a full disk). */
  readonly freeBytes: number | null;
  /** On mobile data (Android), or an expensive connection such as mobile data or a hotspot (iOS); the desktop always says no. */
  readonly metered: boolean;
  /** Desktop: the folder holds a downloaded file, an unfinished download or what a failed removal left included. */
  readonly files?: boolean;
  /** Desktop: so does another folder, one the player used before, and it can be reached. */
  readonly elsewhere?: boolean;
  /** Desktop: a download carries on when the player closes the game (not one started from Steam). */
  readonly stays?: boolean;
  /**
   * The system may end the app during a download that the next launch then picks up (iOS), so the choice is recorded as
   * the download starts. Not `stays`: swiping the app away does stop the download there.
   */
  readonly resumes?: boolean;
  /**
   * The phones: the bytes each unfinished download already has on disk, by the pack's checksum (lower case). `freeBytes` no longer
   * counts that room, so a check whether a download fits takes it off what is needed.
   */
  readonly partials?: Readonly<Record<string, number>>;
  /**
   * iOS: the checksums of the packs still transferring that the player allowed on mobile data, also from before the system
   * ended the app: the launch that takes them over keeps that choice.
   */
  readonly mobileData?: readonly string[];
  /** Desktop: the player chose the folder (`folder`), and it is not the default one. */
  readonly chosen?: boolean;
  /**
   * Desktop: the chosen folder is not there (an unplugged drive). Nothing counts as installed then, and nothing may be
   * downloaded: not to the default folder either.
   */
  readonly missing?: boolean;
  /** What runs is a move of the files to another folder, or the cleanup after one: it downloads nothing. */
  readonly moving?: boolean;
}

/** A folder the player picked for the downloaded media, as the shell found it. Nothing has changed yet. */
export interface MediaFolderChoice {
  /** The game's own folder in the one picked. */
  readonly path: string;
  /** Why it can't be used, or null. `other`: another install of the game keeps its files there. */
  readonly problem: "same" | "inside" | "game" | "other" | "taken" | "readOnly" | "noRoom" | null;
  /** Something is downloaded that could be moved there. */
  readonly asks: boolean;
  /** The free space it takes, with what is downloaded moved there, in bytes. */
  readonly needed: number;
  /** There is that much: else the folder can be used, but nothing moved to it. */
  readonly fits: boolean;
}

/** Desktop: where the media is kept (`src-tauri/src/media_folder.rs`). The shell remembers the folder last picked. */
export interface MediaFolderBridge {
  /** The system's folder dialog; null when the player closed it. */
  pick(title: string): Promise<MediaFolderChoice | null>;
  /** The default folder, looked at in the same way. */
  toDefault(): Promise<MediaFolderChoice>;
  /**
   * Uses the folder last picked, with what is downloaded moved there first or not. Answers false when some of the old copy
   * could not be deleted yet. `cancel` stops a move, which then rejects with "cancelled".
   */
  use(move: boolean): Promise<boolean>;
  onProgress(listener: (progress: MediaMoveProgress) => void): Promise<() => void>;
}

/** The bytes moved of the total. `cleaning`: the new folder is in use, and only the old copy is still to be deleted. */
export interface MediaMoveProgress {
  readonly done: number;
  readonly total: number;
  readonly cleaning?: boolean;
}

export interface MediaProgress {
  readonly name: string;
  /** `retry`: the try failed and another follows after a pause; `failed` is final (`error` says why). */
  readonly phase: "queued" | "download" | "retry" | "verify" | "unpack" | "done" | "failed";
  readonly received: number;
  readonly total: number;
  /** On `failed`, `"cancelled"` after `cancel()`, `"metered"` when a Wi-Fi-only install met mobile data (iOS: or no network). */
  readonly error?: string | null;
}

export interface InstallOptions {
  /**
   * Stop when the connection turns metered (Android and iOS). iOS keeps the transfers then and goes on with them once there
   * is Wi-Fi, game or no game: the next install takes them over, and `cancel` ends them.
   */
  readonly wifiOnly?: boolean;
  /** iOS: checksums of packs to be installed after these ones, whose transfers go on meanwhile. */
  readonly keep?: readonly string[];
  /** Read the packs from the file `pick` chose, not the network. */
  readonly fromFile?: boolean;
}

export interface NativeMediaBridge {
  state(): Promise<MediaState>;
  /** Starts installing every pack not installed at its checksum, and answers at once. Rejects while one runs. */
  install(packs: readonly MediaPackRequest[], options?: InstallOptions): Promise<void>;
  /** Stops every download; what arrived is kept for the next install. */
  cancel(): Promise<void>;
  remove(name: string): Promise<void>;
  /**
   * Deletes everything downloaded, unfinished downloads too, in every folder the game used. Answers the folders that may
   * still have some (a drive that is away). Desktop only: a phone deletes it with the app.
   */
  clear?(): Promise<readonly string[]>;
  /** Desktop only: a phone keeps its media in the app. */
  readonly folder?: MediaFolderBridge;
  /**
   * Reads the files of the installed packs among `packs` and answers the names of those with one missing or changed. The
   * shell marks them due (their record's `sha256` is empty), so the next install downloads them. Rejects while one runs.
   */
  check(packs: readonly MediaPackRequest[]): Promise<readonly string[]>;
  /**
   * The system's Open dialog for an all-media file (#1621, `scripts/assets-all-media.mjs`): the checksums of the packs in
   * the chosen file, none when it is another kind of file, or null when the player closed the dialog. The shell keeps the
   * choice for `install({ fromFile: true })`.
   */
  pick(title: string, filterName: string): Promise<readonly string[] | null>;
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
    install: async (packs, options) =>
      (await core()).invoke("media_packs_install", { packs, fromFile: options?.fromFile ?? false }),
    cancel: async () => (await core()).invoke("media_packs_cancel"),
    remove: async (name) => (await core()).invoke("media_packs_remove", { name }),
    clear: async () => (await core()).invoke<string[]>("media_packs_clear"),
    folder: {
      pick: async (title) => (await core()).invoke<MediaFolderChoice | null>("media_folder_pick", { title }),
      toDefault: async () => (await core()).invoke<MediaFolderChoice>("media_folder_default"),
      use: async (move) => (await core()).invoke<boolean>("media_folder_use", { moveFiles: move }),
      onProgress: async (listener) =>
        (await event()).listen<MediaMoveProgress>("media-folder-progress", (e) => listener(e.payload)),
    },
    check: async (packs) => (await core()).invoke<string[]>("media_packs_check", { packs }),
    pick: async (title, filterName) =>
      (await core()).invoke<string[] | null>("media_packs_pick", { title, filterName }),
    urlBase: () => (base.endsWith("/") ? base : `${base}/`),
    onProgress: async (listener) =>
      (await event()).listen<MediaProgress>("media-packs-progress", (e) => listener(e.payload)),
    onFinished: async (listener) => (await event()).listen("media-packs-finished", () => listener()),
  };
}

interface CapacitorMediaPlugin {
  state(): Promise<MediaState>;
  install(options: {
    packs: readonly MediaPackRequest[];
    wifiOnly: boolean;
    fromFile: boolean;
    keep: readonly string[];
  }): Promise<void>;
  pick(): Promise<{ packs: readonly string[] | null }>;
  cancel(): Promise<void>;
  remove(options: { name: string }): Promise<void>;
  check(options: { packs: readonly MediaPackRequest[] }): Promise<{ damaged: readonly string[] }>;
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
    install: async (packs, options) =>
      (await holder()).plugin.install({
        packs,
        wifiOnly: options?.wifiOnly ?? false,
        keep: options?.keep ?? [],
        fromFile: options?.fromFile ?? false,
      }),
    cancel: async () => (await holder()).plugin.cancel(),
    remove: async (name) => (await holder()).plugin.remove({ name }),
    check: async (packs) => (await (await holder()).plugin.check({ packs })).damaged,
    // The phones' pickers have no title or filter of their own.
    pick: async () => (await (await holder()).plugin.pick()).packs,
    urlBase: (state) => {
      const cap = (globalThis as { Capacitor?: { convertFileSrc(path: string): string } }).Capacitor;
      return capacitorMediaBase(state.root, (path) => cap?.convertFileSrc(path) ?? path);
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

/**
 * The URL a Capacitor shell serves the media folder `root` at, ending in `/`. Each folder name is escaped: the iOS
 * folder sits under `Library/Application Support`, and a bare space would reach the shell only as the browser chose
 * to escape it. Both shells decode the path before they open the file.
 */
export function capacitorMediaBase(root: string, convertFileSrc: (path: string) => string): string {
  const url = convertFileSrc(`file://${root.split("/").map(encodeURIComponent).join("/")}`);
  return url.endsWith("/") ? url : `${url}/`;
}

let bridge: NativeMediaBridge | null | undefined;

/** The shell's media downloader, or null on the web. */
export function nativeMediaBridge(): NativeMediaBridge | null {
  if (bridge === undefined) {
    const platform = detectPlatform();
    // Android and iOS both carry the MediaPacks plugin, under the same name and contract.
    bridge = platform === "tauri" ? tauriBridge() : platform === "capacitor" ? capacitorBridge() : null;
  }
  return bridge;
}

export interface ManifestBundle {
  readonly name: string;
  readonly group: string;
  readonly dir: string;
  readonly tag: string;
  readonly file: string;
  readonly size: number;
  readonly sha256: string;
  readonly contents?: string;
}

export interface MediaManifest {
  readonly repo: string;
  readonly bundles: readonly ManifestBundle[];
}

/** Bundle folders the app never downloads. */
const NEVER_DOWNLOADED: ReadonlySet<string> = new Set(["music/soundtrack", "art/title"]);

/** The group of `lang`'s card pictures: `card-art` for English, `card-art-es` for Spanish. */
export function cardArtGroup(lang: CardLanguage): string {
  return lang === BASE_CARD_LANGUAGE ? "card-art" : `card-art-${lang}`;
}

/**
 * The bundles of `groups`, as install requests. `music/soundtrack` (the players' download copy of the music, not a
 * folder the game plays from) is never one, nor is `art/title` (the title pictures are drawn before anything can be
 * downloaded, so they are always built in). The game reads `card-art`, `card-art-<lang>`, `art` and `music` from
 * downloads.
 */
export function mediaPacksFor(
  groups: readonly string[],
  source: MediaManifest = manifest as unknown as MediaManifest,
): MediaPackRequest[] {
  return (
    source.bundles
      // A bundle with no checksum yet is declared but not uploaded (a new derived bundle before its first pack).
      .filter((b) => groups.includes(b.group) && !NEVER_DOWNLOADED.has(b.dir) && typeof b.sha256 === "string")
      .map((b) => ({
        name: b.name,
        url: `https://github.com/${source.repo}/releases/download/${encodeURIComponent(b.tag)}/${encodeURIComponent(b.file)}`,
        size: b.size,
        sha256: b.sha256,
        dir: b.dir,
        ...(b.contents === undefined ? {} : { contents: b.contents }),
      }))
  );
}

/** The installed packs, as the game reads them: card pictures by language, `art/` pictures by path under `art/`, and music. */
export interface InstalledMedia {
  readonly cardArt: ReadonlyMap<CardLanguage, ReadonlySet<string>>;
  readonly music: Readonly<Record<string, string>>;
  readonly art: Readonly<Record<string, string>>;
  /** The files replaced this session (`packRevisions`), by path under the media folder. */
  readonly revisions: ReadonlyMap<string, number>;
}

const CARD_ART_DIR = "assets/card-art/";
const ART_DIR = "art/";
const PICTURE_FILE = new RegExp(`\\.(?:${PICTURE_EXTENSIONS.join("|")})$`, "i");
const LOCALE_DIR = /^assets\/card-art-locales\/([a-z]{2})\//;
/** The track types the bundled catalog takes: a pack's other files (a cover, a wav) never become tracks. */
const MUSIC_FILE = new RegExp(`\\.(?:${MUSIC_EXTENSIONS.join("|")})$`, "i");

/** Each pack's checksum as last applied, and how often its files were replaced since the app started. */
const seenPacks = new Map<string, { sha256: string; revision: number }>();

/**
 * Notes which packs' files were replaced since the last call (an update, a repair, a removal and a new download), and
 * answers how often for each replaced one. The game keeps pictures by URL and key for the session, a missing one too,
 * so a replaced file needs a new URL (`?r=<revision>`) to be read again.
 */
export function packRevisions(
  installed: readonly Pick<InstalledMediaPack, "name" | "sha256">[],
  seen: Map<string, { sha256: string; revision: number }> = seenPacks,
): Map<string, number> {
  const present = new Map(installed.map((p) => [p.name, p.sha256.toLowerCase()]));
  for (const [name, pack] of seen) if (!present.has(name)) pack.sha256 = "";
  const out = new Map<string, number>();
  for (const [name, sha256] of present) {
    const last = seen.get(name);
    // A damaged pack (no checksum) keeps its old files in use until its download replaces them.
    const revision = (last?.revision ?? 0) + (last && sha256 !== "" && last.sha256 !== sha256 ? 1 : 0);
    seen.set(name, { sha256, revision });
    if (revision > 0) out.set(name, revision);
  }
  return out;
}

/** Sorts the installed packs' files into what `applyMediaState` hands the game. */
export function installedMedia(
  state: Pick<MediaState, "installed">,
  base: string,
  replaced: ReadonlyMap<string, number> = new Map(),
): InstalledMedia {
  const revisions = new Map<string, number>();
  const cardArt = new Map<CardLanguage, Set<string>>();
  const music: Record<string, string> = {};
  const art: Record<string, string> = {};
  const urlOf = (path: string): string => {
    const revision = revisions.get(path);
    return `${base}${path.split("/").map(encodeURIComponent).join("/")}${revision === undefined ? "" : `?r=${revision}`}`;
  };
  const add = (lang: CardLanguage, path: string): void => {
    let set = cardArt.get(lang);
    if (!set) cardArt.set(lang, (set = new Set()));
    set.add(path);
  };
  for (const pack of state.installed) {
    const dir = `${pack.dir.replace(/\/+$/, "")}/`;
    const locale = LOCALE_DIR.exec(dir);
    const revision = replaced.get(pack.name);
    for (const file of pack.files) {
      const path = `${dir}${file}`;
      if (revision !== undefined) revisions.set(path, revision);
      if (path.startsWith(CARD_ART_DIR)) add(BASE_CARD_LANGUAGE, path.slice(CARD_ART_DIR.length));
      else if (locale && isCardLanguage(locale[1]!)) add(locale[1] as CardLanguage, path.slice(locale[0].length));
      else if (path.startsWith("music/") && MUSIC_FILE.test(path)) music[path] = urlOf(path);
      else if (path.startsWith(ART_DIR) && PICTURE_FILE.test(path)) art[path.slice(ART_DIR.length)] = urlOf(path);
    }
  }
  return { cardArt, music, art, revisions };
}

/** How many downloaded tracks the last `applyMediaState` handed the music, to notice when they are all removed. */
let appliedMusicCount = 0;
/** The downloaded card languages the last `applyMediaState` saw, to notice when they change. */
let appliedLanguages = "";

/**
 * Points the card art, the card languages, the art and the music at the installed packs, and redraws what changed. A part
 * the build carries stays the build's own: a pull request's full preview holds media newer than what an earlier install
 * downloaded.
 */
export function applyMediaState(state: MediaState, base: string): void {
  const media = installedMedia(state, base, packRevisions(state.installed));
  const { cardArt, art, revisions } = media;
  const music = musicBundled() ? {} : media.music;
  const cardFiles = new Map([...cardArt].filter(([lang]) => !partBundled("cards", lang)));
  setInstalledArt(art);
  // With nothing downloaded yet the game still hears so (no files), and not that every picture is served as on the web.
  setNativeCardArt(cardFiles.size > 0 || !mediaBundled() ? { base, files: cardFiles, revisions } : null);
  // A language's version 2 pictures alone are not its cards.
  const cardLanguages = [...cardArt]
    .filter(([, files]) => [...files].some((file) => !file.startsWith(`${V2_SCAN_DIR}/`)))
    .map(([lang]) => lang);
  setInstalledCardLanguages(cardLanguages);
  refreshArtLanguage();
  // The default card language is worked out from the languages on offer: one that arrives (or goes) can change it.
  const languages = cardLanguages.sort().join(",");
  if (languages !== appliedLanguages) appSession().cardLanguagesChanged();
  appliedLanguages = languages;
  setInstalledMusic(music);
  // Removals too: the shuffle's round still to come may name a track that is gone.
  const musicCount = Object.keys(music).length;
  if (musicCount > 0 || appliedMusicCount > 0) appSession().music?.catalogChanged?.();
  appliedMusicCount = musicCount;
  announceArtChange();
}

/**
 * Reads what is installed again and points the game at it: after `remove`, which reports no progress. Installs apply
 * by themselves.
 */
export async function refreshNativeMedia(): Promise<void> {
  const media = nativeMediaBridge();
  if (!media) return;
  const state = await media.state();
  applyMediaState(state, media.urlBase(state));
}

/**
 * Lets the language menu and Settings offer a card language the app can download. An installer that ships its media
 * has no downloads to offer, so they turn on only once the installers ship without it.
 */
export function enableLanguageDownloads(): void {
  if (!mediaBundled()) setCardLanguagesDownloadable(true);
}

/** How long a burst of finished packs waits before the game takes them in: one redraw, not one per pack. */
const APPLY_DELAY_MS = 1500;

/**
 * Starts native media at launch: reads what is installed and points the game at it, then follows installs as they
 * finish. Never waits on the network, never starts a download, and never throws: with nothing installed the game runs
 * on what its bundle carries.
 */
export async function startNativeMedia(): Promise<void> {
  const media = nativeMediaBridge();
  if (!media) return;
  enableLanguageDownloads();
  const apply = refreshNativeMedia;
  try {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const soon = (): void => {
      clearTimeout(timer);
      timer = setTimeout(
        () => void apply().catch((error: unknown) => console.warn("native media", error)),
        APPLY_DELAY_MS,
      );
    };
    await media.onProgress((p) => {
      if (p.phase === "done") soon();
    });
    await media.onFinished(soon);
    // Read after the listeners are up, so a pack that finishes in between (a reload mid-install) is still applied.
    await apply();
  } catch (error) {
    console.warn("native media unavailable", error);
  }
  if (import.meta.env.DEV) {
    // Driven from the debugger on a test device until the first-launch screens land.
    (globalThis as { __media?: unknown }).__media = {
      bridge: media,
      packs: mediaPacksFor,
      state: () => media.state(),
      install: (groups: readonly string[] = ["card-art", "music"], options?: InstallOptions) =>
        media.install(mediaPacksFor(groups), options),
    };
  }
}
