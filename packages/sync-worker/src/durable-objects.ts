/**
 * The Durable Object classes, as thin wrappers: they turn an internal request from the Worker into a call on the
 * logic classes. They use the legacy `constructor(state, env)` + `fetch()` shape and do not import
 * `cloudflare:workers`, so tests construct them directly. The Worker passes its clock in an `X-Now` header so a test
 * clock reaches the object; a missing header falls back to the real time.
 */

import { clientKey } from "./client-key.js";
import {
  ACCOUNT_ID_PATTERN,
  cleanDeviceInfo,
  cleanDeviceName,
  DEVICE_ID_PATTERN,
  MIN_ACCOUNT_SECRET_LENGTH,
} from "./account-protocol.js";
import { clerkSecretOf, removeAccountData } from "./account-delete.js";
import { removeMethod } from "./account-methods.js";
import { AppGrantLogic } from "./app-grant.js";
import { AccountDirectoryLogic, AccountLogic, DELETE_RETRY_MS } from "./account.js";
import type { DirectoryStateLike, DurableObjectStateLike, Env, GameRoomStateLike, WebSocketLike } from "./env.js";
import {
  type AcceptedListPass,
  DEFAULT_GAME_ROOM_LIMITS,
  GameRoomLogic,
  type RoomCodeHooks,
  type RoomDirectoryHooks,
  type RoomSocket,
} from "./game-room.js";
import { parseGlobalResult } from "./global-protocol.js";
import { GlobalStatsLogic } from "./global-stats.js";
import { PROOF_HEADER } from "./protocol.js";
import { ROOM_SUBPROTOCOL } from "./room-access-protocol.js";
import { ROOM_PING, ROOM_PONG, type ChatLine, type Participant } from "./room-protocol.js";
import { RateLimiterLogic, type RoomRateLimits } from "./rate-limiter.js";
import { ReplayQuotaLogic } from "./replay-quota.js";
import type { RoomAdminView, RoomPersonRemoved } from "./room-admin-view.js";
import { RoomCodeLogic } from "./room-code-store.js";
import {
  LIVE_PING,
  LIVE_PONG,
  LIVE_ROOMS_SOCKET_PATH,
  LIVE_SOCKETS_PER_CLIENT,
  parseLiveMatchQuery,
  type LiveMatchAnswer,
} from "./room-directory-protocol.js";
import { cleanLiveInput, LiveRoomSockets, RoomDirectoryLogic } from "./room-directory.js";
import { RoomLogic } from "./room.js";
import { publicServerPassKey, serverPassesOn } from "./server-pass.js";
import { LISTING_SERVER_ID, readServerPass, serverPassKey } from "./server-pass-protocol.js";
import { DEFAULT_MAX_SPACE_BYTES } from "./sync-protocol.js";
import { SyncSpaceLogic, type SyncOutcome } from "./sync-space.js";

const nowOf = (request: Request): number => {
  const header = Number(request.headers.get("X-Now"));
  return Number.isFinite(header) && header > 0 ? header : Date.now();
};

/** The password a lobby room is created with (#1454): percent-encoded in an internal header, so any text travels. */
const passwordOf = (request: Request): string | undefined => {
  const header = request.headers.get("X-Room-Password");
  if (header === null) return undefined;
  try {
    return decodeURIComponent(header);
  } catch {
    return undefined;
  }
};

/**
 * The page's end of a new socket. A page with a password kept for a self-hosted server at this address offers
 * subprotocols, and a browser hangs up on a server that then names none.
 */
function socketAnswer(request: Request, socket: WebSocketLike): Response {
  const offered = request.headers.get("Sec-WebSocket-Protocol")?.split(",") ?? [];
  const named = offered.some((protocol) => protocol.trim() === ROOM_SUBPROTOCOL);
  const headers = named ? { "Sec-WebSocket-Protocol": ROOM_SUBPROTOCOL } : {};
  return new Response(null, { status: 101, webSocket: socket, headers } as ResponseInit);
}

export class TransferRoom {
  private readonly room: RoomLogic;

  constructor(state: DurableObjectStateLike, _env?: unknown) {
    this.room = new RoomLogic(state.storage);
  }

  async fetch(request: Request): Promise<Response> {
    const { pathname } = new URL(request.url);
    const proof = request.headers.get(PROOF_HEADER) ?? "";
    const now = nowOf(request);
    if (pathname === "/store") {
      const body = new Uint8Array(await request.arrayBuffer());
      const ttl = Number(request.headers.get("X-Ttl"));
      const stored = await this.room.store(proof, body, now, ttl);
      return stored ? Response.json(stored, { status: 201 }) : new Response(null, { status: 409 });
    }
    if (pathname === "/claim") {
      const result = await this.room.claim(proof, now);
      return result.ok ? new Response(result.body as BodyInit) : new Response(null, { status: 404 });
    }
    return new Response(null, { status: 404 });
  }

  async alarm(): Promise<void> {
    await this.room.expire();
  }
}

export class RateLimiter {
  private readonly limiter: RateLimiterLogic;

  /** Cloudflare passes its env here; `rooms` is only for a self-hosted server that sets its own room allowances. */
  constructor(state: DurableObjectStateLike, _env?: unknown, rooms?: RoomRateLimits) {
    this.limiter = new RateLimiterLogic(state.storage, rooms);
  }

