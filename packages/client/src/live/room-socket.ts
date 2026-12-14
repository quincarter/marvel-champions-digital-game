/**
 * A WebSocket client for one game room on the sync Worker (docs/live-game-rooms.md, `room-protocol.ts`), and the
 * `POST /room` call that makes a room. Plain TypeScript with the WebSocket constructor, timers and random source
 * injected, so it runs in a worker (the host's `live-room.worker.ts`), in a future watcher, and in tests.
 *
 * The socket says hello as soon as it opens and reports "connected" once the room's `welcome` arrives (only then may
 * game messages go out). A dropped socket reconnects with capped exponential backoff and jitter, until `close()` or
 * until the room says it is `closed`. A message of a channel or kind this build does not know is ignored.
 *
 * Keepalive (#1419): once a room that lists `ping` welcomes it, the socket sends a plain `ping` frame at once and every
 * `ROOM_PING_INTERVAL_MS`, times the `pong` (the median of the last three, so one slow answer does not swing it), hands
 * it to `onLatency`, and reports it to the room when it changed enough. An unanswered ping with nothing at all heard for
 * two intervals (the Live now socket's rule) means a half-open socket: it is dropped and reconnects like any other drop.
 * A tick that runs late (a page or worker that was frozen or busy) only pings again: the answer may be queued behind it.
 */
import {
  ROOM_ID_PATTERN,
  ROOM_PING,
  ROOM_PING_INTERVAL_MS,
  ROOM_PONG,
  ROOM_PROTOCOL_VERSION,
  MAX_PING_MS,
  latencyWorthReporting,
  ROOM_TOKEN_PATTERN,
  TABLE_ID_PATTERN,
  type ClientMessage,
  type RoomBuild,
  type RoomCapability,
  type RoomClosedReason,
  type RoomCodeResolved,
  type RoomDevice,
  type RoomCreated,
  type ServerMessage,
} from "@mc/sync-worker/room-protocol";
import {
  ROOM_ACCESS_CLOSE_CODE,
  ROOM_BLOCKED_CLOSE_CODE,
  ROOM_BLOCKED_REASON,
  type RoomBlockScope,
} from "@mc/sync-worker/room-access-protocol";
import {
  accessArgs,
  deviceRoomAccess,
  noRoomAccess,
  onceEntered,
  roomServerFetch,
  type RoomAccess,
} from "./room-access.js";

export const ROOM_CALL_TIMEOUT_MS = 20_000;
export const RECONNECT_BASE_MS = 1_000;
export const RECONNECT_CAP_MS = 30_000;
/**
 * After a `room-busy` refusal the next hello waits at least this long (#1454). Each refusal costs this address a try at
 * the server's password bucket, which gives one back every 10 s (`PASSWORD_GUESS_REFILL_SECONDS` in the room), so a
 * faster retry would spend the tries a player needs for the right password and end in `rate-limited`.
 */
export const ROOM_BUSY_RETRY_MIN_MS = 10_000;
/** Jitter added on top of `ROOM_BUSY_RETRY_MIN_MS`, so players kept out together do not retry together. */
export const ROOM_BUSY_RETRY_JITTER_MS = 5_000;

/** The slice of a browser `WebSocket` this uses. */
export interface WebSocketLike {
  readonly readyState: number;
  onopen: ((event: unknown) => void) | null;
  onmessage: ((event: { readonly data: unknown }) => void) | null;
  onclose: ((event: unknown) => void) | null;
  onerror: ((event: unknown) => void) | null;
  send(data: string): void;
  close(code?: number, reason?: string): void;
}

export type WebSocketConstructor = new (url: string, protocols?: string[]) => WebSocketLike;

const OPEN = 1;
/** The room closes a host's old socket with this code when the same host reconnects elsewhere. */
export const REPLACED_CLOSE_CODE = 4000;
/** The room answers a socket for a room it does not have with this close code. */
export const NO_SUCH_ROOM_CLOSE_CODE = 1011;
/** Connections in a row that never got a welcome (about six minutes of backoff) before the room is taken as gone. */
export const MAX_FAILED_ATTEMPTS = 12;

