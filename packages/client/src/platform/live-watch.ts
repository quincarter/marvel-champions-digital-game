/**
 * "Let people watch this game" (issue #876, docs/live-game-rooms.md): the main thread's whole part. A game streams only
 * when its setup says so (`SessionConfig.watchable`, chosen in setup; the `liveWatch` setting only pre-ticks that
 * choice, `liveWatchDefault()`). The worker host tells us each game it starts or resumes; for a watchable one the single
 * `live-room` worker is spawned (it owns the room's socket and the publisher, and the engine worker streams the game to
 * it over a port, like Discord presence). From then on main only keeps the last status the worker posts back.
 *
 * Hook points for the UI: `liveStatus()` / `onLiveStatus(listener)` (the watch link, the watcher count, whether the
 * host's socket is up), and `liveWatchDefault()` for the setup toggle.
 */
import { workerName } from "../save-data/transfer-config.js";
import { abortPageFetch, answerPageFetch } from "../live/page-fetch.js";
import { receiveRoomBranding } from "./room-branding.js";
import { appSession } from "../session.js";
import { languageNow } from "../i18n/translate.js";
import { WorkerEngineHost } from "../engine/worker-host.js";
import { roomServerLeave, roomServiceUrl } from "./room-server.js";
import { deviceRoomSecret } from "./device-room-secret.js";
import { seatMaster } from "./seat-identity.js";
import { WEB_VERSION_URL } from "../view/language-button.js";
import { NO_LIVE_STATUS, type LiveStatus } from "../live/live-publisher.js";
import type { RoomGameSalvage } from "../live/room-game-mirror.js";
import type { LiveRoomHostOut, LiveRoomIn, LiveRoomOut } from "../live/live-room-protocol.js";
import { answerCampaignPreflight } from "../live/campaign-preflight-answer.js";
import { currentRoomDevice } from "./room-device.js";
import { NO_ROOM, type RoomState, type SeatDeckEntry } from "../live/room-state.js";
import { thisRoomBuild } from "./room-build.js";
import { emitRoomHostEvent } from "../live/room-play-tracker.js";
import { takeLiveEnd } from "./live-presence-link.js";
import { detectPlatform } from "./platform.js";

let worker: Worker | null = null;
let status: LiveStatus = NO_LIVE_STATUS;
const listeners = new Set<(status: LiveStatus) => void>();

/** The link a watcher opens hangs off this: the page's own address, or the web version in the desktop and phone apps. */
export function watchBaseOf(
  native: boolean,
  location: { readonly origin: string; readonly pathname?: string } = globalThis.location,
): string {
  return native ? WEB_VERSION_URL : `${location.origin}/`;
}

let roomListener: ((state: RoomState) => void) | null = null;
/** `platform/seat-play.ts` sets this while a guest's seat game is up, so the Title can put it away (#881). */
let seatLeaver: (() => void) | null = null;

export function setSeatLeaver(leave: (() => void) | null): void {
  seatLeaver = leave;
}
/** The game a closed room left this guest (`room-salvage`), until it is taken. */
let salvaged: RoomGameSalvage | null = null;

/** The game the room that just closed left this device, once: null when it left none (not mid-game, or not a guest). */
export function takeRoomSalvage(): RoomGameSalvage | null {
  const game = salvaged;
  salvaged = null;
  return game;
}
let startRefusedHandler: (() => void) | null = null;

/**
 * What a refused game start (`room-start-refused`, carrying the refused game's admission id) does here. A save is
 * retired only when the refusal names the open game: `gid` equals its `liveGid`. A missing gid (an older worker), an
 * open game with no `liveGid` or another game's gid retires nothing. The lobby handler also stays quiet on a known
 * mismatch (the refusal is for some other game), but runs when the open game's id is not yet known.
 */
export function startRefusalVerdict(
  gid: string | undefined,
  open: { readonly gameId: string | null; readonly liveGid: string | null },
): { readonly retire: string | null; readonly navigate: boolean } {
  const matches = gid !== undefined && open.liveGid !== null && gid === open.liveGid;
  const mismatch = gid !== undefined && open.liveGid !== null && gid !== open.liveGid;
  return { retire: matches && open.gameId ? open.gameId : null, navigate: !mismatch };
}
/** Games whose publisher found the room does not hold them (`room-game-not-admitted`), each with the count it came at. */
const notAdmitted = new Map<string, number>();
let notAdmittedCount = 0;

/** The live worker said the room does not hold the game with this admission id (`room-game-not-admitted`). */
export function noteGameNotAdmitted(gid: string): void {
  notAdmitted.set(gid, ++notAdmittedCount);
}

/**
 * Remembers now (call it before a resume) and answers whether the live worker has said, since, that the room does not
 * hold the game with this admission id: the one definitive sign a resume can never be admitted.
 */
export function watchGameNotAdmitted(): (gid: string) => boolean {
  const since = notAdmittedCount;
  return (gid) => (notAdmitted.get(gid) ?? 0) > since;
}
let decksListener: ((id: number, decks: readonly SeatDeckEntry[] | null) => void) | null = null;
/** Whether the room worker last reported a room (host or guest) this device is in. */
let inRoom = false;