  async fetch(request: Request): Promise<Response> {
    const { pathname, searchParams } = new URL(request.url);
    const now = nowOf(request);
    if (pathname === "/upload") {
      const result = await this.limiter.takeUpload(now);
      return result.ok ? Response.json({ retryAfterMs: 0 }) : Response.json(result, { status: 429 });
    }
    if (pathname === "/attempt") {
      const result = await this.limiter.reserveAttempt(now);
      return result.ok ? Response.json({ retryAfterMs: 0 }) : Response.json(result, { status: 429 });
    }
    if (pathname === "/sync-attempt") {
      const result = await this.limiter.reserveSync(now, searchParams.get("space") ?? "");
      return result.ok ? Response.json({ retryAfterMs: 0 }) : Response.json(result, { status: 429 });
    }
    if (pathname === "/sync-refund") {
      const rows = Number(searchParams.get("rows"));
      await this.limiter.refundSync(now, searchParams.get("space") ?? "", Number.isFinite(rows) ? rows : 0, now);
      return Response.json({ ok: true });
    }
    if (pathname === "/sync-create") {
      const result = await this.limiter.reserveCreate(now);
      return result.ok ? Response.json({ retryAfterMs: 0 }) : Response.json(result, { status: 429 });
    }
    if (pathname === "/sync-create-release") {
      await this.limiter.releaseCreate(now, now);
      return Response.json({ ok: true });
    }
    if (pathname === "/global-result" || pathname === "/global-read") {
      const result =
        pathname === "/global-result" ? await this.limiter.takeGlobalResult(now) : this.limiter.takeGlobalRead(now);
      return result.ok ? Response.json({ retryAfterMs: 0 }) : Response.json(result, { status: 429 });
    }
    if (pathname === "/replay-upload") {
      const result = await this.limiter.takeReplayUpload(now);
      return result.ok ? Response.json({ retryAfterMs: 0 }) : Response.json(result, { status: 429 });
    }
    if (pathname === "/room-create") {
      const result = await this.limiter.takeRoomCreate(now);
      return result.ok ? Response.json({ retryAfterMs: 0 }) : Response.json(result, { status: 429 });
    }
    if (pathname === "/auth-session") {
      const result = await this.limiter.takeAuthSession(now);
      return result.ok ? Response.json({ retryAfterMs: 0 }) : Response.json(result, { status: 429 });
    }
    if (pathname === "/auth-read") {
      const result = this.limiter.takeAuthRead(now);
      return result.ok ? Response.json({ retryAfterMs: 0 }) : Response.json(result, { status: 429 });
    }
    if (pathname === "/room-lookup") {
      const result = this.limiter.takeRoomLookup(now);
      return result.ok ? Response.json({ retryAfterMs: 0 }) : Response.json(result, { status: 429 });
    }
    if (pathname === "/room-match") {
      const result = this.limiter.takeRoomMatch(now);
      return result.ok ? Response.json({ retryAfterMs: 0 }) : Response.json(result, { status: 429 });
    }
    if (pathname === "/refund") {
      await this.limiter.refund(now, now);
      return Response.json({ ok: true });
    }
    return new Response(null, { status: 404 });
  }

  async alarm(): Promise<void> {
    await this.limiter.sweep(Date.now());
  }
}

function outcomeResponse(outcome: SyncOutcome<unknown>, okStatus = 200): Response {
  if (outcome.ok) {
    return Response.json(outcome.value, { status: okStatus, headers: { "X-Rows-Written": String(outcome.rows) } });
  }
  return Response.json({ reason: outcome.reason, retryAfterMs: outcome.retryAfterMs ?? 0 }, { status: outcome.status });
}

/**
 * One sync space. The Worker authenticates nothing itself: it forwards the bearer token in `Authorization` and the
 * object checks it against the stored hash. `X-Max-Bytes` carries the Worker's MAX_SPACE_BYTES var.
 */
export class SyncSpace {
  private readonly space: SyncSpaceLogic;

  constructor(state: DurableObjectStateLike, _env?: unknown) {
    this.space = new SyncSpaceLogic(state.storage);
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    const now = nowOf(request);
    const token = /^Bearer (\S+)$/i.exec(request.headers.get("Authorization") ?? "")?.[1] ?? "";
    const declared = Number(request.headers.get("X-Max-Bytes"));
    const maxBytes = Number.isFinite(declared) && declared > 0 ? declared : DEFAULT_MAX_SPACE_BYTES;
    if (url.pathname === "/create") {
      const outcome = await this.space.create(token, now, maxBytes, request.headers.has("X-Existing-Only"));
      return outcomeResponse(outcome, outcome.ok && outcome.created ? 201 : 200);
    }
    if (url.pathname === "/info") return outcomeResponse(await this.space.info(token, now, maxBytes));
    if (url.pathname === "/changes") {
      const since = url.searchParams.get("since");
      return outcomeResponse(await this.space.changes(token, since === null ? 0 : Number(since), now));
    }
    if (url.pathname === "/batch") {
      return outcomeResponse(await this.space.batch(token, await request.text(), now, maxBytes));
    }
    if (url.pathname === "/wipe") {
      const outcome = await this.space.wipe(token, now);
      return outcome.ok ? new Response(null, { status: 204 }) : outcomeResponse(outcome);
    }
    // Account deletion only: the Worker's sync routes never map to this path.
    if (url.pathname === "/retire") {
      const outcome = await this.space.retire(token, now);
      return outcome.ok ? new Response(null, { status: 204 }) : outcomeResponse(outcome);
    }
    return new Response(null, { status: 404 });
  }

  async alarm(): Promise<void> {
    await this.space.expire();
  }
}

/**
 * The global win rate store: one instance, named "global". Its input is a body the Worker already validated, but it is
 * parsed again here, so no caller can write a row the protocol would refuse.
 */