export interface RoomSocketDeps {
  readonly WebSocket: WebSocketConstructor;
  readonly setTimer: (run: () => void, ms: number) => unknown;
  readonly clearTimer: (handle: unknown) => void;
  readonly random: () => number;
  /** A monotonic clock in milliseconds for timing the keepalive; `performance.now` when absent. */
  readonly now?: () => number;
  /** This device's tokens for self-hosted servers; absent: none is ever sent. */
  readonly access?: RoomAccess;
}

/** How many keepalive answers the reported ping is the median of. */
export const PING_SAMPLES = 3;

export const defaultSocketDeps = (): RoomSocketDeps => ({
  WebSocket: globalThis.WebSocket as unknown as WebSocketConstructor,
  setTimer: (run, ms) => setTimeout(run, ms),
  clearTimer: (handle) => clearTimeout(handle as ReturnType<typeof setTimeout>),
  random: () => Math.random(),
  now: () => performance.now(),
  access: deviceRoomAccess,
});

/** `https://host` becomes `wss://host/room/<id>/ws` (and `http` becomes `ws`, for `wrangler dev`). */
export function roomSocketUrl(baseUrl: string, roomId: string): string {
  return `${baseUrl.replace(/\/+$/, "").replace(/^http/, "ws")}/room/${roomId}/ws`;
}

/** The delay before reconnect attempt number `attempt` (0 for the first): doubling, capped, with 50-100% jitter. */
export function reconnectDelay(attempt: number, random: () => number): number {
  const raw = Math.min(RECONNECT_CAP_MS, RECONNECT_BASE_MS * 2 ** Math.min(attempt, 20));
  return Math.round(raw * (0.5 + 0.5 * random()));
}

function tokensOf(read: (() => readonly string[]) | undefined): { readonly seatTokens?: readonly string[] } {
  const tokens = read?.() ?? [];
  return tokens.length > 0 ? { seatTokens: tokens } : {};
}

function tableTokensOf(read: (() => readonly string[]) | undefined): { readonly tableTokens?: readonly string[] } {
  const tokens = read?.() ?? [];
  return tokens.length > 0 ? { tableTokens: tokens } : {};
}

const KINDS: Readonly<Record<string, ReadonlySet<string>>> = {
  room: new Set([
    "welcome",
    "roster",
    "table",
    "closed",
    "refused",
    "lobby",
    "seat-token",
    "seat-code",
    "seat-elsewhere",
    "seat-moved",
    "seat-denied",
    "table-host-token",
    "host-offer",
    "host-state",
    "host-token",
    "host-changed",
    "seat-decks",
    "fact-request",
    "deck-refused",
    "sealed",
    "host-activity",
    "villain-cursor",
    "table-plan",
    "campaign-copy",
    "campaign-have",
    "campaign-between",
    "campaign-answer",
    "campaign-edit",
    "campaign-mark",
    "campaign-result",
  ]),
  pod: new Set(["event", "inbound", "state", "log-handoff"]),
  game: new Set([
    "resend",
    "started",
    "log",
    "commands",
    "rewind",
    "end",
    "proposal",
    "request",
    "proposal-refused",
    "proposal-accepted",
    "request-answer",
  ]),
  chat: new Set(["said", "backlog"]),
};

/** A server message this build understands, or null (bad JSON, another version, an unknown channel or kind). */
export function parseServerMessage(data: unknown): ServerMessage | null {
  if (typeof data !== "string") return null;
  let value: unknown;
  try {
    value = JSON.parse(data);
  } catch {
    return null;
  }
  if (typeof value !== "object" || value === null || Array.isArray(value)) return null;
  const m = value as Record<string, unknown>;
  if (m.v !== ROOM_PROTOCOL_VERSION || typeof m.ch !== "string" || typeof m.kind !== "string") return null;
  if (!KINDS[m.ch]?.has(m.kind)) return null;
  return m as unknown as ServerMessage;
}

