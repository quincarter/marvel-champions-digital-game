/**
 * The live game room routes (`POST /room`, `GET /room/:id/ws`, see `room-protocol.ts` and docs/live-game-rooms.md).
 * Creating a room is guarded like a replay upload: origin, the kill switch, Turnstile when configured, and a per-IP
 * daily allowance. The room's Durable Object stores only the SHA-256 of the host token. A WebSocket upgrade is
 * forwarded to the room's object, which answers 404 for an id nobody created. Nothing from a request is logged.
 */

import type { HandlerDeps } from "./handler.js";
import { clientKey } from "./client-key.js";
import { preflightHeaders } from "./cors.js";
import type { Env } from "./env.js";
import { sha256Hex } from "./game-room.js";
import { TURNSTILE_HEADER } from "./protocol.js";
import { generateReplayId } from "./replay-handler.js";
import { REPLAY_ID_ALPHABET } from "./replay-protocol.js";
import { generateRoomCode, type RandomBytes } from "./room-code.js";
import { CODE_ALPHABET, normalizeCodeInput } from "./protocol.js";
import {
  FIRST_TABLE,
  isWellFormedText,
  LOBBY_CODE_LENGTH,
  ROOM_ID_PATTERN,
  ROOM_CODE_MARGIN_MS,
  ROOM_IDLE_MS,
  roomPasswordInRange,
  roomPasswordUsable,
  ROOM_DOOR_BODY_MAX,
  type LiveRoomList,
  type RoomDoorError,
  type RoomDoorReason,
  type RoomCodeResolved,
  type RoomCreated,
  type RoomError,
  type RoomErrorReason,
} from "./room-protocol.js";
import { liveMatchQuery, parseLiveMatchQuery, type LiveMatchAnswer } from "./room-directory-protocol.js";
import { turnstileOk } from "./turnstile.js";

/**
 * `/room` (create), `/room/<id>/ws` (join) and `/room/code/<code>` (resolve a lobby code). Group 1 is the code, group 2
 * the id (group 3 is `ws` or `door`); all are absent for a create. (A room id is 12 characters and ends in `/ws` or
 * `/door`, so the two never overlap.)
 */
export const ROOM_PATH = /^\/room(?:\/code\/([^/]*)|\/([^/]*)\/(ws|door))?$/;

/** `GET /rooms/live/ws`: the live list as a WebSocket (#1392). */
export const LIVE_ROOMS_SOCKET = /^\/rooms\/live\/ws$/;

/** `GET /rooms/live`: the opt-in "Live now" list. */
export const LIVE_ROOMS_PATH = /^\/rooms\/live$/;

/** `GET /rooms/live/match`: Quick match (#1599), the rooms a player could sit in, best first. */
export const LIVE_ROOMS_MATCH_PATH = /^\/rooms\/live\/match$/;

const MAX_ID_ATTEMPTS = 5;
const MAX_CODE_ATTEMPTS = 8;
const TOKEN_LENGTH = 32;

const MESSAGES: Record<RoomErrorReason, string> = {
  disabled: "Live game rooms are turned off right now.",
  origin: "This site is not allowed to use live game rooms.",
  "bad-request": "That room request was not understood.",
  "rate-limited": "Too many rooms opened from this network. Try again later.",
  turnstile: "The human check failed. Try again.",
  "not-found": "No room matches that link. It may have closed.",
  full: "That room is full.",
  server: "Live game rooms hit a problem. Try again.",
};

const STATUS: Record<RoomErrorReason, number> = {
  disabled: 503,
  origin: 403,
  "bad-request": 400,
  "rate-limited": 429,
  turnstile: 403,
  "not-found": 404,
  full: 503,
  server: 500,
};

function fail(reason: RoomErrorReason, headers: Record<string, string>, retryAfterMs?: number): Response {
  const body: RoomError = { reason, error: MESSAGES[reason] };
  const extra =
    retryAfterMs === undefined ? {} : { "Retry-After": String(Math.max(1, Math.ceil(retryAfterMs / 1000))) };
  return Response.json(body, {
    status: STATUS[reason],
    headers: { ...headers, ...extra, "Cache-Control": "no-store" },
  });
}

/** 64 symbols divide 256, so `byte & 63` is unbiased. */
export function generateHostToken(randomBytes: RandomBytes): string {
  let token = "";
  for (const byte of randomBytes(TOKEN_LENGTH)) token += REPLAY_ID_ALPHABET[byte & 63];
  return token;
}