export class GlobalStats {
  private readonly stats: GlobalStatsLogic;

  constructor(state: DurableObjectStateLike, _env?: unknown) {
    this.stats = new GlobalStatsLogic(state.storage);
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    const now = nowOf(request);
    if (url.pathname === "/result" && request.method === "POST") {
      let parsed;
      try {
        parsed = parseGlobalResult(JSON.parse(await request.text()));
      } catch {
        parsed = null;
      }
      if (!parsed) return Response.json({ reason: "bad-request" }, { status: 400 });
      const outcome = await this.stats.record(parsed, now);
      if (outcome.ok) return Response.json({ counted: outcome.counted });
      return Response.json(outcome, { status: outcome.reason === "full" ? 507 : 429 });
    }
    if (url.pathname === "/stats") return Response.json(await this.stats.stats(now));
    if (url.pathname === "/cards") {
      const cards = await this.stats.cards(url.searchParams.get("villain") ?? "");
      return cards ? Response.json(cards) : new Response(null, { status: 404 });
    }
    return new Response(null, { status: 404 });
  }

  async alarm(): Promise<void> {
    await this.stats.expire(Date.now());
  }
}

/**
 * The daily cap on replay uploads across the whole account: one instance, named "replays". `/take` carries the cap in
 * `X-Max`; `/refund` carries in `X-Taken-At` the clock value the slot was taken with.
 */
export class ReplayQuota {
  private readonly quota: ReplayQuotaLogic;

  constructor(state: DurableObjectStateLike, _env?: unknown) {
    this.quota = new ReplayQuotaLogic(state.storage);
  }

  async fetch(request: Request): Promise<Response> {
    const { pathname } = new URL(request.url);
    const now = nowOf(request);
    if (pathname === "/take") {
      const max = Number(request.headers.get("X-Max"));
      const result = await this.quota.take(now, Number.isFinite(max) ? max : 0);
      return result.ok ? Response.json({ retryAfterMs: 0 }) : Response.json(result, { status: 429 });
    }
    if (pathname === "/refund") {
      await this.quota.refund(Number(request.headers.get("X-Taken-At")), now);
      return Response.json({ ok: true });
    }
    return new Response(null, { status: 404 });
  }
}

/**
 * One lobby room code (docs/live-game-rooms.md section 8), named by the code. `/claim` carries the room id and expiry in
 * `X-Room-Id` and `X-Expires` (409 when a live mapping holds the code), `/resolve` answers `{ roomId }` or 404, `/refresh`
 * and `/release` come from the room itself and need its id.
 */
export class RoomCode {
  private readonly codes: RoomCodeLogic;

  constructor(state: DurableObjectStateLike, _env?: unknown) {
    this.codes = new RoomCodeLogic(state.storage);
  }

  async fetch(request: Request): Promise<Response> {
    const { pathname } = new URL(request.url);
    const now = nowOf(request);
    const roomId = request.headers.get("X-Room-Id") ?? "";
    const expires = Number(request.headers.get("X-Expires"));
    if (pathname === "/claim") {
      if (!roomId || !Number.isFinite(expires)) return new Response(null, { status: 400 });
      return new Response(null, { status: (await this.codes.claim(roomId, expires, now)) ? 201 : 409 });
    }
    if (pathname === "/resolve") {
      const found = await this.codes.resolve(now);
      return found ? Response.json({ roomId: found }) : new Response(null, { status: 404 });
    }
    if (pathname === "/refresh") {
      if (!roomId || !Number.isFinite(expires)) return new Response(null, { status: 400 });
      return new Response(null, { status: (await this.codes.refresh(roomId, expires)) ? 204 : 404 });
    }
    if (pathname === "/release") {
      return new Response(null, { status: (await this.codes.release(roomId)) ? 204 : 404 });
    }
    return new Response(null, { status: 404 });
  }

  async alarm(): Promise<void> {
    await this.codes.expire(Date.now());
  }
}

/**
 * The opt-in "Live now" list: one instance, named "live". `/upsert` (a room publishes its entry as JSON), `/remove`
 * (the room's code in `X-Code`) and `/list` (the newest entries). Only the Worker and the rooms call it.
 */
export class RoomDirectory {
  private readonly directory: RoomDirectoryLogic;
  private readonly sockets: LiveRoomSockets;

  constructor(
    private readonly state: DirectoryStateLike,
    env?: Env,
  ) {
    this.sockets = new LiveRoomSockets(() => state.getWebSockets?.() ?? []);
    // `LIVE_LIST` is only ever "false" on a self-hosted server whose owner turned the list off (#1454); read at each use.
    this.directory = new RoomDirectoryLogic(
      state.storage,
      (rooms) => this.sockets.send(rooms),
      () => env?.LIVE_LIST === "false",
    );
    // A ping gets its pong without waking a hibernating directory.
    const { WebSocketRequestResponsePair: Pair } = globalThis as unknown as {
      WebSocketRequestResponsePair?: new (request: string, response: string) => unknown;
    };
    if (Pair) state.setWebSocketAutoResponse?.(new Pair(LIVE_PING, LIVE_PONG));
  }