export interface RoomSocketOptions {
  readonly baseUrl: string;
  readonly roomId: string;
  /** The host token (or, later, a seat's); absent joins as a watcher. */
  readonly token?: string;
  readonly caps?: readonly RoomCapability[];
  /** A lobby room asks for these in `hello`: the display name, this build, and the seat tokens to be put back in seats. */
  readonly name?: string;
  readonly build?: RoomBuild;
  /** The coarse device (platform and form) shown in the roster; any room's hello may carry it. */
  readonly device?: RoomDevice;
  /** Read at each (re)connect, so a token the room gave since the last hello is presented next time. */
  readonly seatTokens?: () => readonly string[];
  /** This player's key for the room (`live/seat-key.ts`), or null: lets their other devices take the seat over (#886). */
  readonly seatKey?: () => string | null;
  /** The claim code this device is about to use, or null: lets it into a full room (#886). */
  readonly seatCode?: () => string | null;
  /**
   * The password of a room an admin of a self-hosted server locked (#1454), read at each (re)connect: what the player typed
   * for it, kept in memory for as long as this session lasts and never saved. Null: none typed.
   */
  readonly roomPassword?: () => string | null;
  /** Epic rooms: table host tokens (`table-host-token`), read at each (re)connect: they make this device its tables' host again. */
  readonly tableTokens?: () => readonly string[];
  /** Epic rooms: the tables whose logs to receive (`hello.follow`); absent means every table. */
  readonly follow?: "all" | readonly string[];
  /** The `welcome` arrived (true: game messages may go out) or the socket dropped (false). */
  readonly onConnection: (connected: boolean) => void;
  readonly onMessage: (message: ServerMessage) => void;
  /** The room said it is closing: no reconnect follows. */
  readonly onClosed?: (reason: RoomClosedReason) => void;
  /** Another socket took this one's place as the host (close code 4000 "replaced"): no reconnect follows. */
  readonly onReplaced?: () => void;
  /**
   * No reconnect follows: the server said the room is gone (close code 1011 "no such room"), or `MAX_FAILED_ATTEMPTS`
   * connections in a row never got a welcome (`unreachable`). That one is a server that is down or a room that is gone: a
   * browser doesn't show the 404 a server answers an unknown room with before there is a socket to close.
   */
  readonly onGone?: (why: "no-room" | "unreachable") => void;
  /** An admin of the server blocked this player (close code 4403), from all of it or from this room: no reconnect follows. */
  readonly onBlocked?: (scope: RoomBlockScope) => void;
  /** A connection failed or dropped, and another try follows. */
  readonly onRetry?: () => void;
  /**
   * The server wants its password (none given on this device, or a new one since): true as it says so, false as the socket
   * tries again, which it does by itself once the player has entered it.
   */
  readonly onLocked?: (locked: boolean) => void;
  /** A new keepalive measurement (#1419): the round trip to the room server, whole milliseconds, smoothed. */
  readonly onLatency?: (ms: number) => void;
  readonly deps?: RoomSocketDeps;
}

export class RoomSocket {
  readonly #options: RoomSocketOptions;
  readonly #deps: RoomSocketDeps;
  readonly #access: RoomAccess;
  #socket: WebSocketLike | null = null;
  #timer: unknown = null;
  #attempt = 0;
  /** The least the next reconnect waits, set by `delayNextReconnect` and spent by the next one scheduled. */
  #minNextDelay = 0;
  /** The server's token is being looked up for the next connection. */
  #lookingUp = false;
  /** The server's password is being waited for; calling it stops that. */
  #stopWaiting: (() => void) | null = null;
  #welcomed = false;
  #stopped = false;
  #pingTimer: unknown = null;
  /** When the last ping went out, or null (none on this connection yet). */
  #pingSentAt: number | null = null;
  /**
   * The pings in flight, oldest first, each with its send time or null when its answer no longer measures anything (it
   * was sent before a frozen page or busy worker held the keepalive up). Pongs come back in order on one socket, so each
   * pong answers the oldest; a new ping goes out only when none is in flight (or the old ones were written off), so a
   * late pong is never timed against a newer ping.
   */
  #pingsOut: (number | null)[] = [];
  /** When this socket last heard anything (a pong or a message). */
  #heardAt = 0;
  /** When the keepalive last ran, to tell a late tick (a frozen page) from a silent link. */
  #tickAt = 0;
  #samples: number[] = [];
  /** The ping the room was last told on this connection (a reconnect is a new participant: it starts over). */
  #reported: number | null = null;