export async function handleRoom(
  request: Request,
  env: Env,
  deps: HandlerDeps,
  cors: Record<string, string>,
  origin: string | null,
  match: RegExpExecArray,
): Promise<Response> {
  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: origin ? preflightHeaders(origin) : {} });
  }
  if (env.ROOMS_ENABLED !== "true") return fail("disabled", cors);

  const code = match[1];
  const id = match[2];
  try {
    if (code !== undefined && request.method === "GET") return await resolveCode(request, env, deps, cors, code);
    if (id === undefined && code === undefined && request.method === "POST") {
      return await create(request, env, deps, cors);
    }
    if (id !== undefined && match[3] === "door" && request.method === "POST") {
      return await door(request, env, cors, id);
    }
    if (id !== undefined && match[3] === "ws" && request.method === "GET") return await join(request, env, cors, id);
  } catch {
    return fail("server", cors);
  }
  return fail("not-found", cors);
}

/**
 * `GET /rooms/live`: the newest listed rooms (at most `LIVE_LIST_MAX`), `{ rooms: [] }` when none or when the Worker has
 * no directory. A read: no rows written, and the answer may be cached for a few seconds.
 */
export async function handleLiveRooms(
  request: Request,
  env: Env,
  deps: HandlerDeps,
  cors: Record<string, string>,
  origin: string | null,
): Promise<Response> {
  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: origin ? preflightHeaders(origin) : {} });
  }
  if (env.ROOMS_ENABLED !== "true") return fail("disabled", cors);
  if (request.method !== "GET") return fail("not-found", cors);
  // One directory read per ten seconds for the whole world: the body is kept in the edge cache (no CORS in it, as the
  // origin differs per caller) and CORS is added to each answer.
  const key = new Request("https://mc-sync.cache/rooms/live");
  const cached = await deps.cache?.match(key).catch(() => undefined);
  let text = cached ? await cached.text() : null;
  if (text === null) {
    const ns = env.ROOM_DIRECTORY;
    let rooms: unknown = [];
    if (ns) {
      try {
        const res = await ns.get(ns.idFromName("live")).fetch(new Request("https://directory/list"));
        if (!res.ok) return fail("server", cors);
        rooms = ((await res.json()) as LiveRoomList).rooms;
      } catch {
        return fail("server", cors);
      }
    }
    text = JSON.stringify({ rooms });
    try {
      await deps.cache?.put(
        key,
        new Response(text, { headers: { "Content-Type": "application/json", "Cache-Control": "public, max-age=10" } }),
      );
    } catch {
      // A cache that will not take it only costs a read next time.
    }
  }
  return new Response(text, {
    headers: { ...cors, "Content-Type": "application/json", "Cache-Control": "public, max-age=10" },
  });
}

/**
 * `GET /rooms/live/match` (#1599): the listed rooms that fit the asker, best first, at most `LIVE_MATCH_MAX`, judged by
 * the directory over every entry it holds. A bad query is 400 (before an allowance is spent); each address gets
 * `ROOM_MATCHES_PER_IP_PER_HOUR` asks, 429 past it. Never cached (the answer depends on the whole query and a room
 * that just filled must not be offered), and `{ rooms: [] }` when the Worker has no directory or lists nothing.
 */
export async function handleLiveRoomsMatch(
  request: Request,
  env: Env,
  deps: HandlerDeps,
  cors: Record<string, string>,
  origin: string | null,
): Promise<Response> {
  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: origin ? preflightHeaders(origin) : {} });
  }
  if (env.ROOMS_ENABLED !== "true") return fail("disabled", cors);
  if (request.method !== "GET") return fail("not-found", cors);
  const ask = parseLiveMatchQuery(new URL(request.url).searchParams);
  if (!ask) return fail("bad-request", cors);
  const now = deps.now();
  const ip = request.headers.get("CF-Connecting-IP") ?? "unknown";
  const limiter = env.RATE_LIMITER;
  const allowance = await limiter
    .get(limiter.idFromName(`ip:${clientKey(ip)}`))
    .fetch(new Request("https://limiter/room-match", { method: "POST", headers: { "X-Now": String(now) } }));
  if (allowance.status === 429) {
    const { retryAfterMs } = (await allowance.json()) as { retryAfterMs: number };
    return fail("rate-limited", cors, retryAfterMs);
  }
  if (!allowance.ok) return fail("server", cors);
  let answer: LiveMatchAnswer = { rooms: [] };
  const ns = env.ROOM_DIRECTORY;
  if (ns) {
    try {
      // The directory is asked with the query as parsed, written back out, so nothing unchecked travels on.
      const res = await ns
        .get(ns.idFromName("live"))
        .fetch(new Request(`https://directory/match?${liveMatchQuery(ask)}`, { headers: { "X-Now": String(now) } }));
      if (!res.ok) return fail("server", cors);
      answer = (await res.json()) as LiveMatchAnswer;
    } catch {
      return fail("server", cors);
    }
  }
  return Response.json(answer, { headers: { ...cors, "Cache-Control": "no-store" } });
}

