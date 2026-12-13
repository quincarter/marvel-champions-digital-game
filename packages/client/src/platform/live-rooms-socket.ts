/**
 * The live "Live now" list over a WebSocket (issue #1392). The room directory sends the whole list on connect and again
 * whenever it changes, so listed rooms appear, fill up, start and drop off without a refresh. The poll in
 * `live-rooms.ts` stays as the fallback: when the socket cannot connect (refused, over the cap, no WebSocket, offline)
 * the poll runs until a later reconnect succeeds. The socket closes while the page is hidden and reopens on resume;
 * a drop after a good open reconnects with a doubling backoff, and the poll runs meanwhile, until a socket delivers a list.
 * A connect that never opened (refused, over the cap, timed out) stays on the poll and is retried only when the page comes
 * back or the browser goes online, so a refusing service is not woken on a timer. A socket that opens but sends no list
 * within the connect timeout, or goes quiet for two ping intervals, counts as dropped. Nothing here touches single
 * player or a room.
 *
 * A server that wants its password (closing the socket with 4401, or answering the poll 401) is not asked again until
 * the player has given it: the list is empty meanwhile and `onLocked` says why, as for a room (`live/room-socket.ts`).
 * One that has blocked this player (4403) is left alone too, with an empty list, until they come back to the page: hosting
 * or joining says why.
 *
 * Ping (#1419): the keepalive also times its pong, and `onPing` gets the round trip to the service in milliseconds (one
 * ping goes out as the socket opens, so the list shows one at once), or null when the socket is down and the poll runs.
 */
import {
  LIVE_PING,
  LIVE_PONG,
  LIVE_ROOMS_SOCKET_PATH,
  parseLiveRoomsMessage,
} from "@mc/sync-worker/room-directory-protocol";
import type { LiveRoomEntry } from "@mc/sync-worker/room-protocol";
import { ROOM_ACCESS_CLOSE_CODE, ROOM_BLOCKED_CLOSE_CODE } from "@mc/sync-worker/room-access-protocol";
import { cutOffFrom } from "../live/own-network.js";
import { accessArgs, deviceRoomAccess, noRoomAccess, onceEntered, type RoomAccess } from "../live/room-access.js";
import { roomServiceUrl } from "./room-server.js";
import {
  fetchLiveRooms,
  liveRoomsPollDeps,
  pollLiveRooms,
  type LiveRoomsAccess,
  type LiveRoomsPoll,
} from "./live-rooms.js";

export const LIVE_SOCKET_PING_MS = 30_000;
export const LIVE_SOCKET_BACKOFF_MIN_MS = 1_000;
export const LIVE_SOCKET_BACKOFF_MAX_MS = 30_000;
/** A connect that has not opened by then is closed and treated as refused. */
export const LIVE_SOCKET_CONNECT_TIMEOUT_MS = 8_000;
/** Nothing received for this long (two ping intervals) means a half-open socket. */
export const LIVE_SOCKET_SILENCE_MS = 2 * LIVE_SOCKET_PING_MS;

/** The slice of a WebSocket this source uses. */
export interface LiveSocketLike {
  onopen: (() => void) | null;
  onmessage: ((event: { data: unknown }) => void) | null;
  onclose: ((event?: { readonly code?: number }) => void) | null;
  onerror: (() => void) | null;
  send(data: string): void;
  close(): void;
}

export interface LiveRoomsSocketDeps {
  /** The service's base URL, or null with none configured. */
  readonly baseUrl: () => string | null;
  /** Opens a socket, or null when WebSocket is unavailable or throws. */
  readonly openSocket: (url: string, access: string | null) => LiveSocketLike | null;
  /** This device's token for a self-hosted server; absent: none is ever sent. */
  readonly access?: RoomAccess;
  readonly hidden: () => boolean;
  readonly online: () => boolean;
  readonly now: () => number;
  /** Calls `run` when the browser goes online; returns the remover. */
  readonly listenOnline: (run: () => void) => () => void;
  readonly setTimer: (run: () => void, ms: number) => unknown;
  readonly clearTimer: (handle: unknown) => void;
  /** Starts the fallback poll. */
  readonly startPoll: (onRooms: (rooms: LiveRoomEntry[]) => void, heard: LiveRoomsAccess) => LiveRoomsPoll;
}