  constructor(options: RoomSocketOptions) {
    this.#options = options;
    this.#deps = options.deps ?? defaultSocketDeps();
    this.#access = this.#deps.access ?? noRoomAccess;
  }

  get connected(): boolean {
    return this.#welcomed;
  }

  connect(): void {
    if (this.#stopped || this.#socket || this.#lookingUp || this.#stopWaiting) return;
    const lookup = this.#access.token(this.#options.baseUrl);
    if (!lookup) {
      this.#open(null);
      return;
    }
    this.#lookingUp = true;
    void lookup.then((token) => {
      this.#lookingUp = false;
      if (!this.#stopped) this.#open(token);
    });
  }

  #open(access: string | null): void {
    let socket: WebSocketLike;
    try {
      const url = roomSocketUrl(this.#options.baseUrl, this.#options.roomId);
      socket = new this.#deps.WebSocket(url, ...accessArgs(access));
    } catch {
      this.#scheduleReconnect();
      return;
    }
    this.#socket = socket;
    this.#stopPing();
    socket.onopen = () => {
      const seatKey = this.#options.seatKey?.() ?? null;
      const seatCode = this.#options.seatCode?.() ?? null;
      const roomPassword = this.#options.roomPassword?.() ?? null;
      const hello: ClientMessage = {
        v: ROOM_PROTOCOL_VERSION,
        ch: "room",
        kind: "hello",
        ...(this.#options.token ? { token: this.#options.token } : {}),
        ...(this.#options.name !== undefined ? { name: this.#options.name } : {}),
        ...(this.#options.build ? { build: this.#options.build } : {}),
        ...(this.#options.device ? { device: this.#options.device } : {}),
        ...tokensOf(this.#options.seatTokens),
        ...tableTokensOf(this.#options.tableTokens),
        ...(seatKey ? { seatKey } : {}),
        ...(seatCode ? { seatCode } : {}),
        ...(roomPassword ? { roomPassword } : {}),
        ...(this.#options.follow ? { follow: this.#options.follow } : {}),
        caps: this.#options.caps ?? ["watch"],
      };
      socket.send(JSON.stringify(hello));
    };
    socket.onmessage = (event) => {
      if (this.#socket === socket) this.#heardAt = this.#now();
      if (event.data === ROOM_PONG) {
        if (this.#socket === socket) this.#pong();
        return;
      }
      const message = parseServerMessage(event.data);
      if (!message) return;
      if (message.ch === "room" && message.kind === "welcome") {
        this.#attempt = 0;
        this.#welcomed = true;
        this.#options.onConnection(true);
        if (message.caps.includes("ping")) this.#ping(socket, dropped);
      }
      if (message.ch === "room" && message.kind === "closed") {
        this.#stopped = true;
        this.#options.onClosed?.(message.reason);
      }
      this.#options.onMessage(message);
    };
    const dropped = (event?: unknown): void => {
      if (this.#socket !== socket) return;
      const { code, reason } = (event ?? {}) as { code?: number; reason?: string };
      const replaced = code === REPLACED_CLOSE_CODE;
      const gone = code === NO_SUCH_ROOM_CLOSE_CODE && !this.#welcomed;
      const locked = code === ROOM_ACCESS_CLOSE_CODE;
      const blocked = code === ROOM_BLOCKED_CLOSE_CODE;
      if (replaced || gone || blocked) this.#stopped = true;
      this.#socket = null;
      this.#stopPing();
      if (this.#welcomed) {
        this.#welcomed = false;
        this.#options.onConnection(false);
      }
      if (replaced) this.#options.onReplaced?.();
      else if (gone) this.#options.onGone?.("no-room");
      else if (blocked) this.#options.onBlocked?.(reason === "room" ? "room" : "server");
      else if (locked) this.#awaitPassword(access);
      else this.#scheduleReconnect();
    };
    socket.onclose = dropped;
    socket.onerror = () => {
      // An error is always followed by a close, which carries the code (4000, 1011) that `dropped` reads: closing
      // here makes sure of it, and the close does the rest.
      try {
        socket.close();
      } catch {
        // already closed
      }
    };
  }

  /** A refusal is a dropped connection that waits for the player instead of a timer. */
  #awaitPassword(refused: string | null): void {
    this.#attempt = 0;
    this.#stopWaiting = onceEntered(this.#access, this.#options.baseUrl, refused, () => {
      this.#stopWaiting = null;
      this.#options.onLocked?.(false);
      this.connect();
    });
    this.#options.onLocked?.(true);
  }

  /** Sends a message; false when the socket is not welcomed (nothing was sent). */
  send(message: ClientMessage): boolean {
    const socket = this.#socket;
    if (!socket || !this.#welcomed || socket.readyState !== OPEN) return false;
    try {
      socket.send(JSON.stringify(message));
      return true;
    } catch {
      return false;
    }
  }

  close(): void {
    this.#stopped = true;
    if (this.#timer !== null) this.#deps.clearTimer(this.#timer);
    this.#timer = null;
    this.#stopWaiting?.();
    this.#stopWaiting = null;
    const socket = this.#socket;
    this.#socket = null;
    this.#stopPing();
    const was = this.#welcomed;
    this.#welcomed = false;
    if (socket) {
      socket.onopen = socket.onmessage = socket.onclose = socket.onerror = null;
      try {
        socket.close(1000);
      } catch {
        // already closed
      }
    }
    if (was) this.#options.onConnection(false);
  }

  #now(): number {
    return (this.#deps.now ?? (() => performance.now()))();
  }

  /** Sends a keepalive now and every interval while this socket lasts; an unanswered one with nothing heard drops it. */
  #ping(socket: WebSocketLike, dropped: () => void): void {
    this.#tickAt = this.#now();
    const tick = (): void => {
      this.#pingTimer = null;
      if (this.#socket !== socket || !this.#welcomed) return;
      const now = this.#now();
      const late = now - this.#tickAt > ROOM_PING_INTERVAL_MS * 1.5;
      this.#tickAt = now;
      const sentAt = this.#pingSentAt;
      const inFlight = this.#pingsOut.length > 0;
      if (
        !late &&
        inFlight &&
        sentAt !== null &&
        this.#heardAt <= sentAt &&
        now - this.#heardAt >= 2 * ROOM_PING_INTERVAL_MS
      ) {
        // Half-open: the last ping got no answer and nothing else came either. Close it and go the way of any drop.
        socket.onopen = socket.onmessage = socket.onclose = socket.onerror = null;
        try {
          socket.close(4001, "no keepalive answer");
        } catch {
          // already closed
        }
        dropped();
        return;
      }
      // A late tick writes off what is in flight: its answer would time the freeze, not the link.
      if (late) this.#pingsOut = this.#pingsOut.map(() => null);
      if (late || !inFlight) {
        try {
          socket.send(ROOM_PING);
          this.#pingSentAt = now;
          this.#pingsOut.push(now);
        } catch {
          // Closing: its close event does the rest.
        }
      }
      this.#pingTimer = this.#deps.setTimer(tick, ROOM_PING_INTERVAL_MS);
    };
    tick();
  }

  #pong(): void {
    if (this.#pingsOut.length === 0) return;
    const sentAt = this.#pingsOut.shift();
    if (sentAt === null || sentAt === undefined) return;
    const rtt = Math.min(MAX_PING_MS, Math.max(0, Math.round(this.#now() - sentAt)));
    this.#samples = [...this.#samples, rtt].slice(-PING_SAMPLES);
    const sorted = [...this.#samples].sort((a, b) => a - b);
    const ms = sorted[Math.floor((sorted.length - 1) / 2)]!;
    this.#options.onLatency?.(ms);
    if (latencyWorthReporting(this.#reported, ms) && this.send({ v: 1, ch: "room", kind: "latency", ms })) {
      this.#reported = ms;
    }
  }

  #stopPing(): void {
    if (this.#pingTimer !== null) this.#deps.clearTimer(this.#pingTimer);
    this.#pingTimer = null;
    this.#pingSentAt = null;
    this.#pingsOut = [];
    // A new connection is measured on its own: the old one's samples say nothing about it.
    this.#samples = [];
    this.#reported = null;
  }

  /** The next reconnect waits at least `ms` (the backoff still applies if it is longer), for that one reconnect only. */
  delayNextReconnect(ms: number): void {
    this.#minNextDelay = Math.max(this.#minNextDelay, ms);
  }

  /** `delayNextReconnect` for a `room-busy` refusal: the address's password tries need `ROOM_BUSY_RETRY_MIN_MS` to refill. */
  delayAfterRoomBusy(): void {
    this.delayNextReconnect(ROOM_BUSY_RETRY_MIN_MS + Math.round(ROOM_BUSY_RETRY_JITTER_MS * this.#deps.random()));
  }

  #scheduleReconnect(): void {
    if (this.#stopped || this.#timer !== null) return;
    if (this.#attempt >= MAX_FAILED_ATTEMPTS) {
      this.#stopped = true;
      this.#options.onGone?.("unreachable");
      return;
    }
    this.#options.onRetry?.();
    const delay = Math.max(reconnectDelay(this.#attempt++, this.#deps.random), this.#minNextDelay);
    this.#minNextDelay = 0;
    this.#timer = this.#deps.setTimer(() => {
      this.#timer = null;
      this.connect();
    }, delay);
  }
}

// ---------------------------------------------------------------------------------------------------------------

/**
 * `blocked`: an admin of the server blocked this player. `rejected`: any other 4xx the service will answer the same way
 * again (no /room, origin or Turnstile refused). Neither is retried. `password-required`: a self-hosted server that asks
 * for a password in every room got none (#1454): the host is asked for one and the call is made again with it.
 */
export type CreateRoomFailure =
  | "unavailable"
  | "rate-limited"
  | "disabled"
  | "blocked"
  | "rejected"
  | "password-required";

/** The reason a refusal's body gives, or null. */
async function refusalReason(response: Response): Promise<string | null> {
  try {
    const body = (await response.json()) as { readonly reason?: unknown } | null;
    return typeof body?.reason === "string" ? body.reason : null;
  } catch {
    return null;
  }
}

const saysBlocked = (response: Response, reason: string | null): boolean =>
  response.status === 403 && reason === ROOM_BLOCKED_REASON;

/** The server wants its password: `refused` is the token it turned away, for `onceEntered`. */
export interface RoomLocked {
  readonly ok: false;
  readonly failure: "password";
  readonly refused: string | null;
}

export const isRoomLocked = (answer: { readonly ok: boolean } | RoomLocked): answer is RoomLocked =>
  !answer.ok && "failure" in answer && answer.failure === "password";

export type CreateRoomResult =
  | { readonly ok: true; readonly room: RoomCreated }
  | RoomLocked
  | { readonly ok: false; readonly failure: CreateRoomFailure };

export interface CreateRoomDeps {
  readonly baseUrl: string | null;
  readonly fetch: typeof fetch;
  /** Makes a lobby room (`{ lobby: true }`): the answer then carries the 6-character `code`. */
  readonly lobby?: boolean;
  /** The password the host chose for the lobby room (#1454); only a self-hosted server that has room passwords reads it. */
  readonly password?: string;
  /** This device's tokens for self-hosted servers (`room-access.ts`). Named by every caller, so none forgets it. */
  readonly access: RoomAccess;
}

/** `POST /room`: makes a room and answers its id, host token and first table. */
export async function createRoom(deps: CreateRoomDeps): Promise<CreateRoomResult> {
  if (!deps.baseUrl) return { ok: false, failure: "unavailable" };
  let response: Response;
  let token: string | null;
  try {
    ({ response, token } = await roomServerFetch(deps, deps.baseUrl, "/room", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(deps.lobby ? { lobby: true, ...(deps.password ? { password: deps.password } : {}) } : {}),
      signal: AbortSignal.timeout(ROOM_CALL_TIMEOUT_MS),
    }));
  } catch {
    return { ok: false, failure: "unavailable" };
  }
  if (!response.ok) {
    const reason = await refusalReason(response);
    if (response.status === 429 || reason === "rate-limited") return { ok: false, failure: "rate-limited" };
    if (response.status === 401) return { ok: false, failure: "password", refused: token };
    if (reason === "disabled") return { ok: false, failure: "disabled" };
    if (saysBlocked(response, reason)) return { ok: false, failure: "blocked" };
    if (response.status === 400 && reason === "password-required") return { ok: false, failure: "password-required" };
    // A 4xx other than a timeout or a rate limit is final; a 5xx (or no answer) is worth another try.
    if (response.status >= 400 && response.status < 500 && response.status !== 408) {
      return { ok: false, failure: "rejected" };
    }
    return { ok: false, failure: "unavailable" };
  }
  try {
    const room = (await response.json()) as RoomCreated;
    const valid =
      ROOM_ID_PATTERN.test(room.roomId) && ROOM_TOKEN_PATTERN.test(room.hostToken) && TABLE_ID_PATTERN.test(room.table);
    const codeOk = !deps.lobby || (typeof room.code === "string" && ROOM_CODE_PATTERN.test(room.code));
    return valid && codeOk ? { ok: true, room } : { ok: false, failure: "unavailable" };
  } catch {
    return { ok: false, failure: "unavailable" };
  }
}

// ---------------------------------------------------------------------------------------------------------------

/** A code is 6 characters of the transfer alphabet (the server's `CODE_ALPHABET`: no 0, 1, I, L or O). */
export const ROOM_CODE_PATTERN = /^[2-9A-HJKMNP-Z]{6}$/;

/** A room code typed or pasted: case, dashes and spaces ignored. Null when it is not shaped like one. */
export function normalizeRoomCode(text: string): string | null {
  const code = text.replace(/[\s-]+/g, "").toUpperCase();
  return ROOM_CODE_PATTERN.test(code) ? code : null;
}

/** What a join names: a room code (to look up) or a room id (a link's own), null when it is neither. */
export function parseJoinTarget(
  text: string,
): { readonly code: string; readonly seatCode?: string } | { readonly roomId: string } | null {
  const trimmed = text.trim();
  if (ROOM_ID_PATTERN.test(trimmed)) return { roomId: trimmed };
  // A room code with the claim code that moves a seat (#886): the separator is what tells it from a room code in parts.
  const pair = /^([0-9A-Za-z]{6})[\s-]+([0-9A-Za-z]{6})$/.exec(trimmed);
  if (pair) {
    const code = normalizeRoomCode(pair[1]!);
    const seatCode = normalizeRoomCode(pair[2]!);
    return code && seatCode ? { code, seatCode } : null;
  }
  const code = normalizeRoomCode(trimmed);
  return code ? { code } : null;
}

/** The text `parseJoinTarget` reads back: `ABC123`, or `ABC123-7K4PQ2` with a claim code. */
export const joinTextOf = (target: { readonly code: string; readonly seatCode?: string }): string =>
  target.seatCode ? `${target.code}-${target.seatCode}` : target.code;

export type ResolveCodeFailure = "not-found" | "rate-limited" | "blocked" | "unavailable";

export type ResolveCodeResult =
  | { readonly ok: true; readonly roomId: string }
  | RoomLocked
  | { readonly ok: false; readonly failure: ResolveCodeFailure };

/** `GET /room/code/:code`: the room a code opens, or why not (404: unknown, expired or closed; 429: too many lookups). */
export async function resolveRoomCode(deps: CreateRoomDeps, code: string): Promise<ResolveCodeResult> {
  if (!deps.baseUrl) return { ok: false, failure: "unavailable" };
  let response: Response;
  let token: string | null;
  try {
    ({ response, token } = await roomServerFetch(deps, deps.baseUrl, `/room/code/${encodeURIComponent(code)}`, {
      signal: AbortSignal.timeout(ROOM_CALL_TIMEOUT_MS),
    }));
  } catch {
    return { ok: false, failure: "unavailable" };
  }
  if (response.status === 404) return { ok: false, failure: "not-found" };
  if (response.status === 401) return { ok: false, failure: "password", refused: token };
  if (response.status === 429) return { ok: false, failure: "rate-limited" };
  if (!response.ok) {
    return { ok: false, failure: saysBlocked(response, await refusalReason(response)) ? "blocked" : "unavailable" };
  }
  try {
    const body = (await response.json()) as Partial<RoomCodeResolved>;
    return typeof body.roomId === "string" && ROOM_ID_PATTERN.test(body.roomId)
      ? { ok: true, roomId: body.roomId }
      : { ok: false, failure: "unavailable" };
  } catch {
    return { ok: false, failure: "unavailable" };
  }
}
