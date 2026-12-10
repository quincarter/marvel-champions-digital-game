/**
 * The live "Live now" list over a WebSocket (issue #1392). The room directory sends the whole list on connect and again
 * whenever it changes, so listed rooms appear, fill up, start and drop off without a refresh. The poll in
 * `live-rooms.ts` stays as the fallback: when the socket cannot connect (refused, over the cap, no WebSocket, offline)
 * the poll runs until a later reconnect succeeds. The socket closes while the page is hidden and reopens on resume;
 * a drop reconnects with a doubling backoff. Nothing here touches single player or a room.
 */
import { LIVE_PING, LIVE_ROOMS_SOCKET_PATH, parseLiveRoomsMessage } from "@mc/sync-worker/room-directory-protocol";
import type { LiveRoomEntry } from "@mc/sync-worker/room-protocol";
import { syncServiceUrl } from "../save-data/transfer-config.js";
import { pollLiveRooms, type LiveRoomsPoll } from "./live-rooms.js";

export const LIVE_SOCKET_PING_MS = 30_000;
export const LIVE_SOCKET_BACKOFF_MIN_MS = 1_000;
export const LIVE_SOCKET_BACKOFF_MAX_MS = 30_000;

/** The slice of a WebSocket this source uses. */
export interface LiveSocketLike {
  onopen: (() => void) | null;
  onmessage: ((event: { data: unknown }) => void) | null;
  onclose: (() => void) | null;
  onerror: (() => void) | null;
  send(data: string): void;
  close(): void;
}

export interface LiveRoomsSocketDeps {
  /** The service's base URL, or null with none configured. */
  readonly baseUrl: () => string | null;
  /** Opens a socket, or null when WebSocket is unavailable or throws. */
  readonly openSocket: (url: string) => LiveSocketLike | null;
  readonly hidden: () => boolean;
  readonly online: () => boolean;
  readonly setTimer: (run: () => void, ms: number) => unknown;
  readonly clearTimer: (handle: unknown) => void;
  /** Starts the fallback poll. */
  readonly startPoll: (onRooms: (rooms: LiveRoomEntry[]) => void) => LiveRoomsPoll;
}

const realDeps: LiveRoomsSocketDeps = {
  baseUrl: () => syncServiceUrl(),
  openSocket: (url) => {
    if (typeof WebSocket === "undefined") return null;
    try {
      return new WebSocket(url) as unknown as LiveSocketLike;
    } catch {
      return null;
    }
  },
  hidden: () => typeof document !== "undefined" && document.hidden,
  online: () => typeof navigator === "undefined" || navigator.onLine !== false,
  setTimer: (run, ms) => setTimeout(run, ms),
  clearTimer: (handle) => clearTimeout(handle as ReturnType<typeof setTimeout>),
  startPoll: (onRooms) => pollLiveRooms(onRooms),
};

/** `https://host` becomes `wss://host/rooms/live/ws` (and `http` becomes `ws`, for `wrangler dev`). */
export function liveRoomsSocketUrl(baseUrl: string): string {
  return `${baseUrl.replace(/\/+$/, "").replace(/^http/, "ws")}${LIVE_ROOMS_SOCKET_PATH}`;
}

/** Same shape as the poll, so a screen swaps one for the other: `refresh()` on visibilitychange. */
export function watchLiveRooms(
  onRooms: (rooms: LiveRoomEntry[]) => void,
  deps: LiveRoomsSocketDeps = realDeps,
): LiveRoomsPoll {
  let stopped = false;
  let socket: LiveSocketLike | null = null;
  let opened = false;
  let backoff = LIVE_SOCKET_BACKOFF_MIN_MS;
  let retry: unknown = null;
  let ping: unknown = null;
  let poll: LiveRoomsPoll | null = null;

  const clearTimers = (): void => {
    if (retry !== null) deps.clearTimer(retry);
    if (ping !== null) deps.clearTimer(ping);
    retry = ping = null;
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
  const armPing = (): void => {
    if (ping !== null) deps.clearTimer(ping);
    ping = deps.setTimer(() => {
      ping = null;
      if (!socket || !opened) return;
      try {
        socket.send(LIVE_PING);
      } catch {
        // The close handler reconnects.
      }
      armPing();
    }, LIVE_SOCKET_PING_MS);
  };
  const failed = (wasOpen: boolean): void => {
    detach();
    if (stopped) return;
    if (ping !== null) deps.clearTimer(ping);
    ping = null;
    // A connect that never opened (refused, 503, no WebSocket) falls back to the poll until a reconnect succeeds.
    if (!wasOpen && !poll && !deps.hidden()) poll = deps.startPoll(onRooms);
    if (retry !== null || deps.hidden()) return;
    retry = deps.setTimer(() => {
      retry = null;
      connect();
    }, backoff);
    backoff = Math.min(backoff * 2, LIVE_SOCKET_BACKOFF_MAX_MS);
  };
  const connect = (): void => {
    if (stopped || socket || deps.hidden()) return;
    const base = deps.baseUrl();
    if (!base) return;
    if (!deps.online()) return failed(false);
    const next = deps.openSocket(liveRoomsSocketUrl(base));
    if (!next) return failed(false);
    socket = next;
    opened = false;
    next.onopen = () => {
      if (socket !== next) return;
      opened = true;
      backoff = LIVE_SOCKET_BACKOFF_MIN_MS;
      armPing();
    };
    next.onmessage = (event) => {
      if (socket !== next || typeof event.data !== "string") return;
      const message = parseLiveRoomsMessage(event.data);
      if (!message) return;
      // The first good list ends the fallback poll.
      stopPoll();
      onRooms([...message.rooms]);
    };
    next.onerror = () => undefined;
    next.onclose = () => {
      if (socket === next) failed(opened);
    };
  };
  const pause = (): void => {
    clearTimers();
    detach();
    opened = false;
    stopPoll();
  };

  connect();
  return {
    stop: () => {
      stopped = true;
      pause();
    },
    refresh: () => {
      if (stopped) return;
      if (deps.hidden()) return pause();
      poll?.refresh();
      if (!socket && retry === null) {
        backoff = LIVE_SOCKET_BACKOFF_MIN_MS;
        connect();
      }
    },
  };
}
