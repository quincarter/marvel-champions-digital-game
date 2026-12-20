/**
 * The live room list (issue #1392): Play online keeps a WebSocket open to the room directory while the page is up, so
 * listed rooms appear, fill up, start and drop off without a refresh.
 *
 * - The client opens `GET /rooms/live/ws` (a WebSocket upgrade). The directory answers at once with a `rooms` message
 *   holding the current list, then sends a fresh `rooms` message whenever the list changes (an upsert that changes an
 *   entry, a removal, an expiry). The list is small (at most `LIVE_LIST_MAX` entries), so every message carries the
 *   whole list rather than a diff.
 * - The client never needs to send anything. A `ping` text frame is answered with `pong` (handled by the runtime's
 *   auto-response, so a hibernating directory is not woken for it).
 * - The directory caps open sockets at `LIVE_SOCKET_MAX`; past the cap the upgrade is refused with 503 (429 past
 *   `LIVE_SOCKETS_PER_CLIENT` for one client address), and the client falls back to the one-shot
 *   `GET /rooms/live` poll.
 */
import {
  LIVE_ENTRY_TTL_MS,
  LIVE_LANG_PATTERN,
  LIVE_LIST_MAX,
  LIVE_SCENARIO_ID_PATTERN,
  LIVE_TEXT_MAX,
  LOBBY_CODE_LENGTH,
  parseLiveRoomEntry,
  sameRoomBuild,
  TABLE_PLAN_DIFFICULTIES,
  type LiveRoomEntry,
  type RoomBuild,
  type TablePlanDifficulty,
} from "./room-protocol.js";
import { CODE_ALPHABET } from "./protocol.js";
import { SERVER_PLAYER_PATTERN } from "./server-pass-protocol.js";

/** Most sockets one directory holds open at once. */
export const LIVE_SOCKET_MAX = 500;

/** Most sockets one client address may hold; past it the upgrade is refused with 429. */
export const LIVE_SOCKETS_PER_CLIENT = 4;

/** The path the client opens the socket on (relative to the sync service's base URL). */
export const LIVE_ROOMS_SOCKET_PATH = "/rooms/live/ws";

/** Keep-alive text the client may send; the directory answers `LIVE_PONG` without waking. */
export const LIVE_PING = "ping";
export const LIVE_PONG = "pong";

export interface LiveRoomsMessage {
  readonly type: "rooms";
  readonly rooms: readonly LiveRoomEntry[];
}

/** Far longer than `LIVE_LIST_MAX` rooms: a LAN game's server (#956) is anyone's, and must not make the game parse for ages. */
const LIVE_MESSAGE_MAX = 256 * 1024;

export function liveRoomsMessage(rooms: readonly LiveRoomEntry[]): LiveRoomsMessage {
  return { type: "rooms", rooms: rooms.slice(0, LIVE_LIST_MAX) };
}

/** A server message parsed and validated entry by entry, or null when it is not a `rooms` message. */
export function parseLiveRoomsMessage(text: string): LiveRoomsMessage | null {
  if (text.length > LIVE_MESSAGE_MAX) return null;
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return null;
  }
  if (typeof raw !== "object" || raw === null) return null;
  const { type, rooms } = raw as { type?: unknown; rooms?: unknown };
  if (type !== "rooms" || !Array.isArray(rooms)) return null;
  const out: LiveRoomEntry[] = [];
  for (const entry of rooms.slice(0, LIVE_LIST_MAX)) {
    const parsed = parseLiveRoomEntry(entry);
    if (parsed) out.push(parsed);
  }
  return { type: "rooms", rooms: out };
}