  async fetch(request: Request): Promise<Response> {
    const { pathname } = new URL(request.url);
    const now = nowOf(request);
    if (pathname === LIVE_ROOMS_SOCKET_PATH) {
      if (request.headers.get("Upgrade")?.toLowerCase() !== "websocket") return new Response(null, { status: 426 });
      const ip = clientKey(request.headers.get("CF-Connecting-IP") ?? "unknown");
      const refused = this.admitSocket(ip);
      if (refused !== null) return new Response(null, { status: refused });
      const { WebSocketPair } = globalThis as unknown as {
        WebSocketPair: new () => { 0: WebSocketLike; 1: WebSocketLike };
      };
      const pair = new WebSocketPair();
      await this.acceptSocket(pair[1], ip, now);
      return socketAnswer(request, pair[0]);
    }
    if (pathname === "/upsert" && request.method === "POST") {
      const input = cleanLiveInput(await request.json().catch(() => null));
      if (!input) return new Response(null, { status: 400 });
      await this.directory.upsert(input, now);
      return new Response(null, { status: 204 });
    }
    if (pathname === "/remove" && request.method === "POST") {
      await this.directory.remove(request.headers.get("X-Code") ?? "", now);
      return new Response(null, { status: 204 });
    }
    if (pathname === "/list") return Response.json({ rooms: await this.directory.list(now) });
    if (pathname === "/match") {
      const ask = parseLiveMatchQuery(new URL(request.url).searchParams);
      if (!ask) return new Response(null, { status: 400 });
      return Response.json({ rooms: await this.directory.match(ask, now) } satisfies LiveMatchAnswer);
    }
    return new Response(null, { status: 404 });
  }

  /**
   * Whether a live-list socket from this client address may open: 503 at the socket cap, 429 when the client already
   * holds its few (so one page cannot fill the cap), else null. The self-hosted room server (`@mc/room-server`) calls
   * this and `acceptSocket` for its own upgrades.
   */
  admitSocket(ip: string): 503 | 429 | null {
    if (!this.sockets.hasRoom()) return 503;
    if (this.sockets.countFor(ip) >= LIVE_SOCKETS_PER_CLIENT) return 429;
    return null;
  }

  /** Takes an admitted socket and sends it the list as it stands. */
  async acceptSocket(ws: WebSocketLike, ip: string, now: number): Promise<void> {
    ws.serializeAttachment({ ip });
    this.state.acceptWebSocket?.(ws);
    this.sockets.send(await this.directory.list(now), ws);
  }

  /**
   * Sends every open live-list socket the list as it stands now. The self-hosted room server (`@mc/room-server`) calls this
   * when its owner turns Live now on or off while it runs (#1454); sockets stay open, the list is empty while it is off.
   */
  async refreshSockets(now: number): Promise<void> {
    this.sockets.send(await this.directory.list(now));
  }

  /** Clients send nothing but `ping`, which the runtime answers itself; anything else closes the socket. */
  async webSocketMessage(ws: WebSocketLike, message?: string | ArrayBuffer): Promise<void> {
    if (message === LIVE_PING) return;
    try {
      ws.close(1008, "unexpected message");
    } catch {
      // Already closed.
    }
  }

  async webSocketClose(ws: WebSocketLike, code?: number, reason?: string): Promise<void> {
    try {
      ws.close(code && code >= 1000 && code < 5000 && code !== 1005 && code !== 1006 ? code : 1000, reason);
    } catch {
      // Already closed.
    }
  }

  async webSocketError(ws: WebSocketLike): Promise<void> {
    try {
      ws.close(1011, "error");
    } catch {
      // Already closed.
    }
  }

  async alarm(): Promise<void> {
    await this.directory.expire(Date.now());
  }
}

/** The room's calls to the directory; absent when the Worker has no `ROOM_DIRECTORY` binding (nothing is listed). */
function directoryHooks(env: Env | undefined): RoomDirectoryHooks | undefined {
  const ns = env?.ROOM_DIRECTORY;
  if (!ns) return undefined;
  const stub = () => ns.get(ns.idFromName("live"));
  return {
    async upsert(entry) {
      const res = await stub().fetch(
        new Request("https://directory/upsert", { method: "POST", body: JSON.stringify(entry) }),
      );
      if (!res.ok) throw new Error(`room directory upsert failed: ${res.status}`);
    },
    async remove(code) {
      const res = await stub().fetch(
        new Request("https://directory/remove", { method: "POST", headers: { "X-Code": code } }),
      );
      if (!res.ok) throw new Error(`room directory remove failed: ${res.status}`);
    },
  };
}