/**
 * The Title is where a room's game hands back to (the host's Quit, a guest leaving the watch): the room is left there,
 * for host and guest alike, so a hosted room does not outlive its game. Nothing happens where no room was ever joined
 * (single player never posts to the worker).
 */
export function leaveRoomAtTitle(): void {
  // A guest's seat game (#881) is put away first: its host and store were swapped under the session.
  seatLeaver?.();
  if (!inRoom || !worker) return;
  inRoom = false;
  worker.postMessage({ kind: "room-leave" } satisfies LiveRoomIn);
  roomListener?.(NO_ROOM);
}

let sealedListener:
  | ((sealed: { readonly registration: unknown; readonly resistance: unknown; readonly rev: number }) => void)
  | null = null;

/** `platform/room.ts` hears a Competitive host's sealed scenarios through this (one listener, one answer per reveal). */
export function setSealedListener(listener: typeof sealedListener): void {
  sealedListener = listener;
}

type CampaignRelay = Extract<LiveRoomOut, { kind: "room-campaign" }>["message"];
const campaignListeners = new Set<(message: CampaignRelay) => void>();

/** Calls `listener` with each between-scenarios request or result the room relays to this device; returns the unsubscribe. */
export function onCampaignRelay(listener: (message: CampaignRelay) => void): () => void {
  campaignListeners.add(listener);
  return () => void campaignListeners.delete(listener);
}

/** `platform/room.ts` hears a rejoining host's game in progress through this (one listener). */
let resumeGameListener: ((gameId: string) => void) | null = null;
export function setRoomResumeGameListener(listener: ((gameId: string) => void) | null): void {
  resumeGameListener = listener;
}

/**
 * `platform/room.ts` hears the host hand-over events (#884) through this (one listener): a slot changed hands, or this
 * device was minted a host token (the secret itself never leaves the worker, so `token` is empty here).
 */
let hostListener: ((event: LiveRoomHostOut) => void) | null = null;
export function setRoomHostListener(listener: ((event: LiveRoomHostOut) => void) | null): void {
  hostListener = listener;
}

let popoutListener: ((open: boolean, draft?: string) => void) | null = null;
let chatSentListener: ((cid: string) => void) | null = null;

/** `platform/room.ts` hears of a line the chat's pop-out window sent, by its id, through this (one listener). */
export function setChatSentListener(listener: (cid: string) => void): void {
  chatSentListener = listener;
}

/**
 * `platform/room.ts` hears whether the chat's pop-out window is open through this (one listener), and, from an open one,
 * what is typed there and not sent (`draft`).
 */
export function setChatPopoutListener(listener: (open: boolean, draft?: string) => void): void {
  popoutListener = listener;
}

/** `platform/room.ts` hears the room worker's lobby states through this (one listener). */
export function setRoomStateListener(listener: (state: RoomState) => void): void {
  roomListener = listener;
}

/**
 * The app hands in where a refused game start goes (`main.ts`: back to the lobby screen). The room refuses a host's start
 * whose lobby has changed since the game was built; the room worker has already dropped that game from the room, and
 * this retires its local save before the handler runs.
 */
export function setRoomStartRefusedHandler(handler: () => void): void {
  startRefusedHandler = handler;
}

/** `platform/room.ts` hears the answer to a deck request (the host's Start) through this (one listener). */
export function setRoomDecksListener(listener: (id: number, decks: readonly SeatDeckEntry[] | null) => void): void {
  decksListener = listener;
}

/** Posts a room command (`platform/room.ts`) to the worker, spawning it first. False where there is no worker host. */
export function postRoomCommand(message: LiveRoomIn, transfer: Transferable[] = []): boolean {
  if (!spawn()) return false;
  worker?.postMessage(message, transfer);
  return true;
}

/** Posts to the worker only if there is one: for what a worker not yet spawned has no need to hear. */
export function postToRunningRoomWorker(message: LiveRoomIn): void {
  worker?.postMessage(message);
}

/** Tells a running worker the room server changed (#1395); a worker spawned later reads the setting at init. */
export function postRoomServerChange(syncUrl: string | null): void {
  postToRunningRoomWorker({ kind: "server", syncUrl });
}

export const liveStatus = (): LiveStatus => status;

/** Whether this device is in a room right now (host, seat or watcher of a lobby room). */
export const inLiveRoom = (): boolean => inRoom;