/** `GET /rooms/live/ws`: the upgrade goes to the one directory, which answers 101, 503 past its socket cap, or 426. */
export async function handleLiveRoomsSocket(
  request: Request,
  env: Env,
  cors: Record<string, string>,
  origin: string | null,
): Promise<Response> {
  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: origin ? preflightHeaders(origin) : {} });
  }
  if (env.ROOMS_ENABLED !== "true") return fail("disabled", cors);
  if (request.method !== "GET") return fail("not-found", cors);
  if (request.headers.get("Upgrade")?.toLowerCase() !== "websocket") {
    return new Response(null, { status: 426, headers: { ...cors, Upgrade: "websocket" } });
  }
  const ns = env.ROOM_DIRECTORY;
  if (!ns) return fail("server", cors);
  try {
    // The directory trusts `X-Now` on internal calls; an outside caller must not set it. The client's address rides
    // along for the per-client socket limit.
    const headers = new Headers(request.headers);
    headers.delete("X-Now");
    return await ns.get(ns.idFromName("live")).fetch(new Request(request, { headers }));
  } catch {
    return fail("server", cors);
  }
}

async function create(request: Request, env: Env, deps: HandlerDeps, cors: Record<string, string>): Promise<Response> {
  const ip = request.headers.get("CF-Connecting-IP") ?? "unknown";
  // A server without room passwords (the official one) takes none: it is neither stored nor sent on, and its body is
  // read only after the allowance, as before passwords existed.
  const passwordsOn = env.ROOM_PASSWORDS === "true";
  // On a server with room passwords, what the request asks is judged before anything is spent: a refused create takes
  // no allowance and no code.
  let asked = passwordsOn ? await createRequestOf(request) : undefined;
  if (asked) {
    if (asked.malformed) return fail("bad-request", cors);
    // A server that asks a password of every lobby room (#1454) refuses one without a usable password, before any code
    // is claimed. `password-required` is not in `RoomErrorReason`, so the body is written here.
    if (asked.lobby && env.ROOMS_NEED_PASSWORD === "true" && !asked.password) {
      const body = { reason: "password-required", error: "This server needs a password on every room." };
      return Response.json(body, { status: 400, headers: { ...cors, "Cache-Control": "no-store" } });
    }
  }
  // The secret is shared with transfers, replays and sync, so rooms check it only when ROOMS_TURNSTILE opts in (the
  // game's room client sends no token yet).
  if (env.ROOMS_TURNSTILE === "true" && env.TURNSTILE_SECRET) {
    const token = request.headers.get(TURNSTILE_HEADER) ?? "";
    if (!token || !(await turnstileOk(env.TURNSTILE_SECRET, token, ip, deps.fetch))) return fail("turnstile", cors);
  }

  const now = deps.now();
  const limiter = env.RATE_LIMITER;
  const allowance = await limiter
    .get(limiter.idFromName(`ip:${clientKey(ip)}`))
    .fetch(new Request("https://limiter/room-create", { method: "POST", headers: { "X-Now": String(now) } }));
  if (allowance.status === 429) {
    const { retryAfterMs } = (await allowance.json()) as { retryAfterMs: number };
    return fail("rate-limited", cors, retryAfterMs);
  }
  if (!allowance.ok) return fail("server", cors);

  asked ??= await createRequestOf(request);
  const lobby = asked.lobby;
  const password = passwordsOn ? asked.password : undefined;
  const hostToken = generateHostToken(deps.randomBytes);
  const hostTokenHash = await sha256Hex(hostToken);
  for (let attempt = 0; attempt < MAX_ID_ATTEMPTS; attempt++) {
    const roomId = generateReplayId(deps.randomBytes);
    // A lobby room claims its code first (a code collision draws another code); a room id collision, which at 72 random
    // bits never happens in practice, gives the code back and starts over.
    let code: string | null = null;
    if (lobby) {
      code = await claimCode(env, deps, roomId, now);
      if (code === null) return fail("server", cors);
    }
    const made = await env.GAME_ROOM.get(env.GAME_ROOM.idFromName(roomId)).fetch(
      new Request("https://room/create", {
        method: "POST",
        headers: {
          "X-Now": String(now),
          "X-Host-Hash": hostTokenHash,
          ...(code ? { "X-Code": code, "X-Room-Id": roomId } : {}),
          ...(password ? { "X-Room-Password": encodeURIComponent(password) } : {}),
        },
      }),
    );
    if (made.status === 409 || !made.ok) {
      if (code) await releaseCode(env, code, roomId);
      if (made.status === 409) continue;
      return fail("server", cors);
    }
    const created: RoomCreated = { roomId, hostToken, table: FIRST_TABLE, ...(code ? { code } : {}) };
    return Response.json(created, { status: 201, headers: { ...cors, "Cache-Control": "no-store" } });
  }
  return fail("server", cors);
}

