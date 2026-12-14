/**
 * Opening a live game from its watch link (issue #876): the room joined and its game opened into a `ReplayHost` that
 * follows it, or the line that says why it could not be. Boot shows the same loading screen as for a shared replay
 * while this runs (`ui/replay-link-loading.ts`), so a link never lands on the title menu first.
 */
import type { MessageKey } from "../i18n/translate.js";
import { loadedPacks } from "../packs/pack-registry.js";
import { startupPacksLoaded, startupPacksPending } from "../packs/startup-packs.js";
import { ReplayOpenError } from "../replay/replay-core.js";
import { readRoomPasswordHealth } from "./room-health.js";
import { parseWatchTarget, type WatchLink } from "./watch-link.js";
import { replayErrorKey } from "../replay/replay-files.js";
import { ReplayHost, WorkerReplayBackend } from "../replay/replay-host.js";
import type { SharedReplayResult } from "../replay/shared-replay.js";
import { FIRST_TABLE } from "@mc/sync-worker/room-protocol";
import { detectPlatform } from "../platform/platform.js";
import { lanServerAt, roomServerAnswers, roomServerLeave, roomServerSetting } from "../platform/room-server.js";
import { syncServiceUrl } from "../save-data/transfer-config.js";
import { appSession } from "../session.js";

export interface WatchOpenDeps {
  /** The address of the server the room is on, null when this build has none. */
  readonly syncUrl: string | null;
  /** `table`: the table the link names (#1021); the first table when absent. */
  readonly open: (roomId: string, syncUrl: string, table?: string, roomPassword?: string) => Promise<ReplayHost>;
  /** Asks for the player's own network where the server may be on it; false: refused. Null or absent: nothing to ask. */
  readonly leave?: (syncUrl: string) => Promise<boolean> | null;
  /** Whether the server answers at all: asked after a refusal, before the missing leave is blamed. */
  readonly answers?: (syncUrl: string) => Promise<boolean>;
  readonly packsPending: () => boolean;
  readonly packsLoaded: () => Promise<void>;
}

/** What opening a link needs besides: the two servers it can be on without asking. */
export interface WatchLinkDeps extends Omit<WatchOpenDeps, "syncUrl"> {
  readonly official: () => string | null;
  /** The self-hosted server this device's rooms use, "" for the official one. */
  readonly inUse: () => string;
  /** Whether a LAN game's server (#956) is at this address: it is there for that game alone, with nothing to ask. */
  readonly isLan: (server: string) => Promise<boolean>;
}

/** The screen a link is opened on. */
export interface WatchLinkScreen {
  /** The player goes on here, rather than in the app the screen offers: nothing is asked of them, or of a server, before. */
  readonly staying: () => Promise<unknown>;
  /**
   * Asks about the server a link names: whether to use it, and its password when it wants one. False when the player
   * backs out; true once the server can be used.
   */
  readonly ask: (server: string) => Promise<boolean>;
  /**
   * Asks for the room's own password (#1454) when the link's room is locked: `wrong` says the last one was refused. Null
   * when the player backs out. Absent: nothing can ask, and a locked room fails with its message. The answer is used for
   * this opening only and never kept.
   */
  readonly askRoomPassword?: (server: string, wrong: boolean, room?: string) => Promise<string | null>;
  /** The screen is waiting for the installed packs. */
  readonly onLoadingMods: () => void;
}

/**
 * Whether a watch hello may carry the `room-password` cap (#1454): only when the server said in its `/health` that it
 * knows room passwords, as a server built before them would refuse a nameless watcher that sends it. The official server
 * and a LAN game say nothing, and take the plain hello.
 */
export async function serverKnowsRoomPasswords(
  syncUrl: string,
  official: string | null,
  fetchFn: typeof fetch = (...args) => globalThis.fetch(...args),
  now: () => number = Date.now,
): Promise<boolean> {
  if (syncUrl === official) return false;
  const kept = knownServers.get(syncUrl);
  if (kept && now() - kept.at < KNOWN_SERVER_MS) return kept.knows;
  const health = await readRoomPasswordHealth(fetchFn, syncUrl);
  // No answer says nothing about the server: the cap goes, so a locked room asks for its password rather than say it is
  // full. Only a server that answered without the field (built before room passwords, or a LAN game) is spared it.
  if (!health.answered) return true;
  knownServers.set(syncUrl, { knows: health.knows, at: now() });
  return health.knows;
}

/** What a server's health said, for one opening and its password retries rather than a read each time. */
const knownServers = new Map<string, { knows: boolean; at: number }>();
const KNOWN_SERVER_MS = 60_000;

/** Forgets what servers said (tests). */
export const forgetKnownServers = (): void => knownServers.clear();