/**
 * Quick match (issue #1599, the matchmaking half of #885): `GET /rooms/live/match` answers which listed rooms a player
 * could sit in, best first, judged over EVERY listed entry (the directory holds up to `LIVE_DIRECTORY_MAX`, not only
 * the newest `LIVE_LIST_MAX` the list shows). The directory cannot know what a player hid (device state), so the client
 * drops those from `rooms` and tries the rest in order; the answer is never cached, since a room that filled a moment
 * ago would be offered for the length of the cache.
 *
 * Query: `scenario` (a scenario id or `any`), `difficulty`, `kind` and `lang` (a value or `any`; each may be left out,
 * which is `any`), the asker's build as `appVersion`, `contentVersion` and optionally `rules`, and optionally `skip`
 * (room codes) and `skipHost` (host ids), each a comma-separated list of at most `LIVE_MATCH_SKIP_MAX` items, for the
 * rooms and hosts the player hid, so they never use up the answer's `LIVE_MATCH_MAX`. Anything else, or a value that is
 * not one of those, is a 400 `bad-request`. A room fits when it is listed, not started, has a free seat, has no
 * password, does not ask the host to approve seats (`askToSit`), is not skipped, seats the asker's build
 * (`sameRoomBuild`; a room that names no build cannot be judged and does not fit), and matches each ask that is not
 * `any`. A room that has not said its scenario, difficulty or language yet fits only an `any` for it. A campaign room
 * fits only `kind=campaign`: `any` leaves campaign rooms out.
 */
export const LIVE_MATCH_PATH = "/rooms/live/match";

/** Most rooms a match answers with. */
export const LIVE_MATCH_MAX = 8;

/** Most room codes, and most host ids, one ask may skip. */
export const LIVE_MATCH_SKIP_MAX = 50;

/** How a room is played, as Quick match and the Live now filters tell it apart. */
export const LIVE_ROOM_KINDS = ["standard", "campaign", "epic", "competitive"] as const;
export type LiveRoomKind = (typeof LIVE_ROOM_KINDS)[number];

/** The kind of a listed room: its mode when it is not Standard, else a campaign run, else Standard. */
export const liveRoomKindOf = (entry: Pick<LiveRoomEntry, "kind" | "campaign">): LiveRoomKind =>
  entry.kind ?? (entry.campaign ? "campaign" : "standard");

/** What a player asks for; `null` is `any`. */
export interface LiveMatchAsk {
  readonly scenario: string | null;
  readonly difficulty: TablePlanDifficulty | null;
  readonly kind: LiveRoomKind | null;
  readonly lang: string | null;
  /** The asker's build. */
  readonly build: RoomBuild;
  /** Room codes the player hid: such rooms never fit. Left out or empty: none. */
  readonly skipCodes?: readonly string[];
  /** Host ids (`LiveRoomEntry.hostId`) the player hid: their rooms never fit. Left out or empty: none. */
  readonly skipHosts?: readonly string[];
}

/** `GET /rooms/live/match` answers this: at most `LIVE_MATCH_MAX` rooms, best first. */
export interface LiveMatchAnswer {
  readonly rooms: readonly LiveRoomEntry[];
}

const MATCH_PARAMS = new Set([
  "scenario",
  "difficulty",
  "kind",
  "lang",
  "appVersion",
  "contentVersion",
  "rules",
  "skip",
  "skipHost",
]);

const isRoomCode = (code: string): boolean =>
  code.length === LOBBY_CODE_LENGTH && [...code].every((char) => CODE_ALPHABET.includes(char));

/** The query string (without the `?`) that asks `ask`; `any` is left out. */
export function liveMatchQuery(ask: LiveMatchAsk): string {
  const q = new URLSearchParams();
  if (ask.scenario !== null) q.set("scenario", ask.scenario);
  if (ask.difficulty !== null) q.set("difficulty", ask.difficulty);
  if (ask.kind !== null) q.set("kind", ask.kind);
  if (ask.lang !== null) q.set("lang", ask.lang);
  q.set("appVersion", ask.build.appVersion);
  q.set("contentVersion", ask.build.contentVersion);
  if (ask.build.rules) q.set("rules", ask.build.rules);
  if (ask.skipCodes?.length) q.set("skip", ask.skipCodes.join(","));
  if (ask.skipHosts?.length) q.set("skipHost", ask.skipHosts.join(","));
  return q.toString();
}

/**
 * Reads a match query strictly: null for an unknown parameter, a repeated one, or a value out of its set or shape. The
 * build is required (`appVersion` and `contentVersion`, each a short non-empty text), since a room is only worth
 * offering when the asker can sit in it.
 */