const CREATE_BODY_MAX = 1024;

/** The body as text, or null when it is longer than `max` characters: a declared length is checked first, and the stream is cut at the cap. */
async function readCapped(request: Request, max: number): Promise<string | null> {
  const declared = Number(request.headers.get("Content-Length"));
  if (Number.isFinite(declared) && declared > max * 4) return null;
  if (!request.body) return "";
  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let text = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    text += decoder.decode(value, { stream: true });
    if (text.length > max) {
      await reader.cancel().catch(() => undefined);
      return null;
    }
  }
  text += decoder.decode();
  return text.length > max ? null : text;
}

/**
 * `{ "lobby": true, "password": "..." }` in the body; a missing, empty or unreadable body is a plain watch room, as
 * before lobbies. The password counts only for a lobby room on a server with room passwords, and only when usable.
 */
async function createRequestOf(request: Request): Promise<{ lobby: boolean; password?: string; malformed?: true }> {
  try {
    const text = await readCapped(request, CREATE_BODY_MAX);
    if (text === null || text.length === 0) return { lobby: false };
    const body = JSON.parse(text) as { lobby?: unknown; password?: unknown } | null;
    if (body === null || typeof body !== "object" || body.lobby !== true) return { lobby: false };
    // Text with a lone surrogate cannot be sent on or hashed: refused, not dropped as if none had been given.
    if (typeof body.password === "string" && !isWellFormedText(body.password)) return { lobby: true, malformed: true };
    const password = roomPasswordUsable(body.password) ? body.password : undefined;
    return { lobby: true, ...(password ? { password } : {}) };
  } catch {
    return { lobby: false };
  }
}

/** Draws codes until the code directory takes one for the room; null after `MAX_CODE_ATTEMPTS` collisions or an error. */
async function claimCode(env: Env, deps: HandlerDeps, roomId: string, now: number): Promise<string | null> {
  for (let attempt = 0; attempt < MAX_CODE_ATTEMPTS; attempt++) {
    const code = generateRoomCode(deps.randomBytes, LOBBY_CODE_LENGTH);
    const res = await env.ROOM_CODE.get(env.ROOM_CODE.idFromName(code)).fetch(
      new Request("https://code/claim", {
        method: "POST",
        headers: {
          "X-Now": String(now),
          "X-Room-Id": roomId,
          "X-Expires": String(now + ROOM_IDLE_MS + ROOM_CODE_MARGIN_MS),
        },
      }),
    );
    if (res.status === 201) return code;
    if (res.status !== 409) return null;
  }
  return null;
}

async function releaseCode(env: Env, code: string, roomId: string): Promise<void> {
  try {
    await env.ROOM_CODE.get(env.ROOM_CODE.idFromName(code)).fetch(
      new Request("https://code/release", { method: "POST", headers: { "X-Room-Id": roomId } }),
    );
  } catch {
    // The entry expires on its own alarm.
  }
}