const linkDeps: WatchLinkDeps = {
  official: syncServiceUrl,
  inUse: roomServerSetting,
  isLan: async (server) => (await lanServerAt(server)) === "lan",
  open: async (roomId, syncUrl, table, roomPassword) => {
    const host = new ReplayHost(new WorkerReplayBackend());
    try {
      // The viewer's online name, so a room game's lobby lists them by it (#1021); none set, the room gives a stand-in.
      const name = appSession().settings.onlineName.trim();
      const passwords = await serverKnowsRoomPasswords(syncUrl, syncServiceUrl());
      await host.watch(roomId, syncUrl, loadedPacks(), undefined, false, undefined, {
        ...(name ? { name } : {}),
        ...(passwords ? { roomPasswords: true as const } : {}),
        ...(table ? { table } : {}),
        ...(roomPassword ? { roomPassword } : {}),
      });
      return host;
    } catch (cause) {
      host.dispose();
      throw cause;
    }
  },
  leave: roomServerLeave,
  answers: roomServerAnswers,
  packsPending: startupPacksPending,
  packsLoaded: startupPacksLoaded,
};

/** What to tell the player when a live game could not be opened. */
export function watchFailureKey(cause: unknown): MessageKey {
  if (cause instanceof ReplayOpenError && (cause.code === "missing" || cause.code === "unreachable"))
    return "watch.link.gone";
  if (cause instanceof ReplayOpenError && cause.code === "full") return "watch.link.full";
  if (cause instanceof ReplayOpenError && cause.code === "password") return "watch.link.password";
  if (cause instanceof ReplayOpenError && cause.code === "room-password") return "watch.link.roomPassword";
  if (cause instanceof ReplayOpenError && cause.code === "blocked") return "room.problem.blocked";
  return replayErrorKey(cause);
}

/**
 * Opens the game a watch link names, on the server it names (#1456), or null when the player backed out of that server.
 * A self-hosted server other than the one in use is asked about first, and one that wants its password asks for it; then
 * the game opens without the link being opened again. Never throws.
 */
export async function loadWatchLink(
  link: WatchLink | "invalid",
  { staying, ask, onLoadingMods, askRoomPassword }: WatchLinkScreen,
  deps: WatchLinkDeps = linkDeps,
): Promise<SharedReplayResult | null> {
  if (link === "invalid") return { ok: false, message: "replay.link.invalid" };
  const official = deps.official();
  const server = link.server ?? official;
  try {
    if (server && server !== official && server !== deps.inUse()) {
      await staying();
      if (!(await deps.isLan(server)) && !(await ask(server))) return null;
    }
    let roomPassword: string | undefined;
    for (;;) {
      const result = await loadLiveWatch(link.target, { ...deps, syncUrl: server }, onLoadingMods, roomPassword);
      if (!server || result.ok) return result;
      if (result.message === "watch.link.roomPassword" && askRoomPassword) {
        const typed = await askRoomPassword(server, roomPassword !== undefined, link.target);
        if (typed === null) return null;
        roomPassword = typed;
        continue;
      }
      if (result.message !== "watch.link.password") return result;
      if (!(await ask(server))) return null;
    }
  } catch {
    // The question itself could not be shown: its code did not arrive.
    return { ok: false, message: "replay.link.offline" };
  }
}

/**
 * Joins room `id` (`"invalid"`: the link named none; `<roomId>.<table>` names an Epic room's table) and opens its game. Never throws. The game's packs are the
 * viewer's installed ones, so the installed packs are waited for first (`onLoadingMods` says the screen is waiting).
 */
export async function loadLiveWatch(
  id: string | "invalid",
  deps: WatchOpenDeps,
  onLoadingMods: () => void = () => undefined,
  roomPassword?: string,
): Promise<SharedReplayResult> {
  const target = id === "invalid" ? null : parseWatchTarget(id);
  if (!target) return { ok: false, message: "replay.link.invalid" };
  // Read once: the room server can change in Settings while the packs load (#1395), and the room is on this one.
  const syncUrl = deps.syncUrl;
  if (!syncUrl) return { ok: false, message: "replay.link.offline" };
  if (deps.packsPending()) {
    onLoadingMods();
    await deps.packsLoaded();
  }
  const refused = (await deps.leave?.(syncUrl)) === false;
  try {
    const table = target.table === FIRST_TABLE ? undefined : target.table;
    const host = roomPassword
      ? await deps.open(target.roomId, syncUrl, table, roomPassword)
      : await deps.open(target.roomId, syncUrl, table);
    return { ok: true, host };
  } catch (cause) {
    // A room the server does not know reads as `unreachable` too (`RoomSocket`'s `onGone`), and a server may be reached
    // without the player's leave, through a VPN: only one that does not answer at all needs it.
    const silent = refused && cause instanceof ReplayOpenError && cause.code === "unreachable";
    if (silent && !(await deps.answers?.(syncUrl))) {
      // In a browser it is the page that may not use the network, and no phone setting helps (#956).
      const browser = detectPlatform() === "web";
      return { ok: false, message: browser ? "room.problem.localNetworkBrowser" : "room.problem.localNetwork" };
    }
    return { ok: false, message: watchFailureKey(cause) };
  }
}