/** The browser's own parts, for the service at `baseUrl` (its socket and its fallback poll). */
export const liveRoomsSocketDeps = (baseUrl: () => string | null): LiveRoomsSocketDeps => ({
  baseUrl,
  access: deviceRoomAccess,
  openSocket: (url, access) => {
    if (typeof WebSocket === "undefined") return null;
    try {
      return new WebSocket(url, ...accessArgs(access)) as unknown as LiveSocketLike;
    } catch {
      return null;
    }
  },
  hidden: () => typeof document !== "undefined" && document.hidden,
  online: () => !cutOffFrom(baseUrl()),
  now: () => Date.now(),
  listenOnline: (run) => {
    if (typeof window === "undefined") return () => undefined;
    window.addEventListener("online", run);
    return () => window.removeEventListener("online", run);
  },
  setTimer: (run, ms) => setTimeout(run, ms),
  clearTimer: (handle) => clearTimeout(handle as ReturnType<typeof setTimeout>),
  startPoll: (onRooms, heard) =>
    pollLiveRooms(
      onRooms,
      liveRoomsPollDeps(() => fetchLiveRooms(baseUrl(), undefined, heard)),
    ),
});

/** `https://host` becomes `wss://host/rooms/live/ws` (and `http` becomes `ws`, for `wrangler dev`). */
export function liveRoomsSocketUrl(baseUrl: string): string {
  return `${baseUrl.replace(/\/+$/, "").replace(/^http/, "ws")}${LIVE_ROOMS_SOCKET_PATH}`;
}

