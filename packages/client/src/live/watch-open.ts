/**
 * Opening a live game from its watch link (issue #876): the room joined and its game opened into a `ReplayHost` that
 * follows it, or the line that says why it could not be. Boot shows the same loading screen as for a shared replay
 * while this runs (`ui/replay-link-loading.ts`), so a link never lands on the title menu first.
 */
import type { MessageKey } from "../i18n/translate.js";
import { loadedPacks } from "../packs/pack-registry.js";
import { startupPacksLoaded, startupPacksPending } from "../packs/startup-packs.js";
import { ReplayOpenError } from "../replay/replay-core.js";
import { parseWatchTarget, type WatchLink } from "./watch-link.js";
import { replayErrorKey } from "../replay/replay-files.js";
import { ReplayHost, WorkerReplayBackend, type WatchLinkOptions } from "../replay/replay-host.js";
import type { SharedReplayResult } from "../replay/shared-replay.js";
import type { RoomPasswordsMode } from "./room-health.js";
import { FIRST_TABLE } from "@mc/sync-worker/room-protocol";
import { detectPlatform } from "../platform/platform.js";
import { lanServerAt, roomServerAnswers, roomServerLeave, roomServerSetting } from "../platform/room-server.js";
import { syncServiceUrl } from "../save-data/transfer-config.js";
import { appSession } from "../session.js";

/**
 * What one link's opening and its password retries remember between tries (#1454): the worker's read of the server's
 * `/health` (`known`), so a retry's worker skips the read. A new one for each link; kept nowhere else.
 */
export interface WatchHealthMemo {
  known?: "yes" | "no";
}

/**
 * What to tell the replay worker about the `room-password` cap for a server: nothing for the official server (never asked,
 * never sent the cap), the earlier answer when this link's opening already has one, else to read the server's health.
 */
export function roomPasswordsRequest(
  syncUrl: string,
  official: string | null,
  known?: "yes" | "no",
): RoomPasswordsMode | undefined {
  if (syncUrl === official) return undefined;
  return known ?? "ask";
}

export interface WatchOpenDeps {
  /** The address of the server the room is on, null when this build has none. */
  readonly syncUrl: string | null;
  /** `table`: the table the link names (#1021); the first table when absent. */
  readonly open: (
    roomId: string,
    syncUrl: string,
    table?: string,
    roomPassword?: string,
    health?: WatchHealthMemo,
    onBusy?: (busy: boolean) => void,
  ) => Promise<ReplayHost>;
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
  /** The room's door says its password tries are spent (`true`) or the wait to ask it again is over; the opening goes on by itself. */
  readonly onBusy?: (busy: boolean) => void;
}

const linkDeps: WatchLinkDeps = {
  official: syncServiceUrl,
  inUse: roomServerSetting,
  isLan: async (server) => (await lanServerAt(server)) === "lan",
  open: async (roomId, syncUrl, table, roomPassword, health, onBusy) => {
    const host = new ReplayHost(new WorkerReplayBackend());
    try {
      // The viewer's online name, so a room game's lobby lists them by it (#1021); none set, the room gives a stand-in.
      const name = appSession().settings.onlineName.trim();
      // The replay worker reads the server's health and decides the cap; a retry of this link passes its answer on.
      const roomPasswords = roomPasswordsRequest(syncUrl, syncServiceUrl(), health?.known);
      await host.watch(
        roomId,
        syncUrl,
        loadedPacks(),
        undefined,
        false,
        undefined,
        watchLinkOptions({ name, roomPasswords, health, onBusy, table, roomPassword }),
      );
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

/**
 * What a link's own socket is told besides the room: the viewer's name and table, the password they typed, the cap
 * request, and the two things the worker reports while it opens (what its health read said, which `health` keeps for the
 * link's retries, and that the room is busy).
 */
export function watchLinkOptions(parts: {
  readonly name?: string | undefined;
  readonly roomPasswords?: RoomPasswordsMode | undefined;
  readonly health?: WatchHealthMemo | undefined;
  readonly onBusy?: ((busy: boolean) => void) | undefined;
  readonly table?: string | undefined;
  readonly roomPassword?: string | undefined;
}): WatchLinkOptions {
  const { name, roomPasswords, health, onBusy, table, roomPassword } = parts;
  return {
    ...(name ? { name } : {}),
    ...(roomPasswords ? { roomPasswords } : {}),
    ...(health ? { onHealth: (answer: "yes" | "no") => void (health.known = answer) } : {}),
    ...(onBusy ? { onBusy } : {}),
    ...(table ? { table } : {}),
    ...(roomPassword ? { roomPassword } : {}),
  };
}

/** What to tell the player when a live game could not be opened. */
export function watchFailureKey(cause: unknown): MessageKey {
  if (cause instanceof ReplayOpenError && (cause.code === "missing" || cause.code === "unreachable"))
    return "watch.link.gone";
  if (cause instanceof ReplayOpenError && cause.code === "full") return "watch.link.full";
  if (cause instanceof ReplayOpenError && cause.code === "password") return "watch.link.password";
  if (cause instanceof ReplayOpenError && cause.code === "room-password") return "watch.link.roomPassword";
  if (cause instanceof ReplayOpenError && cause.code === "blocked") return "room.problem.blocked";
  if (cause instanceof ReplayOpenError && cause.code === "rate-limited") return "watch.link.rateLimited";
  if (cause instanceof ReplayOpenError && cause.code === "room-busy") return "watch.link.roomBusy";
  return replayErrorKey(cause);
}

/**
 * Opens the game a watch link names, on the server it names (#1456), or null when the player backed out of that server.
 * A self-hosted server other than the one in use is asked about first, and one that wants its password asks for it; then
 * the game opens without the link being opened again. Never throws.
 */
export async function loadWatchLink(
  link: WatchLink | "invalid",
  { staying, ask, onLoadingMods, askRoomPassword, onBusy }: WatchLinkScreen,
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
    const health: WatchHealthMemo = {};
    for (;;) {
      const result = await loadLiveWatch(
        link.target,
        { ...deps, syncUrl: server },
        onLoadingMods,
        roomPassword,
        health,
        onBusy,
      );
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
  health?: WatchHealthMemo,
  onBusy?: (busy: boolean) => void,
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
    const host = onBusy
      ? await deps.open(target.roomId, syncUrl, table, roomPassword, health, onBusy)
      : health
        ? await deps.open(target.roomId, syncUrl, table, roomPassword, health)
        : roomPassword
          ? await deps.open(target.roomId, syncUrl, table, roomPassword)
          : await deps.open(target.roomId, syncUrl, table);
    return { ok: true, host };
  } catch (cause) {
    // The opening is over (a question or a failure follows), so whatever it was waiting on is not the line any more.
    onBusy?.(false);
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