/** Calls `listener` whenever the room's link, watcher count or connection changes. Returns the unsubscribe. */
export function onLiveStatus(listener: (status: LiveStatus) => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** What the setup's "Let people watch this game" toggle starts as: the "Always allow people to watch my games" setting. */
export const liveWatchDefault = (): boolean => appSession().settings.liveWatch;

/** At start: watches for a watchable game. Nothing is spawned or connected until one begins. */
export function startLiveWatch(): void {
  const host = appSession().host;
  if (host instanceof WorkerEngineHost) {
    host.onGameBegun((config) => {
      if (!config?.watchable) return;
      // The game doesn't wait for the answer, and the worker keeps trying to connect.
      void roomServerLeave();
      spawn();
    });
  }
}

/** The live-room worker, spawned on first need (a watchable game, or the player hosting or joining a room). */
function spawn(): boolean {
  if (worker) return true;
  const host = appSession().host;
  // Only the worker host has a worker to stream from; a dev fixture host has none.
  if (!(host instanceof WorkerEngineHost)) return false;
  const next = new Worker(new URL("../workers/live-room.worker.ts", import.meta.url), {
    type: "module",
    name: workerName("mc-live-room"),
  });
  worker = next;
  next.addEventListener("message", (event: MessageEvent<LiveRoomOut>) => {
    if (event.data.kind === "room-decks") {
      decksListener?.(event.data.id, event.data.decks);
      return;
    }
    if (event.data.kind === "room-campaign-preflight") {
      // Host hand-over (#884): the campaign module loads only now, for a campaign room's claim; the answer is null for any other.
      const request = event.data;
      void import("./campaign-room.js")
        .then(({ campaignHostPreflightRecorded }) =>
          answerCampaignPreflight(request, campaignHostPreflightRecorded, (message) => next.postMessage(message)),
        )
        .catch(() => {});
      return;
    }
    if (event.data.kind === "page-fetch-abort") {
      abortPageFetch(event.data.id);
      return;
    }
    if (event.data.kind === "page-fetch") {
      void answerPageFetch(event.data).then((answer) => next.postMessage(answer satisfies LiveRoomIn, [answer.body]));
      return;
    }
    if (event.data.kind === "room-branding") {
      receiveRoomBranding(event.data);
      return;
    }
    if (event.data.kind === "room-campaign") {
      for (const listener of [...campaignListeners]) listener(event.data.message);
      return;
    }
    if (event.data.kind === "room-log-count") {
      emitRoomHostEvent(event.data);
      return;
    }
    if (event.data.kind === "room-host-token" || event.data.kind === "room-host-changed") {
      emitRoomHostEvent(event.data);
      hostListener?.(event.data);
      return;
    }
    if (event.data.kind === "room-resume-game") {
      resumeGameListener?.(event.data.gameId);
      return;
    }
    if (event.data.kind === "room-salvage") {
      salvaged = {
        header: event.data.header,
        commands: event.data.commands,
        ...(event.data.adjusted ? { adjusted: true as const } : {}),
      };
      return;
    }
    if (event.data.kind === "room-game-not-admitted") {
      noteGameNotAdmitted(event.data.gid);
      return;
    }
    if (event.data.kind === "room-start-refused") {
      const { store } = appSession();
      const verdict = startRefusalVerdict(event.data.gid, store.state);
      if (verdict.retire) void store.retireSave(verdict.retire).catch(() => {});
      if (verdict.navigate) startRefusedHandler?.();
      return;
    }
    if (event.data.kind === "chat-popout") {
      popoutListener?.(event.data.open);
      return;
    }
    if (event.data.kind === "chat-popout-draft") {
      popoutListener?.(true, event.data.text);
      return;
    }
    if (event.data.kind === "chat-sent") {
      chatSentListener?.(event.data.cid);
      return;
    }
    if (event.data.kind === "room") {
      inRoom = event.data.state.role !== "none";
      roomListener?.(event.data.state);
      return;
    }
    if (event.data.kind === "sealed") {
      sealedListener?.({
        registration: event.data.registration,
        resistance: event.data.resistance,
        rev: event.data.rev,
      });
      return;
    }
    status = event.data.status;
    for (const listener of listeners) listener(status);
  });
  const channel = new MessageChannel();
  host.attachLivePort(channel.port1);
  const presencePort = takeLiveEnd();
  const device = currentRoomDevice();
  // A game resumed after a reload goes back to its room with no room command first: its seat master (#886) is given here.
  const master = seatMaster();
  const init: LiveRoomIn = {
    kind: "init",
    enabled: true,
    syncUrl: roomServiceUrl(),
    watchBase: watchBaseOf(detectPlatform() !== "web"),
    gamePort: channel.port2,
    // The beta site gives `1.0.0-<commit>` (`roomAppVersion`), so rooms tell it apart from the release it names.
    build: thisRoomBuild(),
    onlineName: appSession().settings.onlineName,
    ...(device ? { device } : {}),
    lang: languageNow(),
    deviceSecret: deviceRoomSecret(),
    ...(master ? { seatMasterComing: true } : {}),
    ...(presencePort ? { presencePort } : {}),
  };
  next.postMessage(init, presencePort ? [channel.port2, presencePort] : [channel.port2]);
  void master?.then((value) => next.postMessage({ kind: "seat-master", master: value } satisfies LiveRoomIn));
  return true;
}

/** Dev builds only: `__mcLiveStatus({ watchUrl, watchers, connected })` fakes the room's status for screenshots. */
if (__MC_TEST_HOOKS__ && typeof window !== "undefined") {
  (window as unknown as { __mcLiveStatus: (next: LiveStatus) => void }).__mcLiveStatus = (next) => {
    status = next;
    for (const listener of listeners) listener(status);
  };
}