/** `GET /room/code/:code`: `{ roomId }` for a live code (any case), 404 otherwise. Per IP, in memory, no rows. */
async function resolveCode(
  request: Request,
  env: Env,
  deps: HandlerDeps,
  cors: Record<string, string>,
  raw: string,
): Promise<Response> {
  let typed: string;
  try {
    typed = decodeURIComponent(raw);
  } catch {
    return fail("not-found", cors);
  }
  const code = normalizeCodeInput(typed);
  if (code.length !== LOBBY_CODE_LENGTH || ![...code].every((ch) => CODE_ALPHABET.includes(ch))) {
    return fail("not-found", cors);
  }
  const ip = request.headers.get("CF-Connecting-IP") ?? "unknown";
  const now = deps.now();
  const limiter = env.RATE_LIMITER;
  const allowance = await limiter
    .get(limiter.idFromName(`ip:${clientKey(ip)}`))
    .fetch(new Request("https://limiter/room-lookup", { method: "POST", headers: { "X-Now": String(now) } }));
  if (allowance.status === 429) {
    const { retryAfterMs } = (await allowance.json()) as { retryAfterMs: number };
    return fail("rate-limited", cors, retryAfterMs);
  }
  if (!allowance.ok) return fail("server", cors);
  const found = await env.ROOM_CODE.get(env.ROOM_CODE.idFromName(code)).fetch(
    new Request("https://code/resolve", { method: "GET", headers: { "X-Now": String(now) } }),
  );
  if (!found.ok) return fail("not-found", cors);
  const { roomId } = (await found.json()) as RoomCodeResolved;
  return Response.json({ roomId } satisfies RoomCodeResolved, { headers: { ...cors, "Cache-Control": "no-store" } });
}

const DOOR_MESSAGES: Record<RoomDoorReason, string> = {
  "wrong-password": "That is not this room's password.",
  "rate-limited": "Too many tries at this room's password from this network. Try again later.",
  "room-busy": "This room is checking a lot of passwords. Try again in a moment.",
  "not-found": "No room matches that link. It may have closed.",
  "watch-only": "This room has no password.",
  "bad-request": "That request was not understood.",
  disabled: "Live game rooms are turned off right now.",
  server: "Live game rooms hit a problem. Try again.",
};

/**
 * `POST /room/<id>/door` (#1454, `RoomDoorRequest`): the room's password is checked here once and the answer is a signed
 * ticket the `hello` carries. A server without room passwords answers 404 without reading the body. The room judges the
 * tries (address, room, server) before it hashes; this reads a capped body and checks its shape first.
 */
async function door(request: Request, env: Env, cors: Record<string, string>, id: string): Promise<Response> {
  const answerWith = (status: number, body: Record<string, unknown>): Response => {
    const reason = body.reason as RoomDoorReason | undefined;
    const retryAfterMs = typeof body.retryAfterMs === "number" ? body.retryAfterMs : undefined;
    const out: Record<string, unknown> =
      reason === undefined ? body : ({ ...body, reason, error: DOOR_MESSAGES[reason] } satisfies RoomDoorError);
    return Response.json(out, {
      status,
      headers: {
        ...cors,
        "Cache-Control": "no-store",
        ...(retryAfterMs === undefined ? {} : { "Retry-After": String(Math.max(1, Math.ceil(retryAfterMs / 1000))) }),
      },
    });
  };
  if (env.ROOM_PASSWORDS !== "true" || !ROOM_ID_PATTERN.test(id)) return answerWith(404, { reason: "not-found" });
  let password: unknown;
  try {
    const text = await readCapped(request, ROOM_DOOR_BODY_MAX);
    const body = text === null ? null : (JSON.parse(text) as { password?: unknown } | null);
    password = body?.password;
  } catch {
    return answerWith(400, { reason: "bad-request" });
  }
  if (!roomPasswordInRange(password)) return answerWith(400, { reason: "bad-request" });
  const ip = request.headers.get("CF-Connecting-IP");
  const res = await env.GAME_ROOM.get(env.GAME_ROOM.idFromName(id)).fetch(
    new Request("https://room/door", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(ip && ip !== "unknown" ? { "X-Client-Address": ip } : {}) },
      body: JSON.stringify({ password }),
    }),
  );
  try {
    return answerWith(res.status, (await res.json()) as Record<string, unknown>);
  } catch {
    return answerWith(500, { reason: "server" });
  }
}

async function join(request: Request, env: Env, cors: Record<string, string>, id: string): Promise<Response> {
  if (!ROOM_ID_PATTERN.test(id)) return fail("not-found", cors);
  if (request.headers.get("Upgrade")?.toLowerCase() !== "websocket") {
    return new Response(null, { status: 426, headers: { ...cors, Upgrade: "websocket" } });
  }
  // The room answers 404 for an id nobody created, before it upgrades; its response (101 or an error) goes straight back. The
  // address Cloudflare saw rides along as `X-Client-Address` (a client's own is dropped), for a host's block of a removed person.
  const ip = request.headers.get("CF-Connecting-IP");
  const headers = new Headers(request.headers);
  headers.delete("X-Client-Address");
  if (ip) headers.set("X-Client-Address", ip);
  return env.GAME_ROOM.get(env.GAME_ROOM.idFromName(id)).fetch(new Request(request, { headers }));
}