const positive = (value: string | undefined, fallback: number): number => {
  const parsed = Number.parseInt(value ?? "", 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
};

/** The room's calls to its code's directory entry; absent when the Worker has no `ROOM_CODE` binding. */
function codeHooks(env: Env | undefined): RoomCodeHooks | undefined {
  const ns = env?.ROOM_CODE;
  if (!ns) return undefined;
  // A failed call (an error status, not a 404 for a code that is not ours) is tried once more, then thrown for the
  // room to ignore: the directory entry has a margin past the room's expiry, so a miss costs nothing at once.
  const call = async (path: string, code: string, roomId: string, expiresAt?: number) => {
    for (let attempt = 0; ; attempt++) {
      const res = await ns.get(ns.idFromName(code)).fetch(
        new Request(`https://code${path}`, {
          method: "POST",
          headers: { "X-Room-Id": roomId, ...(expiresAt === undefined ? {} : { "X-Expires": String(expiresAt) }) },
        }),
      );
      if (res.ok || res.status === 404) return;
      if (attempt === 1) throw new Error(`room code ${path} failed: ${res.status}`);
    }
  };
  return {
    refresh: (code, roomId, expiresAt) => call("/refresh", code, roomId, expiresAt),
    release: (code, roomId) => call("/release", code, roomId),
  };
}

/** Checks a `listPass` (#1598): made by this service for `LISTING_SERVER_ID` and an account, not run out. Answers its player, its id and its expiry. */
export function listPassVerifier(env: Env): (pass: string, now: number) => Promise<AcceptedListPass | null> {
  return async (pass, now) => {
    const key = await serverPassKey(await publicServerPassKey(env));
    if (!key) return null;
    const claims = await readServerPass(pass, { key, server: LISTING_SERVER_ID, now });
    return claims?.via === "account" ? { player: claims.player, id: claims.id, expiresAt: claims.expiresAt } : null;
  };
}

/** The tag a room socket is accepted with, carrying the address the Worker saw; tags outlive hibernation. */
const ADDRESS_TAG = "ip:";

/**
 * One live game room (docs/live-game-rooms.md), named by its room id. The Worker's `/create` call makes it; `/ws`
 * takes a WebSocket through the Hibernation API, so an idle room costs no duration. Each socket's participant rides
 * in its attachment, which is what lets a woken room know who is connected.
 */
export class GameRoom {
  private readonly room: GameRoomLogic;
  private readonly state: GameRoomStateLike;
  private readonly maxSockets: number;
  private readonly adapted = new WeakMap<WebSocketLike, RoomSocket>();

  constructor(state: GameRoomStateLike, env?: Env) {
    this.state = state;
    const maxParticipants = positive(env?.MAX_ROOM_PARTICIPANTS, DEFAULT_GAME_ROOM_LIMITS.maxParticipants);
    // Sockets that have not said hello yet are not participants; this bounds them.
    this.maxSockets = maxParticipants + 5;
    this.room = new GameRoomLogic(
      state.storage,
      {
        maxParticipants,
        maxMessageBytes: positive(env?.MAX_ROOM_MESSAGE_BYTES, DEFAULT_GAME_ROOM_LIMITS.maxMessageBytes),
        maxLogBytes: positive(env?.MAX_ROOM_LOG_BYTES, DEFAULT_GAME_ROOM_LIMITS.maxLogBytes),
        // Host migration (#884). The LAN room server shares this wrapper and turns it off (host-migration.md 2.1).
        hostMigration: env?.HOST_MIGRATION !== "false",
        listAll: env?.LIST_ALL_ROOMS === "true",
        adminReadsChat: env?.ADMIN_READS_CHAT === "true",
        roomPasswords: env?.ROOM_PASSWORDS === "true",
        // Read at each use, like the list: the rule applies to the host of a room that is already open too (#1454).
        get roomsNeedPassword() {
          return env?.ROOMS_NEED_PASSWORD === "true";
        },
        // Read at each use: a self-hosted server's owner can change both while rooms are open (#1454).
        get welcome() {
          return env?.WELCOME_MESSAGE ?? "";
        },
        get allowedMods() {
          return env?.ROOM_MODS === undefined ? null : env.ROOM_MODS.split(",").filter((id) => id !== "");
        },
        // Read at each use: a self-hosted server's owner can turn the list on or off while rooms are open (#1454).
        get liveList() {
          return env?.LIVE_LIST !== "false";
        },
        // Listing a room on the official server needs an account (#1598); a LAN or self-hosted server lists without one.
        ...(env && serverPassesOn(env) && env.LIST_ALL_ROOMS !== "true"
          ? { verifyListPass: listPassVerifier(env) }
          : {}),
      },
      undefined,
      codeHooks(env),
      directoryHooks(env),
    );
    for (const ws of state.getWebSockets()) this.room.restore(this.socketOf(ws));
    // The room socket's keepalive (#1419) gets its pong without waking a hibernating room.
    const { WebSocketRequestResponsePair: Pair } = globalThis as unknown as {
      WebSocketRequestResponsePair?: new (request: string, response: string) => unknown;
    };
    if (Pair) state.setWebSocketAutoResponse?.(new Pair(ROOM_PING, ROOM_PONG));
  }

  private socketOf(ws: WebSocketLike): RoomSocket {
    const state = this.state;
    let socket = this.adapted.get(ws);
    if (!socket) {
      socket = {
        send: (text) => ws.send(text),
        close: (code, reason) => ws.close(code, reason),
        getParticipant: () => (ws.deserializeAttachment() as Participant | null) ?? null,
        setParticipant: (participant) => ws.serializeAttachment(participant),
        clearParticipant: () => ws.serializeAttachment(null),
        // The self-hosted room server's sockets know where they came from. A Durable Object's is told by the Worker when it
        // is accepted, and keeps it as a tag, which outlives hibernation (the `ip:` tag, see `fetch`).
        get address() {
          const known = (ws as { address?: string }).address;
          return (
            known ??
            state
              .getTags?.(ws)
              .find((tag) => tag.startsWith(ADDRESS_TAG))
              ?.slice(ADDRESS_TAG.length)
          );
        },
        // The server pass's player, on the self-hosted room server's sockets (an object with the pass's `player`).
        get player() {
          const known = (ws as { player?: { player?: string } | string }).player;
          return typeof known === "string" ? known : known?.player;
        },
      };
      this.adapted.set(ws, socket);
    }
    return socket;
  }

  async fetch(request: Request): Promise<Response> {
    const { pathname } = new URL(request.url);
    if (pathname === "/create" && request.method === "POST") {
      const code = request.headers.get("X-Code");
      const created = await this.room.create(
        request.headers.get("X-Host-Hash") ?? "",
        nowOf(request),
        code ? { code, roomId: request.headers.get("X-Room-Id") ?? "" } : undefined,
        passwordOf(request),
      );
      return new Response(null, { status: created ? 201 : 409 });
    }
    if (pathname === "/door" && request.method === "POST") {
      // The Worker validated and re-wrote the body; the address is the one it saw (a client cannot set this header: the
      // Worker builds this request itself).
      let password: unknown;
      try {
        password = ((await request.json()) as { password?: unknown } | null)?.password;
      } catch {
        password = undefined;
      }
      const address = request.headers.get("X-Client-Address") ?? undefined;
      const answer = await this.room.door(password, address);
      return Response.json(answer.body, { status: answer.status });
    }
    if (pathname.endsWith("/ws")) {
      if (!(await this.room.exists())) return new Response(null, { status: 404 });
      if (request.headers.get("Upgrade")?.toLowerCase() !== "websocket") return new Response(null, { status: 426 });
      if (!this.makeRoomForSocket()) return new Response(null, { status: 503 });
      const { WebSocketPair } = globalThis as unknown as {
        WebSocketPair: new () => { 0: WebSocketLike; 1: WebSocketLike };
      };
      const pair = new WebSocketPair();
      // The Worker passes the address it saw (`X-Client-Address`, which a client cannot set: the Worker writes it), kept as a tag
      // so a woken room still knows it. Only the room's block of a removed person uses it.
      const address = request.headers.get("X-Client-Address");
      this.state.acceptWebSocket(pair[1], address ? [`${ADDRESS_TAG}${address.slice(0, 200)}`] : undefined);
      return socketAnswer(request, pair[0]);
    }
    return new Response(null, { status: 404 });
  }

  /**
   * Whether a new socket may join: 404 when nobody created this room, 503 when every socket is a participant at the
   * cap, else null. The self-hosted room server (`@mc/room-server`) calls this before its own upgrade.
   */
  async admitSocket(): Promise<404 | 503 | null> {
    if (!(await this.room.exists())) return 404;
    return this.makeRoomForSocket() ? null : 503;
  }

  /** The room as its server's owner sees it; only the self-hosted room server calls this and the rest below (issue #1454). */
  adminView(): Promise<RoomAdminView | null> {
    return this.room.adminView();
  }

  adminChat(): Promise<readonly ChatLine[] | null> {
    return this.room.adminChat();
  }

  adminRemoveChatLine(line: Pick<ChatLine, "from" | "at" | "text">): Promise<ChatLine | null> {
    return this.room.adminRemoveChatLine(line);
  }

  adminRemovePerson(id: string): Promise<RoomPersonRemoved | null> {
    return this.room.adminRemovePerson(id);
  }

  adminModsChanged(): Promise<void> {
    return this.room.adminModsChanged();
  }

  adminClose(): Promise<boolean> {
    return this.room.adminClose();
  }

  adminSetName(name: string | null): Promise<boolean> {
    return this.room.adminSetName(name);
  }

  adminSetPassword(password: string | null): Promise<boolean> {
    return this.room.adminSetPassword(password);
  }

  /**
   * At the socket cap, drops one socket that never said hello to make room (so idle strangers cannot lock the host
   * out); false when every socket is a participant.
   */
  private makeRoomForSocket(): boolean {
    const open = this.state.getWebSockets();
    if (open.length < this.maxSockets) return true;
    const stranger = open.find((ws) => !ws.deserializeAttachment());
    if (!stranger) return false;
    try {
      stranger.close(1013, "busy");
    } catch {
      // Already closing.
    }
    return true;
  }

  async webSocketMessage(ws: WebSocketLike, message: string | ArrayBuffer): Promise<void> {
    await this.room.message(this.socketOf(ws), message);
  }

  async webSocketClose(ws: WebSocketLike, code?: number, reason?: string): Promise<void> {
    await this.room.close(this.socketOf(ws));
    try {
      ws.close(code && code >= 1000 && code < 5000 && code !== 1005 && code !== 1006 ? code : 1000, reason);
    } catch {
      // Already closed.
    }
  }

  async webSocketError(ws: WebSocketLike): Promise<void> {
    await this.room.close(this.socketOf(ws));
  }

  async alarm(): Promise<void> {
    await this.room.alarm(Date.now());
  }
}

const unauthorized = () => Response.json({ reason: "unauthorized" }, { status: 401 });
const deleting = () => Response.json({ reason: "deleting" }, { status: 409 });

/**
 * One account (GitHub issue #1159), named by its `accountId`; the Worker passes the id in `X-Account-Id` and the
 * device session in `Authorization`. `ACCOUNT_KEY_SECRET` (and `_PREVIOUS`, during a rotation) come from the object's
 * own env, never over a request; a secret shorter than MIN_ACCOUNT_SECRET_LENGTH makes every route 500.
 *   POST /open {identity, device}   sign a device in (creates the account first time): 201 AccountSession
 *   GET /devices                    200 DeviceList
 *   PATCH /devices/<id> {name}      200 DeviceList, 404 no such device
 *   DELETE /devices/<id>            204, 404 no such device
 *   DELETE /devices?others=1        200 DeviceList of this device alone (every other device signed out)
 *   POST /delete/begin              200 {accountId, spaceId, spaceToken, identities}, marking the account deleting
 *                                   (repeatable) and setting the retry alarm
 *   POST /delete/finish             204, clearing every row; 401 unless deletion began (or it already finished)
 *   POST /delete/resume             200 plan, for a Clerk sign-in the Worker verified; 404 unless deleting
 *   POST /delete/complete           204, clearing every row, for the same caller; 404 unless deleting
 * The alarm (an hour after the last begin) finishes a deletion nobody did: wipe space, delete Clerk users, forget
 * identities and clear, through the same `removeAccountData` as the route, with the object's own bindings.
 *   POST /authorize                 `X-Space-Id`: 200 {spaceToken} when the session may use that space
 * A bad, unknown or signed-out session is 401 on everything but `/open`, and `/authorize` answers 401 for a wrong
 * space too. A valid session of an account being deleted is 409 on every route but the delete ones, and `/open` of such
 * an account is 409 with `{reason: "deleting"}`; `/open` of a deleted account (its tombstone) is 410 with
 * `{reason: "deleted"}` (any other refusal of `/open` is a bare 409).
 */
export class Account {
  private readonly account: AccountLogic;
  private readonly secretOk: boolean;
  private readonly env: Env | undefined;
  private readonly storage: DurableObjectStateLike["storage"];

  /** The last queued sign-in method removal: they run one at a time (see `removeSignInMethod`). */
  private removals: Promise<unknown> = Promise.resolve();

  constructor(state: DurableObjectStateLike, env?: Env) {
    this.env = env;
    this.storage = state.storage;
    const secret = env?.ACCOUNT_KEY_SECRET ?? "";
    this.secretOk = secret.length >= MIN_ACCOUNT_SECRET_LENGTH;
    this.account = new AccountLogic(state.storage, secret, env?.ACCOUNT_KEY_SECRET_PREVIOUS ?? "");
  }

  async fetch(request: Request): Promise<Response> {
    if (!this.secretOk) return new Response(null, { status: 500 });
    const { pathname, searchParams } = new URL(request.url);
    const now = nowOf(request);
    const accountId = request.headers.get("X-Account-Id") ?? "";
    const token = /^Bearer (\S+)$/i.exec(request.headers.get("Authorization") ?? "")?.[1] ?? "";
    if (pathname === "/open" && request.method === "POST") {
      const body = (await request.json().catch(() => null)) as { identity?: unknown; device?: unknown } | null;
      const device = cleanDeviceInfo(body?.device);
      if (typeof body?.identity !== "string" || !body.identity || !device) return new Response(null, { status: 400 });
      const session = await this.account.open(accountId, body.identity, device, now);
      if (session === "deleting") return Response.json({ reason: "deleting" }, { status: 409 });
      if (session === "deleted") return Response.json({ reason: "deleted" }, { status: 410 });
      return session ? Response.json(session, { status: 201 }) : new Response(null, { status: 409 });
    }
    if (pathname === "/devices" && request.method === "GET") {
      const list = await this.account.list(accountId, token, now);
      if (list === "deleting") return deleting();
      return list ? Response.json(list) : unauthorized();
    }
    if (pathname === "/devices" && request.method === "DELETE" && searchParams.get("others") === "1") {
      const list = await this.account.revokeOthers(accountId, token, now);
      if (list === "deleting") return deleting();
      return list ? Response.json(list) : unauthorized();
    }
    const device = /^\/devices\/([^/]+)$/.exec(pathname)?.[1];
    if (device !== undefined && request.method === "PATCH") {
      const body = (await request.json().catch(() => null)) as { name?: unknown } | null;
      const name = cleanDeviceName(body?.name);
      if (name === null) return new Response(null, { status: 400 });
      if (!DEVICE_ID_PATTERN.test(device)) return new Response(null, { status: 404 });
      const list = await this.account.rename(accountId, token, device, name, now);
      if (list === "deleting") return deleting();
      if (list === null) return unauthorized();
      return list === "missing" ? new Response(null, { status: 404 }) : Response.json(list);
    }
    if (device !== undefined && request.method === "DELETE") {
      if (!DEVICE_ID_PATTERN.test(device)) return new Response(null, { status: 404 });
      const removed = await this.account.revoke(accountId, token, device, now);
      if (removed === "deleting") return deleting();
      if (removed === null) return unauthorized();
      return new Response(null, { status: removed ? 204 : 404 });
    }
    if (pathname === "/identities" && request.method === "GET") {
      const identities = await this.account.identities(accountId, token, now);
      if (identities === "deleting") return deleting();
      if (!identities) return unauthorized();
      return Response.json({ identities, pending: await this.account.pendingRemovals(now) });
    }
    const method = /^\/methods\/([^/]+)$/.exec(pathname)?.[1];
    if (method !== undefined && request.method === "DELETE") {
      return await this.removeSignInMethod(accountId, token, method, now);
    }
    if (pathname === "/delete/begin" && request.method === "POST") {
      const plan = await this.account.beginDelete(accountId, token, now);
      return plan ? Response.json(plan) : unauthorized();
    }
    if (pathname === "/delete/finish" && request.method === "POST") {
      return (await this.account.finishDelete(accountId, token, now))
        ? new Response(null, { status: 204 })
        : unauthorized();
    }
    if (pathname === "/delete/resume" && request.method === "POST") {
      const plan = await this.account.resumeDelete(accountId);
      return plan ? Response.json(plan) : new Response(null, { status: 404 });
    }
    if (pathname === "/delete/complete" && request.method === "POST") {
      return new Response(null, { status: (await this.account.completeDelete(accountId)) ? 204 : 404 });
    }
    if (pathname === "/authorize" && request.method === "POST") {
      const spaceToken = await this.account.authorizeSpace(
        accountId,
        token,
        request.headers.get("X-Space-Id") ?? "",
        now,
      );
      if (spaceToken === "deleting") return deleting();
      return spaceToken ? Response.json({ spaceToken }) : unauthorized();
    }
    return new Response(null, { status: 404 });
  }

  /**
   * Removing a sign-in method happens here, one at a time for the account: the check that another method remains and
   * the removal are Clerk calls, and the input gate does not hold other requests back across an outbound fetch. The
   * queue is in memory, which is enough: there is one instance per account. Every failure answers `{ reason }`.
   */
  private removeSignInMethod(accountId: string, token: string, methodId: string, now: number): Promise<Response> {
    const arrived = Date.now();
    const run = this.removals.then(async () => {
      // Time spent waiting its turn counts: expiries are judged and set as of now, not as of arrival.
      const startedAt = now + (Date.now() - arrived);
      const refuse = (reason: string) => Response.json({ reason }, { status: 409 });
      // Read inside the queue, so a device signed out while waiting is refused.
      const identities = await this.account.identities(accountId, token, startedAt);
      if (identities === "deleting") return refuse("deleting");
      if (!identities) return refuse("unauthorized");
      const secret = this.env ? clerkSecretOf(this.env) : "";
      if (!secret) return refuse("methods-unavailable");
      const result = await removeMethod((input, init) => fetch(input, init), secret, identities, methodId, {
        ids: new Set(await this.account.pendingRemovals(startedAt)),
        remember: (id) => this.account.rememberRemoval(id, startedAt),
        forget: (id) => this.account.forgetRemoval(id),
      });
      return result.ok ? Response.json({ methods: result.methods }) : refuse(result.reason);
    });
    this.removals = run.catch(() => undefined);
    return run;
  }

  /** Finishes a deletion that began and was never completed; tries again in an hour when a step fails. */
  async alarm(): Promise<void> {
    const env = this.env;
    if (!this.secretOk || !env) return;
    const plan = await this.account.resumeDelete(null);
    if (!plan) return;
    const now = Date.now();
    const removed = await removeAccountData(env, (input, init) => fetch(input, init), plan, now).catch(
      () => "server" as const,
    );
    // A sign-in may have finished the delete while this ran; either way nothing is left to retry.
    if (removed === "ok") {
      await this.account.completeDelete(null);
      return;
    }
    await this.storage.setAlarm(now + DELETE_RETRY_MS);
  }
}

/**
 * One sign-in identity (`clerk:<user id>`), named by it: `POST /resolve` with `X-Account-Id` (a fresh random id) answers
 * `{ accountId }`, the id the first caller proposed, until `POST /forget` (same header, 204) drops it when it still
 * points at that account and leaves a tombstone: from then on `/resolve` answers 410 (the account was deleted, and
 * Clerk deletes the user first). One tiny object per sign-in method keeps the directory off
 * any hot shared instance.
 */
export class AccountDirectory {
  private readonly directory: AccountDirectoryLogic;

  constructor(state: DurableObjectStateLike, _env?: unknown) {
    this.directory = new AccountDirectoryLogic(state.storage);
  }

  async fetch(request: Request): Promise<Response> {
    const { pathname } = new URL(request.url);
    if (pathname === "/resolve" && request.method === "POST") {
      const candidate = request.headers.get("X-Account-Id") ?? "";
      if (!ACCOUNT_ID_PATTERN.test(candidate)) return new Response(null, { status: 400 });
      const accountId = await this.directory.resolve(candidate);
      if (accountId === "deleted") return Response.json({ reason: "deleted" }, { status: 410 });
      return Response.json({ accountId });
    }
    if (pathname === "/forget" && request.method === "POST") {
      const accountId = request.headers.get("X-Account-Id") ?? "";
      if (!ACCOUNT_ID_PATTERN.test(accountId)) return new Response(null, { status: 400 });
      await this.directory.forget(accountId);
      return new Response(null, { status: 204 });
    }
    return new Response(null, { status: 404 });
  }
}

/**
 * One sign-in from an installed app (issue #1482, `app-grant.ts`), named by the app's challenge. Only the Worker calls
 * it, after it has verified the Clerk token (`/issue`) or hashed the app's verifier into the name (`/redeem`).
 *   POST /issue {identity, code}   200 {expiresAt}
 *   POST /redeem {code}            200 {identity, expiresAt}, once; 404 for a wrong, used or expired code
 *   POST /restore {identity, code, expiresAt}  204: the redeemed code works again until then (no session was opened)
 * The alarm drops a grant nobody redeemed.
 */
export class AppGrant {
  private readonly grant: AppGrantLogic;

  constructor(state: DurableObjectStateLike, _env?: unknown) {
    this.grant = new AppGrantLogic(state.storage);
  }

  async fetch(request: Request): Promise<Response> {
    const { pathname } = new URL(request.url);
    const now = nowOf(request);
    if (request.method !== "POST") return new Response(null, { status: 404 });
    const body = (await request.json().catch(() => null)) as {
      identity?: unknown;
      code?: unknown;
      expiresAt?: unknown;
    } | null;
    if (typeof body?.code !== "string" || !body.code) return new Response(null, { status: 400 });
    if (pathname === "/issue") {
      if (typeof body.identity !== "string" || !body.identity) return new Response(null, { status: 400 });
      return Response.json(await this.grant.issue(body.identity, body.code, now));
    }
    if (pathname === "/redeem") {
      const redeemed = await this.grant.redeem(body.code, now);
      return redeemed === null ? new Response(null, { status: 404 }) : Response.json(redeemed);
    }
    if (pathname === "/restore") {
      const { identity, code, expiresAt } = body;
      if (typeof identity !== "string" || !identity || typeof expiresAt !== "number")
        return new Response(null, { status: 400 });
      await this.grant.restore(identity, code as string, expiresAt, now);
      return new Response(null, { status: 204 });
    }
    return new Response(null, { status: 404 });
  }

  async alarm(): Promise<void> {
    await this.grant.sweep(Date.now());
  }
}