export function parseLiveMatchQuery(params: URLSearchParams): LiveMatchAsk | null {
  const seen = new Set<string>();
  for (const key of params.keys()) {
    if (!MATCH_PARAMS.has(key) || seen.has(key)) return null;
    seen.add(key);
  }
  /** A parameter left out or `any` is null; an empty one is kept (as "", which no pattern or set accepts). */
  const value = (key: string): string | null => {
    const v = params.get(key);
    return v === null || v === "any" ? null : v;
  };
  const scenario = value("scenario");
  const lang = value("lang");
  if (scenario !== null && !LIVE_SCENARIO_ID_PATTERN.test(scenario)) return null;
  if (lang !== null && !LIVE_LANG_PATTERN.test(lang)) return null;
  const difficultyText = value("difficulty");
  const difficulty = difficultyText === null ? null : TABLE_PLAN_DIFFICULTIES.find((d) => d === difficultyText);
  const kindText = value("kind");
  const kind = kindText === null ? null : LIVE_ROOM_KINDS.find((k) => k === kindText);
  if (difficulty === undefined || kind === undefined) return null;
  const short = (key: string): string | null => {
    const v = params.get(key);
    return v !== null && v !== "" && v.length <= LIVE_TEXT_MAX * 2 ? v : null;
  };
  const appVersion = short("appVersion");
  const contentVersion = short("contentVersion");
  if (appVersion === null || contentVersion === null) return null;
  const rules = params.has("rules") ? short("rules") : undefined;
  if (rules === null) return null;
  /** A comma-separated list, at most `LIVE_MATCH_SKIP_MAX` items each passing `ok`; null when it is not one. */
  const list = (key: string, ok: (item: string) => boolean): string[] | null => {
    const v = params.get(key);
    if (v === null || v === "") return [];
    const items = v.split(",");
    return items.length <= LIVE_MATCH_SKIP_MAX && items.every(ok) ? items : null;
  };
  const skipCodes = list("skip", isRoomCode);
  const skipHosts = list("skipHost", (item) => SERVER_PLAYER_PATTERN.test(item));
  if (skipCodes === null || skipHosts === null) return null;
  return {
    scenario,
    difficulty,
    kind,
    lang,
    build: { appVersion, contentVersion, ...(rules ? { rules } : {}) },
    ...(skipCodes.length ? { skipCodes } : {}),
    ...(skipHosts.length ? { skipHosts } : {}),
  };
}

/** Whether one listing fits `ask` at `now` (see `LIVE_MATCH_PATH`). */
export function liveRoomFits(entry: LiveRoomEntry, ask: LiveMatchAsk, now: number): boolean {
  if (entry.updatedAt + LIVE_ENTRY_TTL_MS <= now) return false;
  if (entry.started || entry.locked || entry.askToSit || entry.seatsTaken >= entry.seatsTotal) return false;
  if (ask.skipCodes?.includes(entry.code)) return false;
  if (entry.hostId !== undefined && ask.skipHosts?.includes(entry.hostId)) return false;
  if (!entry.build || !sameRoomBuild(ask.build, entry.build)) return false;
  if (ask.scenario !== null && entry.scenarioId !== ask.scenario) return false;
  if (ask.difficulty !== null && entry.difficulty !== ask.difficulty) return false;
  // A campaign run is a commitment, not a quick game: only a `kind=campaign` ask is offered one, never `any`.
  const kind = liveRoomKindOf(entry);
  if (ask.kind === null ? kind === "campaign" : kind !== ask.kind) return false;
  if (ask.lang !== null && entry.lang !== ask.lang) return false;
  return true;
}

/**
 * The rooms in `entries` that fit `ask`, best first, at most `LIVE_MATCH_MAX`: fullest first (fewest free seats, so
 * games fill and start sooner), then the most recently published, then by code so the order never depends on how the
 * entries came. The directory and the tests share this rule.
 */
export function matchLiveRooms(entries: readonly LiveRoomEntry[], ask: LiveMatchAsk, now: number): LiveRoomEntry[] {
  const free = (e: LiveRoomEntry) => e.seatsTotal - e.seatsTaken;
  return entries
    .filter((entry) => liveRoomFits(entry, ask, now))
    .sort((a, b) => free(a) - free(b) || b.updatedAt - a.updatedAt || (a.code < b.code ? -1 : a.code > b.code ? 1 : 0))
    .slice(0, LIVE_MATCH_MAX);
}