/** Same shape as the poll, so a screen swaps one for the other: `refresh()` on visibilitychange. */
export function watchLiveRooms(
  onRooms: (rooms: LiveRoomEntry[]) => void,
  deps: LiveRoomsSocketDeps = liveRoomsSocketDeps(roomServiceUrl),
  onPing?: (ms: number | null) => void,
  /** Whether the server waits for its password. */
  onLocked?: (locked: boolean) => void,
): LiveRoomsPoll {
  const access = deps.access ?? noRoomAccess;
  let shownLocked = false;
  /** Waiting for the player to give the server its password; calling it stops that. */
  let stopWaiting: (() => void) | null = null;
  let stopped = false;
  let socket: LiveSocketLike | null = null;
  let opened = false;
  /** The server's token is being looked up for the next connect. */
  let lookingUp = false;
  let backoff = LIVE_SOCKET_BACKOFF_MIN_MS;
  let retry: unknown = null;
  let ping: unknown = null;
  let connecting: unknown = null;
  let lastFrame = 0;
  /**
   * When the ping in flight went out, or null. One at a time: a tick while it is unanswered sends nothing, so a late
   * pong is always timed against its own ping, never a newer one.
   */
  let pingSentAt: number | null = null;
  let shownPing: number | null = null;
  let poll: LiveRoomsPoll | null = null;

  const clearTimers = (): void => {
    if (retry !== null) deps.clearTimer(retry);
    if (ping !== null) deps.clearTimer(ping);
    if (connecting !== null) deps.clearTimer(connecting);
    retry = ping = connecting = null;
  };
  const stopPoll = (): void => {
    poll?.stop();
    poll = null;
  };
  const detach = (): void => {
    const old = socket;
    socket = null;
    if (!old) return;
    old.onopen = old.onmessage = old.onclose = old.onerror = null;
    try {
      old.close();
    } catch {
      // Already closed.
    }
  };
  const showPing = (ms: number | null): void => {
    if (ms === shownPing) return;
    shownPing = ms;
    onPing?.(ms);
  };
  const showLocked = (locked: boolean): void => {
    if (locked === shownLocked) return;
    shownLocked = locked;
    onLocked?.(locked);
  };
  /** The server turned `refused` away. Nothing is tried until the player has entered its password, or comes back here. */
  const awaitPassword = (base: string, refused: string | null): void => {
    pause();
    onRooms([]);
    showLocked(true);
    stopWaiting = onceEntered(access, base, refused, () => {
      stopWaiting = null;
      showLocked(false);
      connect();
    });
  };
  const sendPing = (): void => {
    if (!socket || pingSentAt !== null) return;
    try {
      socket.send(LIVE_PING);
      pingSentAt = deps.now();
    } catch {
      // The close handler reconnects.
    }
  };
  const armPing = (): void => {
    if (ping !== null) deps.clearTimer(ping);
    ping = deps.setTimer(() => {
      ping = null;
      if (!socket || !opened) return;
      // Half-open: neither a pong nor a list for two intervals, so the link is gone without a close event.
      if (deps.now() - lastFrame >= LIVE_SOCKET_SILENCE_MS) return failed(true);
      sendPing();
      armPing();
    }, LIVE_SOCKET_PING_MS);
  };
  const failed = (wasOpen: boolean): void => {
    detach();
    pingSentAt = null;
    showPing(null);
    if (stopped) return;
    if (ping !== null) deps.clearTimer(ping);
    if (connecting !== null) deps.clearTimer(connecting);
    ping = connecting = null;
    opened = false;
    if (deps.hidden()) return;
    // Any failure leaves the list unfed, so the poll runs until a socket delivers a list. A connect that never opened
    // (refused, 503, timed out, no WebSocket) has no retry timer; a refresh or the browser coming online tries again.
    // An opened socket that drops or goes silent also keeps reconnecting with the backoff.
    if (!poll) {
      const base = deps.baseUrl();
      poll = deps.startPoll(onRooms, {
        admitted: () => showLocked(false),
        refused: (refused) => {
          if (base && poll) awaitPassword(base, refused);
        },
      });
    }
    if (!wasOpen) return;
    if (retry !== null) return;
    retry = deps.setTimer(() => {
      retry = null;
      connect();
    }, backoff);
    backoff = Math.min(backoff * 2, LIVE_SOCKET_BACKOFF_MAX_MS);
  };
  const connect = (): void => {
    if (stopped || socket || lookingUp || stopWaiting || deps.hidden()) return;
    const base = deps.baseUrl();
    if (!base) return;
    if (!deps.online()) return failed(false);
    const lookup = access.token(base);
    if (!lookup) return open(base, null);
    lookingUp = true;
    void lookup.then((token) => {
      lookingUp = false;
      if (!stopped && !socket && !stopWaiting && !deps.hidden()) open(base, token);
    });
  };
  const open = (base: string, token: string | null): void => {
    const next = deps.openSocket(liveRoomsSocketUrl(base), token);
    if (!next) return failed(false);
    socket = next;
    opened = false;
    connecting = deps.setTimer(() => {
      connecting = null;
      // Not opened, or opened but no list yet: either way no list arrived in time.
      if (socket === next) failed(opened);
    }, LIVE_SOCKET_CONNECT_TIMEOUT_MS);
    next.onopen = () => {
      if (socket !== next) return;
      opened = true;
      lastFrame = deps.now();
      sendPing();
      armPing();
    };
    next.onmessage = (event) => {
      if (socket !== next || typeof event.data !== "string") return;
      lastFrame = deps.now();
      if (event.data === LIVE_PONG) {
        if (pingSentAt !== null) showPing(Math.max(0, Math.round(lastFrame - pingSentAt)));
        pingSentAt = null;
        return;
      }
      const message = parseLiveRoomsMessage(event.data);
      if (!message) return;
      // The first good list proves the link: it ends the fallback poll and the wait for a list.
      if (connecting !== null) deps.clearTimer(connecting);
      connecting = null;
      stopPoll();
      showLocked(false);
      backoff = LIVE_SOCKET_BACKOFF_MIN_MS; // Only a delivered list proves the link, so a flapping open still backs off.
      onRooms([...message.rooms]);
    };
    next.onerror = () => undefined;
    next.onclose = (event) => {
      if (socket !== next) return;
      if (event?.code === ROOM_ACCESS_CLOSE_CODE) awaitPassword(base, token);
      else if (event?.code === ROOM_BLOCKED_CLOSE_CODE) {
        pause();
        onRooms([]);
      } else failed(opened);
    };
  };
  const pause = (): void => {
    clearTimers();
    stopWaiting?.();
    stopWaiting = null;
    detach();
    pingSentAt = null;
    showPing(null);
    opened = false;
    stopPoll();
  };

  const stopOnline = deps.listenOnline(() => {
    if (stopped || socket || deps.hidden()) return;
    if (retry !== null) deps.clearTimer(retry);
    retry = null;
    backoff = LIVE_SOCKET_BACKOFF_MIN_MS;
    connect();
  });
  connect();
  return {
    stop: () => {
      stopped = true;
      stopOnline();
      pause();
    },
    refresh: () => {
      if (stopped) return;
      if (deps.hidden()) return pause();
      poll?.refresh();
      // A page that was frozen may have missed that the password was entered: one new try says.
      stopWaiting?.();
      stopWaiting = null;
      if (!socket) {
        if (retry !== null) deps.clearTimer(retry);
        retry = null;
        backoff = LIVE_SOCKET_BACKOFF_MIN_MS;
        connect();
      }
    },
  };
}
