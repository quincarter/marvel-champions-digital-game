/**
 * The live game room's logic (docs/live-game-rooms.md), over a small socket interface so Vitest drives it without
 * workerd. The room orders and relays and never reads a game: headers, commands and outcomes are opaque.
 *
 * Storage. A hibernated room is evicted from memory after seconds of quiet, so the log is persisted in frozen chunks:
 * `meta` (host token hash, createdAt, a last-host stamp written at most hourly, and the end/outcome once), one
 * `<table>:header` row at `start`/`log`, and one `<table>:c:<n>` row per completed chunk of `ROOM_CHUNK_COMMANDS`
 * commands with the checksums that fall in it, written once when the chunk fills and never rewritten. The unfinished
 * tail of up to a chunk lives in memory, and is written to one `<table>:tail` row when the host disconnects (so a host
 * who closes the app mid-game leaves watchers the whole log; also written on the first batch of a table and then at
 * most once a minute while it streams), overwritten each time and dropped when a frozen chunk
 * supersedes it, a rewind cuts it or a `log` replaces the table; a woken room loads the chunks and asks the host for the tail with
 * `resend { from }`. About one row per 20 commands.
 *
 * A lobby room (created with a code, docs/live-game-rooms.md section 8) adds one `lobby` row: the host's settings, the
 * seats (holders, requests) and the seat-token hashes, rewritten only when the host, a requester or a seat changes, never
 * for a chat line (chat lives in memory: a 50-line backlog and per-participant rate buckets).
 *
 * A listed room (the host's opt-in `settings.listed`) also publishes one entry to the "Live now" directory
 * (`room-directory.ts`): on a change of what the entry shows, at most once every `LIVE_PUBLISH_MIN_MS` (changes inside
 * the window are coalesced into one call), refreshed hourly with the host's stamp, removed when the host leaves, the
 * room is unlisted, ends or closes. Memory only here: no row of the room's own is written for it.
 *
 * A socket's participant lives in the socket's own attachment, so it survives hibernation; the logic keys everything
 * by participant id and takes the newest socket object it is handed for that id.
 */

import { clientKey } from "./client-key.js";
import type { KeyValueStorage } from "./env.js";
import {
  COLLECT_SEAT,
  claimBasis,
  claimableSeats,
  cloneHosting,
  hostStateView,
  hostingDueAt,
  lastCheckpointOf,
  isEligible,
  isHandingOver,
  judgeStamp,
  modsCovered,
  openOffer,
  rankClaims,
  rootSlotOf,
  successorsOf,
  offerOrderOf,
  tokenOpensSlot,
  vacancyOffer,
  withHandOver,
  withHostPresent,
  withHostSeatMoved,
  withSeatAtHost,
  withOffer,
  withOrder,
  withTried,
  withVacant,
  withoutOffer,
  type RankedClaim,
  type HostSlot,
  type Hosting,
  type SeatFacts,
} from "./game-room-hosting.js";
import { LogHandoffTally, organizerEligible, organizerStateView } from "./game-room-organizer.js";
import { normalizeCodeInput } from "./protocol.js";
import { SERVER_PASS_CLOCK_SLACK_MS } from "./server-pass-protocol.js";
import { REPLAY_ID_ALPHABET } from "./replay-protocol.js";
import { generateRoomCode } from "./room-code.js";
import {
  CHAT_BACKLOG_LINES,
  HOST_ACTIVITY_BURST,
  VILLAIN_CURSOR_BURST,
  VILLAIN_CURSOR_PER_SECOND,
  type VillainCursorState,
  type VillainPacing,
  LOBBY_MESSAGE_BURST,
  MAX_ACTIVITY_SCENARIO_CHARS,
  type HostActivityStep,
  type TablePlan,
  TABLE_PLAN_BURST,
  READY_CHECK_BURST,
  READY_CHECK_MS,
  READY_CHECK_REFILL_MS,
  everyoneReady,
  mayAskReady,
  readyCheckPeople,
  type ReadyCheckAnswer,
  type ReadyCheckEnd,
  type ReadyCheckState,
  ROOM_CODE_MARGIN_MS,
  LIVE_PUBLISH_MIN_MS,
  type LiveRoomEntry,
  CHAT_BURST,
  MAX_REQUEST_NOTE_CHARS,
  PROPOSAL_BURST,
  PROPOSAL_PER_SECOND,
  DEFAULT_MAX_ROOM_LOG_BYTES,
  DEFAULT_MAX_ROOM_MESSAGE_BYTES,
  DEFAULT_MAX_ROOM_PARTICIPANTS,
  DECK_MESSAGE_BURST,
  DECK_REFILL_SECONDS,
  FIRST_TABLE,
  HOST_COLLECT_MS,
  HOST_GRACE_MS,
  HOST_OFFER_MS,
  HOST_REATTACH_MS,
  LOG_PART_BYTES,
  ORGANIZER_SLOT,
  MAX_CHAT_LENGTH,
  MAX_BLOCKED_PEOPLE,
  MAX_LOBBY_SEATS,
  MAX_LOBBY_TABLES,
  MAX_TABLE_NAME_CHARS,
  MAX_POD_EVENT_BYTES,
  MAX_POD_STATE_BYTES,
  TEAMS,
  LOG_HANDOFF_BURST,
  LOG_HANDOFF_PER_SECOND,
  MAX_LOG_HANDOFF_PARTS,
  POD_BURST,
  POD_PER_SECOND,
  MAX_LOG_BYTES,
  MAX_PLAN_ID_CHARS,
  MAX_DECK_REFUSAL_CHARS,
  MAX_NAME_LENGTH,
  WATCH_LINK_NAME,
  MAX_ROOM_REFUSALS,
  MAX_SEAT_DECK_BYTES,
  ROOM_CHUNK_COMMANDS,
  ROOM_END_GRACE_MS,
  ROOM_IDLE_MS,
  ROOM_PING,
  ROOM_PONG,
  LATENCY_REPORT_MIN_MS,
  SEAT_CODE_LENGTH,
  SEAT_CODE_PATTERN,
  SEAT_CODE_TTL_MS,
  cleanDevice,
  LIVE_LANG_PATTERN,
  sameRoomBuild,
  parseClientMessage,
  cleanRoomName,
  normalizeRoomPassword,
  roomPasswordInRange,
  roomPasswordUsable,
  ROOM_TICKET_LIFETIME_MS,
  type ChatLine,
  type RoomClosedReason,
  type ClientMessage,
  type LobbyPod,
  type LobbySeat,
  type LobbySeatSpec,
  type LobbyTable,
  type RoomDeck,
  type RoomDeckSummary,
  type LobbySettings,
  lobbyUndoFor,
  type LobbyState,
  type Participant,
  type RefusalReason,
  type RoomBuild,
  type RoomCapability,
  type SeatMoveRef,
  type ServerMessage,
  type TableChecksums,
  type TableInfo,
  type TeamId,
} from "./room-protocol.js";
import { type AllowedMods, modAllowed } from "./room-content-protocol.js";
import type { RoomAdminView, RoomPersonRemoved } from "./room-admin-view.js";

/** A connection as the logic sees it; the Durable Object adapts a real WebSocket to this. */
export interface RoomSocket {
  send(text: string): void;
  close(code?: number, reason?: string): void;
  /** The participant saved on the socket by `setParticipant`, or null before its `hello` (or after `clearParticipant`). */
  getParticipant(): Participant | null;
  setParticipant(participant: Participant): void;
  /** Forgets the participant on the socket, so a wake does not bring a replaced host back. */
  clearParticipant(): void;
  /**
   * Where the connection came from, when the host of the socket knows (the self-hosted room server does; a Cloudflare
   * Durable Object is not told). Password guesses are counted at the door, which is told the address with the request.
   */
  readonly address?: string | undefined;
  /**
   * The server pass's `player` the socket came in with, when the host of the socket knows one (the self-hosted room server
   * does, for a server that asks for an account or a code; the official one does not). A host's block remembers it.
   */
  readonly player?: string | undefined;
}

/** What a good listing pass says (`verifyListPass`). */
export interface AcceptedListPass {
  readonly player: string;
  readonly id: string;
  readonly expiresAt: number;
}

/** The storage row of the listing pass ids a room accepted (id to expiry). */
const LIST_PASSES_KEY = "listPasses";

/** The storage row of who listed the room in Live now; kept apart from `meta` so a lobby save never rewrites meta. */
const LISTING_KEY = "listing";

/**
 * The storage row of the people the host put out and kept out (`participant-remove` with `block`), the last
 * `MAX_BLOCKED_PEOPLE`, oldest first. Its own row, so a lobby or meta save never rewrites it; a removal stores it in the same
 * put as the lobby row that frees the person's seats.
 */
const BLOCKED_KEY = "blocked";

/**
 * The storage row of the room's random salt for the address and pass hashes in the blocked row, so a stored hash cannot be
 * brute-forced against the (small) address space once and reused across rooms. Made with the room's first block; it stays
 * when the block list is cleared, so a woken room reads the same salt.
 */
const BLOCK_SALT_KEY = "blockSalt";

/**
 * What identifies one person the host kept out. Only hashes: `ident` is the SHA-256 of their `hello.seatKey` (the seat's own
 * key hash), `device` the SHA-256 of their `hello.deviceKey` (every client sends one, so a guest with no sync identity on the
 * host's own address is still known), `player` the hash of their server pass's player id, `ip` the hash of their address as
 * the limits count it (`clientKey`). A later `hello` that matches any one of them is refused.
 */
interface BlockedPerson {
  ident?: string;
  device?: string;
  player?: string;
  ip?: string;
}

/** Whether a block matches this person on any one of its four keys. */
const sameBlocked = (a: BlockedPerson, b: BlockedPerson): boolean =>
  (a.ident !== undefined && a.ident === b.ident) ||
  (a.device !== undefined && a.device === b.device) ||
  (a.player !== undefined && a.player === b.player) ||
  (a.ip !== undefined && a.ip === b.ip);

/**
 * Whether an old block is the same person as a new entry: a match on a key that is theirs alone (seat key, device key or
 * pass player), never on the address (everyone behind one network shares it). An old entry that held nothing but that
 * same address says nothing the new entry does not, so it counts as the same too.
 */
const supersededBy = (old: BlockedPerson, entry: BlockedPerson): boolean =>
  (old.ident !== undefined && old.ident === entry.ident) ||
  (old.device !== undefined && old.device === entry.device) ||
  (old.player !== undefined && old.player === entry.player) ||
  (old.ident === undefined &&
    old.device === undefined &&
    old.player === undefined &&
    old.ip !== undefined &&
    old.ip === entry.ip);

/** The listing row: the account that listed the room and the root slot's host generation then. Empty means unlisted. */
interface ListingRow {
  by?: string;
  gen?: number;
}

export interface GameRoomLimits {
  readonly maxParticipants: number;
  readonly maxMessageBytes: number;
  readonly maxLogBytes: number;
  /**
   * Host succession (#884, docs/host-migration.md section 2.1): the room keeps a hosting row per slot, takes `host-order`
   * and advertises the `succession` capability. Only the Cloudflare Durable Object wrapper sets it; the room server and
   * LAN rooms leave it off and behave as before.
   */
  readonly hostMigration?: boolean;
  /** Every room is listed in "Live now", whatever its host's `listed` setting says: a LAN game's server (#956). */
  readonly listAll?: boolean;
  /** The server's admins can read the chat (a self-hosted server, #1454): the room says so with the `admin-reads-chat` capability. */
  readonly adminReadsChat?: boolean;
  /**
   * False: this server does not list rooms in "Live now" (a self-hosted server whose owner turned the list off, #1454), and
   * the room says so with the `no-live-list` capability. Absent or true: as always. The wrapper may make it a getter, so a
   * room that is already open answers the next joiner with what the owner has set now.
   */
  readonly liveList?: boolean;
  /**
   * A self-hosted server's admins can name a room and lock it with a password (#1454): the room says so with the
   * `room-password` capability. Without it the room never has either, as on the official server.
   */
  readonly roomPasswords?: boolean;
  /**
   * The server's owner asks a password of every lobby room (#1454): a `room-set` cannot take it away. Only meaningful with
   * `roomPasswords`. The wrapper may make it a getter, so an open room follows the rule as it stands now.
   */
  readonly roomsNeedPassword?: boolean;
  /** What the server's owner welcomes everyone who joins a lobby with (#1454). Absent or "": nothing. May be a getter. */
  readonly welcome?: string;
  /** The mods the server's owner lets rooms use (#1454). Absent or null: any. May be a getter, as the password rule. */
  readonly allowedMods?: AllowedMods;
  /**
   * The official server asks an account to list a room (#1598): the room says so with the `list-pass` capability, and a
   * `lobby-set` turning `settings.listed` on must carry a `listPass` this accepts, answering the pass's `player` (the
   * account's id for the listing), the pass's own `id` and when it runs out, or null when it is no good. A pass works
   * once per room: the room keeps the ids it accepted until they could not pass any more. Only the Cloudflare wrapper
   * sets it, with passes on and `listAll` off; a LAN or self-hosted room lists without an account.
   */
  readonly verifyListPass?: (pass: string, now: number) => Promise<AcceptedListPass | null>;
}

export const DEFAULT_GAME_ROOM_LIMITS: GameRoomLimits = {
  maxParticipants: DEFAULT_MAX_ROOM_PARTICIPANTS,
  maxMessageBytes: DEFAULT_MAX_ROOM_MESSAGE_BYTES,
  maxLogBytes: DEFAULT_MAX_ROOM_LOG_BYTES,
};

/** What a watch room advertises. */
export const ROOM_CAPS: readonly RoomCapability[] = ["watch", "ping"];
/** What a lobby room advertises. */
export const LOBBY_ROOM_CAPS: readonly RoomCapability[] = [
  "watch",
  "chat",
  "seats",
  "play",
  "tables",
  "teams",
  "ping",
  "seat-move",
  "ready-check",
  "remove",
];

/** The room's calls to its code's directory entry (`RoomCode`), made when it moves its expiry or closes. */
export interface RoomCodeHooks {
  refresh(code: string, roomId: string, expiresAt: number): Promise<void>;
  release(code: string, roomId: string): Promise<void>;
}

/** Proposal results kept per seat for a reconnect. */
const RESULT_LEDGER_SIZE = 32;
/** The room's calls to the "Live now" directory; the directory stamps `updatedAt`. */
export interface RoomDirectoryHooks {
  upsert(entry: Omit<LiveRoomEntry, "updatedAt">): Promise<void>;
  remove(code: string): Promise<void>;
}

/** A new lobby's settings: Strict, no house rules, no mods, one seat each, chat on. The versions are the host's. */
export const DEFAULT_LOBBY_SETTINGS: LobbySettings = {
  playMode: "strict",
  undo: "off",
  cheats: false,
  tableRules: {},
  mods: [],
  multiSeat: false,
  handover: true,
  hostSeesHands: false,
  openHands: false,
  perilHidesHands: true,
  villainPacing: "host",
  chat: true,
  contentVersion: "",
  appVersion: "",
};

/** While the host streams, the tail row is refreshed when it was last written this long ago. */
const TAIL_REFRESH_MS = 60 * 1000;

/** The host's last-message stamp is stored at most this often. */
const STAMP_EVERY_MS = 60 * 60 * 1000;

interface RoomMeta {
  readonly hostTokenHash: string;
  readonly createdAt: number;
  /** Lobby rooms only: the 6-character code that opens the room, and the room's id (for the code's directory entry). */
  readonly code?: string;
  readonly roomId?: string;
  lastHostAt?: number;
  /** A room with several tables: when the last one ended (the room closes `ROOM_END_GRACE_MS` later). */
  roomEndedAt?: number;
  /** A one-table room's end; a room with several tables stores each table's end in its own `<table>:end` row. */
  ended?: boolean;
  outcome?: unknown;
  /** The ended game was adjusted (issue #909). */
  adjusted?: true;
  endedAt?: number;
  /** The table reached the log cap and was ended by the room. */
  overflow?: boolean;
  /** The name an admin gave the room (#1454). */
  name?: string;
  /** The room's password as a salted PBKDF2 hash (#1454). The password itself is never stored or sent. */
  password?: StoredPassword;
  /**
   * The key that signs door tickets (#1454): 32 random bytes in hex, made when first needed and replaced whenever the
   * password is set, changed or removed, so every ticket given before stops opening the room at once.
   */
  ticketKey?: string;
}

/** A room password as kept: hex salt and hash, and the iteration count it was made with. */
interface StoredPassword {
  readonly salt: string;
  readonly hash: string;
  readonly iterations: number;
}

/** Cloudflare's Workers allow at most this many PBKDF2 iterations. */
const PASSWORD_ITERATIONS = 100_000;

/** The protocol's own rule for a room password (something visible, well-formed, 64 code points at most). */
export { roomPasswordUsable };

const toHex = (bytes: Uint8Array): string => [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");

async function derivePassword(password: string, salt: Uint8Array<ArrayBuffer>, iterations: number): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(normalizeRoomPassword(password)),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations }, key, 256);
  return toHex(new Uint8Array(bits));
}

async function hashPassword(password: string): Promise<StoredPassword> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  return {
    salt: toHex(salt),
    hash: await derivePassword(password, salt, PASSWORD_ITERATIONS),
    iterations: PASSWORD_ITERATIONS,
  };
}

/** Whether a typed password is the stored one. Every byte is compared, so the time says nothing about how near a guess was. */
async function passwordMatches(stored: StoredPassword, typed: string): Promise<boolean> {
  const salt = Uint8Array.from(stored.salt.match(/../g) ?? [], (h) =>
    Number.parseInt(h, 16),
  ) as Uint8Array<ArrayBuffer>;
  const got = await derivePassword(typed, salt, stored.iterations);
  if (got.length !== stored.hash.length) return false;
  let diff = 0;
  for (let i = 0; i < got.length; i++) diff |= got.charCodeAt(i) ^ stored.hash.charCodeAt(i);
  return diff === 0;
}

/** A seat as stored: the public `LobbySeat` plus the hash of the token that restores it. */
interface StoredSeat extends LobbySeatSpec {
  team?: TeamId;
  holder?: string;
  holderName?: string;
  /**
   * The holder hosted the room (its organizer, in an Epic one) when the seat became theirs, so the room still knows it when
   * they drop out: the generation of the host's slot then, which a hand-over of the room moves past. Never leaves the room.
   */
  hostGen?: number;
  tokenHash?: string;
  takenOver?: boolean;
  showsHand?: boolean;
  /** The holder's own word on their previous game (`seat-fact`, Git Gud); cleared with the holder. Host only reads it. */
  wonPreviousGame?: boolean;
  /** The `seat-facts-request` that word answered. */
  factReq?: number;
  left?: boolean;
  /**
   * Moving the seat to another device (#886, docs/seat-moves.md); none of these three ever leaves the room. `ident` is the
   * SHA-256 of the holder's `hello.seatKey`, `gen` counts the changes of holder (kept through a vacancy, so a claim
   * made on a stale view never matches), and `moveCode` is the one-time code the holder asked for.
   */
  ident?: string;
  /**
   * The SHA-256 of the holder's `hello.deviceKey` (#1598), set whenever the seat changes hands or is reattached, so a Remove
   * and keep out can open a seat whose holder dropped out and left the roster. Never leaves the room.
   */
  device?: string;
  gen?: number;
  moveCode?: { hash: string; until: number };
  /** The seat's full deck list: only ever sent to the host (`seat-decks`), never in the lobby broadcast. */
  deck?: RoomDeck;
  /** The host chose `deck`: it stays through a change of holder. */
  deckPreset?: true;
  /** A host preset the holder replaced with their own deck: it comes back when they give the seat up. */
  presetDeck?: RoomDeck;
}

/** Whole-room cap on accepted deck changes (each rewrites the lobby row): a burst of this many, then one every 2 s. */
const ROOM_DECK_BURST = 20;
/**
 * A guest who claims a seat (no host approval, `askToSit` off) may claim again only after this long: a seat change
 * writes the lobby row, so a loop of take and leave must not turn into a stream of writes.
 */
const CLAIM_COOLDOWN_MS = 3_000;
const ROOM_DECK_REFILL_SECONDS = 2;
/** `seat-fact`: a holder answers for each seat they hold (at most 4) at each Start. */
const FACT_BURST = 8;
/** `seat-facts-request`: a host's Starts in a row. */
const FACT_ASK_BURST = 4;
const FACT_REFILL_SECONDS = 2;
/** `seat-code-request`: each writes the lobby row. A burst per participant, then one every this many seconds. */
const SEAT_CODE_BURST = 3;
const SEAT_CODE_REFILL_SECONDS = 10;
/** Tries at a claim code, per participant and for the whole room (a guesser who reconnects is a new participant). */
const SEAT_GUESS_BURST = 5;
const SEAT_GUESS_REFILL_SECONDS = 10;
const ROOM_GUESS_BURST = 60;
const ROOM_GUESS_REFILL_SECONDS = 0.2;
/**
 * Tries at a locked room's password at its door (#1454), each one a PBKDF2 run: a burst per address, then one every this
 * many seconds, the room's own share on top (the address may be many), and the whole server's share on top of that.
 */
const PASSWORD_GUESS_BURST = 5;
const PASSWORD_GUESS_REFILL_SECONDS = 10;
const ROOM_PASSWORD_GUESS_BURST = 30;
const ROOM_PASSWORD_GUESS_REFILL_SECONDS = 1;
/** The address buckets kept at most; past it the full ones (nothing to remember) are dropped. */
const PASSWORD_GUESS_ADDRESSES = 512;
/**
 * Every room in this process shares this many hashes: a burst of 40, then 10 a second. One PBKDF2 at 100,000 iterations
 * is some 30 ms of one core, so 10 a second keeps hashing to about a third of a core however many rooms are guessed at
 * (a Cloudflare isolate has its own copy of the budget, which is what limits it there). A joiner behind the burst waits a
 * moment; nobody types a password forty times in a second.
 */
const SERVER_HASH_BURST = 40;
const SERVER_HASH_PER_SECOND = 10;
const serverHash = { tokens: SERVER_HASH_BURST, at: 0 };

/** Fills the server-wide hash budget again; for tests, which share one module. */
export function resetServerHashBudget(): void {
  serverHash.tokens = SERVER_HASH_BURST;
  serverHash.at = 0;
}

/** Spends the whole server-wide hash budget at `now`; for tests. */
export function spendServerHashBudget(now: number): void {
  takeServerHash(now);
  serverHash.tokens = 0;
}

/** Takes one hash from the server-wide budget: 0 when taken, else the milliseconds until one is free. */
function takeServerHash(now: number): number {
  const at = Math.max(now, serverHash.at); // a clock that stepped back refills nothing and takes nothing away
  serverHash.tokens = Math.min(
    SERVER_HASH_BURST,
    serverHash.tokens + (serverHash.at === 0 ? 0 : ((at - serverHash.at) / 1000) * SERVER_HASH_PER_SECOND),
  );
  serverHash.at = at;
  if (serverHash.tokens >= 1) {
    serverHash.tokens -= 1;
    return 0;
  }
  return Math.ceil(((1 - serverHash.tokens) / SERVER_HASH_PER_SECOND) * 1000);
}

/** How long until a bucket holds a token again, after `takeToken` refused: the deficit at its refill rate. */
function waitForToken(buckets: Map<string, { tokens: number }>, id: string, perSecond: number): number {
  const tokens = buckets.get(id)?.tokens ?? 0;
  return Math.max(1, Math.ceil(((1 - tokens) / perSecond) * 1000));
}

const toBase64Url = (bytes: Uint8Array): string =>
  btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
const fromBase64Url = (text: string): Uint8Array<ArrayBuffer> | null => {
  if (!/^[A-Za-z0-9_-]+$/.test(text)) return null;
  const padded = text.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (text.length % 4)) % 4);
  try {
    return Uint8Array.from(atob(padded), (c) => c.charCodeAt(0)) as Uint8Array<ArrayBuffer>;
  } catch {
    return null;
  }
};

/** A ticket's MAC key from a room's hex ticket key. */
const ticketHmac = (keyHex: string, usage: KeyUsage): Promise<CryptoKey> =>
  crypto.subtle.importKey(
    "raw",
    Uint8Array.from(keyHex.match(/../g) ?? [], (h) => Number.parseInt(h, 16)),
    { name: "HMAC", hash: "SHA-256" },
    false,
    [usage],
  );
/** What a ticket vouches for: this room (its code and id) until this time. */
const ticketMessage = (code: string, roomId: string, expiresAt: number): Uint8Array<ArrayBuffer> =>
  new TextEncoder().encode(`door1\n${code}\n${roomId}\n${expiresAt}`);

/** What the door answers: the status, and the JSON body. */
export interface DoorAnswer {
  readonly status: 200 | 400 | 401 | 404 | 409 | 429;
  readonly body: Record<string, unknown>;
}
/** Seats moved in the whole room: each writes the lobby row, and a player's two devices could pass one back and forth. */
const SEAT_MOVE_BURST = 8;
const SEAT_MOVE_REFILL_SECONDS = 10;
const DECK_BYTES = new TextEncoder();

/** What the lobby shows of a deck: everything but the card list. */
function summarize(deck: RoomDeck, preset: boolean): RoomDeckSummary {
  return {
    hero: deck.hero,
    heroName: deck.heroName,
    aspects: [...deck.aspects],
    name: deck.name,
    cards: deck.cards.reduce((n, line) => n + line.quantity, 0),
    mods: deck.mods.map((m) => ({ id: m.id, version: m.version })),
    ...(preset ? { preset: true as const } : {}),
    ...(deck.identityPrinting ? { identityPrinting: deck.identityPrinting } : {}),
  };
}

/** An Epic table as stored: the public table plus the hash of its host's token. */
interface StoredTable extends Omit<LobbyTable, "host"> {
  /** A table host other than the organizer (a participant id, updated when it returns with its token). */
  host?: string;
  hostTokenHash?: string;
}

/** Competitive rooms: which teams have a sealed scenario in the `sealed` row, which are ready, and whether it was revealed. */
interface CompetitiveRow {
  submitted: Record<TeamId, boolean>;
  ready: Record<TeamId, boolean>;
  /** While a game runs: the team each participant held at its start (or first took), so nobody switches sides. */
  sides?: Record<string, TeamId>;
  /** The host has been sent both scenarios (any change to teams or submissions takes this back); a `start` needs it. */
  revealed: boolean;
  /**
   * Bumped by every change a reveal depends on (team seats, holders, readiness, a scenario submission, settings, a
   * reset). Sent in the lobby and with the `sealed` answer, so the host can tell its reveal went stale.
   */
  rev?: number;
  /** The lobby revision a game admission saved the sides from; a retry of that same game's start/log resumes on it. */
  admitFrom?: number;
  /** The game (its gid) the reveal was admitted for; any other game is refused until a fresh reveal (the reset clears it). */
  consumedBy?: string;
}

/** The `sealed` row: each team's scenario, opaque. Read only by `sealed-reveal` and a submission; never broadcast. */
type SealedRow = Partial<Record<TeamId, unknown>>;

const SEALED_KEY = "sealed";
/** The storage row of the host's campaign run copy. */
const CAMPAIGN_COPY_KEY = "campaign-copy";
/** A host may send this many campaign copies in a burst, then one every 5 seconds. */
const CAMPAIGN_COPY_BURST = 4;
/** The storage row of the host's between-scenarios state (`campaign-between`). */
const CAMPAIGN_BETWEEN_KEY = "campaign-between";
/** A host may publish this many between-scenarios states in a burst, then one a second (each accepted one writes a row). */
const CAMPAIGN_BETWEEN_BURST = 8;
/** A guest may send this many between-scenarios requests in a burst, then one every 2 seconds (relayed, never stored). */
const CAMPAIGN_REQUEST_BURST = 10;
/** The host may send this many `campaign-result` replies in a burst, then five a second (relayed, never stored). */
const CAMPAIGN_RESULT_BURST = 20;
/** A participant may send this many `campaign-have` messages in a burst, then one every 2 seconds (relayed, never stored). */
const CAMPAIGN_HAVE_BURST = 4;
type CampaignHave = Extract<ServerMessage, { kind: "campaign-have" }>;
/** Cloudflare caps a socket attachment at 2,048 bytes; a participant record plus a have is held to this estimate. */
const ATTACHMENT_BUDGET_BYTES = 1536;
type CampaignKind = "campaign-between" | "campaign-answer" | "campaign-edit" | "campaign-mark" | "campaign-result";
type CampaignBetween = Extract<ServerMessage, { kind: "campaign-between" }>;

/** The stored fields of a between state, to tell a retry of the kept state from another state numbered alike. */
const betweenContentKey = (m: Pick<CampaignBetween, "step" | "prompts" | "proposals" | "locked" | "seats">): string =>
  JSON.stringify([m.step, m.prompts, m.proposals, m.locked, m.seats]);
const newCompetitive = (previous?: CompetitiveRow): CompetitiveRow => ({
  submitted: { registration: false, resistance: false },
  ready: { registration: false, resistance: false },
  revealed: false,
  rev: (previous?.rev ?? 0) + 1,
});
const bumpRev = (comp: CompetitiveRow): void => {
  comp.rev = (comp.rev ?? 0) + 1;
};

interface LobbyRow {
  settings: LobbySettings;
  /** Competitive rooms only. */
  competitive?: CompetitiveRow;
  seats: StoredSeat[];
  /** Epic rooms only. */
  tables?: StoredTable[];
  pods?: LobbyPod[];
  /** Epic rooms: the table the organizer hosts, if any. */
  organizerTable?: string;
  /** Bumped by every stored change (settings, a seat's holder or deck); a row stored before it reads as 0. */
  rev?: number;
  /** Host succession (#884): per slot, the generation, token hash, successor order and vacancy. Absent until used. */
  hosting?: Hosting;
}

interface StoredEnd {
  outcome: unknown;
  adjusted?: true;
  overflow: boolean;
  endedAt: number;
}

interface StoredChunk {
  commands: unknown[];
  checksums: Record<string, string>;
  bytes: number;
  /** The generation of the header this chunk belongs to; a row of another generation is a leftover and is ignored. */
  sg?: number;
}

interface Table {
  id: string;
  header: unknown;
  hasHeader: boolean;
  /** The host's admission id for the game whose header this is (stored with the header row). */
  gid: string | undefined;
  /** A replacement `log` is in memory but its writes did not all land: a retry must redo them, not be acked as the same game. */
  unsaved: boolean;
  /**
   * The storage generation of this game's rows (row key `sg`, not a log epoch): the header, its chunks and its tail carry it, and a new game or replacement
   * log takes the next one, a rewind never does. The new header is stored before the old rows are deleted, so a crash or failed delete
   * between the two leaves rows of another generation, which a load ignores, never a mix of two games.
   */
  storeGen: number | undefined;
  /** The admission id in the stored header row: durable, unlike `gid`, which may be a replacement not stored yet. */
  committedGid: string | undefined;
  commands: unknown[];
  checksums: Record<string, string>;
  /** Chunks written to storage: commands `[0, persisted * ROOM_CHUNK_COMMANDS)` are stored, the rest is the tail. */
  persisted: number;
  /** JSON bytes of the commands held. */
  bytes: number;
  ended: boolean;
  outcome: unknown;
  /** The host said the game was adjusted when it ended (issue #909); replayed with `end`. */
  adjusted: boolean;
  /**
   * The game was adjusted (issue #909): latched by a host `rewind {adjusted}` or an adjusted `end`, sticky until a new
   * game replaces the table. Stored in the header row (`a`) on the writes a rewind already makes, and with the end row
   * or meta (`adjusted`) for an end; sent on the `log` and in the welcome so a late reader latches it too.
   */
  gameAdjusted: boolean;
  /**
   * `gameAdjusted` was latched but no header write carrying it has landed: retried on every host batch, rewind and end,
   * when the host leaves, at the alarm and before a joiner is welcomed, until a header row with `a` is stored.
   */
  adjustedDirty: boolean;
  overflow: boolean;
  loaded: boolean;
  /** The in-memory header is newer than the stored one (a replacement log whose header put has not landed). */
  headerDirty: boolean;
  /**
   * A replacement `log` is being staged: its rows are written under the next storage generation, in the other row
   * slot, and `headerDirty` stays set until they are all durable, so the header put is the single commit point. The
   * stored header (and the previous generation's rows in the other slot) stay whole until then.
   */
  staging: boolean;
  /**
   * While `staging`: the replaced game was over, so the staged commit also stores the reopened room lifecycle (meta),
   * in the same put as the header: a wake never sees the old game open or the new log closed.
   */
  reopening: boolean;
  /** While `staging`: the generation the stored header still points at (its rows are deleted once the switch commits). */
  priorGen: number | undefined;
  /** A tail row exists in storage (in the slot of `storeGen`). */
  tailStored: boolean;
  /** When the tail row was last written (or this lifetime first saw the table), for the 60 s refresh while streaming. */
  tailAt: number | undefined;
  /**
   * Loaded from storage in this lifetime: the room does not know how far its watchers got (their last commands may have
   * been in the lost tail), so the host's first accepted batch is preceded by a `rewind` to what the room holds.
   */
  rewindWatchers: boolean;
  /** True until the host's `start`, `log` or an in-order batch confirms the room's tail for this table in this lifetime. */
  unverified: boolean;
  /**
   * The log's epoch: bumped each time the log under the table is cut back, replaced or started over, so a receipt for
   * a command (a `proposal-accepted`) can be told apart from one for another log that had the same commands. Stored in
   * the header row, so it survives a wake.
   */
  epoch: number;
}

/** What a departed host left unwritten for a slot, with its retry back-off. */
interface HostingOwed {
  vacancy?: { departed?: string; at: number };
  tail?: boolean;
  tries: number;
  nextAt: number;
}

/** The claim a hand-over commit judges again after its last await: its stamp and the proof of the room's checkpoint. */
interface ClaimProof {
  stamp: { gid: string; epoch: number; count: number; sum: string };
  proof?: { at: number; sum: string };
  /** The campaign copy the claimant's preflight approved (absent: it approved none). */
  campaign?: { runId: string; rev: number };
}

/** A hand-over that did not commit; `judged` is a claim that failed its final judgement (the next claim may go on). */
interface CommitRefusal {
  refused: Refusal;
  judged: boolean;
}

export async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

const encoder = new TextEncoder();

/** UTF-8 bytes of a value's JSON, the unit of every cap here (a multibyte character is up to 4 bytes, not 1 UTF-16 unit). */
const sizeOf = (value: unknown): number => {
  const json = JSON.stringify(value);
  return json === undefined ? 0 : encoder.encode(json).byteLength;
};
/** Room for a part's JSON envelope (`v`, `ch`, `kind`, `table`, `from`, brackets and commas) beyond its commands. */
const PART_ENVELOPE_BYTES = 1024;
const byteSize = sizeOf;
const sizeOfAll = (values: readonly unknown[]): number => {
  let total = 0;
  for (const v of values) total += sizeOf(v);
  return total;
};

const newTable = (id: string): Table => ({
  id,
  header: undefined,
  hasHeader: false,
  gid: undefined,
  storeGen: undefined,
  unsaved: false,
  committedGid: undefined,
  commands: [],
  checksums: {},
  persisted: 0,
  bytes: 0,
  ended: false,
  outcome: null,
  adjusted: false,
  gameAdjusted: false,
  adjustedDirty: false,
  overflow: false,
  loaded: false,
  headerDirty: false,
  staging: false,
  reopening: false,
  priorGen: undefined,
  tailStored: false,
  tailAt: undefined,
  rewindWatchers: false,
  unverified: true,
  epoch: 0,
});

const randomId = (): string =>
  [...crypto.getRandomValues(new Uint8Array(5))].map((b) => b.toString(16).padStart(2, "0")).join("");

/**
 * The scenario a table's header names, for the server's owner only (`adminView`). The header is the client's
 * (`LiveTableHeader`) and the room uses nothing else in it, so anything unexpected is simply no scenario.
 */
const scenarioIdOf = (header: unknown): string | undefined => {
  const id = (header as { config?: { scenarioId?: unknown } } | null | undefined)?.config?.scenarioId;
  return typeof id === "string" && id.length > 0 && id.length <= MAX_PLAN_ID_CHARS ? id : undefined;
};

const headerKey = (table: string) => `${table}:header`;
/**
 * A table's chunk and tail rows live in one of two slots, chosen by the storage generation (odd or unset: the original
 * keys, even: the `b` keys). A replacement game is written to the other slot than the committed one, so the committed
 * game's rows survive untouched until the new header (the commit point) is stored.
 */
const slotOf = (sg: number | undefined): string => (sg !== undefined && sg % 2 === 0 ? "b:" : "");
const chunkPrefix = (table: string, sg: number | undefined) => `${table}:${slotOf(sg)}c:`;
const chunkKey = (table: string, n: number, sg: number | undefined) =>
  `${chunkPrefix(table, sg)}${String(n).padStart(6, "0")}`;
const tailKey = (table: string, sg: number | undefined) => `${table}:${slotOf(sg)}tail`;
/** The generation after `sg`; a header from before generations (no `sg`) used the original slot, so the next is `b`. */
const nextGen = (table: { hasHeader: boolean; storeGen: number | undefined }): number =>
  table.hasHeader && table.storeGen === undefined ? 2 : (table.storeGen ?? 0) + 1;
const endKey = (table: string) => `${table}:end`;

/** The checksums of a message as a plain record, or null when a key is not a command count or a value not a string. */
function cleanChecksums(value: unknown): Record<string, string> | null {
  if (value === undefined) return {};
  if (typeof value !== "object" || value === null || Array.isArray(value)) return null;
  const out: Record<string, string> = {};
  for (const [key, sum] of Object.entries(value)) {
    if (!/^\d{1,9}$/.test(key) || typeof sum !== "string" || sum.length > 128) return null;
    out[key] = sum;
  }
  return out;
}

type Refusal = RefusalReason;
/** Who holds each seat, to tell whether a change moved anybody. */
const holdersOf = (lobby: LobbyRow): string => lobby.seats.map((seat) => seat.holder ?? "").join();

/** The lobby as it was before a change: what a failed save puts back. */
interface LobbySnapshot {
  readonly row: LobbyRow;
  readonly requests: Map<string, string[]>;
  /** The sealed scenarios in memory (a Competitive room); replaced, never edited in place, so the reference is a copy. */
  readonly sealed: SealedRow | undefined;
}

/** Refusals that count toward closing a noisy socket after `MAX_ROOM_REFUSALS`. */
const HARD_REFUSALS: ReadonlySet<Refusal> = new Set(["bad-message", "too-large", "not-allowed"]);
/** The lobby's soft refusals (a taken seat, chat too fast) close the socket only in a flood: this many in the window. */
const SOFT_REFUSAL_LIMIT = 50;
const SOFT_REFUSAL_WINDOW_MS = 10_000;

/** A new seat token: 32 characters of the URL-safe alphabet (64 symbols divide 256), 192 random bits. */
function newSeatToken(): string {
  let token = "";
  for (const byte of crypto.getRandomValues(new Uint8Array(32))) token += REPLAY_ID_ALPHABET[byte & 63];
  return token;
}

/** A name or chat text with control characters (newlines included) turned into spaces and the ends trimmed. */
const cleanText = (text: string): string =>
  text
    .normalize("NFC")
    // Format characters (zero-width, bidi overrides and isolates) vanish; controls and line separators become spaces.
    .replace(/\p{Cf}/gu, "")
    .replace(/[\p{Cc}\p{Zl}\p{Zp}]/gu, " ")
    .trim();

/** The first `max` code points, so an emoji is never cut in half. */
const clip = (text: string, max: number): string => {
  const points = [...text];
  return points.length <= max ? text : points.slice(0, max).join("");
};

/** Whether a cleaned name has something to see: not only spaces and marks. */
const hasVisible = (text: string): boolean => /[\p{L}\p{N}\p{P}\p{S}]/u.test(text);

/** A deck rebuilt from the fields the room knows, with its text cleaned: nothing else a client sent is kept. */
function cleanDeck(deck: RoomDeck): RoomDeck | null {
  const text = (value: string, max: number): string => clip(cleanText(value).replace(/\s+/g, " "), max).trim();
  const name = text(deck.name, 80);
  const heroName = text(deck.heroName, 80);
  const hero = text(deck.hero, 64);
  if (hero.length === 0 || name.length === 0 || heroName.length === 0) return null;
  return {
    name,
    hero,
    heroName,
    aspects: deck.aspects.map((a) => text(a, 24)),
    cards: deck.cards.map((c) => ({ cardId: text(c.cardId, 64), quantity: c.quantity })),
    mods: deck.mods.map((m) => ({ id: text(m.id, 64), version: text(m.version, 32) })),
    ...(deck.deckId ? { deckId: text(deck.deckId, 64) } : {}),
    ...(deck.identityPrinting ? { identityPrinting: text(deck.identityPrinting, 64) } : {}),
    // Validated by `isDeck` already; the host checks what a pack could grant before it seats the deck.
    ...(deck.deckLifts ? { deckLifts: deck.deckLifts } : {}),
  };
}

/** The host's villain phase screen as the room keeps it (`villain-cursor`). */
interface VillainCursor {
  readonly key: string;
  readonly at: number;
  readonly state: VillainCursorState;
}

const sameCursor = (a: VillainCursor, b: VillainCursor): boolean =>
  a.key === b.key && a.at === b.at && a.state === b.state;

/**
 * A ready check as stored (#1490, row `ready`). `id` is the newest check's, so the next one is `id + 1`. An answer keeps
 * the seat's `tokenHash` from when it was given (`h`, empty for a seat with none), so it survives a reconnect by the seat
 * token and is dropped when the seat changes hands.
 */
interface ReadyRow {
  id: number;
  startedAt: number;
  endsAt: number;
  answers: Record<string, { a: ReadyCheckAnswer; h: string }>;
  ended?: ReadyCheckEnd;
}

/** A token bucket in a map: true when one token was taken. Memory only. */
function takeToken(
  buckets: Map<string, { tokens: number; at: number }>,
  id: string,
  burst: number,
  perSecond: number,
  now: number,
): boolean {
  const bucket = buckets.get(id) ?? { tokens: burst, at: now };
  bucket.tokens = Math.min(burst, bucket.tokens + ((now - bucket.at) / 1000) * perSecond);
  bucket.at = now;
  buckets.set(id, bucket);
  if (bucket.tokens < 1) return false;
  bucket.tokens -= 1;
  return true;
}

export class GameRoomLogic {
  private meta: RoomMeta | null | undefined;
  private readonly sockets = new Map<string, RoomSocket>();
  private readonly participants = new Map<string, Participant>();
  private readonly tables = new Map<string, Table>([[FIRST_TABLE, newTable(FIRST_TABLE)]]);
  private readonly loading = new Map<string, Promise<void>>();
  /** Tables whose host has been asked for a log that has not come yet, so one gap is asked once. */
  private readonly resendAsked = new Set<string>();
  /** Pod channel rate: a bucket per participant. Memory only. */
  private readonly podBuckets = new Map<string, { tokens: number; at: number }>();
  /** The organizer record's parts have a bucket of their own, so pod events cannot starve a hand-off. Memory only. */
  private readonly handoffBuckets = new Map<string, { tokens: number; at: number }>();
  /** The organizer's last `pod:state`, kept in memory for joiners (never stored; the organizer re-sends on return). */
  private podState: unknown;
  private lastHostMessageAt: number | undefined;
  private readonly refusals = new WeakMap<RoomSocket, number>();
  /** When each participant's last `latency` report was taken (memory only: a woken room takes the next at once). */
  private readonly latencyAt = new Map<string, number>();
  private readonly softRefusals = new WeakMap<RoomSocket, { n: number; since: number }>();
  /** Pending seat requests by seat id. Memory only, so asking and withdrawing never write a row. */
  private readonly requests = new Map<string, string[]>();
  /** Proposal rate: a bucket per participant (burst `PROPOSAL_BURST`, `PROPOSAL_PER_SECOND` a second). Memory only. */
  private readonly proposalBuckets = new Map<string, { tokens: number; at: number }>();
  /**
   * The host's proposal results per seat id (last `RESULT_LEDGER_SIZE`), kept so a seat's holder who reconnects (a new
   * participant id, the seat reclaimed by its token) still gets the answer. Memory only; cleared when the seat changes hands.
   */
  private readonly resultLedger = new Map<string, ServerMessage[]>();
  /** A participant id a seat was reclaimed from, to the id that holds it now, so an answer for the old id still arrives. */
  private readonly successors = new Map<string, string>();
  /**
   * Tables whose host hand-over is committing (#884): set before the commit's put and cleared once the old host has been
   * demoted. The offer is already gone from memory then, so `handingOver` alone no longer freezes the old host's batch that
   * got past its checks and is waiting on an await; this fence does. Memory only.
   */
  private readonly committing = new Set<string>();
  /**
   * `proposal-accepted` results the host sent into a planned hand-over's freeze, per table, in order. If the offer ends
   * unclaimed they are delivered (`thawed`); if the hand-over commits they are dropped (the seats' pending proposals fail
   * through the epoch carrier). A `proposal-refused` changes nothing and is not held. Memory only.
   */
  private readonly heldAcceptances = new Map<string, Extract<ClientMessage, { kind: "proposal-accepted" }>[]>();
  /**
   * Set when sockets were restored after a hibernation: the pending requests above were lost while the sockets stayed
   * open, so the first message handled sends everyone a fresh lobby and the clients ask again (they do on every lobby).
   */
  private woke = false;
  /** The tail of the lobby lock's queue. */
  private lobbyTurn: Promise<void> = Promise.resolve();
  /** A Competitive start passed its lobby turn and has not installed the header yet: the table counts as live. */
  private competitiveStarting = false;
  /** A game ended but the Competitive reset (spent scenarios, reveal) was not saved: the next start retries it first. */
  private competitiveResetPending = false;
  /** Lobby message rate: a bucket per participant (burst `LOBBY_MESSAGE_BURST`, 2 a second). Memory only. */
  private readonly lobbyBuckets = new Map<string, { tokens: number; at: number }>();
  /** `seat-deck` rate per participant, and for the whole room (every accepted deck rewrites the lobby row). Memory only. */
  private readonly deckBuckets = new Map<string, { tokens: number; at: number }>();
  /**
   * Git Gud's facts (`seat-fact`, `seat-facts-request`): their own buckets, so answering a Start never spends a deck
   * change, and a host pressing Start over and over cannot make the guests read their history without end. Memory only.
   */
  private readonly factBuckets = new Map<string, { tokens: number; at: number }>();
  /**
   * The ask (`seat-facts-request`) each seat's holder was last sent: only an answer to it is kept, so a slow answer to
   * an earlier ask never replaces the current one. Memory only: a room that woke up with none keeps any answer.
   */
  private readonly factAsks = new Map<string, number>();
  /** When each participant last claimed a seat without approval (memory only; `CLAIM_COOLDOWN_MS`). */
  private readonly lastClaim = new Map<string, number>();
  private readonly roomDeckBucket = new Map<string, { tokens: number; at: number }>();
  /** Moving a seat (#886): codes asked for, and tries at one (per participant, and `room` for everyone). Memory only. */
  private readonly seatCodeBuckets = new Map<string, { tokens: number; at: number }>();
  private readonly seatGuessBuckets = new Map<string, { tokens: number; at: number }>();
  /** Tries at the room's password at its door: one bucket per address, and `"room"` for the whole room (#1454). */
  private readonly passwordGuessBuckets = new Map<string, { tokens: number; at: number }>();
  /** The `seat-elsewhere` each participant was last sent, so it goes out only when it changes. Memory only. */
  private readonly elsewhereSent = new Map<string, string>();
  private readonly seatMoveBucket = new Map<string, { tokens: number; at: number }>();
  /** Participants whose hello has not had its lobby turn yet: their own seats are not back in their hands. */
  private readonly joining = new Set<string>();
  /** Sealed submissions each write a row, so they have their own slower bucket. */
  private readonly sealedBuckets = new Map<string, { tokens: number; at: number }>();
  /** The lobby row, loaded on first use; null for a room without a code. */
  private lobby: LobbyRow | null | undefined;
  /** The sealed row, read once per lifetime when a submission or a reveal needs it. */
  private sealed: SealedRow | undefined;
  /** The last chat lines, oldest first. Mirrored in the one `chat` storage row; loaded on first use after a wake. */
  private backlog: ChatLine[] = [];
  /** The one in-flight (or finished) read of the stored backlog, so overlapping callers all wait for the same load. */
  private backlogLoad: Promise<void> | null = null;
  /** The host's current setup step (memory only, never part of the lobby revision), or null when none. */
  private activity: { step: HostActivityStep; scenario?: string } | null = null;
  /** What the host's game called the scenario it last started, with its id: the status line is cleared at the start. */
  private startedAs: { readonly id: string | undefined; readonly name: string } | null = null;
  /** The newest step that arrived over the limit: relayed once a token is free, so the last step is never lost. */
  private pendingActivity: { who: string; step: { step: HostActivityStep; scenario?: string } } | null = null;
  /**
   * The host's table plan, or null when none. Kept in its own storage row (`plan`), apart from the lobby row, so a woken
   * room still has it and it never touches the lobby revision a Start compares and swaps on.
   */
  private plan: TablePlan | null = null;
  /** The stored plan was read, or a newer one was set since the wake (so the stored one must not overwrite it). */
  private planLoad: Promise<void> | null = null;
  /** The host's newest campaign run copy (`campaign-copy`), kept in its own storage row; null when none. */
  private campaignCopy: { runId: string; rev: number; record: string } | null = null;
  private campaignLoad: Promise<void> | null = null;
  private readonly campaignBucket = new Map<string, { tokens: number; at: number }>();
  /** The host's newest `campaign-between` state, kept in its own storage row; null when none. */
  private campaignBetween: CampaignBetween | null = null;
  private campaignBetweenLoad: Promise<void> | null = null;
  private readonly campaignBetweenBucket = new Map<string, { tokens: number; at: number }>();
  private readonly campaignRequestBucket = new Map<string, { tokens: number; at: number }>();
  private readonly campaignResultBucket = new Map<string, { tokens: number; at: number }>();
  /**
   * Each participant's newest `campaign-have`, by participant id. No storage row: the copy that survives hibernation
   * lives in the sender's socket attachment (`Participant.campaignHave`) and `restore` rebuilds this map from it.
   */
  private readonly campaignHaves = new Map<string, CampaignHave>();
  private readonly campaignHaveBucket = new Map<string, { tokens: number; at: number }>();
  private readonly planBucket = new Map<string, { tokens: number; at: number }>();
  /**
   * The room's ready check (#1490): the running one, or the last one once it ended (its `id` keeps rising). Kept in its
   * own storage row (`ready`), apart from the lobby row, so it never touches the lobby revision a Start compares on.
   */
  private ready: ReadyRow | null = null;
  /** The stored row was read, or a check was started since the wake (so the stored one must not overwrite it). */
  private readyLoad: Promise<void> | null = null;
  /** Broadcasts the timeout while the room is awake (best effort: a wake and the clients judge the deadline too). */
  private readyTimer: ReturnType<typeof setTimeout> | null = null;
  private readonly readyBucket = new Map<string, { tokens: number; at: number }>();
  private pendingTimer: ReturnType<typeof setTimeout> | null = null;
  private readonly activityBucket = new Map<string, { tokens: number; at: number }>();
  /** Each table host's villain phase cursor (memory only, never stored, no lobby revision): the newest. */
  private readonly cursors = new Map<string, VillainCursor>();
  /** The newest cursor per table that arrived over the limit: relayed once a token is free, so the last is never lost. */
  private readonly pendingCursors = new Map<string, { who: string; cursor: VillainCursor }>();
  private cursorTimer: ReturnType<typeof setTimeout> | null = null;
  private readonly cursorBucket = new Map<string, { tokens: number; at: number }>();
  /** Chat rate: a token bucket per participant (1 a second, burst `CHAT_BURST`). Memory only. */
  private readonly chatBuckets = new Map<string, { tokens: number; at: number }>();

  constructor(
    private readonly storage: KeyValueStorage,
    private readonly limits: GameRoomLimits = DEFAULT_GAME_ROOM_LIMITS,
    private readonly clock: () => number = () => Date.now(),
    private readonly codeHooks?: RoomCodeHooks,
    private readonly directoryHooks?: RoomDirectoryHooks,
  ) {
    this.bornAt = clock();
  }

  /** When this object was built (a wake or reset): a vacancy carried over it restarts its grace from here. */
  private readonly bornAt: number;
  /** A socket was restored into this lifetime (a hibernation wake); none means the object was reset cold. */
  private restoredAny = false;

  // ----------------------------------------------------------------------------------------------------------
  // The "Live now" listing (memory only)

  private listingTimer: ReturnType<typeof setTimeout> | null = null;
  /** JSON of the entry last sent to the directory; null when none is known to be there. */
  private listedKey: string | null = null;
  private listedAt = Number.NEGATIVE_INFINITY;
  /** The hourly refresh: the next flush sends the entry even when it has not changed. */
  private listingForce = false;
  /** The host turned listing off while this instance did not know it was on (a woken room): one removal is owed. */
  private removalOwed = false;
  /** A listing a `lobby-set` accepted, stored in the same put as its lobby row (`saveLobby`). */
  private listingStage: { readonly by: string; readonly passId: string; readonly passExpiresAt: number } | undefined;
  /**
   * The listing pass ids this room accepted, with when each stops counting; stored under `listPasses`. Once per room, not
   * once overall: within its few minutes one pass could list several rooms of the same account, each carrying the same
   * `hostId`, which is accepted. Rooms listed before passes were asked for keep listing without a `hostId` until toggled.
   */
  private listPasses: Record<string, number> | undefined;
  /** Who listed the room (the `listing` row, or a legacy meta's fields); undefined until loaded. */
  private listing: ListingRow | undefined;
  /** The people the host kept out (the `blocked` row); undefined until loaded, so a woken room reads it on its first hello. */
  private blocked: BlockedPerson[] | undefined;
  private blockedLoad: Promise<BlockedPerson[]> | null = null;
  /** The salt of the blocked row's address and pass hashes (`BLOCK_SALT_KEY`); undefined until the room's first block. */
  private blockSalt: string | undefined;
  /** A removal was sent since the entry was last published (or the room is known not to be listed). */
  private absentSent = false;
  private flushing = false;
  private flushAgain = false;
  /** The table's game has started (seen once; a woken room has not loaded the log, so it keeps what it saw). */
  private startedSeen = false;

  /** Asks for the listing to be brought up to date: coalesced, and never more often than `LIVE_PUBLISH_MIN_MS`. */
  private scheduleListing(): void {
    // A woken room has not loaded its meta yet (undefined): the flush does, and skips a room without a code.
    if (!this.directoryHooks || (this.meta !== undefined && !this.meta?.code) || this.listingTimer !== null) return;
    const wait = Math.max(0, this.listedAt + LIVE_PUBLISH_MIN_MS - this.clock());
    this.listingTimer = setTimeout(() => {
      this.listingTimer = null;
      void this.flushListing();
    }, wait);
  }

  /** Whether the room belongs in "Live now": its host opted in, or its server lists every room. */
  private isListed(lobby: LobbyRow | null | undefined): boolean {
    return lobby?.settings.listed === true || (this.limits.listAll === true && lobby != null);
  }

  /** What the directory should show now, or null when the room is not to be listed. */
  private listingEntry(meta: RoomMeta, lobby: LobbyRow): Omit<LiveRoomEntry, "updatedAt"> | null {
    if (!meta.code || !this.isListed(lobby) || meta.ended) return null;
    const host = [...this.participants.values()].find((p) => p.role === "host");
    if (!host?.name) return null;
    if (this.tables.get(FIRST_TABLE)?.hasHeader) this.startedSeen = true;
    const { settings } = lobby;
    const difficulty = this.plan?.difficulty;
    const lang = host.lang;
    return {
      code: meta.code,
      host: host.name,
      mode: settings.playMode,
      ...(settings.mode === "epic" || settings.mode === "competitive" ? { kind: settings.mode } : {}),
      ...(settings.campaign ? { campaign: true as const } : {}),
      ...(difficulty ? { difficulty } : {}),
      ...(lang ? { lang } : {}),
      ...(this.plan?.scenarioId ? { scenarioId: this.plan.scenarioId } : {}),
      ...(settings.appVersion !== ""
        ? {
            build: {
              appVersion: settings.appVersion,
              contentVersion: settings.contentVersion,
              ...(settings.rules ? { rules: settings.rules } : {}),
            },
          }
        : {}),
      ...(this.listing?.by ? { hostId: this.listing.by } : {}),
      ...(settings.askToSit === true ? { askToSit: true as const } : {}),
      ...(this.activity?.scenario ? { scenario: this.activity.scenario } : {}),
      ...(meta.name ? { name: meta.name } : {}),
      ...(meta.password ? { locked: true as const } : {}),
      seatsTaken: lobby.seats.filter((seat) => seat.holder !== undefined).length,
      seatsTotal: lobby.seats.length,
      started: this.startedSeen,
    };
  }

  private async flushListing(): Promise<void> {
    // One directory call at a time: a change that lands meanwhile is picked up by a fresh flush when this one settles.
    if (this.flushing) {
      this.flushAgain = true;
      return;
    }
    this.flushing = true;
    try {
      const hooks = this.directoryHooks;
      const meta = await this.loadMeta();
      if (!hooks || !meta?.code) return;
      const lobby = await this.loadLobby();
      // The plan's difficulty is in the entry (#1598); a woken room has not read it yet.
      await this.loadPlan();
      await this.loadListing();
      const entry = lobby ? this.listingEntry(meta, lobby) : null;
      try {
        if (entry) {
          const key = JSON.stringify(entry);
          if (key === this.listedKey && !this.listingForce) return;
          this.listingForce = false;
          this.listedAt = this.clock();
          this.listedKey = key;
          this.absentSent = false;
          await hooks.upsert(entry);
        } else if (this.listedKey !== null || this.removalOwed || (this.isListed(lobby) && !this.absentSent)) {
          // The stored setting counts too: a woken room has lost what it published, but a listed room may still be there.
          this.listedKey = null;
          this.listedAt = this.clock();
          await hooks.remove(meta.code);
          this.removalOwed = false;
          this.absentSent = true;
        }
      } catch {
        // The directory is a convenience: the next change sends it again, and its own entry expires.
        this.listedKey = null;
      }
    } finally {
      this.flushing = false;
      if (this.flushAgain) {
        this.flushAgain = false;
        this.scheduleListing();
      }
    }
  }

  // ----------------------------------------------------------------------------------------------------------
  // Lifecycle and storage

  private async loadMeta(): Promise<RoomMeta | null> {
    if (this.meta === undefined) this.meta = (await this.storage.get<RoomMeta>("meta")) ?? null;
    return this.meta;
  }

  private async saveMeta(patch: Partial<RoomMeta>): Promise<void> {
    if (!this.meta) return;
    this.meta = { ...this.meta, ...patch };
    await this.storage.put("meta", this.meta);
  }

  /** The first load in flight: every caller awaits the finished load (migration, reset, adoption and its put) as one. */
  private lobbyLoading: Promise<LobbyRow | null> | undefined;

  /** The lobby row (defaults until the host changes something), or null for a room without a code. */
  private loadLobby(): Promise<LobbyRow | null> {
    if (this.lobbyLoading) return this.lobbyLoading;
    if (this.lobby !== undefined) return Promise.resolve(this.lobby);
    const loading = this.loadLobbyOnce().finally(() => {
      if (this.lobbyLoading === loading) this.lobbyLoading = undefined;
    });
    this.lobbyLoading = loading;
    return loading;
  }

  private async loadLobbyOnce(): Promise<LobbyRow | null> {
    const meta = await this.loadMeta();
    if (!meta?.code) return (this.lobby = null);
    const stored = await this.storage.get<LobbyRow>("lobby");
    this.lobby ??= stored ?? { settings: { ...DEFAULT_LOBBY_SETTINGS }, seats: [] };
    const lobby = this.lobby;
    this.syncTables(lobby);
    // A `vacantAt` carried over a reset may be stale (the host came back and it was left, then every socket dropped with
    // no close handler) or real: either way the grace restarts from the reset, so the old host reconnecting inside it
    // resumes and a guest's join cannot see an expired grace. Only a real reset does this: a hibernation wake has its
    // sockets restored (the keepalive does not wake the room, so a quiet room wakes again and again), and restarting the
    // grace on each would never let it end. Every table is its own slot (an Epic room has several).
    if (this.limits.hostMigration) {
      let changed = false;
      if (!this.restoredAny) {
        for (const slot of this.tables.keys()) {
          const carried = lobby.hosting?.[slot];
          if (carried?.vacantAt !== undefined && carried.vacantAt < this.bornAt && !this.hostOf(slot)) {
            lobby.hosting = { ...lobby.hosting, [slot]: { ...carried, vacantAt: this.bornAt } };
            changed = true;
          }
        }
      }
      if (await this.adoptVacancies(lobby).catch(() => false)) changed = true;
      if (changed) {
        // Stored once, best effort, by this one load (no other lobby turn runs before it ends), so a later wake reads the
        // restarted or adopted vacancy instead of the old row; then the alarm is armed for its grace.
        await this.storage.put("lobby", lobby).catch(() => undefined);
        await this.armHosting().catch(() => undefined);
      }
    }
    // A lobby stored before the undo setting has none: it reads as its mode's default.
    lobby.settings = {
      ...lobby.settings,
      undo: lobbyUndoFor(lobby.settings.playMode, lobby.settings.undo),
    };
    return lobby;
  }

  /** Makes the in-memory table map match the lobby's Epic tables (a standard lobby has only `t1`). */
  private syncTables(lobby: LobbyRow): void {
    const ids = lobby.settings.mode === "epic" && lobby.tables ? lobby.tables.map((t) => t.id) : [FIRST_TABLE];
    for (const id of ids) if (!this.tables.has(id)) this.tables.set(id, newTable(id));
    for (const id of [...this.tables.keys()]) if (!ids.includes(id)) this.tables.delete(id);
  }

  private epic(): boolean {
    return this.lobby?.settings.mode === "epic";
  }

  private competitive(): boolean {
    return this.lobby?.settings.mode === "competitive";
  }

  /** A game is running at the table (a Competitive room's teams, scenarios and mode are locked while it is). */
  private async gameLive(): Promise<boolean> {
    if (this.competitiveStarting) return true;
    const t = this.tables.get(FIRST_TABLE);
    if (!t) return false;
    await this.ensureLoaded(t);
    return t.hasHeader && !t.ended;
  }

  /** Whether the participant holds a seat on the other team than `team` (a Competitive player is on one team). */
  private holdsOtherTeam(lobby: LobbyRow, id: string, seatId: string, team: TeamId | undefined): boolean {
    return (
      lobby.settings.mode === "competitive" &&
      team !== undefined &&
      lobby.seats.some((s) => s.holder === id && s.id !== seatId && s.team !== undefined && s.team !== team)
    );
  }

  /** Records who is on which team (the holders now), so a running game's sides cannot be swapped. */
  private noteSides(lobby: LobbyRow): void {
    const comp = lobby.competitive;
    if (!comp) return;
    const sides: Record<string, TeamId> = { ...comp.sides };
    for (const seat of lobby.seats) if (seat.holder && seat.team) sides[seat.holder] ??= seat.team;
    comp.sides = sides;
  }

  /** During a Competitive game: this participant already played the other team, and may not take a seat on `team`. */
  private async switchesSide(lobby: LobbyRow, id: string, team: TeamId | undefined): Promise<boolean> {
    if (!lobby.competitive || team === undefined || !(await this.gameLive())) return false;
    const was = lobby.competitive.sides?.[id];
    return was !== undefined && was !== team;
  }

  private async loadSealed(): Promise<SealedRow> {
    this.sealed ??= (await this.storage.get<SealedRow>(SEALED_KEY)) ?? {};
    return this.sealed;
  }

  /** A room with its organizer (the room token's holder); in a standard room the one host is the organizer. */
  private isOrganizer(p: Participant): boolean {
    return p.role === "host" && (p.organizer === true || !this.epic());
  }

  /** The slot the room's own host token opens (the organizer of an Epic room, else the one table). */
  private rootSlot(): string {
    return rootSlotOf(this.epic());
  }

  /** Whether `who` is the live host of a slot: the organizer for `@organizer`, the table's host for a table. */
  private hostsSlot(who: Participant, slot: string): boolean {
    if (who.role !== "host") return false;
    return slot === ORGANIZER_SLOT ? who.organizer === true : who.table === slot;
  }

  /** What eligibility and succession need to know about each seat (#884). */
  private seatFacts(lobby: LobbyRow): SeatFacts[] {
    return lobby.seats.map((seat) => {
      const holder = seat.holder ? this.participants.get(seat.holder) : undefined;
      return {
        id: seat.id,
        table: this.seatTable(seat),
        connected: holder !== undefined && this.sockets.has(holder.id),
        ...(holder?.role === "host" ? { hosts: true } : {}),
        ...(holder?.watchOnly ? { watchOnly: true } : {}),
        ...(seat.left ? { left: true } : {}),
        ...(seat.team ? { team: seat.team } : {}),
      };
    });
  }

  /**
   * A `host-order` (host only): the refusal, `null` for no change, or the lobby's new hosting map. Pure over the lobby
   * and the roster; the caller saves it.
   */
  private hostOrder(
    who: Participant,
    lobby: LobbyRow,
    message: Extract<ClientMessage, { kind: "host-order" }>,
  ): Refusal | { hosting: Hosting } | null {
    const { slot, order } = message;
    if (slot === ORGANIZER_SLOT ? !this.epic() : !this.tables.has(slot)) return "no-such-table";
    if (!this.hostsSlot(who, slot)) return "not-allowed";
    // A host often holds several seats; every one it holds is its own, so none may be a successor.
    const held = lobby.seats.filter(
      (seat) => seat.holder === who.id && (slot === ORGANIZER_SLOT || this.seatTable(seat) === slot),
    );
    for (const id of order) {
      const seat = lobby.seats.find((candidate) => candidate.id === id);
      if (!seat || (slot !== ORGANIZER_SLOT && this.seatTable(seat) !== slot)) return "no-such-seat";
      if (held.some((h) => h.id === seat.id)) return "not-eligible";
    }
    const next = withOrder(lobby.hosting, slot, order, held[0]?.id);
    return next === lobby.hosting ? null : { hosting: next! };
  }

  /** Whether a planned hand-over of this table's slot is in flight (its offer is open): the log must not move. */
  private handingOver(slot: string): boolean {
    return this.limits.hostMigration === true && isHandingOver(this.lobby?.hosting?.[slot], this.clock());
  }

  /** Whether the table's log must not move: a planned offer is open, or a hand-over is committing (its fence). */
  private frozen(slot: string): boolean {
    return this.committing.has(slot) || this.handingOver(slot);
  }

  /**
   * Whether `who` is still the table's host and the log may move. Checked again after every await between a host message's
   * first checks and its append: the host may have been demoted or the table frozen meanwhile.
   */
  private hostMayAppend(who: Participant, table: Table): Refusal | undefined {
    // Flag off: only the freeze test (inert without the flag), so behaviour matches the code before host migration.
    if (this.limits.hostMigration === true && this.hostOf(table.id)?.id !== who.id) return "not-allowed";
    return this.frozen(table.id) ? "handing-over" : undefined;
  }

  /**
   * The table a hand-over message names, loaded and ready, or the refusal. Only a started, unfinished game migrates
   * (section 0). Every table is a slot of its own (an Epic room's tables too, P13); the organizer slot, and the table the
   * organizer itself hosts with its room token, arrive with P14.
   */
  private async hostableTable(slot: string): Promise<Table | Refusal> {
    if (slot === ORGANIZER_SLOT) return "not-eligible";
    const table = this.tableOf(slot);
    if (!table) return "no-such-table";
    if (this.epic() && this.lobby?.organizerTable === slot) return "not-eligible";
    await this.ensureLoaded(table);
    // A replacement log still staging or unsaved has no committed header to carry the new epoch.
    if (!table.hasHeader || table.ended || table.gid === undefined) return "out-of-order";
    if (table.staging || table.unsaved || table.headerDirty) return "out-of-order";
    return table;
  }

  /** The seats a participant holds at a slot that could host it now. */
  private claimSeatsOf(lobby: LobbyRow, id: string, slot: string): string[] {
    const facts = this.seatFacts(lobby);
    return lobby.seats
      .filter((seat) => seat.holder === id && facts.some((f) => f.id === seat.id && isEligible(f, slot)))
      .map((seat) => seat.id);
  }

  /** Tells everyone what a slot's row says now. */
  private broadcastHostState(lobby: LobbyRow, slot: string): void {
    this.broadcast(this.hostStateMessage(lobby, slot));
  }

  /** The `host-state` of a slot: its row, with what only the room knows (the clock, a connected host, successors left). */
  private hostStateMessage(lobby: LobbyRow, slot: string): ServerMessage {
    const row = lobby.hosting?.[slot];
    if (slot === ORGANIZER_SLOT) {
      return {
        v: 1,
        ch: "room",
        kind: "host-state",
        ...organizerStateView(row, {
          now: this.clock(),
          hostConnected: this.organizerOf() !== undefined,
          podLive: this.podLive(),
        }),
      };
    }
    const pending = successorsOf(row, slot, this.seatFacts(lobby));
    // The seat asked now (a single-seat offer), else the first still to be asked: the banner names that seat's team.
    const offered = row?.offer && !row.offer.collect && row.offer.seat !== COLLECT_SEAT ? row.offer.seat : undefined;
    const nextSeat = row?.offer ? offered : pending[0];
    return {
      v: 1,
      ch: "room",
      kind: "host-state",
      ...hostStateView(slot, row, {
        now: this.clock(),
        hostConnected: this.hostOf(slot) !== undefined,
        successorsPending: pending.length > 0,
        ...(nextSeat === undefined ? {} : { nextSeat }),
      }),
    };
  }

  /**
   * `host-handoff` (host only): a planned hand-over starts by saving an open offer for the named seat. From that save until
   * the offer is claimed, declined or expires, proposals and the host's own batches are refused `handing-over`, so the log
   * the successor builds from is the log it will host.
   */
  private async hostHandoff(
    socket: RoomSocket,
    who: Participant,
    lobby: LobbyRow,
    message: Extract<ClientMessage, { kind: "host-handoff" }>,
    before: LobbySnapshot,
  ): Promise<void> {
    const { slot } = message;
    const current = this.participants.get(who.id);
    if (!current || !this.hostsSlot(current, slot)) return this.refuse(socket, "not-allowed");
    if (slot === ORGANIZER_SLOT) return this.organizerHandoff(socket, current, lobby, message, before);
    // Hook for P7: an offer that outlives HOST_OFFER_MS ends on the room's alarm, which emits `host-state` and `thawed`.
    const table = await this.hostableTable(slot);
    if (typeof table === "string") return this.refuse(socket, table);
    const now = this.clock();
    if (openOffer(lobby.hosting?.[slot], now)) return this.refuse(socket, "handing-over");
    const seat = lobby.seats.find((s) => s.id === message.to);
    if (!seat || this.seatTable(seat) !== slot) return this.refuse(socket, "no-such-seat");
    // The host's own seats are not candidates: the offer goes to someone else's device.
    if (!seat.holder || seat.holder === current.id || !this.claimSeatsOf(lobby, seat.holder, slot).includes(seat.id)) {
      return this.refuse(socket, "not-eligible");
    }
    const held = lobby.seats.find((s) => s.holder === current.id && this.seatTable(s) === slot);
    lobby.hosting = withOffer(
      lobby.hosting,
      slot,
      { seat: seat.id, until: now + HOST_OFFER_MS, planned: true },
      held?.id,
    );
    if (!(await this.saveLobby(before, false))) return this.refuse(socket, "not-saved");
    this.sendTo(seat.holder, {
      v: 1,
      ch: "room",
      kind: "host-offer",
      slot,
      gen: lobby.hosting[slot]!.gen,
      count: table.commands.length,
      epoch: table.epoch,
      gid: table.gid!,
    });
    this.broadcastHostState(lobby, slot);
  }

  /** A refused claim of the open offer's own seat ends that offer, so a planned hand-over's freeze does not wait it out. */
  private async dropOffer(
    lobby: LobbyRow,
    slot: string,
    seat: string,
    why: string,
    before: LobbySnapshot,
  ): Promise<boolean> {
    const offer = openOffer(lobby.hosting?.[slot], this.clock());
    if (!offer || offer.seat !== seat) return false;
    lobby.hosting = withoutOffer(lobby.hosting, slot, offer.planned ? undefined : { seat, why });
    if (await this.saveLobby(before, false)) {
      this.broadcastHostState(lobby, slot);
      if (offer.planned) {
        this.thawed(slot);
        return true;
      }
      // A vacancy's offer moves on to the next successor at once.
      await this.advanceVacancy(lobby, slot);
    }
    return false;
  }

  /** `host-decline`: the offered seat will not host. The offer ends (a planned hand-over's freeze with it). */
  private async hostDecline(
    socket: RoomSocket,
    who: Participant,
    lobby: LobbyRow,
    message: Extract<ClientMessage, { kind: "host-decline" }>,
    before: LobbySnapshot,
  ): Promise<void> {
    const { slot } = message;
    if (slot === ORGANIZER_SLOT) return this.organizerDecline(socket, who, lobby, message, before);
    if (!this.tableOf(slot)) return this.refuse(socket, "no-such-table");
    const row = lobby.hosting?.[slot];
    if ((row?.gen ?? 0) !== message.gen) return this.refuse(socket, "claimed");
    // An Epic table's claimant that cannot host (its import or save failed) gives the table back inside its reattach
    // window: the slot reopens at once instead of waiting the window out.
    if (this.epic() && row?.reattachUntil !== undefined && this.isTableClaimant(lobby, who, slot)) {
      if (!(await this.releaseClaimant(lobby, slot, before, message.why ?? "declined"))) {
        return this.refuse(socket, "not-saved");
      }
      return;
    }
    const offer = openOffer(row, this.clock());
    const own = this.claimSeatsOf(lobby, who.id, slot);
    if (offer?.collect && own[0] !== undefined) {
      // A collect-mode offer stays open for the others; this seat is out of it.
      lobby.hosting = withTried(lobby.hosting, slot, { seat: own[0], why: message.why ?? "declined" });
      this.collected.set(
        slot,
        (this.collected.get(slot) ?? []).filter((c) => c.participant !== who.id),
      );
      if (!(await this.saveLobby(before, false))) return this.refuse(socket, "not-saved");
      this.broadcastHostState(lobby, slot);
      return;
    }
    if (!offer || !own.includes(offer.seat)) return this.refuse(socket, "not-eligible");
    lobby.hosting = withoutOffer(
      lobby.hosting,
      slot,
      offer.planned ? undefined : { seat: offer.seat, why: message.why ?? "declined" },
    );
    if (!(await this.saveLobby(before, false))) return this.refuse(socket, "not-saved");
    this.broadcastHostState(lobby, slot);
    if (offer.planned) this.thawed(slot);
    else await this.advanceVacancy(lobby, slot);
  }

  /** Whether `who` is the host of Epic table `slot` as the room records it (a hand-over's claimant, promoted in place). */
  private isTableClaimant(lobby: LobbyRow, who: Participant, slot: string): boolean {
    return who.role === "host" && who.table === slot && lobby.tables?.find((t) => t.id === slot)?.host === who.id;
  }

  /**
   * An Epic table's claimant that never hosted (its reattach window ran out, section 2.5) or gave the table back: it is
   * demoted, its table token revoked (the hash goes with the row), its seat marked tried, and the slot is vacant again
   * with a new grace. True when the row was saved; on a failed save memory is as it was.
   */
  private async releaseClaimant(lobby: LobbyRow, slot: string, before: LobbySnapshot, why: string): Promise<boolean> {
    const row = lobby.hosting?.[slot];
    const stored = lobby.tables?.find((t) => t.id === slot);
    if (!row || !stored || row.reattachUntil === undefined) return false;
    const claimant = this.hostOf(slot);
    delete stored.hostTokenHash;
    delete stored.host;
    let next = withVacant(lobby.hosting, slot, this.clock());
    if (row.hostSeat !== undefined) next = withTried(next, slot, { seat: row.hostSeat, why });
    lobby.hosting = next;
    if (!(await this.saveLobby(before, false))) return false;
    if (claimant) this.makeHost(claimant.id, undefined, false);
    this.collected.delete(slot);
    this.broadcastLobby(lobby);
    this.broadcastRoster();
    this.broadcastHostState(lobby, slot);
    return true;
  }

  /**
   * `host-ready` (Epic): the table host a hand-over promoted in place has its game built and streaming, so its reattach
   * window ends. Without a window open there is nothing to do.
   */
  private async hostReady(
    socket: RoomSocket,
    who: Participant,
    lobby: LobbyRow,
    message: Extract<ClientMessage, { kind: "host-ready" }>,
    before: LobbySnapshot,
  ): Promise<void> {
    const { slot } = message;
    if (!this.epic() || !this.isTableClaimant(lobby, who, slot)) return this.refuse(socket, "not-allowed");
    const next = withHostPresent(lobby.hosting, slot);
    if (next === lobby.hosting) return;
    lobby.hosting = next!;
    this.collected.delete(slot);
    if (!(await this.saveLobby(before, false))) return this.refuse(socket, "not-saved");
    this.broadcastHostState(lobby, slot);
  }

  /**
   * A planned hand-over ended without a claim (declined, expired, or its claim refused): batches and proposals were
   * refused while it froze the log, so the host is asked to resend from what the room holds.
   */
  private thawed(slot: string): void {
    const table = this.tableOf(slot);
    if (!table) return;
    // Acceptances held through the freeze reach their seats first, in the order the host sent them.
    const held = this.heldAcceptances.get(table.id);
    this.heldAcceptances.delete(table.id);
    for (const message of held ?? []) this.relayAnswer(table, message);
    this.resendAsked.delete(table.id);
    this.askResend(table.id, table.commands.length);
  }

  /**
   * `host-claim`, the arbiter (section 2.5). One lobby turn: claims queue behind the lobby lock, the first committed one
   * bumps `gen`, and a later claim made against the old `gen` is refused `claimed`. A refusal leaves the slot as it was
   * (an offer's own seat apart, which ends the offer).
   *
   * The commit (sections 2.4 and 2.8 point 6) is one atomic put of the lobby row (the new token's hash and `gen`) and the
   * table's header row (the epoch, bumped exactly once). Only after it lands is the token minted to the claimant, the old
   * host demoted and everyone told; when it fails, memory goes back and nothing was sent.
   */
  private async hostClaim(
    socket: RoomSocket,
    who: Participant,
    lobby: LobbyRow,
    message: Extract<ClientMessage, { kind: "host-claim" }>,
    before: LobbySnapshot,
  ): Promise<void> {
    const { slot } = message;
    if (!this.participants.has(who.id)) return;
    const claimant = this.participants.get(who.id)!;
    if (slot === ORGANIZER_SLOT) return this.organizerClaim(socket, claimant, lobby, message, before);
    const table = await this.hostableTable(slot);
    if (typeof table === "string") return this.refuse(socket, table);
    // The alarm may not have fired yet: an offer past its deadline moves on before the claim is judged. That may have
    // saved the lobby, so the rollback copy is taken again.
    await this.advanceVacancy(lobby, slot);
    before = this.lobbyBefore(lobby);
    const row = lobby.hosting?.[slot];
    // A claim made against an older generation lost the race: another claim committed first.
    if ((row?.gen ?? 0) !== message.gen) return this.refuse(socket, "claimed");
    // A device hosts one slot (`bad-table-host`): a host, of this table or another, is not a claimant.
    if (claimant.role === "host" || claimant.watchOnly) return this.refuse(socket, "not-eligible");
    const now = this.clock();
    const pending = successorsOf(row, slot, this.seatFacts(lobby));
    const basis = claimBasis(
      row,
      this.hostOf(table.id) !== undefined,
      this.claimSeatsOf(lobby, claimant.id, slot),
      now,
      pending.length > 0,
      pending,
    );
    if (!basis.ok) return this.refuse(socket, basis.reason);
    const seat = basis.seat;
    const turnDown = async (reason: Refusal): Promise<void> => {
      await this.dropOffer(lobby, slot, seat, reason, before);
      this.refuse(socket, reason);
    };
    if (!this.sameBuild(claimant.build, lobby.settings)) return turnDown("build-mismatch");
    if (!modsCovered(lobby.settings.mods, message.mods)) return turnDown("mods-mismatch");
    const proofed = judgeStamp(message.stamp, message.proof, {
      gid: table.gid,
      epoch: table.epoch,
      unverified: table.unverified,
      count: table.commands.length,
      checksums: table.checksums,
    });
    if (!proofed) return turnDown("stale-log");
    // Not a verdict on the claimant: the old host stored a newer campaign copy than the one it approved. The offer stays.
    if (await this.campaignMoved(lobby, message.campaign)) return this.refuse(socket, "campaign-changed");
    const open = openOffer(row, now);
    if (open?.collect) {
      // Collect mode: the claim is judged now and ranked when the collect window ends (`advanceVacancy`).
      const list = (this.collected.get(slot) ?? []).filter((c) => c.participant !== claimant.id);
      list.push({
        participant: claimant.id,
        seat,
        gid: message.stamp.gid,
        epoch: message.stamp.epoch,
        count: message.stamp.count,
        sum: message.stamp.sum,
        ...(message.proof ? { proof: message.proof } : {}),
        ...(message.campaign ? { campaign: message.campaign } : {}),
      });
      this.collected.set(slot, list);
      return;
    }
    const refused = await this.commitHandOver(claimant.id, seat, slot, table, lobby, before, {
      stamp: message.stamp,
      ...(message.proof ? { proof: message.proof } : {}),
      ...(message.campaign ? { campaign: message.campaign } : {}),
    });
    if (refused) this.refuse(socket, refused.refused);
  }

  /**
   * Whether the campaign copy the room holds differs from the one a claim approved (host migration only). A room not bound
   * to a campaign has nothing to approve. Absent on both sides is the same copy (no copy was stored, none approved).
   */
  private campaignDiffers(lobby: LobbyRow, approved: { runId: string; rev: number } | undefined): boolean {
    if (!this.limits.hostMigration || lobby.settings.campaign === undefined) return false;
    const kept = this.campaignCopy;
    const held = kept !== null && kept.runId === lobby.settings.campaign.runId ? kept : null;
    if (held === null || approved === undefined) return held !== null || approved !== undefined;
    return held.runId !== approved.runId || held.rev !== approved.rev;
  }

  /** `campaignDiffers`, after the stored copy is loaded. */
  private async campaignMoved(lobby: LobbyRow, approved: { runId: string; rev: number } | undefined): Promise<boolean> {
    if (!this.limits.hostMigration || lobby.settings.campaign === undefined) return false;
    await this.loadCampaignCopy();
    return this.campaignDiffers(lobby, approved);
  }

  /**
   * The commit of a hand-over (sections 2.4 and 2.8 point 6), after the claim was judged. Returns a refusal when it was not
   * committed (nothing was sent, memory is as it was).
   *
   * The table is fenced before the first await (the token's hash), not after it: a planned offer's freeze ends at its
   * deadline, and the old host's batch that lands while the hash is pending would otherwise move the log under a claim
   * judged against the older one. After the await everything the claim rested on is judged again, immediately before the
   * atomic put. The fence comes down on every exit, a refusal and a throw included, and a refusal that leaves the table
   * unfrozen asks the old host to resend what was refused meanwhile.
   */
  private async commitHandOver(
    claimantId: string,
    seat: string,
    slot: string,
    table: Table,
    lobby: LobbyRow,
    before: LobbySnapshot,
    claim: ClaimProof,
  ): Promise<CommitRefusal | undefined> {
    // What the claim was judged against, taken before anything awaits.
    const judged = {
      gid: table.gid,
      epoch: table.epoch,
      count: table.commands.length,
      gen: lobby.hosting?.[slot]?.gen ?? 0,
    };
    const planned = openOffer(lobby.hosting?.[slot], this.clock())?.planned === true;
    this.committing.add(table.id);
    let committed = false;
    let failed: CommitRefusal | undefined;
    let done: { old: Participant | undefined; epicStored: boolean } | undefined;
    const token = newSeatToken();
    try {
      await (async (): Promise<void> => {
        const hash = await sha256Hex(token);
        // A rewind that began before the fence finishes its deletes first (it cannot be refused half way); the log it moved
        // then fails the stamp below (`stale-log`). A fenced table starts no new one.
        await this.logWritesSettled(table.id);
        // A rewind that failed part way may have deleted stored rows the in-memory log still holds: rewrite them from
        // memory before the table changes hands, or refuse (an eviction would otherwise load a truncated log).
        if (this.logBroken.has(table.id)) {
          try {
            await this.persistChunks(table);
            await this.writeTail(table);
            this.logBroken.delete(table.id);
          } catch {
            failed = { refused: "not-saved", judged: false };
            return;
          }
        }
        // A replacement log whose staged rows or header have not all landed (a failed `log` write, or one still in flight)
        // is not a log to hand over: the commit's header put would make the staged generation the stored game without
        // its rows. Not a verdict on the claimant: the fence comes down and the offer stays until the log is saved.
        if (table.staging || table.unsaved || table.headerDirty) {
          failed = { refused: "not-saved", judged: false };
          return;
        }
        // Judged again at the put: the table, the generation and the claimant's seat are as the claim found them.
        const skip = (refused: Refusal): void => {
          failed = { refused, judged: true };
        };
        if (this.tableOf(slot) !== table || !table.hasHeader || table.ended) return skip("out-of-order");
        if (table.gid !== judged.gid || table.epoch !== judged.epoch || table.commands.length !== judged.count) {
          return skip("stale-log");
        }
        if ((lobby.hosting?.[slot]?.gen ?? 0) !== judged.gen) return skip("claimed");
        const claimant = this.participants.get(claimantId);
        if (!claimant || claimant.role === "host" || claimant.watchOnly || !this.sockets.has(claimantId)) {
          return skip("not-eligible");
        }
        if (lobby.seats.find((s) => s.id === seat)?.holder !== claimantId) return skip("not-eligible");
        if (!this.claimSeatsOf(lobby, claimantId, slot).includes(seat)) return skip("not-eligible");
        if (!this.sameBuild(claimant.build, lobby.settings)) return skip("build-mismatch");
        // The campaign copy the claimant approved is still the room's (a newer one stored meanwhile voids the approval). Not a
        // verdict on the claimant, so the offer stays and the fence comes down.
        if (this.campaignDiffers(lobby, claim.campaign)) {
          failed = { refused: "campaign-changed", judged: false };
          return;
        }
        // The claim's own stamp (gid, epoch, count, sum) against the log the room holds now.
        const stamped = judgeStamp(claim.stamp, claim.proof, {
          gid: table.gid,
          epoch: table.epoch,
          unverified: table.unverified,
          count: table.commands.length,
          checksums: table.checksums,
        });
        if (!stamped) return skip("stale-log");
        // Nothing awaits from here to the put, so none of the above can change before it.
        const old = this.hostOf(table.id);
        const priorEpoch = table.epoch;
        lobby.hosting = withHandOver(lobby.hosting, slot, hash, seat, this.clock() + HOST_REATTACH_MS);
        // An Epic table's host token lives on its stored table: the new hash goes into the same lobby row (so the same atomic
        // put), which revokes the old token for `hello`. Only this table's entry changes. The claimant is promoted in place,
        // as `lobby-set` promotes an assigned table host (its session stays a guest session holding the table token). The
        // reattach window stays open all the same (section 2.5): a connected claimant that never builds its game would hold
        // the table for ever, so the window ends only at its `host-ready` (or a real `hello` on the token), and
        // `advanceVacancy` demotes a claimant that let it run out.
        const stored = this.epic() ? lobby.tables?.find((t) => t.id === slot) : undefined;
        if (stored) {
          stored.hostTokenHash = hash;
          stored.host = claimantId;
        }
        // The bump is exactly one per hand-over, whether or not it cut anything: its point is to void old receipts. The
        // row carries the new epoch, memory only after the save: a welcome meanwhile still says the old one.
        const header = { ...this.headerRow(table), e: priorEpoch + 1 };
        if (!(await this.saveLobby(before, false, { [headerKey(table.id)]: header }))) {
          failed = { refused: "not-saved", judged: false };
          return;
        }
        table.epoch = priorEpoch + 1;
        table.adjustedDirty = false;
        // Committed. The old host keeps its socket and becomes a guest (a session swap on its device, `host-changed`).
        if (old) this.makeHost(old.id, undefined, false);
        if (stored) this.makeHost(claimantId, slot, false);
        committed = true;
        done = { old, epicStored: stored !== undefined };
      })();
    } catch (error) {
      // A throw before the commit lands: the fence is down (below) and a planned freeze must not outlive the error.
      if (!committed && planned && !this.handingOver(slot)) {
        this.committing.delete(table.id);
        this.thawed(slot);
      }
      throw error;
    } finally {
      // The fence holds until the old host is demoted: its batch that passed its checks earlier is refused when it
      // resumes, and the log the new host builds from is the log the room holds.
      this.committing.delete(table.id);
    }
    if (!committed) {
      // A planned offer's own seat that fails its final judgement ends the offer at once (as `hostClaim` does for a claim it
      // turns down), which thaws the table; a planned freeze that is over by now thaws it here. Nothing else was frozen.
      let thawedAlready = false;
      if (failed?.judged) thawedAlready = await this.dropOffer(lobby, slot, seat, failed.refused, before);
      if (planned && !thawedAlready && !this.handingOver(slot)) this.thawed(slot);
      return failed;
    }
    return this.announceHandOver(
      claimantId,
      seat,
      slot,
      table,
      lobby,
      token,
      done!.old,
      done!.epicStored,
      claim.stamp.count,
    );
  }

  /** What follows a committed hand-over: the token, the old host's last word, and everyone told. */
  private async announceHandOver(
    claimantId: string,
    seat: string,
    slot: string,
    table: Table,
    lobby: LobbyRow,
    token: string,
    old: Participant | undefined,
    epicStored: boolean,
    claimedCount: number,
  ): Promise<undefined> {
    const stored = epicStored;
    if (old) await this.writeTail(table).catch(() => undefined); // the departing host's last word is stored, as when it leaves
    const gen = lobby.hosting![slot]!.gen;
    this.collected.delete(slot);
    this.sendTo(claimantId, { v: 1, ch: "room", kind: "host-token", slot, gen, token });
    // An Epic table's token is also the `table-host-token` a table host's session is built from (section 2.11).
    if (stored) this.sendTo(claimantId, { v: 1, ch: "room", kind: "table-host-token", table: slot, token });
    this.broadcast({ v: 1, ch: "room", kind: "host-changed", slot, gen, host: claimantId, hostSeat: seat });
    // The room's host changed (not an Epic table's, whose host never asks): a running ready check is over (#1490). Here
    // and not only in `makeHost`, because a successor whose old host has already gone becomes host by its `hello`.
    if (!stored) {
      await this.loadReady();
      this.endReady("host-changed");
    }
    // Receipts and presentation state of the old generation: proposal results held for seats, id successors, the cursor.
    this.dropResults(table, 0);
    this.heldAcceptances.delete(table.id);
    // Only this table's seats' id successors: another table's reconnects are not part of this hand-over.
    const here = new Set(lobby.seats.filter((s) => this.seatTable(s) === slot && s.holder).map((s) => s.holder!));
    for (const [from, to] of [...this.successors]) if (here.has(to) || here.has(from)) this.successors.delete(from);
    this.clearCursor(table.id);
    // The epoch carrier (section 2.2): a cut to the current count that every follower already handles. The old host is
    // left out: it swaps to a guest session and receives the log afresh. A collect-mode winner can hold more than the
    // room recovered (`judgeStamp` lets a longer proven log through on an unverified tail): the carrier then carries a
    // `floor` (the room's own count), and a client that knows it treats it as epoch-only, so every follower holding at
    // least the floor keeps its whole log until the winner has installed and published its own. If that import fails,
    // the followers still hold what the room lost and a later takeover can recover it. A follower below the floor
    // ignores the carrier (its epoch follows the winner's first publish).
    this.sendGame(
      table.id,
      {
        v: 1,
        ch: "game",
        kind: "rewind",
        table: table.id,
        to: Math.max(table.commands.length, claimedCount),
        epoch: table.epoch,
        // What the room itself holds: a follower with at least that much keeps its own longer prefix and takes the epoch.
        ...(claimedCount > table.commands.length ? { floor: table.commands.length } : {}),
      },
      old?.id,
    );
    this.broadcastTable(table);
    this.broadcastLobby(lobby);
    this.broadcastRoster();
    this.broadcastHostState(lobby, slot);
    await this.touchHost().catch(() => undefined);
    return undefined;
  }

  // ---------------------------------------------------------------------------------------------------------
  // The Epic organizer's slot (P14, docs/host-migration.md 2.11, owner answer 3A): a planned hand-off only.

  /** The relay count of the planned hand-off's coordinator record (memory only). */
  private readonly logHandoff = new LogHandoffTally();
  /** Who the tally's parts were relayed to (participant and seat): a part for anyone else starts the count over. */
  private logHandoffTo: { participant: string; seat: string } | undefined;

  /** Whether the relayed record is complete for this claimant on this seat (the tally is bound to its recipient). */
  private logHandoffComplete(gen: number, participant: string, seat: string): boolean {
    const to = this.logHandoffTo;
    return to !== undefined && to.participant === participant && to.seat === seat && this.logHandoff.complete(gen);
  }

  /** An Epic game is running: at least one table has a started, unfinished game. The pod has something to pause. */
  private podLive(): boolean {
    if (!this.epic()) return false;
    for (const table of this.tables.values()) if (table.hasHeader && !table.ended) return true;
    return false;
  }

  /** A planned hand-off of the organizer slot is open: the pod's traffic is frozen until it commits, ends or expires. */
  private organizerHandingOver(): boolean {
    return (
      this.limits.hostMigration === true &&
      (this.organizerCommitting || isHandingOver(this.lobby?.hosting?.[ORGANIZER_SLOT], this.clock()))
    );
  }

  /** The organizer hand-off is committing (set before its first await, so the pod cannot move under its checks). */
  private organizerCommitting = false;

  /** The `host-offer` of the organizer slot: there is no table log to catch up to, only the record the old organizer sends. */
  private organizerOfferMessage(row: HostSlot): ServerMessage {
    return {
      v: 1,
      ch: "room",
      kind: "host-offer",
      slot: ORGANIZER_SLOT,
      gen: row.gen,
      count: 0,
      epoch: 0,
      gid: "@pod",
    };
  }

  /**
   * `host-handoff` for `@organizer` (host only): saves an open offer for the named seat. From that save until the offer is
   * claimed, declined or expires, the tables' pod events are refused `handing-over` (they stay in their outboxes), so the
   * record the organizer sends is the whole of what its coordinator holds. The offer is one lobby write.
   */
  private async organizerHandoff(
    socket: RoomSocket,
    current: Participant,
    lobby: LobbyRow,
    message: Extract<ClientMessage, { kind: "host-handoff" }>,
    before: LobbySnapshot,
  ): Promise<void> {
    if (!this.epic() || !this.podLive()) return this.refuse(socket, "out-of-order");
    const now = this.clock();
    if (openOffer(lobby.hosting?.[ORGANIZER_SLOT], now)) return this.refuse(socket, "handing-over");
    // A record that cannot be relayed inside one offer is refused now, before the pod freezes for it.
    if (message.parts !== undefined && message.parts > MAX_LOG_HANDOFF_PARTS) return this.refuse(socket, "too-large");
    const seat = lobby.seats.find((s) => s.id === message.to);
    if (!seat) return this.refuse(socket, "no-such-seat");
    const holder = seat.holder ? this.participants.get(seat.holder) : undefined;
    const facts = this.seatFacts(lobby).find((f) => f.id === seat.id);
    // A table host may take the role too; the organizer's own seats are not candidates.
    if (!holder || holder.id === current.id || !facts || !organizerEligible(facts)) {
      return this.refuse(socket, "not-eligible");
    }
    if (!this.sameBuild(holder.build, lobby.settings)) return this.refuse(socket, "build-mismatch");
    const held = lobby.seats.find((s) => s.holder === current.id);
    lobby.hosting = withOffer(
      lobby.hosting,
      ORGANIZER_SLOT,
      { seat: seat.id, until: now + HOST_OFFER_MS, planned: true },
      held?.id,
    );
    this.logHandoff.clear();
    if (!(await this.saveLobby(before, false))) return this.refuse(socket, "not-saved");
    this.sendTo(holder.id, this.organizerOfferMessage(lobby.hosting[ORGANIZER_SLOT]!));
    this.broadcastHostState(lobby, ORGANIZER_SLOT);
  }

  /** `host-decline` for `@organizer`: the offered seat will not take the role; the offer ends and the pod thaws. */
  private async organizerDecline(
    socket: RoomSocket,
    who: Participant,
    lobby: LobbyRow,
    message: Extract<ClientMessage, { kind: "host-decline" }>,
    before: LobbySnapshot,
  ): Promise<void> {
    const row = lobby.hosting?.[ORGANIZER_SLOT];
    if ((row?.gen ?? 0) !== message.gen) return this.refuse(socket, "claimed");
    const offer = openOffer(row, this.clock());
    const own = lobby.seats.filter((s) => s.holder === who.id).map((s) => s.id);
    if (!offer || !own.includes(offer.seat)) return this.refuse(socket, "not-eligible");
    lobby.hosting = withoutOffer(lobby.hosting, ORGANIZER_SLOT);
    if (!(await this.saveLobby(before, false))) return this.refuse(socket, "not-saved");
    this.logHandoff.clear();
    this.broadcastHostState(lobby, ORGANIZER_SLOT);
  }

  /** A planned hand-off whose offer ran out: it ends, the pod thaws (the tables re-send what was refused). */
  private async expireOrganizerOffer(lobby: LobbyRow): Promise<void> {
    const row = lobby.hosting?.[ORGANIZER_SLOT];
    if (!row?.offer || row.offer.until > this.clock()) return;
    const before = this.lobbyBefore(lobby);
    lobby.hosting = withoutOffer(lobby.hosting, ORGANIZER_SLOT);
    if (!(await this.saveLobby(before, false))) return;
    this.logHandoff.clear();
    this.broadcastHostState(lobby, ORGANIZER_SLOT);
  }

  /**
   * The successor of a planned organizer hand-off never said hello inside its window (section 2.11, answer 3A). The role
   * goes back to the old organizer when its socket is still here: it gets a fresh token (the successor's is revoked by the
   * hash change, as the first one was), its own table back, and a bumped `gen`, in one lobby put. When it is gone too the
   * pod stays paused: the window just ends, and the successor's token still opens the slot should it come later.
   */
  private async expireOrganizerReattach(lobby: LobbyRow): Promise<void> {
    const row = lobby.hosting?.[ORGANIZER_SLOT];
    if (!this.epic() || !row || row.reattachUntil === undefined || row.reattachUntil > this.clock()) return;
    const before = this.lobbyBefore(lobby);
    const prior = row.prior;
    const old = prior ? this.participants.get(prior.id) : undefined;
    const arrived = this.organizerOf();
    if (!prior || !old || !this.sockets.has(old.id) || arrived || this.isOrganizer(old)) {
      // Nobody to give it back to (or the successor is here after all): the window ends; the pod waits (or flows).
      const next = withHostPresent(lobby.hosting, ORGANIZER_SLOT);
      if (next !== lobby.hosting) lobby.hosting = next!;
      if (!(await this.saveLobby(before, false))) return;
      this.broadcastHostState(lobby, ORGANIZER_SLOT);
      return;
    }
    const token = newSeatToken();
    const hash = await sha256Hex(token);
    const claimantId = lobby.seats.find((s) => s.id === row.hostSeat)?.holder;
    const claimant = claimantId !== undefined ? this.participants.get(claimantId) : undefined;
    const broughtStored = prior.brought !== undefined ? lobby.tables?.find((t) => t.id === prior.brought) : undefined;
    const keptStored = prior.table !== undefined ? lobby.tables?.find((t) => t.id === prior.table) : undefined;
    const broughtToken = broughtStored && claimant ? newSeatToken() : undefined;
    const broughtHash = broughtToken !== undefined ? await sha256Hex(broughtToken) : undefined;
    // Nothing awaits from here to the save, so the roster cannot change under the checks above.
    if (this.organizerOf() || !this.participants.has(old.id)) return;
    const { prior: _p, reattachUntil: _r, vacantAt: _v, offer: _o, ...rest } = row;
    lobby.hosting = {
      ...lobby.hosting,
      [ORGANIZER_SLOT]: {
        ...rest,
        gen: row.gen + 1,
        tokenHash: hash,
        ...(prior.seat === undefined ? {} : { hostSeat: prior.seat }),
      },
    };
    // The tables go back as they were: the old organizer's own table is the organizer's again, and the table the
    // successor brought along is a table with its own host (the successor's) once more.
    if (keptStored) {
      delete keptStored.hostTokenHash;
      delete keptStored.host;
      lobby.organizerTable = keptStored.id;
    } else delete lobby.organizerTable;
    if (broughtStored && broughtHash !== undefined && claimant) {
      broughtStored.hostTokenHash = broughtHash;
      broughtStored.host = claimant.id;
    }
    if (!(await this.saveLobby(before, false))) return;
    this.makeHost(old.id, keptStored?.id, true);
    const gen = lobby.hosting[ORGANIZER_SLOT]!.gen;
    this.sendTo(old.id, { v: 1, ch: "room", kind: "host-token", slot: ORGANIZER_SLOT, gen, token });
    if (broughtStored && broughtToken !== undefined && claimant) {
      this.sendTo(claimant.id, {
        v: 1,
        ch: "room",
        kind: "table-host-token",
        table: broughtStored.id,
        token: broughtToken,
      });
    }
    this.broadcast({
      v: 1,
      ch: "room",
      kind: "host-changed",
      slot: ORGANIZER_SLOT,
      gen,
      host: old.id,
      ...(prior.seat === undefined ? {} : { hostSeat: prior.seat }),
    });
    this.broadcastLobby(lobby);
    this.broadcastRoster();
    this.broadcastHostState(lobby, ORGANIZER_SLOT);
  }

  /**
   * `host-claim` for `@organizer`: accepted only on the open planned offer, from the seat it names, after the whole
   * coordinator record was relayed to it. An unplanned loss has no offer, so a claim is refused (`host-present` while the
   * organizer is connected, else `not-eligible`): the pod waits for the organizer. The table's stamp and the lobby's mods
   * do not apply to this slot (the coordinator is a pure reducer and the room holds no pod log), so they are not judged.
   */
  private async organizerClaim(
    socket: RoomSocket,
    claimant: Participant,
    lobby: LobbyRow,
    message: Extract<ClientMessage, { kind: "host-claim" }>,
    before: LobbySnapshot,
  ): Promise<void> {
    if (!this.epic() || !this.podLive()) return this.refuse(socket, "out-of-order");
    // The alarm may not have fired yet: an offer past its deadline ends before the claim is judged.
    await this.expireOrganizerOffer(lobby);
    before = this.lobbyBefore(lobby);
    const row = lobby.hosting?.[ORGANIZER_SLOT];
    if ((row?.gen ?? 0) !== message.gen) return this.refuse(socket, "claimed");
    const now = this.clock();
    const offer = openOffer(row, now);
    const old = this.organizerOf();
    if (!offer?.planned) return this.refuse(socket, old ? "host-present" : "not-eligible");
    const seat = lobby.seats.find((s) => s.id === offer.seat && s.holder === claimant.id);
    // The seat must still be one the organizer role could go to (connected, not left, not a watcher), as at the hand-off.
    const facts = seat ? this.seatFacts(lobby).find((f) => f.id === seat.id) : undefined;
    if (!seat || !facts || !organizerEligible(facts) || claimant.watchOnly || claimant.organizer) {
      return this.refuse(socket, "not-eligible");
    }
    const turnDown = async (reason: Refusal): Promise<void> => {
      // A claim the room cannot honour ends the offer, so the freeze does not wait out its deadline.
      lobby.hosting = withoutOffer(lobby.hosting, ORGANIZER_SLOT);
      if (await this.saveLobby(before, false)) {
        this.logHandoff.clear();
        this.broadcastHostState(lobby, ORGANIZER_SLOT);
      }
      this.refuse(socket, reason);
    };
    if (!this.sameBuild(claimant.build, lobby.settings)) return turnDown("build-mismatch");
    // The old organizer left mid-way (its coordinator is gone with it): nothing can be committed.
    if (!old) return turnDown("not-eligible");
    // The claimant says it holds the record; the room checks it was sent all of it.
    if (!this.logHandoffComplete(row!.gen, claimant.id, seat.id)) return this.refuse(socket, "out-of-order");
    const refused = await this.commitOrganizerHandOver(claimant, seat.id, old, lobby, before);
    if (refused) this.refuse(socket, refused);
  }

  /**
   * The commit of an organizer hand-off, one atomic lobby put: the new token's hash and a bumped `gen`, and the tables'
   * hosts. The table the old organizer hosted stays with it (it gets a table token of its own, as an assigned table host);
   * a claimant that hosted a table brings it along as the organizer's own table. The old organizer is demoted in place.
   * Nothing goes out before the put lands; on failure memory is as it was.
   */
  private async commitOrganizerHandOver(
    claimant: Participant,
    seat: string,
    old: Participant,
    lobby: LobbyRow,
    before: LobbySnapshot,
  ): Promise<Refusal | undefined> {
    this.organizerCommitting = true;
    try {
      return await this.commitOrganizerFenced(claimant, seat, old, lobby, before);
    } finally {
      this.organizerCommitting = false;
    }
  }

  /** The organizer commit proper, under the pod's fence (`organizerCommitting`) set before its first await. */
  private async commitOrganizerFenced(
    claimant: Participant,
    seat: string,
    old: Participant,
    lobby: LobbyRow,
    before: LobbySnapshot,
  ): Promise<Refusal | undefined> {
    const token = newSeatToken();
    const hash = await sha256Hex(token);
    const oldTableToken = lobby.organizerTable !== undefined ? newSeatToken() : undefined;
    const oldTableHash = oldTableToken !== undefined ? await sha256Hex(oldTableToken) : undefined;
    // Nothing awaits from here to the save, so the roster cannot change under the checks above.
    if (this.organizerOf()?.id !== old.id || !this.participants.has(claimant.id)) return "not-eligible";
    // Final validation at commit: the seat is still the claimant's and eligible, and the record went to this claimant.
    const seatRow = lobby.seats.find((s) => s.id === seat);
    const seatFact = this.seatFacts(lobby).find((f) => f.id === seat);
    if (seatRow?.holder !== claimant.id || !seatFact || !organizerEligible(seatFact)) return "not-eligible";
    const now = this.clock();
    const offered = openOffer(lobby.hosting?.[ORGANIZER_SLOT], now);
    if (!offered?.planned || offered.seat !== seat) return "not-eligible";
    if (!this.logHandoffComplete(lobby.hosting![ORGANIZER_SLOT]!.gen, claimant.id, seat)) return "out-of-order";
    const oldTable = lobby.organizerTable;
    const brought = claimant.role === "host" ? claimant.table : undefined;
    const oldSeat = lobby.hosting?.[ORGANIZER_SLOT]?.hostSeat;
    // What the old organizer held is kept in the row, so a successor that never arrives can be undone (`resumeOrganizer`).
    lobby.hosting = withHandOver(lobby.hosting, ORGANIZER_SLOT, hash, seat, now + HOST_REATTACH_MS, {
      id: old.id,
      ...(oldSeat === undefined ? {} : { seat: oldSeat }),
      ...(oldTable === undefined ? {} : { table: oldTable }),
      ...(brought === undefined ? {} : { brought }),
    });
    const oldStored = oldTable !== undefined ? lobby.tables?.find((t) => t.id === oldTable) : undefined;
    delete lobby.organizerTable;
    if (oldStored && oldTableHash !== undefined) {
      oldStored.hostTokenHash = oldTableHash;
      oldStored.host = old.id;
    }
    const broughtStored = brought !== undefined ? lobby.tables?.find((t) => t.id === brought) : undefined;
    if (broughtStored) {
      delete broughtStored.hostTokenHash;
      delete broughtStored.host;
      lobby.organizerTable = broughtStored.id;
    }
    if (!(await this.saveLobby(before, false))) return "not-saved";
    // Committed. The old organizer keeps its socket: a guest again, or (it hosted a table) that table's host.
    this.makeHost(old.id, oldStored ? oldStored.id : undefined, false);
    this.logHandoff.clear();
    const gen = lobby.hosting[ORGANIZER_SLOT]!.gen;
    this.sendTo(claimant.id, { v: 1, ch: "room", kind: "host-token", slot: ORGANIZER_SLOT, gen, token });
    if (oldStored && oldTableToken !== undefined) {
      this.sendTo(old.id, { v: 1, ch: "room", kind: "table-host-token", table: oldStored.id, token: oldTableToken });
    }
    this.broadcast({
      v: 1,
      ch: "room",
      kind: "host-changed",
      slot: ORGANIZER_SLOT,
      gen,
      host: claimant.id,
      hostSeat: seat,
    });
    // The organizer changed: a running ready check is over (#1490), whether or not the old one is still connected.
    await this.loadReady();
    this.endReady("host-changed");
    this.broadcastLobby(lobby);
    this.broadcastRoster();
    this.broadcastHostState(lobby, ORGANIZER_SLOT);
    await this.touchHost().catch(() => undefined);
    return undefined;
  }

  /**
   * Sends a socket the `host-state` of every slot that has a row (a woken room's state survives in the lobby), and any
   * offer still open for the participant: an offer sent to a socket that dropped is not lost with it.
   */
  private sendHostStates(socket: RoomSocket, lobby: LobbyRow, you?: Participant): void {
    if (!this.limits.hostMigration) return;
    const now = this.clock();
    for (const [slot, row] of Object.entries(lobby.hosting ?? {})) {
      if (slot === ORGANIZER_SLOT) continue;
      this.sendSocket(socket, this.hostStateMessage(lobby, slot));
      const offer = openOffer(row, now);
      const table = this.tableOf(slot);
      if (!offer || !you || !table?.hasHeader || table.ended) continue;
      const own = this.claimSeatsOf(lobby, you.id, slot);
      const tried = (row.tried ?? []).map((t) => t.seat);
      const addressed = offer.collect ? own.some((id) => !tried.includes(id)) : own.includes(offer.seat);
      if (addressed) this.sendSocket(socket, this.offerMessage(slot, row, table));
    }
    // The organizer slot (Epic): said when it has a row, or when the pod is paused (a lost organizer).
    if (this.epic()) {
      const row = lobby.hosting?.[ORGANIZER_SLOT];
      const message = this.hostStateMessage(lobby, ORGANIZER_SLOT);
      if (row !== undefined || (message.kind === "host-state" && message.state !== "present")) {
        this.sendSocket(socket, message);
      }
      const offer = openOffer(row, now);
      if (offer && you && lobby.seats.some((s) => s.id === offer.seat && s.holder === you.id)) {
        this.sendSocket(socket, this.organizerOfferMessage(row!));
        // The successor is back mid-transfer: what it held is gone with its old socket, so the organizer is told again
        // (the same `host-state`) and sends the whole record once more; the tally starts over with it.
        if (offer.planned) {
          this.logHandoff.clear();
          const organizer = this.organizerOf();
          if (organizer && organizer.id !== you.id) this.sendTo(organizer.id, message);
        }
      }
    }
  }

  /** The `host-offer` a slot's open offer sends: what the candidate has to catch up to. */
  private offerMessage(slot: string, row: HostSlot, table: Table): ServerMessage {
    const count = table.commands.length;
    return {
      v: 1,
      ch: "room",
      kind: "host-offer",
      slot,
      gen: row.gen,
      count,
      epoch: table.epoch,
      gid: table.gid!,
      ...(row.offer?.collect
        ? { collect: true as const, room: { count, checkpoint: lastCheckpointOf(table.checksums, count) } }
        : {}),
    };
  }

  /** Claims gathered in collect mode, per slot: memory only (a wake loses them and the take-over opens instead). */
  private readonly collected = new Map<
    string,
    {
      participant: string;
      seat: string;
      gid: string;
      epoch: number;
      count: number;
      sum: string;
      proof?: { at: number; sum: string };
      campaign?: { runId: string; rev: number };
    }[]
  >();

  /** When the room's alarm next has hosting work (an offer's deadline, the reattach window, the grace). */
  private hostingDue(): number | undefined {
    if (!this.limits.hostMigration) return undefined;
    const now = this.clock();
    let earliest: number | undefined;
    // The earliest deadline across the table slots (one in a standard room, one per table in an Epic one).
    for (const slot of this.hostedSlots()) {
      const table = this.tableOf(slot)!;
      if (!table.hasHeader || table.ended) continue;
      let row = this.lobby?.hosting?.[slot];
      // A connected host overrides a stale `vacantAt` (it is not cleared when the host returns): no grace to wait out.
      if (row?.vacantAt !== undefined && this.hostOf(slot)) {
        const { vacantAt: _stale, ...rest } = row;
        row = rest;
      }
      const due = hostingDueAt(row, now);
      // A deadline already past that could not be acted on is retried in a second, not in a loop.
      const at = due === undefined ? undefined : due <= now ? now + 1000 : due;
      if (at !== undefined && (earliest === undefined || at < earliest)) earliest = at;
    }
    // A vacancy or tail whose write failed is retried on its back-off.
    for (const owed of this.hostingOwed.values()) {
      const at = Math.max(owed.nextAt, now);
      if (earliest === undefined || at < earliest) earliest = at;
    }
    // The organizer's planned offer ends on the alarm too (it has no table, so no slot above).
    const organizerRow = this.lobby?.hosting?.[ORGANIZER_SLOT];
    // ... and so does the successor's reattach window (the old organizer gets the role back when it runs out unused).
    for (const due of [organizerRow?.offer?.until, organizerRow?.reattachUntil]) {
      if (due === undefined) continue;
      const at = due <= now ? now + 1000 : due;
      if (earliest === undefined || at < earliest) earliest = at;
    }
    return earliest;
  }

  /** The table slots that have a hosting row (a table's slot is its id), skipping the organizer's own table (P14). */
  private hostedSlots(): string[] {
    const rows = this.lobby?.hosting;
    if (!rows) return [];
    return Object.keys(rows).filter(
      (slot) => this.tables.has(slot) && !(this.epic() && this.lobby?.organizerTable === slot),
    );
  }

  /** Sets the room's alarm to `at`, or sooner when hosting needs it (the idle and end alarms keep working). */
  private async setRoomAlarm(at: number): Promise<void> {
    const due = this.hostingDue();
    const set = due === undefined ? at : Math.min(at, due);
    await this.storage.setAlarm(set);
    this.alarmAt = set;
  }

  /** The alarm time this object last set (memory only): a lobby save that does not pull the deadline in skips the read. */
  private alarmAt: number | undefined;

  /** Pulls the alarm in to the next hosting deadline when it is sooner than the one set; never pushes it out. */
  private async armHosting(): Promise<void> {
    const due = this.hostingDue();
    if (due === undefined) return;
    if (this.alarmAt !== undefined && this.alarmAt <= due) return;
    const set = await this.storage.getAlarm();
    if (set === null || set > due) {
      await this.storage.setAlarm(due);
      this.alarmAt = due;
    } else this.alarmAt = set;
  }

  /**
   * Hosting writes a departed host left undone, by slot (memory only): its vacancy (with the time it left, so the grace is
   * counted from then) and/or its tail. The alarm retries them with a back-off (1 s doubling to 60 s) until they land, the
   * host is back, or the table ends. A wake loses them; `adoptVacancies` rebuilds the vacancy.
   */
  private readonly hostingOwed = new Map<string, HostingOwed>();

  /** The host's socket closed on a live game: the slot is vacant from now, and the alarm waits out the grace. */
  private async markVacant(slot: string, departed?: string, tailFailed = false): Promise<void> {
    if (!this.limits.hostMigration || !this.tables.has(slot)) return;
    await this.settleOwed(slot, {
      vacancy: { ...(departed === undefined ? {} : { departed }), at: this.clock() },
      ...(tailFailed ? { tail: true } : {}),
      tries: 0,
      nextAt: 0,
    });
  }

  /**
   * Stores what is owed for a slot: the tail (when its write failed) and the vacancy row. Whatever fails stays owed with a
   * later retry time and the alarm is pulled in, so the take-over cannot be lost to one failed write.
   */
  private async settleOwed(slot: string, owed: HostingOwed): Promise<void> {
    // Owed only once a write has failed: a save that lands must not see its own alarm pulled in for a retry.
    this.hostingOwed.delete(slot);
    const table = this.tableOf(slot);
    // A host back (or a game over) ends the debt: its own batches rewrite the tail, and there is no vacancy to mark.
    if (!table || table.ended || this.hostOf(slot)) return;
    if (owed.tail) {
      // The room memory still holds the whole log, so nothing is unverified: the tail is only written again.
      try {
        await this.writeTail(table);
        delete owed.tail;
      } catch {
        // Still owed.
      }
    }
    if (owed.vacancy) {
      const vacancy = owed.vacancy;
      try {
        await this.lobbyLock(async () => {
          const lobby = await this.loadLobby();
          if (!lobby || !table.hasHeader || table.ended || this.hostOf(slot)) {
            delete owed.vacancy;
            return;
          }
          // The organizer's own table follows the organizer slot (P14), not a table take-over.
          if (this.epic() && lobby.organizerTable === slot) {
            delete owed.vacancy;
            return;
          }
          // A `vacantAt` already there is stale (the host came back and it was left): the new drop overwrites it.
          const before = this.lobbyBefore(lobby);
          lobby.hosting = withVacant(lobby.hosting, slot, vacancy.at);
          // The seat the departing host held (a Competitive teammate is offered first, and the host's own seat is never offered).
          const left = lobby.hosting[slot]!;
          const held =
            vacancy.departed === undefined
              ? undefined
              : lobby.seats.find((s) => s.holder === vacancy.departed && this.seatTable(s) === slot);
          if (left.hostSeat === undefined && held)
            lobby.hosting = { ...lobby.hosting, [slot]: { ...left, hostSeat: held.id } };
          if (await this.saveLobby(before, false)) {
            delete owed.vacancy;
            this.broadcastHostState(lobby, slot);
          }
        });
      } catch {
        // Owed still: the alarm retries.
      }
    }
    if (owed.vacancy || owed.tail) {
      owed.tries += 1;
      owed.nextAt = this.clock() + Math.min(1000 * 2 ** (owed.tries - 1), 60_000);
      this.hostingOwed.set(slot, owed);
      await this.armHosting().catch(() => undefined);
    }
  }

  /**
   * Once per lifetime, at the first lobby load: a live table with no host and nothing recorded about it (the host left while
   * both its tail and the vacancy write failed, and the room was evicted before the retry) is vacant from the wake: the old
   * host back inside the grace resumes, else the offers begin.
   */
  private async adoptVacancies(lobby: LobbyRow): Promise<boolean> {
    let adopted = false;
    for (const [slot, table] of this.tables) {
      if (this.epic() && lobby.organizerTable === slot) continue;
      const row = lobby.hosting?.[slot];
      if (row?.vacantAt !== undefined || row?.offer || row?.reattachUntil !== undefined) continue;
      await this.ensureLoaded(table);
      if (!table.hasHeader || table.ended || this.hostOf(slot)) continue;
      lobby.hosting = { ...lobby.hosting, [slot]: { gen: 0, ...row, vacantAt: this.bornAt } };
      adopted = true;
    }
    return adopted;
  }

  /** A host connected on the slot's token (the old one back inside the grace, or the new one after a hand-over). */
  private async hostArrived(lobby: LobbyRow, slot: string): Promise<void> {
    const next = withHostPresent(lobby.hosting, slot);
    if (next === lobby.hosting) {
      // Only a stale `vacantAt` is left in the row (no write): everyone is still told the host is present.
      if (lobby.hosting?.[slot]?.vacantAt !== undefined || (slot === ORGANIZER_SLOT && this.podLive())) {
        this.broadcastHostState(lobby, slot);
      }
      return;
    }
    const before = this.lobbyBefore(lobby);
    lobby.hosting = next!;
    this.collected.delete(slot);
    if (await this.saveLobby(before, false)) this.broadcastHostState(lobby, slot);
  }

  /**
   * Moves a slot's vacancy along (sections 2.5 and 2.6), as far as the clock allows. Runs in a lobby turn, from the alarm
   * and before a claim is judged (the alarm may lag). A planned offer that ran out ends (`host-state`, `thawed`); a
   * returned host clears the vacancy; a vacancy offer that ran out or was refused is recorded in `tried` and the next
   * successor gets one; a reattach window that ran out makes the slot vacant again; and once the grace is over the offers
   * start: one seat at a time down the successor order, or every eligible seat in collect mode when the room's tail is
   * unverified. With nobody left to offer, nothing changes: the take-over stays open to any eligible seat.
   */
  private async advanceVacancy(lobby: LobbyRow, slot: string, quiet?: string): Promise<void> {
    if (!this.limits.hostMigration || !this.tables.has(slot)) return;
    if (this.epic() && lobby.organizerTable === slot) return; // P14
    const table = this.tableOf(slot);
    if (!table) return;
    for (let step = 0; step < 12; step++) {
      const row = lobby.hosting?.[slot];
      if (!row) return;
      await this.ensureLoaded(table);
      if (!table.hasHeader || table.ended) return;
      const now = this.clock();
      const before = this.lobbyBefore(lobby);
      const offer = row.offer;
      const expired = offer !== undefined && offer.until <= now;
      const settle = async (next: Hosting): Promise<boolean> => {
        lobby.hosting = next;
        if (!(await this.saveLobby(before, false))) return false;
        this.broadcastHostState(lobby, slot);
        return true;
      };
      if (expired && offer.planned) {
        if (!(await settle(withoutOffer(lobby.hosting, slot)))) return;
        this.thawed(slot);
        continue;
      }
      const connected = this.hostOf(slot);
      if (
        this.epic() &&
        row.reattachUntil !== undefined &&
        connected !== undefined &&
        connected.id === lobby.tables?.find((t) => t.id === slot)?.host
      ) {
        // A claimant promoted in place is connected but not hosting until it says so (`host-ready`, or a `hello`).
        if (row.reattachUntil > now) return;
        if (!(await this.releaseClaimant(lobby, slot, before, "no-show"))) return;
        continue;
      }
      if (this.hostOf(slot)) {
        const next = withHostPresent(lobby.hosting, slot);
        if (next === lobby.hosting) return;
        this.collected.delete(slot);
        await settle(next!);
        return;
      }
      if (expired) {
        if (offer.collect) {
          if (await this.resolveCollect(lobby, slot, table)) return;
          continue;
        }
        if (!(await settle(withTried(withoutOffer(lobby.hosting, slot), slot, { seat: offer.seat, why: "timeout" })))) {
          return;
        }
        continue;
      }
      if (row.reattachUntil !== undefined && row.reattachUntil <= now) {
        // The new host never said hello: vacant again (a new grace), and its seat is marked.
        let next = withVacant(lobby.hosting, slot, now);
        if (row.hostSeat !== undefined) next = withTried(next, slot, { seat: row.hostSeat, why: "no-show" });
        if (!(await settle(next))) return;
        continue;
      }
      if (offer || row.reattachUntil !== undefined) return;
      if (row.vacantAt === undefined || now < row.vacantAt + HOST_GRACE_MS) return;
      const facts = this.seatFacts(lobby);
      const collect = table.unverified;
      const candidates = collect ? claimableSeats(row, slot, facts) : successorsOf(row, slot, facts);
      const first = candidates[0];
      if (first === undefined) return;
      const made = collect
        ? vacancyOffer(COLLECT_SEAT, now, HOST_COLLECT_MS, true)
        : vacancyOffer(first, now, HOST_OFFER_MS);
      this.collected.delete(slot);
      if (!(await settle(withOffer(lobby.hosting, slot, made)))) return;
      const message = this.offerMessage(slot, lobby.hosting![slot]!, table);
      // One offer per device: a holder of several candidate seats is asked once.
      const asked = new Set<string>();
      for (const id of collect ? candidates : [first]) {
        const holder = lobby.seats.find((seat) => seat.id === id)?.holder;
        if (holder && holder !== quiet && !asked.has(holder)) {
          asked.add(holder);
          this.sendTo(holder, message);
        }
      }
      return;
    }
  }

  /**
   * The collect window ended (section 2.6 point 5): rank the claims the room can prove, longest log first, then the
   * successor order, and commit the first that saves. True when a host was committed (or the save failed and the lobby is
   * as it was); false when nobody won and the offer is closed, so the take-over is open.
   */
  private async resolveCollect(lobby: LobbyRow, slot: string, table: Table): Promise<boolean> {
    // The claims stay held until something commits or the offer closes: a failed save is retried by the alarm and ranks
    // the same claims again.
    // Judged again now, not as stored: the claimant must still hold that exact seat and the seat must still be eligible
    // (a seat released or marked left during the window, or a watcher, drops out), as `hostClaim` required when it was made.
    const claims = (this.collected.get(slot) ?? []).filter((c) => {
      const claimant = this.participants.get(c.participant);
      if (!claimant || claimant.role === "host" || claimant.watchOnly) return false;
      if (!this.sockets.has(c.participant)) return false;
      if (lobby.seats.find((s) => s.id === c.seat)?.holder !== c.participant) return false;
      if (!this.claimSeatsOf(lobby, c.participant, slot).includes(c.seat)) return false;
      if (!this.sameBuild(claimant.build, lobby.settings)) return false;
      // The claim's own stamp (the gid and epoch it was made against) against the log the room holds now.
      return (
        table.gid !== undefined &&
        judgeStamp({ gid: c.gid, epoch: c.epoch, count: c.count, sum: c.sum }, c.proof, {
          gid: table.gid,
          epoch: table.epoch,
          unverified: table.unverified,
          count: table.commands.length,
          checksums: table.checksums,
        })
      );
    });
    const checkpoint = lastCheckpointOf(table.checksums, table.commands.length);
    const ranked: RankedClaim[] = rankClaims(
      claims.map((c) => ({ seat: c.seat, count: c.count, sum: c.sum, ...(c.proof ? { proof: c.proof } : {}) })),
      offerOrderOf(lobby.hosting?.[slot], slot, this.seatFacts(lobby)),
      (n) => table.checksums[String(n)],
      checkpoint,
    );
    for (const win of ranked) {
      const claim = claims.find((c) => c.seat === win.seat);
      if (!claim) continue;
      const refused = await this.commitHandOver(
        claim.participant,
        claim.seat,
        slot,
        table,
        lobby,
        this.lobbyBefore(lobby),
        {
          stamp: { gid: claim.gid, epoch: claim.epoch, count: claim.count, sum: claim.sum },
          ...(claim.proof ? { proof: claim.proof } : {}),
          ...(claim.campaign ? { campaign: claim.campaign } : {}),
        },
      );
      if (!refused) return true;
      this.sendTo(claim.participant, { v: 1, ch: "room", kind: "refused", reason: refused.refused });
      // Judged again at the commit and no longer good (a seat released during the hash, a log that moved): the next ranked
      // claim gets its turn. Not saved: stop here (the storage is failing), keep the claims, and let the retry rank them again.
      // A claim whose approved campaign copy went stale is out of this round too; it claims again once it has judged the new one.
      if (refused.judged || refused.refused === "campaign-changed") continue;
      return true;
    }
    // Nobody won: the offer closes, everyone offered is marked, and the take-over is open to any eligible seat.
    this.collected.delete(slot);
    const before = this.lobbyBefore(lobby);
    const row = lobby.hosting?.[slot];
    let next = withoutOffer(lobby.hosting, slot);
    for (const id of claimableSeats(row, slot, this.seatFacts(lobby))) {
      next = withTried(next, slot, { seat: id, why: "no-claim" });
    }
    lobby.hosting = next;
    if (!(await this.saveLobby(before, false))) return true;
    this.broadcastHostState(lobby, slot);
    return false;
  }

  private organizerOf(): Participant | undefined {
    for (const p of this.participants.values()) if (this.isOrganizer(p)) return p;
    return undefined;
  }

  /** Puts `who` in the seat. What opens it again (the token, the seat key) is the caller's to set. */
  private seatHolder(seat: StoredSeat, who: Participant): void {
    seat.holder = who.id;
    seat.holderName = who.name ?? "";
    if (this.isOrganizer(who)) seat.hostGen = this.rootGen();
    else delete seat.hostGen;
    if (who.deviceIdent !== undefined) seat.device = who.deviceIdent;
    else delete seat.device;
  }

  private rootGen(): number {
    return this.lobby?.hosting?.[this.rootSlot()]?.gen ?? 0;
  }

  /** What `id` hosts, connected or dropped out: the whole room, one table of an Epic room, or nothing. */
  private hosting(lobby: LobbyRow | null, id: string): "room" | "table" | undefined {
    const organizer = this.organizerOf();
    // A seat the organizer left behind by coming back as somebody new is an ordinary one.
    const left = () => lobby?.seats.some((seat) => seat.holder === id && seat.hostGen === this.rootGen());
    if (organizer ? organizer.id === id : left()) return "room";
    return lobby?.tables?.some((table) => table.host === id) ? "table" : undefined;
  }

  private seatTable(seat: { table?: string }): string {
    return seat.table ?? FIRST_TABLE;
  }

  /** Replaces a participant's record (and the copy on its socket, which survives hibernation). */
  private setParticipantState(next: Participant): void {
    this.participants.set(next.id, next);
    try {
      this.sockets.get(next.id)?.setParticipant(next);
    } catch {
      // The socket is closing.
    }
  }

  /** The table a participant hosts: its role is `host` with that `table`. `undefined` makes it a plain watcher/holder. */
  private makeHost(id: string, table: string | undefined, organizer: boolean, keepReadyCheck = false): void {
    const p = this.participants.get(id);
    if (!p) return;
    const { table: _t, organizer: _o, ...rest } = p;
    const next: Participant = {
      ...rest,
      role: organizer || table !== undefined ? "host" : "watcher",
      ...(table !== undefined ? { table } : {}),
      ...(organizer ? { organizer: true as const } : {}),
    };
    this.setParticipantState(next);
    // A newly promoted organizer (a claim, a hand-over back, a mode switch) is told how many the room keeps out, as one
    // who joined as the organizer is. The count is read from storage if the room woke since, so this is not awaited.
    if (organizer && !p.organizer && this.meta?.code !== undefined) {
      void this.loadBlocked()
        .then(() => this.sendBlockedCount(this.sockets.get(id)))
        .catch(() => undefined);
    }
    // The one who may ask a ready check changed (a hand-over, a claim, the organizer role moving): it is over (#1490).
    // Every host role moves through here. The host's own mode switch keeps it (the same person asks before and after).
    if (!keepReadyCheck && mayAskReady(p, this.epic()) !== mayAskReady(next, this.epic()))
      this.endReady("host-changed");
  }

  /** The parts of the lobby a message may change, copied before it changes them, so a failed save can undo them. */
  private lobbyBefore(lobby: LobbyRow): LobbySnapshot {
    return {
      row: structuredClone({
        settings: lobby.settings,
        seats: lobby.seats,
        ...(lobby.tables === undefined ? {} : { tables: lobby.tables }),
        ...(lobby.pods === undefined ? {} : { pods: lobby.pods }),
        ...(lobby.organizerTable === undefined ? {} : { organizerTable: lobby.organizerTable }),
        ...(lobby.competitive === undefined ? {} : { competitive: lobby.competitive }),
        ...(lobby.rev === undefined ? {} : { rev: lobby.rev }),
        ...(lobby.hosting === undefined ? {} : { hosting: cloneHosting(lobby.hosting)! }),
      }),
      requests: new Map(this.requests),
      sealed: this.sealed,
    };
  }

  /**
   * Runs one lobby change at a time. A grant awaits a hash (not storage, so no input gate holds), and a rollback after
   * a failed save must never overwrite what an overlapping change did, so every lobby mutation and its save is one turn.
   */
  private lobbyLock<T>(run: () => Promise<T>): Promise<T> {
    const turn = this.lobbyTurn.then(run, run);
    this.lobbyTurn = turn.then(
      () => undefined,
      () => undefined,
    );
    return turn;
  }

  /**
   * Runs `run` as a lobby turn, or directly when the caller already holds the turn (the promise-chain lock is not
   * re-entrant: a nested `lobbyLock` would wait on the turn it is inside, forever).
   */
  private lobbyTurn_<T>(held: boolean, run: () => Promise<T>): Promise<T> {
    return held ? run() : this.lobbyLock(run);
  }

  /**
   * Saves the lobby row, the commit point of a lobby change: nothing that depends on the change (a seat token, the
   * broadcast) goes out before this returns true. When the put fails the lobby in memory goes back to `before`, so the
   * room never holds a seat or a token hash the stored row lacks, and the caller refuses.
   */
  private async saveLobby(
    before: LobbySnapshot,
    bump = true,
    /** Rows that must land in the same atomic put as the lobby (a hand-over's table header, with its epoch). */
    also?: Record<string, unknown>,
  ): Promise<boolean> {
    const lobby = this.lobby;
    if (!lobby) return false;
    // Under the lobby lock the revision in memory is the stored one, so each save is strictly one higher. A re-attach
    // (`bump` false) stores the new holder id without moving the revision: nothing a start judged has changed.
    if (bump) lobby.rev = (lobby.rev ?? 0) + 1;
    // The listing's host rides in the same put as the lobby (#1598): a room never stores `listed` without who listed it.
    // A host change (a hand-over, a succession) or listing turned off drops the old host's listing; the new host lists
    // again with their own pass.
    const staged = this.listingStage;
    this.listingStage = undefined;
    const meta = await this.loadMeta();
    let nextListing: ListingRow | undefined;
    let passes: Record<string, number> | undefined;
    let hostMoved = false;
    if (meta) {
      const current = await this.loadListing();
      if (staged) {
        const now = this.clock();
        passes = { ...(await this.loadListPasses()), [staged.passId]: staged.passExpiresAt };
        for (const [id, until] of Object.entries(passes)) {
          if (until + SERVER_PASS_CLOCK_SLACK_MS <= now) delete passes[id];
        }
        nextListing = { by: staged.by, gen: this.rootGen() };
      } else if (current.by !== undefined) {
        hostMoved = lobby.settings.listed === true && (current.gen ?? 0) !== this.rootGen();
        if (hostMoved) lobby.settings = { ...lobby.settings, listed: false };
        if (lobby.settings.listed !== true) nextListing = {};
      }
    }
    try {
      const rows = {
        ...(nextListing ? { [LISTING_KEY]: nextListing } : {}),
        ...(passes ? { [LIST_PASSES_KEY]: passes } : {}),
        ...also,
      };
      if (Object.keys(rows).length > 0) await this.storage.put({ lobby, ...rows });
      else await this.storage.put("lobby", lobby);
      if (this.limits.hostMigration) await this.armHosting().catch(() => undefined);
    } catch {
      lobby.settings = before.row.settings;
      lobby.seats = before.row.seats;
      // Epic: the tables, pods and organizer's table go back too (the participants' roles and the table-host tokens
      // only change after a successful save, so there is nothing to undo there).
      // Competitive: the teams, readiness and reveal state, and the sealed scenarios in memory, go back with them.
      this.sealed = before.sealed;
      for (const key of ["tables", "pods", "organizerTable", "competitive", "hosting"] as const) {
        if (before.row[key] === undefined) delete lobby[key];
        else (lobby as unknown as Record<string, unknown>)[key] = before.row[key];
      }
      this.syncTables(lobby);
      if (before.row.rev === undefined) delete lobby.rev;
      else lobby.rev = before.row.rev;
      this.requests.clear();
      for (const [id, list] of before.requests) this.requests.set(id, list);
      return false;
    }
    if (nextListing) this.listing = nextListing;
    if (passes) this.listPasses = passes;
    if (hostMoved) {
      // The directory entry is owed a removal, and the lobby (listed off) goes to everyone like any other lobby change.
      this.removalOwed = true;
      this.broadcastLobby(lobby);
      this.scheduleListing();
    }
    return true;
  }

  /** The listing row, read once: a load in flight is shared, and a value set meanwhile is never overwritten. */
  private listingLoad: Promise<ListingRow> | null = null;
  private listPassesLoad: Promise<Record<string, number>> | null = null;

  private loadListing(): Promise<ListingRow> {
    if (this.listing !== undefined) return Promise.resolve(this.listing);
    this.listingLoad ??= this.storage.get<ListingRow>(LISTING_KEY).then((stored) => (this.listing ??= stored ?? {}));
    return this.listingLoad;
  }

  private loadListPasses(): Promise<Record<string, number>> {
    if (this.listPasses !== undefined) return Promise.resolve(this.listPasses);
    this.listPassesLoad ??= this.storage
      .get<Record<string, number>>(LIST_PASSES_KEY)
      .then((stored) => (this.listPasses ??= stored ?? {}));
    return this.listPassesLoad;
  }

  /** The blocked row, read once: a load in flight is shared, and a value set meanwhile is never overwritten. */
  private loadBlocked(): Promise<BlockedPerson[]> {
    if (this.blocked !== undefined) return Promise.resolve(this.blocked);
    this.blockedLoad ??= Promise.all([
      this.storage.get<BlockedPerson[]>(BLOCKED_KEY),
      this.storage.get<string>(BLOCK_SALT_KEY),
    ]).then(([stored, salt]) => {
      this.blockSalt ??= typeof salt === "string" ? salt : undefined;
      return (this.blocked ??= Array.isArray(stored) ? stored : []);
    });
    // A failed read is not cached: the next caller reads again.
    this.blockedLoad.catch(() => {
      this.blockedLoad = null;
    });
    return this.blockedLoad;
  }

  /**
   * What identifies this socket's person to a block: hashes of their key, their pass's player and their address. The
   * address and pass are hashed with the room's own random salt, so a stored hash tells nothing outside this room.
   */
  private async blockedPersonOf(
    socket: RoomSocket | undefined,
    seatIdent: string | undefined,
    deviceIdent: string | undefined,
    salt: string,
  ): Promise<BlockedPerson> {
    const address = socket?.address;
    const player = socket?.player;
    return {
      ...(seatIdent !== undefined ? { ident: seatIdent } : {}),
      ...(deviceIdent !== undefined ? { device: deviceIdent } : {}),
      ...(player ? { player: await sha256Hex(`player:${salt}:${player}`) } : {}),
      ...(address ? { ip: await sha256Hex(`ip:${salt}:${clientKey(address)}`) } : {}),
    };
  }

  /**
   * Whether the host put this hello's person out and kept them out: any one of their key, pass or address matches. A match
   * on the address alone (no key, device key or pass of theirs) is a courtesy to the host, not proof of who is knocking: it
   * does not turn away someone presenting a seat token or key that opens a seat they hold now (`holdsSeat`), so a player
   * behind the same address as the person put out keeps their game. New joiners behind it are still refused.
   */
  private async keptOut(
    socket: RoomSocket,
    seatIdent: string | undefined,
    deviceIdent: string | undefined,
    holdsSeat: boolean,
  ): Promise<{ kept: boolean; judged: BlockedPerson[] }> {
    const blocked = await this.loadBlocked();
    // `judged` is the row this answer was given against, taken before the awaits that follow: a block that lands during
    // them is a change the caller must judge again.
    if (blocked.length === 0 || this.blockSalt === undefined) return { kept: false, judged: blocked };
    const person = await this.blockedPersonOf(socket, seatIdent, deviceIdent, this.blockSalt);
    const { ip, ...own } = person;
    const kept =
      blocked.some((b) => sameBlocked(b, own)) || (!holdsSeat && ip !== undefined && blocked.some((b) => b.ip === ip));
    return { kept, judged: blocked };
  }

  /** Tells the room's host how many people it keeps out. */
  private sendBlockedCount(to: RoomSocket | undefined, unmatched = false): void {
    if (!to || this.blocked === undefined) return;
    this.sendSocket(to, {
      v: 1,
      ch: "room",
      kind: "blocked",
      count: this.blocked.length,
      ...(unmatched ? { unmatched: true as const } : {}),
    });
  }

  private lobbyState(lobby: LobbyRow): LobbyState {
    const seats: LobbySeat[] = lobby.seats.map(
      ({
        tokenHash: _hash,
        deck,
        deckPreset,
        presetDeck: _held,
        wonPreviousGame: _fact,
        factReq: _req,
        ident: _ident,
        device: _device,
        gen: _gen,
        moveCode: _code,
        hostGen: _hostGen,
        ...seat
      }) => {
        const requested = this.requests.get(seat.id);
        const holder = seat.holder ? this.participants.get(seat.holder) : undefined;
        const mismatch =
          holder !== undefined && !this.isOrganizer(holder) && !this.sameBuild(holder.build, lobby.settings);
        return {
          ...seat,
          ...(requested && requested.length > 0 ? { requested: [...requested] } : {}),
          ...(mismatch ? { mismatch: true } : {}),
          ...(deck ? { deck: summarize(deck, deckPreset === true) } : {}),
        };
      },
    );
    // A lobby stored before `handover` existed has none: handing over is allowed, as it always was.
    const epic = lobby.settings.mode === "epic" && lobby.tables !== undefined;
    const organizerId = epic ? this.organizerOf()?.id : undefined;
    const tables: LobbyTable[] | undefined = epic
      ? lobby.tables!.map(({ hostTokenHash: _hash, host, ...t }) => {
          const id = t.id === lobby.organizerTable ? organizerId : host;
          return { ...t, ...(id !== undefined ? { host: id } : {}) };
        })
      : undefined;
    const competitive = lobby.settings.mode === "competitive" ? (lobby.competitive ?? newCompetitive()) : undefined;
    // The tie-break option is a Competitive setting: default on, and not shown in any other mode.
    const { tieBreaks: _tieBreaks, ...plain } = lobby.settings;
    const settingsOut: LobbySettings = {
      ...plain,
      handover: lobby.settings.handover !== false,
      hostSeesHands: lobby.settings.hostSeesHands === true,
      openHands: lobby.settings.openHands === true,
      // A lobby stored before the setting existed has none: Peril hides the other hands, the default.
      perilHidesHands: lobby.settings.perilHidesHands !== false,
      // A lobby stored before the setting existed has none: the host leads, the new default.
      villainPacing: (lobby.settings.villainPacing === "each" ? "each" : "host") satisfies VillainPacing,
      ...(competitive ? { tieBreaks: lobby.settings.tieBreaks !== false } : {}),
    };
    return {
      code: this.meta?.code ?? "",
      rev: lobby.rev ?? 0,
      settings: settingsOut,
      seats,
      ...(this.meta?.name ? { name: this.meta.name } : {}),
      ...(this.meta?.password ? { locked: true as const } : {}),
      // A live read of the rule: this view is only built for a lobby room (a room with a code).
      ...(this.limits.roomPasswords && this.limits.roomsNeedPassword && this.meta?.code !== undefined
        ? { passwordRequired: true as const }
        : {}),
      ...(this.limits.allowedMods ? { modsAllowed: [...this.limits.allowedMods] } : {}),
      ...(tables ? { tables, pods: [...(lobby.pods ?? [])] } : {}),
      // Only flags: a team's scenario itself is never part of the lobby.
      ...(competitive
        ? {
            competitive: {
              teams: {
                registration: { submitted: competitive.submitted.registration, ready: competitive.ready.registration },
                resistance: { submitted: competitive.submitted.resistance, ready: competitive.ready.resistance },
              },
              rev: competitive.rev ?? 0,
            },
          }
        : {}),
    };
  }

  private broadcastLobby(lobby: LobbyRow): void {
    // A seat holder who gave up their last seat no longer speaks for a copy (the organizer always does).
    for (const id of [...this.campaignHaves.keys()]) {
      const p = this.participants.get(id);
      if (p && !this.isOrganizer(p) && !lobby.seats.some((seat) => seat.holder === id)) this.dropCampaignHave(id, true);
    }
    this.broadcast({ v: 1, ch: "room", kind: "lobby", ...this.lobbyState(lobby) });
    this.tellElsewhere(lobby);
    // Seats or decks changed: who a running ready check asks, and what they answered, changed with them.
    if (this.readyLoad === null) void this.loadReady().then(() => this.readyEvaluate());
    else this.readyEvaluate();
  }

  /**
   * Tells each device that holds no seat which seats the same player holds on another one (`seat-elsewhere`, #886), when
   * that changed. Runs after the lobby is sent, so a reconnect's own seats are already back in its hands. A device with
   * a seat key and no seat is always told once, an empty list included, so it never waits for an answer that will not
   * come; one that holds a seat is told only to take back what it was told before.
   */
  private tellElsewhere(lobby: LobbyRow): void {
    for (const p of this.participants.values()) {
      if (p.seatIdent === undefined || this.joining.has(p.id)) continue;
      const holds = lobby.seats.some((seat) => seat.holder === p.id);
      const found = holds ? [] : this.seatsOfIdent(lobby, p.seatIdent);
      // Two people on one identity, each with a seat: no one device may take both, so neither is offered.
      const many = !lobby.settings.multiSeat && new Set(found.map((seat) => seat.holder)).size > 1;
      // (Nor seats on opposing teams or at two tables: a claim of them would be refused.)
      const seats = many || this.seatsSpread(found) ? [] : found;
      const sent = this.elsewhereSent.get(p.id);
      if (holds && sent === undefined) continue;
      const holder = seats[0]?.holder === undefined ? undefined : this.participants.get(seats[0].holder);
      const message: ServerMessage = {
        v: 1,
        ch: "room",
        kind: "seat-elsewhere",
        seats: seats.map((seat) => ({ seat: seat.id, gen: seat.gen ?? 0 })),
        ...(holder?.device ? { device: holder.device } : {}),
      };
      const key = JSON.stringify(message);
      if (key === sent) continue;
      this.elsewhereSent.set(p.id, key);
      this.sendTo(p.id, message);
    }
  }

  /** The held seats whose holder last proved this seat key. */
  private seatsOfIdent(lobby: LobbyRow, ident: string): StoredSeat[] {
    return lobby.seats.filter((seat) => seat.holder !== undefined && seat.ident === ident);
  }

  async exists(): Promise<boolean> {
    return (await this.loadMeta()) !== null;
  }

  /** The room as its server's owner sees it, or null when there is none (`room-admin-view.ts`). Changes nothing. */
  async adminView(): Promise<RoomAdminView | null> {
    const meta = await this.loadMeta();
    if (!meta) return null;
    const lobby = await this.loadLobby();
    await this.loadPlan();
    let playing = false;
    let running: string | undefined;
    let played: string | undefined;
    for (const table of this.tables.values()) {
      // A table nobody has touched since a restart is not loaded: its stored header says whether a game began.
      const stored = table.hasHeader ? undefined : await this.storage.get<{ h: unknown }>(headerKey(table.id));
      if (!table.hasHeader && !stored) continue;
      const id = scenarioIdOf(table.hasHeader ? table.header : stored?.h);
      played ??= id;
      const over =
        table.ended || meta.ended || (!table.loaded && (await this.storage.get(endKey(table.id))) !== undefined);
      if (over) continue;
      playing = true;
      running ??= id;
    }
    // A game under way, else what the host has picked for the next one, else the last one played.
    const scenarioId = running ?? this.plan?.scenarioId ?? (this.activity?.scenario ? undefined : played);
    const startedName = this.startedAs?.id === scenarioId ? this.startedAs?.name : undefined;
    const scenario = running === undefined ? (this.activity?.scenario ?? startedName) : startedName;
    const ended = meta.ended === true || meta.roomEndedAt !== undefined;
    return {
      ...(meta.code ? { code: meta.code } : {}),
      ...(meta.name ? { name: meta.name } : {}),
      locked: meta.password !== undefined,
      createdAt: meta.createdAt,
      lastHostAt: Math.max(this.lastHostMessageAt ?? 0, meta.lastHostAt ?? meta.createdAt),
      ...(lobby ? { mode: lobby.settings.mode ?? "standard", playMode: lobby.settings.playMode } : {}),
      listed: this.isListed(lobby),
      ...(scenarioId !== undefined ? { scenarioId } : {}),
      ...(scenario ? { scenario } : {}),
      state: ended ? "ended" : playing ? "playing" : "lobby",
      seats: (lobby?.seats ?? []).map(({ id, table, holder, holderName }) => {
        const hosts = holder === undefined ? undefined : this.hosting(lobby, holder);
        return {
          id,
          ...(table !== undefined ? { table } : {}),
          ...(holder !== undefined ? { holder } : {}),
          ...(holderName !== undefined ? { holderName } : {}),
          ...(hosts !== undefined ? { hosts } : {}),
        };
      }),
      people: [...this.participants.values()].map((person) => {
        const { id, name, role, table, device, build, ping } = person;
        return {
          id,
          role,
          ...(this.isOrganizer(person) ? { organizer: true as const } : {}),
          ...(name !== undefined ? { name } : {}),
          ...(table !== undefined ? { table } : {}),
          ...(device ? { device } : {}),
          ...(build ? { build } : {}),
          ...(ping !== undefined ? { ping } : {}),
        };
      }),
    };
  }

  /** The kept chat, oldest first, for the server's admins; null when there is no such room. Changes nothing. */
  async adminChat(): Promise<readonly ChatLine[] | null> {
    if (!(await this.loadMeta())) return null;
    await this.loadBacklog();
    return [...this.backlog];
  }

  /**
   * Takes a line out of the chat, for everyone: the rest goes out as a new backlog, which every client puts in place of
   * what it shows. Null when the room no longer keeps that line.
   */
  async adminRemoveChatLine(line: Pick<ChatLine, "from" | "at" | "text">): Promise<ChatLine | null> {
    if (!(await this.loadMeta())) return null;
    await this.loadBacklog();
    const at = this.backlog.findIndex(
      (said) => said.from === line.from && said.at === line.at && said.text === line.text,
    );
    if (at < 0) return null;
    const rest = this.backlog.filter((_, index) => index !== at);
    await this.storage.put("chat", rest);
    const [removed] = this.backlog.slice(at, at + 1);
    this.backlog = rest;
    this.broadcast({ v: 1, ch: "chat", kind: "backlog", lines: rest });
    return removed!;
  }

  /**
   * The server's admin puts someone out: whoever `id` is, in the room or only holding a seat they dropped out of. Their
   * seats open for others and what let them back into one is worthless. A room can't go on without its host (its game runs
   * on their device), so it closes with them.
   */
  async adminRemovePerson(id: string): Promise<RoomPersonRemoved | null> {
    if (!(await this.loadMeta())) return null;
    const lobby = await this.loadLobby();
    const person = this.participants.get(id);
    const name = person?.name ?? lobby?.seats.find((seat) => seat.holder === id)?.holderName;
    if (this.hosting(lobby, id) === "room") {
      await this.shutdown("admin");
      return { ...(name ? { name } : {}), closed: true };
    }
    const socket = this.sockets.get(id);
    const found = await this.lobbyLock(async () => {
      const held = lobby?.seats.some((seat) => seat.holder === id) || lobby?.tables?.some((table) => table.host === id);
      if (person === undefined && !held) return false;
      const dropped = await this.dropFromRoom(lobby, new Set([id]), undefined, true);
      if (dropped === "not-saved") throw new Error("the lobby could not be saved");
      return true;
    });
    if (!found) return null;
    if (socket) {
      await this.closeRemoved([socket]);
    } else {
      this.broadcastRoster();
      this.scheduleListing();
    }
    return { ...(name ? { name } : {}), closed: false };
  }

  /**
   * An admin names the room, or takes its name away (null, or a name with nothing visible). False for no such room or a
   * room without a code: only a lobby room has a lobby to show it in.
   */
  adminSetName(name: string | null): Promise<boolean> {
    return this.changeRoomNameAndPassword({ name });
  }

  /**
   * An admin sets, changes or removes (null) the room's password. False for no such room or a room without a code. A
   * password with nothing in it, or one longer than the protocol allows, is refused with false: the caller checks first.
   * Whoever is connected stays; only a new `hello` is asked for it.
   */
  adminSetPassword(password: string | null): Promise<boolean> {
    return this.changeRoomNameAndPassword({ password });
  }

  /**
   * The one place a room's name and password change, for an admin and for the host's `room-set` alike. A field left out
   * stays; the password is hashed here and never kept. False for no such room, a room without a code, or a password
   * that is blank or too long (nothing is changed then).
   */
  private async changeRoomNameAndPassword(change: {
    name?: string | null;
    password?: string | null;
  }): Promise<boolean> {
    const meta = await this.loadMeta();
    if (!meta?.code) return false;
    let stored: StoredPassword | undefined;
    if (typeof change.password === "string") {
      if (!roomPasswordUsable(change.password)) return false;
      stored = await hashPassword(change.password);
    }
    let next: RoomMeta = this.meta ?? meta;
    if (change.name !== undefined) {
      const clean = cleanRoomName(change.name);
      const { name: _old, ...rest } = next;
      next = clean === null ? rest : { ...rest, name: clean };
    }
    if (change.password !== undefined) {
      const { password: _old, ...rest } = next;
      // A new key with every set, change or removal: tickets given for the old word stop opening the room at once.
      next = {
        ...rest,
        ...(stored ? { password: stored } : {}),
        ticketKey: toHex(crypto.getRandomValues(new Uint8Array(32))),
      };
    }
    this.meta = next;
    await this.storage.put("meta", this.meta);
    await this.announceRoomChange();
    return true;
  }

  /**
   * The organizer puts a participant out of the room, and with `block` keeps them out (#1598, docs/live-game-rooms.md
   * "Removing someone"). One lobby turn changes the lobby (their seats open, their seat tokens, key and claim codes go with
   * them, a table they hosted loses its host) and the blocked row together in one put; the sockets are closed after the turn
   * (closing one takes a lobby turn of its own). A started game changes nothing here: a seat that opens in a running game is
   * the host's to take over or give on, exactly as when its player leaves or an admin of a self-hosted server removes them.
   */
  private async removeIn(
    socket: RoomSocket,
    who: Participant,
    message: Extract<ClientMessage, { kind: "participant-remove" }>,
  ): Promise<void> {
    const out = await this.lobbyLock(async (): Promise<RoomSocket[]> => {
      const current = this.participants.get(who.id);
      const lobby = await this.loadLobby();
      if (!current || !lobby || !this.isOrganizer(current)) {
        this.refuse(socket, "not-allowed");
        return [];
      }
      await this.touchHost();
      if (!takeToken(this.lobbyBuckets, who.id, LOBBY_MESSAGE_BURST, 2, this.clock())) {
        this.refuse(socket, "rate-limited");
        return [];
      }
      const target = this.participants.get(message.participant);
      if (!target) {
        this.refuse(socket, "no-such-participant");
        return [];
      }
      // Not oneself, not the room's host (a dropped host who came back as somebody new counts too).
      if (target.id === who.id || this.isOrganizer(target) || this.hosting(lobby, target.id) === "room") {
        this.refuse(socket, "not-allowed");
        return [];
      }
      // A block also puts out the same person's other connections (another device with their key or pass).
      const people = [target];
      const player = this.sockets.get(target.id)?.player;
      const sameFolks = (other: Participant): boolean => {
        const sameKey = target.seatIdent !== undefined && other.seatIdent === target.seatIdent;
        const sameDevice = target.deviceIdent !== undefined && other.deviceIdent === target.deviceIdent;
        const samePass = player !== undefined && this.sockets.get(other.id)?.player === player;
        return sameKey || sameDevice || samePass;
      };
      if (message.block) {
        for (const other of this.participants.values()) {
          if (other.id !== target.id && !this.isOrganizer(other) && sameFolks(other)) people.push(other);
        }
      }
      const ids = new Set(people.map((p) => p.id));
      let block: { next: BlockedPerson[]; salt: string; entries: BlockedPerson[] } | undefined;
      if (message.block) {
        await this.loadBlocked();
        const salt = this.blockSalt ?? toHex(crypto.getRandomValues(new Uint8Array(16)));
        const own = await this.blockedPersonOf(socket, current.seatIdent, current.deviceIdent, salt);
        const entries: BlockedPerson[] = [];
        for (const p of people) {
          const theirs = await this.blockedPersonOf(this.sockets.get(p.id), p.seatIdent, p.deviceIdent, salt);
          // Nothing the host is known by is ever kept out: their address, device key, seat key and pass player (the host
          // may share a network, a browser or a sync identity with the person they put out).
          const entry: BlockedPerson = {};
          for (const key of ["ident", "device", "player", "ip"] as const) {
            if (theirs[key] !== undefined && theirs[key] !== own[key]) entry[key] = theirs[key];
          }
          // One person on two devices is one entry, with whatever either showed.
          const same = entries.find((e) => sameBlocked(e, entry));
          if (same) Object.assign(same, { ...entry, ...same });
          else if (Object.keys(entry).length > 0) entries.push(entry);
        }
        const blocked = await this.loadBlocked();
        // Someone kept out before who is the same person (by a key of theirs, not the address) is one entry with the keys
        // of both; two people kept out behind one address stay two.
        for (const entry of entries) {
          for (const old of blocked) if (supersededBy(old, entry)) Object.assign(entry, { ...old, ...entry });
        }
        block = {
          next: [...blocked.filter((b) => !entries.some((e) => supersededBy(b, e))), ...entries].slice(
            -MAX_BLOCKED_PEOPLE,
          ),
          salt,
          entries,
        };
        // A hello admitted during the awaits above is put out with them: the scan runs again with nothing to wait for
        // between it and the block taking effect (`dropFromRoom` sets it before its first await). It also matches any seat
        // or device key of the entries being written (a second person's key linked to the first), but never the host. An
        // address-only hello is not matched here (hashing the address awaits); `hello` judges it against the new row
        // before it is admitted.
        const keyOfBlock = (other: Participant): boolean =>
          block!.entries.some(
            (e) =>
              (e.ident !== undefined && other.seatIdent === e.ident) ||
              (e.device !== undefined && other.deviceIdent === e.device),
          );
        for (const other of this.participants.values()) {
          if (ids.has(other.id) || this.isOrganizer(other) || this.hosting(lobby, other.id) === "room") continue;
          if (sameFolks(other) || keyOfBlock(other)) ids.add(other.id);
        }
      }
      const closing = await this.dropFromRoom(lobby, ids, block);
      if (closing === "not-saved") {
        this.refuse(socket, "not-saved");
        return [];
      }
      if (block) this.sendBlockedCount(socket, block.entries.length === 0);
      return closing;
    });
    await this.closeRemoved(out);
  }

  /**
   * The one way a person leaves a room by force (the organizer's Remove, a server admin's removal), always inside the
   * lobby lock: their seats open (seat token, key and claim codes go with them), a table they hosted loses its host, and
   * with `block` the blocked row and its salt land in the same put as the lobby. "not-saved" when that put fails (the lobby
   * is back as it was). Each is told "removed" before the others see the seat open, so their game still knows it was
   * theirs; the sockets are returned to close after the turn (closing one takes a lobby turn of its own, `closeRemoved`).
   * A started game changes nothing here: a seat that opens in a running game is the host's to take over or give on.
   * `alwaysBroadcast` sends the lobby even when nothing in it changed.
   */
  private async dropFromRoom(
    lobby: LobbyRow | null,
    ids: ReadonlySet<string>,
    block: { next: BlockedPerson[]; salt: string; entries: BlockedPerson[] } | undefined,
    alwaysBroadcast = false,
  ): Promise<RoomSocket[] | "not-saved"> {
    // With a block, also the seats whose holder dropped out and left the roster: the seat's stored key hash or device key
    // hash is the one kept out (hashes the room already holds), so the old seat token cannot bring them back.
    const seatKeptOut = (seat: StoredSeat): boolean =>
      block !== undefined &&
      block.entries.some(
        (e) =>
          (e.ident !== undefined && seat.ident === e.ident) || (e.device !== undefined && seat.device === e.device),
      );
    const seats =
      lobby?.seats.filter((seat) => seat.holder !== undefined && (ids.has(seat.holder) || seatKeptOut(seat))) ?? [];
    // A table's host survives its connection (a dropped host keeps the table), so with a block also the tables hosted by
    // the holder of a seat being kept out lose their host: their old table token opens nothing.
    const gone = new Set([...ids, ...seats.map((seat) => seat.holder!)]);
    const hosted = lobby?.tables?.filter((table) => table.host !== undefined && gone.has(table.host)) ?? [];
    const changesLobby = seats.length + hosted.length > 0;
    const rows = block ? { [BLOCKED_KEY]: block.next, [BLOCK_SALT_KEY]: block.salt } : undefined;
    // The block counts from here, not only once it is stored: a hello that is part-way in sees it before it is let in
    // (`hello` judges again just before admitting). A failed write puts the old row back.
    const was = { blocked: this.blocked, salt: this.blockSalt };
    if (block) {
      this.blocked = block.next;
      this.blockSalt = block.salt;
    }
    const revert = (): "not-saved" => {
      this.blocked = was.blocked;
      this.blockSalt = was.salt;
      return "not-saved";
    };
    if (lobby && changesLobby) {
      const before = this.lobbyBefore(lobby);
      const holders = holdersOf(lobby);
      for (const seat of seats) await this.freeSeat(seat);
      for (const table of hosted) {
        delete table.host;
        delete table.hostTokenHash;
      }
      await this.noteTeams(lobby, holders);
      if (!(await this.saveLobby(before, true, rows))) return revert();
    } else if (rows) {
      try {
        await this.storage.put(rows);
      } catch {
        return revert();
      }
    }
    const closing: RoomSocket[] = [];
    for (const id of ids) {
      const theirs = this.sockets.get(id);
      if (!theirs) continue;
      this.sendSocket(theirs, { v: 1, ch: "room", kind: "closed", reason: "removed" });
      this.sockets.delete(id);
      closing.push(theirs);
    }
    if (lobby && (changesLobby || alwaysBroadcast)) this.broadcastLobby(lobby);
    return closing;
  }

  private async closeRemoved(sockets: readonly RoomSocket[]): Promise<void> {
    for (const theirs of sockets) {
      await this.close(theirs);
      try {
        theirs.close(1000, "removed");
      } catch {
        // Already gone.
      }
    }
  }

  /** The organizer lets everyone the room kept out come back. One row deleted; a count of 0 goes to the host. */
  private async unblockIn(socket: RoomSocket, who: Participant): Promise<void> {
    await this.lobbyLock(async () => {
      const current = this.participants.get(who.id);
      if (!current || !this.isOrganizer(current) || (await this.loadLobby()) === null) {
        return this.refuse(socket, "not-allowed");
      }
      await this.touchHost();
      if (!takeToken(this.lobbyBuckets, who.id, LOBBY_MESSAGE_BURST, 2, this.clock())) {
        return this.refuse(socket, "rate-limited");
      }
      if ((await this.loadBlocked()).length > 0) {
        try {
          await this.storage.delete(BLOCKED_KEY);
        } catch {
          return this.refuse(socket, "not-saved");
        }
        this.blocked = [];
      }
      this.sendBlockedCount(socket);
    });
  }

  /**
   * The organizer names the room or sets its password from the lobby (#1454). Only on a server that offers room
   * passwords, only in a lobby room, and only the organizer; a server that asks a password of every room does not let
   * it be taken away.
   */
  private roomSetIn(
    socket: RoomSocket,
    who: Participant,
    message: Extract<ClientMessage, { kind: "room-set" }>,
  ): Promise<void> {
    return this.lobbyLock(async () => {
      // The role is read again inside the turn, as for the other host-only lobby messages.
      const current = this.participants.get(who.id);
      if (!current) return;
      const meta = await this.loadMeta();
      if (!this.limits.roomPasswords || meta?.code === undefined || !this.isOrganizer(current)) {
        return this.refuse(socket, "not-allowed");
      }
      // Hashing a password is the costly step, so a loop of these is limited like any lobby message.
      if (!takeToken(this.lobbyBuckets, who.id, LOBBY_MESSAGE_BURST, 2, this.clock())) {
        return this.refuse(socket, "rate-limited");
      }
      if (message.password === null && this.limits.roomsNeedPassword) return this.refuse(socket, "password-required");
      // A new password is hashed, so it spends from the same server-wide budget as the door.
      if (typeof message.password === "string" && takeServerHash(this.clock()) > 0) {
        return this.refuse(socket, "rate-limited");
      }
      const changed = await this.changeRoomNameAndPassword({
        ...(message.name === undefined ? {} : { name: message.name }),
        ...(message.password === undefined ? {} : { password: message.password }),
      });
      if (!changed) this.refuse(socket, "bad-message");
    });
  }

  /** Shows a new name or lock to everyone in the lobby and in "Live now". */
  private async announceRoomChange(): Promise<void> {
    const lobby = await this.loadLobby();
    if (lobby) this.broadcastLobby(lobby);
    // The entry names the room and its lock, so it differs from the one last sent and goes out at the next flush.
    this.scheduleListing();
  }

  /** The server's owner changed which mods rooms may use: an open lobby is told, so its switches are right at once. */
  async adminModsChanged(): Promise<void> {
    const lobby = await this.loadLobby();
    if (lobby) this.broadcastLobby(lobby);
  }

  /** The server's admin ends the room: as when its host does, every player keeps the game on their own device. */
  async adminClose(): Promise<boolean> {
    if (!(await this.loadMeta())) return false;
    await this.shutdown("admin");
    return true;
  }

  /**
   * Makes the room: false when it already exists (the caller draws another id). One row, plus the idle alarm. A lobby
   * room also takes its `code` and its own id (the lobby row is written lazily, when the host first changes something).
   */
  async create(
    hostTokenHash: string,
    now: number,
    lobby?: { code: string; roomId: string },
    password?: string,
  ): Promise<boolean> {
    if (await this.loadMeta()) return false;
    // The host's own password (#1454): only a lobby room on a server with room passwords takes one, and one that is blank
    // or too long is not kept (the front door refuses those first when the server asks for a password).
    const stored =
      lobby && this.limits.roomPasswords && roomPasswordUsable(password) ? await hashPassword(password) : undefined;
    const meta: RoomMeta = {
      hostTokenHash,
      createdAt: now,
      ...(lobby ? { code: lobby.code, roomId: lobby.roomId } : {}),
      ...(stored ? { password: stored, ticketKey: toHex(crypto.getRandomValues(new Uint8Array(32))) } : {}),
    };
    await this.storage.put("meta", meta);
    this.meta = meta;
    this.lastHostMessageAt = now;
    await this.storage.setAlarm(now + ROOM_IDLE_MS);
    return true;
  }

  /** Re-registers a socket that outlived the object's memory (hibernation) from its saved participant. */
  restore(socket: RoomSocket): void {
    const participant = socket.getParticipant();
    if (!participant) return;
    this.restoredAny = true;
    this.sockets.set(participant.id, socket);
    this.participants.set(participant.id, participant);
    const have = participant.campaignHave;
    if (have) {
      this.campaignHaves.set(participant.id, {
        v: 1,
        ch: "room",
        kind: "campaign-have",
        runId: have.runId,
        from: participant.id,
        stamp: have.stamp,
        ...(have.seatHint === undefined ? {} : { seatHint: have.seatHint }),
      });
    }
    this.woke = true;
  }

  /** Loads a table's header and stored chunks once per lifetime. */
  private ensureLoaded(table: Table): Promise<void> {
    if (table.loaded) return Promise.resolve();
    let pending = this.loading.get(table.id);
    if (!pending) {
      pending = this.load(table).finally(() => this.loading.delete(table.id));
      this.loading.set(table.id, pending);
    }
    return pending;
  }

  private async load(table: Table): Promise<void> {
    const meta = await this.loadMeta();
    const header = await this.storage.get<{ h: unknown; g?: string; e?: number; sg?: number; a?: true }>(
      headerKey(table.id),
    );
    if (header) {
      if (typeof header.e === "number") table.epoch = header.e;
      const rows = await this.storage.list<StoredChunk>({ prefix: chunkPrefix(table.id, header.sg) });
      const commands: unknown[] = [];
      const checksums: Record<string, string> = {};
      let bytes = 0;
      let persisted = 0;
      // Chunks count only while they run gapless from 0: a missing index ends them, so a hole never shifts the log.
      for (const [key, chunk] of rows) {
        if (key !== chunkKey(table.id, persisted, header.sg) || chunk.sg !== header.sg) break;
        commands.push(...chunk.commands);
        Object.assign(checksums, chunk.checksums);
        // Recount rather than trust a stored figure, which an older build wrote in UTF-16 units.
        bytes += sizeOfAll(chunk.commands);
        persisted += 1;
      }
      table.header = header.h;
      table.gameAdjusted = header.a === true;
      table.hasHeader = true;
      table.gid = header.g;
      table.storeGen = header.sg;
      table.committedGid = header.g;
      table.commands = commands;
      table.checksums = checksums;
      table.bytes = bytes;
      table.persisted = persisted;
      const tail = await this.storage.get<{
        commands: unknown[];
        checksums: Record<string, string>;
        at?: number;
        from?: number;
        sg?: number;
      }>(tailKey(table.id, header.sg));
      table.rewindWatchers = true;
      // The tail row says where it starts: a chunk may have landed over it (its delete failed), so the overlap is
      // skipped, and a tail that starts past what the chunks hold (a hole) is ignored. A row from an older build has no
      // `from`: it started after every chunk row then stored, so those rows count (not only the gapless ones).
      const tailFrom = tail ? (tail.from ?? rows.size * ROOM_CHUNK_COMMANDS) : 0;
      // A tail of another generation belongs to a game the stored header replaced.
      if (tail && tail.sg === header.sg && tailFrom <= commands.length) {
        table.tailAt = tail.at;
        const fresh = tail.commands.slice(commands.length - tailFrom);
        table.commands = [...table.commands, ...fresh];
        table.checksums = { ...table.checksums, ...tail.checksums };
        table.bytes += sizeOfAll(fresh);
      }
      table.tailStored = tail !== undefined;
    }
    if (this.tables.size > 1) {
      const end = await this.storage.get<StoredEnd>(endKey(table.id));
      table.ended = end !== undefined;
      table.outcome = end?.outcome ?? null;
      table.adjusted = end?.adjusted === true;
      table.overflow = end?.overflow ?? false;
    } else {
      table.ended = meta?.ended ?? false;
      table.outcome = meta?.outcome ?? null;
      table.adjusted = meta?.adjusted === true;
      table.overflow = meta?.overflow ?? false;
    }
    if (table.adjusted) table.gameAdjusted = true;
    table.loaded = true;
  }

  /**
   * Lowers the stored-chunk count to `keep` first, then deletes every stored chunk from `keep` up (found by listing,
   * so chunks a failed earlier delete left behind go too): a failed delete never leaves the count high.
   */
  private async dropChunks(table: Table, keep: number): Promise<void> {
    table.persisted = keep;
    const stored = await this.storage.list<StoredChunk>({
      prefix: chunkPrefix(table.id, table.storeGen),
      start: chunkKey(table.id, keep, table.storeGen),
    });
    const keys = [...stored.keys()];
    for (let i = 0; i < keys.length; i += 128) await this.storage.delete(keys.slice(i, i + 128));
  }

  /** Deletes every chunk and the tail row of one generation's slot. */
  private async clearSlot(tableId: string, sg: number | undefined): Promise<void> {
    const stored = await this.storage.list<StoredChunk>({ prefix: chunkPrefix(tableId, sg) });
    const keys = [...stored.keys(), tailKey(tableId, sg)];
    for (let i = 0; i < keys.length; i += 128) await this.storage.delete(keys.slice(i, i + 128));
  }

  /** Deletes the stored tail row, if there is one. */
  private async dropTail(table: Table): Promise<void> {
    // No tail row means no refresh clock: the next batch writes the new remainder at once.
    table.tailAt = undefined;
    if (!table.tailStored) return;
    await this.storage.delete(tailKey(table.id, table.storeGen));
    table.tailStored = false;
  }

  /**
   * Stores a replacement header that is not stored yet; every write of the log's rows starts here. A staged
   * replacement writes its whole log (chunks, tail) under the new generation first and the header last, so a failure
   * anywhere before the header put leaves the previous generation intact and still the one a load follows.
   */
  private async repairHeader(table: Table): Promise<void> {
    if (!table.headerDirty) return;
    if (table.staging) {
      await this.clearSlot(table.id, table.storeGen);
      table.persisted = 0;
      table.tailStored = false;
      await this.writeChunks(table);
      table.tailAt = undefined;
      await this.writeTailRow(table);
    }
    const header = this.headerRow(table);
    // A table that ended again meanwhile leaves the lifecycle to its end (flushLifecycle); otherwise the reopened meta
    // is committed with the header, the single commit point.
    const reopenedMeta = table.staging && table.reopening && !table.ended ? this.reopenedMeta() : undefined;
    if (reopenedMeta) await this.storage.put({ [headerKey(table.id)]: header, meta: reopenedMeta });
    else await this.storage.put(headerKey(table.id), header);
    if (reopenedMeta) {
      this.meta = reopenedMeta;
      // This table's own end row (several tables) goes with the commit (a failed delete is retried by flushLifecycle, which is still dirty).
      if (this.tables.size > 1) await this.storage.delete(endKey(table.id)).catch(() => undefined);
    }
    table.reopening = false;
    table.adjustedDirty = false;
    table.committedGid = table.gid;
    table.headerDirty = false;
    if (table.staging) {
      table.staging = false;
      const prior = table.priorGen;
      table.priorGen = undefined;
      // The switch has committed: the previous game's rows are garbage now, and a failed delete only leaves rows that
      // a load ignores (another generation).
      await this.clearSlot(table.id, prior).catch(() => undefined);
    }
  }

  /** Writes the unfinished tail (commands past the last frozen chunk, with their checksums), overwriting the last. */
  private async writeTail(table: Table): Promise<void> {
    if (!table.loaded || !table.hasHeader) return;
    await this.repairHeader(table);
    await this.writeTailRow(table);
  }

  /** The tail row itself, without the header repair (a staged replacement writes it before its header). */
  private async writeTailRow(table: Table): Promise<void> {
    const first = table.persisted * ROOM_CHUNK_COMMANDS;
    if (table.commands.length <= first) return this.dropTail(table);
    await this.storage.put(tailKey(table.id, table.storeGen), {
      from: first,
      ...(table.storeGen !== undefined ? { sg: table.storeGen } : {}),
      commands: table.commands.slice(first),
      checksums: this.checksumsIn(table, first, table.commands.length),
      at: this.clock(),
    });
    table.tailStored = true;
    table.tailAt = this.clock();
  }

  /** Writes every chunk that has filled since the last write, each once. */
  private async persistChunks(table: Table): Promise<void> {
    await this.repairHeader(table);
    await this.writeChunks(table);
  }

  /** The chunk rows themselves, without the header repair. */
  private async writeChunks(table: Table): Promise<void> {
    let entries: Record<string, StoredChunk> = {};
    let count = 0;
    let wrote = false;
    // `table.persisted` moves only once a put has landed: a failed write must not leave a counted chunk that was
    // never stored (the tail would then start past a hole).
    let next = table.persisted;
    while (table.commands.length >= (next + 1) * ROOM_CHUNK_COMMANDS) {
      const n = next;
      const first = n * ROOM_CHUNK_COMMANDS;
      const commands = table.commands.slice(first, first + ROOM_CHUNK_COMMANDS);
      const checksums: Record<string, string> = {};
      for (const [key, sum] of Object.entries(table.checksums)) {
        const at = Number(key);
        if ((first === 0 ? at >= 0 : at > first) && at <= first + ROOM_CHUNK_COMMANDS) checksums[key] = sum;
      }
      entries[chunkKey(table.id, n, table.storeGen)] = {
        commands,
        checksums,
        bytes: sizeOfAll(commands),
        ...(table.storeGen !== undefined ? { sg: table.storeGen } : {}),
      };
      next += 1;
      count += 1;
      wrote = true;
      if (count === 100) {
        await this.storage.put(entries);
        table.persisted = next;
        entries = {};
        count = 0;
      }
    }
    if (count > 0) {
      await this.storage.put(entries);
      table.persisted = next;
    }
    // A tail row older than the chunks just written is superseded, even when the last flush ended on a 100-chunk
    // batch boundary (count is 0 then).
    if (wrote) await this.dropTail(table);
  }

  private tableOf(id: string): Table | undefined {
    return this.tables.get(id);
  }

  private hostOf(tableId: string): Participant | undefined {
    for (const p of this.participants.values()) if (p.role === "host" && p.table === tableId) return p;
    return undefined;
  }

  private info(table: Table): TableInfo {
    const held = table.unsaved || table.headerDirty;
    return {
      id: table.id,
      hostConnected: this.hostOf(table.id) !== undefined,
      // A header that is not stored yet is not a durable checkpoint: the room claims to hold nothing, so a host that
      // reconnects sends the whole log again instead of trusting memory.
      commands: held ? 0 : table.commands.length,
      ended: table.ended,
      // A header the room has not stored (`headerDirty`) counts only when an earlier one is durable (`committedGid`).
      hasHeader: table.hasHeader && (!table.headerDirty || table.committedGid !== undefined),
      // The admission id is the durable one: a replacement that is only in memory (`unsaved`, `headerDirty`) is no
      // admission yet, so a host whose game is a new admission sees none (and sends its start again), while a host
      // whose game is the committed one sees its own gid with `dirty` and a null checkpoint, and repairs its log.
      ...(table.hasHeader && (held ? table.committedGid : table.gid) !== undefined
        ? { gid: (held ? table.committedGid : table.gid)! }
        : {}),
      checkpoint: held ? null : this.checkpointOf(table),
      ...(table.gameAdjusted || table.adjusted ? { adjusted: true as const } : {}),
      ...(held ? { dirty: true as const } : {}),
    };
  }

  /** The latest stored checksum at or below the command count, so a resuming host can prove its log is this one. */
  private checkpointOf(table: Table): { count: number; sum: string } | null {
    let best = -1;
    for (const key of Object.keys(table.checksums)) {
      const at = Number(key);
      if (at <= table.commands.length && at > best) best = at;
    }
    return best < 0 ? null : { count: best, sum: table.checksums[String(best)]! };
  }

  private rosterList(): Participant[] {
    return [...this.participants.values()].map((p) => this.publicParticipant(p));
  }

  /** A participant as clients see it: the attachment-only `campaignHave`, `seatIdent` and `deviceIdent` are the room's. */
  private publicParticipant({
    campaignHave: _have,
    seatIdent: _ident,
    deviceIdent: _device,
    lang: _lang,
    ...rest
  }: Participant): Participant {
    return rest;
  }

  /**
   * Forgets a participant's have: the map, and the copy in their attachment. `announce` tells everyone (`gone: true`),
   * for a sender that left or released their last seat; a run change or shutdown clears quietly.
   */
  private dropCampaignHave(id: string, announce: boolean): void {
    const have = this.campaignHaves.get(id);
    this.campaignHaves.delete(id);
    const p = this.participants.get(id);
    if (p?.campaignHave) {
      const { campaignHave: _have, ...rest } = p;
      this.setParticipantState(rest);
    }
    if (announce && have) {
      this.broadcast({ v: 1, ch: "room", kind: "campaign-have", runId: have.runId, from: id, stamp: null, gone: true });
    }
  }

  /**
   * What of a have fits the socket attachment, which Cloudflare caps at 2,048 bytes and shares with the participant
   * record. The budget is the JSON's UTF-8 size held to 1,536 (a quarter of headroom for the structured clone's own
   * overhead and two-byte strings). Trim order: the first ancestry entry's `recent` goes first, then the oldest `ancestry` entries, then (only with the ancestry gone) the
   * oldest `recent` writes, so the newest writes are the last thing a stamp loses; a trimmed stamp only makes the comparing
   * client read more copies as diverged, never as ahead or behind. A have that still does not fit is not kept (null), and
   * the relay and the in-memory map carry on regardless.
   */
  private attachableHave(who: Participant, have: CampaignHave): Participant["campaignHave"] | null {
    const { campaignHave: _old, ...base } = who;
    const fits = (stamp: CampaignHave["stamp"]) =>
      encoder.encode(JSON.stringify({ ...base, campaignHave: { runId: have.runId, stamp, seatHint: have.seatHint } }))
        .byteLength <= ATTACHMENT_BUDGET_BYTES;
    let stamp = have.stamp;
    if (stamp !== null) {
      // The first hop's recent writes only widen what a stamp can prove, so they are the cheapest thing to lose.
      let ancestry = [...stamp.ancestry];
      if (!fits({ ...stamp, ancestry })) {
        ancestry = ancestry.map(({ recent: _recent, ...entry }) => entry);
      }
      while (!fits({ ...stamp, ancestry }) && ancestry.length > 0) ancestry.pop();
      stamp = { ...stamp, ancestry };
      if (stamp.recent) {
        const recent = [...stamp.recent];
        while (!fits({ ...stamp, recent }) && recent.length > 0) recent.pop();
        stamp = { ...stamp, recent };
      }
    }
    if (!fits(stamp)) return null;
    return { runId: have.runId, stamp, ...(have.seatHint === undefined ? {} : { seatHint: have.seatHint }) };
  }

  // ----------------------------------------------------------------------------------------------------------
  // Sending

  private sendTo(id: string, message: ServerMessage): void {
    const socket = this.sockets.get(id);
    if (socket) this.sendSocket(socket, message);
  }

  private sendSocket(socket: RoomSocket, message: ServerMessage): void {
    try {
      socket.send(JSON.stringify(message));
    } catch {
      // A socket that cannot take a message is closing; its close event removes it.
    }
  }

  private broadcast(message: ServerMessage, except?: string): void {
    const text = JSON.stringify(message);
    for (const [id, socket] of this.sockets) {
      if (id === except) continue;
      try {
        socket.send(text);
      } catch {
        // As above.
      }
    }
  }

  private broadcastRoster(): void {
    const participants = this.rosterList();
    const holders = new Set<string>();
    for (const seat of this.lobby?.seats ?? []) if (seat.holder) holders.add(seat.holder);
    const watching = participants.filter((p) => p.role === "watcher" && !holders.has(p.id));
    let perTable: Record<string, number> | undefined;
    if (this.epic()) {
      perTable = {};
      for (const id of this.tables.keys()) {
        perTable[id] = watching.filter((p) => p.follow === undefined || p.follow.includes(id)).length;
      }
    }
    this.broadcast({
      v: 1,
      ch: "room",
      kind: "roster",
      participants,
      // A seat holder plays; only the others watch (read from the lobby in memory: before it loads, all count).
      watchers: watching.length,
      ...(perTable ? { watching: perTable } : {}),
    });
  }

  /** Whether the participant receives a table's log: a `follow` list names the tables, none means all. */
  private follows(id: string, tableId: string): boolean {
    const follow = this.participants.get(id)?.follow;
    if (follow === undefined || follow.includes(tableId)) return true;
    // A seat holder always gets its own table, so it cannot drop out of its own game by unfollowing.
    return this.lobby?.seats.some((seat) => seat.holder === id && this.seatTable(seat) === tableId) ?? false;
  }

  /** A game message to everyone following the table, except one participant (the table's host, which sent it). */
  private sendGame(tableId: string, message: ServerMessage, except?: string): void {
    const text = JSON.stringify(message);
    for (const [id, socket] of this.sockets) {
      if (id === except || !this.follows(id, tableId)) continue;
      try {
        socket.send(text);
      } catch {
        // A socket that cannot take a message is closing.
      }
    }
  }

  private broadcastTable(table: Table): void {
    this.broadcast({ v: 1, ch: "room", kind: "table", table: this.info(table) });
  }

  private checksumsIn(table: Table, after: number, upTo: number): Record<string, string> {
    const out: Record<string, string> = {};
    for (const [key, sum] of Object.entries(table.checksums)) {
      const at = Number(key);
      // A range starting at 0 includes the baseline checksum keyed "0"; later ranges start after their boundary.
      if ((after <= 0 ? at >= 0 : at > after) && at <= upTo) out[key] = sum;
    }
    return out;
  }

  /**
   * The table's log to one socket in parts: a `log` with the header and the first commands up to about
   * `LOG_PART_BYTES`, `commands` batches for the rest, then `end` if the table ended. No part nears the WebSocket cap.
   */
  private sendLog(socket: RoomSocket, table: Table): void {
    const commands = table.commands;
    let used = PART_ENVELOPE_BYTES + sizeOf(table.header);
    let index = 0;
    let first = true;
    do {
      const from = index;
      const part: unknown[] = [];
      while (index < commands.length) {
        const size = sizeOf(commands[index]) + 1;
        if (part.length > 0 && used + size > LOG_PART_BYTES) break;
        part.push(commands[index]);
        used += size;
        index += 1;
      }
      // The part's checksums ride in the same frame, so they count against its budget too.
      let checksums = this.checksumsIn(table, from, index);
      let sumBytes = sizeOf(checksums);
      while (part.length > 1 && used + sumBytes > LOG_PART_BYTES) {
        index -= 1;
        used -= sizeOf(part.pop()) + 1;
        checksums = this.checksumsIn(table, from, index);
        sumBytes = sizeOf(checksums);
      }
      if (first) {
        this.sendSocket(socket, {
          v: 1,
          ch: "game",
          kind: "log",
          table: table.id,
          header: table.header,
          commands: part,
          checksums,
          epoch: table.epoch,
          ...(table.gameAdjusted || table.adjusted ? { adjusted: true as const } : {}),
          ...(commands.length > index ? { total: commands.length } : {}),
        });
        first = false;
      } else {
        this.sendSocket(socket, {
          v: 1,
          ch: "game",
          kind: "commands",
          table: table.id,
          from,
          commands: part,
          ...(Object.keys(checksums).length > 0 ? { checksums } : {}),
        });
      }
      used = PART_ENVELOPE_BYTES;
    } while (index < commands.length);
    if (table.ended)
      this.sendSocket(socket, {
        v: 1,
        ch: "game",
        kind: "end",
        table: table.id,
        outcome: table.outcome,
        ...(table.adjusted ? { adjusted: true as const } : {}),
      });
  }

  /** The log to everyone but the table's host. */
  private broadcastLog(table: Table, hostId: string): void {
    for (const [id, socket] of this.sockets)
      if (id !== hostId && this.follows(id, table.id)) this.sendLog(socket, table);
  }

  /** Asks the table's host for what the room lacks from `from`, once per gap. */
  private askResend(tableId: string, from: number): void {
    const host = this.hostOf(tableId);
    if (!host || this.resendAsked.has(tableId)) return;
    this.resendAsked.add(tableId);
    this.sendTo(host.id, { v: 1, ch: "game", kind: "resend", table: tableId, from });
  }

  // ----------------------------------------------------------------------------------------------------------
  // Incoming

  /** One text frame from a socket. Never throws on a bad frame; it answers `refused`. */
  async message(socket: RoomSocket, data: string | ArrayBuffer): Promise<void> {
    if (typeof data !== "string") return this.refuse(socket, "bad-message");
    // The keepalive (#1419): Cloudflare's auto-response usually answers it before the room wakes; this covers the rest.
    if (data === ROOM_PING) {
      try {
        socket.send(ROOM_PONG);
      } catch {
        // Closing.
      }
      return;
    }
    const participant = socket.getParticipant();
    const bytes = encoder.encode(data).byteLength;
    if (bytes > MAX_LOG_BYTES) return this.refuse(socket, "too-large");
    // Only a host may send a start or log, so everyone else is held to the ordinary cap before anything is parsed.
    if (participant?.role !== "host" && bytes > this.limits.maxMessageBytes) return this.refuse(socket, "too-large");
    const message = parseClientMessage(data);
    if (!message) return this.refuse(socket, "bad-message");

    if (message.ch === "room" && message.kind === "hello") return this.hello(socket, message);
    if (!participant) return this.refuse(socket, "bad-message");
    if (!this.participants.has(participant.id)) {
      // An attachment the room does not know (a replaced host's socket still closing): not part of this room.
      this.refuse(socket, "not-allowed");
      socket.close(1008, "not in the room");
      return;
    }
    this.sockets.set(participant.id, socket);
    // The room's own record is current (a promotion to table host is not yet on an old attachment's copy).
    let who = this.participants.get(participant.id)!;
    if (message.ch === "room" && message.kind === "latency") return this.latency(who, message.ms);
    // An anonymous watch-link watcher (#1021) only watches: it may change what it follows, and nothing else.
    if (who.watchOnly && !(message.ch === "room" && message.kind === "follow")) {
      return this.refuse(socket, "not-allowed");
    }
    await this.loadLobby(); // So `tables` holds every Epic table before a message names one.
    // A ready check that ran out while the room slept (or since the last message) ends before anything else is judged.
    await this.loadReady();
    this.readyExpire();
    if (this.woke) {
      this.woke = false;
      const lobby = await this.loadLobby();
      if (lobby) this.broadcastLobby(lobby);
    }
    // The record is read again after those awaits: a hand-over committed during them may have demoted the sender, and the
    // host-only paths below (room-close, plan, activity, pod) check its role outside any lobby turn.
    const fresh = this.participants.get(participant.id);
    if (!fresh) {
      this.refuse(socket, "not-allowed");
      socket.close(1008, "not in the room");
      return;
    }
    who = fresh;

    if (message.ch === "room" && message.kind === "room-close") {
      // Only the room's host (the organizer in an Epic room) closes it.
      if (!this.isOrganizer(who)) return this.refuse(socket, "not-allowed");
      return this.shutdown("host");
    }
    if (message.ch === "chat") return this.say(socket, who, message.text, message.cid);
    if (message.ch === "pod") return this.pod(socket, who, message);
    // Succession (#884): the four host-* messages are lobby messages (rate limited, one lobby turn). Without the room's
    // `hostMigration` flag they are refused as before.
    if (
      message.ch === "room" &&
      !this.limits.hostMigration &&
      (message.kind === "host-order" ||
        message.kind === "host-handoff" ||
        message.kind === "host-claim" ||
        message.kind === "host-ready" ||
        message.kind === "host-decline")
    ) {
      return this.refuse(socket, "not-allowed");
    }
    if (message.ch === "room" && message.kind === "host-activity") return this.hostActivity(socket, who, message);
    if (message.ch === "room" && message.kind === "villain-cursor") return this.villainCursor(socket, who, message);
    if (message.ch === "room" && message.kind === "table-plan") return this.tablePlan(socket, who, message);
    if (message.ch === "room" && message.kind === "ready-check-start") return this.readyStart(socket, who);
    if (message.ch === "room" && message.kind === "ready-check-answer") return this.readyAnswer(socket, who, message);
    if (message.ch === "room" && message.kind === "ready-check-cancel") return this.readyCancel(socket, who, message);
    if (message.ch === "room" && message.kind === "campaign-copy") return this.campaignCopyIn(socket, who, message);
    if (message.ch === "room" && message.kind === "room-set") return this.roomSetIn(socket, who, message);
    if (message.ch === "room" && message.kind === "participant-remove") return this.removeIn(socket, who, message);
    if (message.ch === "room" && message.kind === "participants-unblock") return this.unblockIn(socket, who);
    if (message.ch === "room" && message.kind === "campaign-between")
      return this.campaignBetweenIn(socket, who, message);
    if (
      message.ch === "room" &&
      (message.kind === "campaign-answer" || message.kind === "campaign-edit" || message.kind === "campaign-mark")
    ) {
      return this.campaignRequestIn(socket, who, message);
    }
    if (message.ch === "room" && message.kind === "campaign-result") return this.campaignResultIn(socket, who, message);
    if (message.ch === "room" && message.kind === "campaign-have") return this.campaignHaveIn(socket, who, message);
    if (message.ch === "room" && message.kind === "follow") return this.follow(socket, who, message.tables);
    if (message.ch === "room") return this.lobbyMessage(socket, who, message);
    if (message.kind === "propose" || message.kind === "request") return this.fromSeat(socket, who, message);
    if (
      message.kind === "proposal-refused" ||
      message.kind === "proposal-accepted" ||
      message.kind === "request-answer"
    ) {
      return this.answerSeat(socket, who, message);
    }
    const table = this.tableOf(message.table);
    if (who.role !== "host" || who.table !== message.table || !table) {
      return this.refuse(socket, "not-allowed");
    }
    // The same freeze holds the host's own batches: its late ones are refused, and it resends if the offer ends unclaimed.
    if (this.frozen(table.id)) return this.refuse(socket, "handing-over");
    // A phase's cursor belongs to the game it was shown in: a new game, a rewound one or a finished one has none.
    if (message.kind === "start" || message.kind === "rewind" || message.kind === "end") {
      this.clearCursor(message.table, participant.id);
    }
    const isLog = message.kind === "start" || message.kind === "log";
    if (bytes > this.limits.maxMessageBytes && !isLog) return this.refuse(socket, "too-large");
    // Several tables: the room's end needs every table's state, so a message-driven wake loads them all.
    if (this.tables.size > 1) for (const t of this.tables.values()) await this.ensureLoaded(t);
    else await this.ensureLoaded(table);
    await this.touchHost();
    // A start or log built from a lobby revision is admitted in one lobby turn, from the revision check to the header
    // write: a grant in flight (it awaits a hash) saves its revision inside its own turn, so it either lands before the
    // check (the start is refused `lobby-changed`) or queues behind the install, never between the two (#881's
    // compare-and-swap). Everything else runs as before.
    if (isLog && "lobbyRev" in message && message.lobbyRev !== undefined) {
      await this.lobbyLock(async () => {
        // The host may have left while this waited.
        const current = this.participants.get(who.id);
        if (!current) return;
        await this.game(socket, current, table, message, true);
      });
      return;
    }
    await this.game(socket, who, table, message);
  }

  /**
   * A participant's measured ping (#1419): kept on its record and sent with the roster, at most once a window each. The
   * client rates itself (`latencyWorthReporting`); a client that does not costs at most one roster per window, which the
   * window bounds.
   */
  private latency(who: Participant, ms: number): void {
    const now = this.clock();
    const last = this.latencyAt.get(who.id);
    if (last !== undefined && now - last < LATENCY_REPORT_MIN_MS) return;
    this.latencyAt.set(who.id, now);
    const ping = Math.round(ms);
    if (who.ping === ping) return;
    this.setParticipantState({ ...who, ping });
    this.broadcastRoster();
  }

  private refuse(
    socket: RoomSocket,
    reason: Refusal,
    ask: {
      pid?: number | undefined;
      rid?: number | undefined;
      ref?: number | undefined;
      gid?: string | undefined;
    } = {},
  ): void {
    this.sendSocket(socket, {
      v: 1,
      ch: "room",
      kind: "refused",
      reason,
      ...(ask.pid === undefined ? {} : { pid: ask.pid }),
      ...(ask.rid === undefined ? {} : { rid: ask.rid }),
      ...(ask.ref === undefined ? {} : { ref: ask.ref }),
      ...(ask.gid === undefined ? {} : { gid: ask.gid }),
    });
    // A planned hand-over's freeze is a normal state, not noise (#884): its refusals never close a socket.
    if (reason === "handing-over") return;
    if (!HARD_REFUSALS.has(reason)) {
      const now = this.clock();
      const seen = this.softRefusals.get(socket);
      const window = seen && now - seen.since < SOFT_REFUSAL_WINDOW_MS ? seen : { n: 0, since: now };
      window.n += 1;
      this.softRefusals.set(socket, window);
      if (window.n >= SOFT_REFUSAL_LIMIT) {
        try {
          socket.close(1008, "too many refusals");
        } catch {
          // Already gone.
        }
      }
      return;
    }
    const count = (this.refusals.get(socket) ?? 0) + 1;
    this.refusals.set(socket, count);
    if (count >= MAX_ROOM_REFUSALS) {
      try {
        socket.close(1008, "too many refusals");
      } catch {
        // Already gone.
      }
    }
  }

  /** Notes a host message; the stamp is stored at most once an hour, so a command writes nothing. */
  private async touchHost(): Promise<void> {
    const now = this.clock();
    this.lastHostMessageAt = now;
    const meta = this.meta;
    if (meta && now - (meta.lastHostAt ?? meta.createdAt) >= STAMP_EVERY_MS) {
      await this.saveMeta({ lastHostAt: now });
      this.listingForce = true;
      this.scheduleListing();
    }
  }

  /** Drops a replaced host's connection (a returning host takes its table back) and stores its table's tail. */
  private async replaceHost(old: Participant | undefined): Promise<void> {
    if (!old) return;
    const oldSocket = this.sockets.get(old.id);
    this.participants.delete(old.id);
    this.sockets.delete(old.id);
    try {
      oldSocket?.clearParticipant();
      oldSocket?.close(4000, "replaced");
    } catch {
      // Already gone.
    }
    const table = old.table ? this.tableOf(old.table) : undefined;
    if (table) await this.writeTail(table).catch(() => undefined); // a failed write must not keep the new host out
  }

  /**
   * Whether a presented seat token opens a held seat, or the seat key is the one a seat's holder proved (their other
   * device, #886): such a player is let in even when the room is full.
   */
  private holdsSeat(lobby: LobbyRow | null, hashes: readonly string[], ident: string | undefined): boolean {
    if (!lobby) return false;
    if (ident !== undefined && this.seatsOfIdent(lobby, ident).length > 0) return true;
    return lobby.seats.some((seat) => seat.tokenHash !== undefined && hashes.includes(seat.tokenHash));
  }

  /** A live claim code opens a full room to the device about to use it (#886). A try spends from the room's guesses. */
  private async codeAdmits(lobby: LobbyRow | null, typed: string | undefined): Promise<boolean> {
    if (!lobby || typed === undefined) return false;
    const holder = await this.codeHolder(lobby, typed, this.clock());
    return holder !== "bad-code" && holder !== "rate-limited";
  }

  /**
   * Whether a hello that holds no place in a locked room brings a good ticket from the room's door (#1454), answering
   * the socket when it does not. A client that never says `room-password` cannot go to the door and would reconnect
   * forever on that refusal, so it gets the `full` one, which every build treats as final. Anything else without a
   * ticket the room's current key signs, unexpired and for this room, is refused `room-password` and the client goes to
   * the door. Nothing here hashes, so a flood of these costs the room one HMAC each.
   */
  private async passwordAdmits(
    socket: RoomSocket,
    message: Extract<ClientMessage, { kind: "hello" }>,
  ): Promise<boolean> {
    if (!message.caps.includes("room-password")) {
      this.refuse(socket, "full");
      socket.close(1013, "full");
      return false;
    }
    if (message.roomTicket !== undefined && (await this.ticketGood(message.roomTicket))) return true;
    this.refuse(socket, "room-password");
    socket.close(1008, "room password");
    return false;
  }

  /** Whether a ticket was signed by this room's current key for this room and has not run out. Constant-time MAC check. */
  private async ticketGood(ticket: string): Promise<boolean> {
    const meta = await this.loadMeta();
    if (!meta?.ticketKey || !meta.code || !meta.roomId) return false;
    const [expires, mac, ...rest] = ticket.split(".");
    if (rest.length > 0 || expires === undefined || mac === undefined || !/^\d{1,16}$/.test(expires)) return false;
    const expiresAt = Number(expires);
    if (!(expiresAt > this.clock())) return false;
    const given = fromBase64Url(mac);
    if (!given) return false;
    const key = await ticketHmac(meta.ticketKey, "verify");
    return crypto.subtle.verify("HMAC", key, given, ticketMessage(meta.code, meta.roomId, expiresAt));
  }

  /** The room's ticket key, made and kept the first time it is needed (a room stored before tickets has none yet). */
  private async ensureTicketKey(): Promise<string | null> {
    const meta = await this.loadMeta();
    if (!meta) return null;
    if (meta.ticketKey) return meta.ticketKey;
    // Another caller may have made it while this one waited.
    const key = toHex(crypto.getRandomValues(new Uint8Array(32)));
    const current = this.meta ?? meta;
    if (current.ticketKey) return current.ticketKey;
    this.meta = { ...current, ticketKey: key };
    await this.storage.put("meta", this.meta);
    return key;
  }

  /**
   * The room's door (#1454, `RoomDoorRequest`): a typed password in, a ticket out. The address says where the request
   * came from when the server knows (a Durable Object is told by the Worker). Tries are paid in this order, and a refused
   * one stops there: the address's own bucket (`rate-limited`), then the room's (only charged for an address that may
   * try), then the whole server's hash budget (`room-busy`), and only then is anything hashed.
   */
  async door(password: unknown, address: string | undefined): Promise<DoorAnswer> {
    const meta = await this.loadMeta();
    if (!meta || !this.limits.roomPasswords) return { status: 404, body: { reason: "not-found" } };
    if (meta.code === undefined) return { status: 409, body: { reason: "watch-only" } };
    if (!roomPasswordInRange(password)) return { status: 400, body: { reason: "bad-request" } };
    const stored = meta.password;
    if (stored) {
      // A blank password is none anyone could have set: refused without a hash or a try.
      if (!roomPasswordUsable(password)) return { status: 401, body: { reason: "wrong-password" } };
      const now = this.clock();
      this.trimDoorBuckets(now);
      const mine =
        address === undefined ||
        takeToken(
          this.passwordGuessBuckets,
          `ip:${clientKey(address)}`,
          PASSWORD_GUESS_BURST,
          1 / PASSWORD_GUESS_REFILL_SECONDS,
          now,
        );
      if (!mine) {
        const retryAfterMs = waitForToken(
          this.passwordGuessBuckets,
          `ip:${clientKey(address!)}`,
          1 / PASSWORD_GUESS_REFILL_SECONDS,
        );
        return { status: 429, body: { reason: "rate-limited", retryAfterMs } };
      }
      if (
        !takeToken(
          this.passwordGuessBuckets,
          "room",
          ROOM_PASSWORD_GUESS_BURST,
          1 / ROOM_PASSWORD_GUESS_REFILL_SECONDS,
          now,
        )
      ) {
        const retryAfterMs = waitForToken(this.passwordGuessBuckets, "room", 1 / ROOM_PASSWORD_GUESS_REFILL_SECONDS);
        return { status: 429, body: { reason: "room-busy", retryAfterMs } };
      }
      const serverWait = takeServerHash(now);
      if (serverWait > 0) return { status: 429, body: { reason: "room-busy", retryAfterMs: serverWait } };
      const right = await passwordMatches(stored, password);
      // The password was set again while it was hashed: this answer was for the old one.
      if (!right || (this.meta ?? meta).password !== stored) return { status: 401, body: { reason: "wrong-password" } };
    }
    const keyHex = await this.ensureTicketKey();
    if (!keyHex) return { status: 404, body: { reason: "not-found" } };
    const current = this.meta ?? meta;
    if (current.password !== stored) return { status: 401, body: { reason: "wrong-password" } };
    const expiresAt = this.clock() + ROOM_TICKET_LIFETIME_MS;
    const mac = await crypto.subtle.sign(
      "HMAC",
      await ticketHmac(keyHex, "sign"),
      ticketMessage(current.code ?? meta.code, current.roomId ?? meta.roomId ?? "", expiresAt),
    );
    // The key may have been replaced while this signed: such a ticket is already dead, so the player is sent round again.
    if ((this.meta ?? meta).ticketKey !== keyHex) return { status: 401, body: { reason: "wrong-password" } };
    return { status: 200, body: { ticket: `${expiresAt}.${toBase64Url(new Uint8Array(mac))}`, expiresAt } };
  }

  /** Forgets address buckets nobody needs, so a flood of addresses cannot hold memory. */
  private trimDoorBuckets(now: number): void {
    if (this.passwordGuessBuckets.size > PASSWORD_GUESS_ADDRESSES) {
      for (const [id, bucket] of this.passwordGuessBuckets) {
        if (
          id !== "room" &&
          bucket.tokens + (now - bucket.at) / 1000 / PASSWORD_GUESS_REFILL_SECONDS >= PASSWORD_GUESS_BURST
        ) {
          this.passwordGuessBuckets.delete(id);
        }
      }
    }
    // Hard bound: past twice the cap (many fresh addresses at once) the oldest address buckets go, the room's stays.
    if (this.passwordGuessBuckets.size > PASSWORD_GUESS_ADDRESSES * 2) {
      for (const id of [...this.passwordGuessBuckets.keys()]) {
        if (this.passwordGuessBuckets.size <= PASSWORD_GUESS_ADDRESSES) break;
        if (id !== "room") this.passwordGuessBuckets.delete(id);
      }
    }
  }

  private async hello(socket: RoomSocket, message: Extract<ClientMessage, { kind: "hello" }>): Promise<void> {
    if (socket.getParticipant()) return this.refuse(socket, "bad-message");
    const meta = await this.loadMeta();
    if (!meta) return socket.close(1011, "no such room");
    const presentedHash = message.token === undefined ? undefined : await sha256Hex(message.token);
    let isRoomToken = presentedHash !== undefined && presentedHash === meta.hostTokenHash;
    // A lobby room needs a name from everyone; any other room ignores `hello.name`, as watching always did.
    const lobbyRoom = meta.code !== undefined;
    const given = lobbyRoom ? clip(cleanText(message.name ?? "").replace(/\s+/g, " "), MAX_NAME_LENGTH).trim() : "";
    // A watch link's socket (`#watch=`, the Discord "Watch live" button) asks only to watch (`caps: ["watch"]`) and, in
    // builds up to 1.0.0, says no name: it is let in as a read-only watcher under a stand-in name rather than refused,
    // or a room game could never be watched from its link (#1021). Anyone else, or anyone holding a token, still needs
    // a name.
    const anonymousWatcher =
      lobbyRoom &&
      !hasVisible(given) &&
      message.token === undefined &&
      (message.seatTokens ?? []).length === 0 &&
      (message.tableTokens ?? []).length === 0 &&
      message.caps.length > 0 &&
      message.caps.includes("watch") &&
      message.caps.every((cap) => cap === "watch" || cap === "room-password");
    const name = anonymousWatcher ? WATCH_LINK_NAME : given;
    if (lobbyRoom && !hasVisible(name)) {
      this.refuse(socket, "name-required");
      socket.close(1008, "name required");
      return;
    }
    const device = cleanDevice(message.device);
    // The host's language goes in the room's listing (#1598); kept on the participant, so a woken room still has it.
    const lang = typeof message.lang === "string" && LIVE_LANG_PATTERN.test(message.lang) ? message.lang : undefined;
    const seatHashes = lobbyRoom ? await Promise.all((message.seatTokens ?? []).map(sha256Hex)) : [];
    // Only the hash is kept: the key itself stays with the player's devices (#886).
    const seatIdent =
      lobbyRoom && !anonymousWatcher && message.seatKey !== undefined ? await sha256Hex(message.seatKey) : undefined;
    // The same for the device's key (#1598), also from an anonymous watcher: a person kept out cannot watch either.
    const deviceIdent = lobbyRoom && message.deviceKey !== undefined ? await sha256Hex(message.deviceKey) : undefined;
    const lobby = await this.loadLobby();
    // Host succession (#884): once the root slot has a token of its own (a hand-over minted it), only that one opens it
    // and the original is revoked. Without `hostMigration` the lobby never has one, and nothing here applies.
    const hostingRow = this.limits.hostMigration && lobby ? lobby.hosting?.[this.rootSlot()] : undefined;
    if (hostingRow?.tokenHash !== undefined && presentedHash !== undefined) {
      isRoomToken = tokenOpensSlot(hostingRow, meta.hostTokenHash, presentedHash);
    }
    // An Epic table's host token (only a lobby in Epic mode has any): the sender hosts that table, and only that one.
    let tokenTable: string | undefined;
    let tableHashes: string[] = [];
    if (!isRoomToken && lobby?.settings.mode === "epic" && lobby.tables && message.tableTokens?.length) {
      const hashes = await Promise.all(message.tableTokens.map(sha256Hex));
      tableHashes = hashes;
      tokenTable = lobby.tables.find((t) => t.hostTokenHash !== undefined && hashes.includes(t.hostTokenHash))?.id;
    }
    // Someone the host put out and kept out is turned away before anything else, whatever token, key or code they bring
    // (the host's own tokens are exempt, so a block on a shared address never locks the host out). Told as the removal was.
    // A table's host token proves who hosts that table, as a seat does: it is spared an address match, never a key's.
    const judgedKept = (): Promise<{ kept: boolean; judged: BlockedPerson[] }> =>
      this.keptOut(
        socket,
        seatIdent,
        deviceIdent,
        tokenTable !== undefined || this.holdsSeat(this.lobby ?? lobby, seatHashes, seatIdent),
      );
    const turnAwayKept = (): void => {
      this.sendSocket(socket, { v: 1, ch: "room", kind: "closed", reason: "removed" });
      socket.close(1008, "removed");
    };
    const judgesKept = (): boolean => lobbyRoom && !isRoomToken;
    // The row the first judgment read (null: none yet, as when the room's token was still good): `admit` judges again if a
    // block landed since, or if there was no judgment (see there).
    let judgedAgainst: BlockedPerson[] | null = null;
    if (judgesKept()) {
      const first = await judgedKept();
      if (first.kept) return turnAwayKept();
      judgedAgainst = first.judged;
    }
    // A locked room asks its password of anyone who holds no place in it, before any room is made for them (#1454).
    if (meta.password && !isRoomToken && tokenTable === undefined && !this.holdsSeat(lobby, seatHashes, seatIdent)) {
      if (!(await this.passwordAdmits(socket, message))) return;
    }
    for (const table of this.tables.values()) await this.ensureLoaded(table);
    // A latched adjusted whose header write failed is retried before anyone is welcomed with the table.
    await this.flushAdjusted();

    // A valid host token (the room's, or a table's) is always let in, whatever the room holds, and takes the old host
    // socket's place. The participant is built and inserted in the same step as the replacement, so nothing can slip
    // between them.
    let follow: string[] | undefined;
    let you!: Participant;
    let full = false;
    let kept = false;
    const admit = async (): Promise<void> => {
      if (isRoomToken) {
        await this.replaceHost(this.organizerOf());
        // A hand-over's claimant that hosted a table brings it along: its old table-host connection gives way to the new one.
        const brought = this.epic() ? lobby?.organizerTable : undefined;
        if (brought !== undefined) await this.replaceHost(this.hostOf(brought));
      } else if (tokenTable !== undefined) await this.replaceHost(this.hostOf(tokenTable));
      else if (
        this.participants.size >= this.limits.maxParticipants &&
        !this.holdsSeat(lobby, seatHashes, seatIdent) &&
        !(await this.codeAdmits(lobby, lobbyRoom ? message.seatCode : undefined)) &&
        // Again: this player's earlier claim may have been stored, and the code spent, while the code was looked at.
        !this.holdsSeat(lobby, seatHashes, seatIdent)
      ) {
        full = true;
        return;
      }
      // A replacement header the room could not store yet is retried before the welcome says what each table holds.
      for (const t of this.tables.values()) await this.repairHeader(t).catch(() => undefined);
      // A block that landed while this hello waited (password, header, code) is judged now; the loop ends only when no
      // block has changed since the last judgment, and the participant is inserted in the same turn as that last check.
      while (judgesKept() && judgedAgainst !== this.blocked) {
        const again = await judgedKept();
        judgedAgainst = again.judged;
        if (again.kept) {
          kept = true;
          return;
        }
      }
      // Read after the awaits above (a lobby-set may have switched the mode during them), as the hello always did.
      const epic = this.epic();
      const hosted = isRoomToken ? (epic ? lobby?.organizerTable : FIRST_TABLE) : tokenTable;
      if (Array.isArray(message.follow)) {
        if (message.follow.every((t) => this.tables.has(t))) follow = [...new Set(message.follow)];
        else this.refuse(socket, "no-such-table");
      }
      you = {
        id: randomId(),
        role: isRoomToken || tokenTable !== undefined ? "host" : "watcher",
        ...(hosted !== undefined ? { table: hosted } : {}),
        ...(isRoomToken && epic ? { organizer: true as const } : {}),
        ...(lobbyRoom ? { name, ...(message.build ? { build: message.build } : {}) } : {}),
        ...(device ? { device } : {}),
        ...(lang ? { lang } : {}),
        ...(follow ? { follow } : {}),
        ...(anonymousWatcher ? { watchOnly: true as const } : {}),
        ...(seatIdent !== undefined ? { seatIdent } : {}),
        ...(deviceIdent !== undefined ? { deviceIdent } : {}),
        // Can answer a ready check (#1490): one flag in the attachment, so a woken room still knows.
        ...(lobbyRoom && message.caps.includes("ready-check") ? { readyCheck: true as const } : {}),
      };
      socket.setParticipant(you);
      this.sockets.set(you.id, socket);
      this.participants.set(you.id, you);
      this.joining.add(you.id);
    };
    let turnedAway = false;
    if (isRoomToken && this.limits.hostMigration && lobbyRoom) {
      // Host succession (#884): the hash was judged before the awaits above, and a hand-over may have committed since
      // (even the first one, when there was no row to see). It is judged again inside a lobby turn, together with the
      // replacement and the insertion, so a revoked token is never welcomed as host and never closes the new host's
      // socket; it is let in as a plain participant (and meets the `full` check) instead.
      await this.lobbyLock(async () => {
        isRoomToken = tokenOpensSlot(this.lobby?.hosting?.[this.rootSlot()], meta.hostTokenHash, presentedHash!);
        // The token no longer counts (a hand-over revoked it since the password was judged): this joiner holds no place
        // in the room, so a locked room asks its password now, by the room's current word and seats.
        const current = this.meta ?? meta;
        if (!isRoomToken && current.password && !this.holdsSeat(this.lobby ?? lobby, seatHashes, seatIdent)) {
          if (!(await this.passwordAdmits(socket, message))) {
            turnedAway = true;
            return;
          }
        }
        await admit();
        // The host is back (inside the grace) or arrived (after a hand-over): the vacancy and the reattach window end.
        if (isRoomToken && this.lobby && !full)
          await this.hostArrived(this.lobby, this.rootSlot()).catch(() => undefined);
      });
    } else {
      await admit();
    }
    if (turnedAway) return;
    if (kept) return turnAwayKept();
    if (full) {
      this.refuse(socket, "full");
      socket.close(1013, "full");
      return;
    }
    const hostedTable = tokenTable;
    if (hostedTable !== undefined) {
      // The table was found before the lobby turn: a queued lobby-set may since have replaced the tables or rotated this
      // table's token, so the table and its hash are looked up again inside the turn. A token that no longer opens it,
      // or a host the row cannot record, leaves the joiner no host (two hosts of one table must not exist).
      const refusal = await this.lobbyLock(async (): Promise<Refusal | null> => {
        const current = this.lobby;
        const stored = current?.tables?.find((t) => t.id === hostedTable);
        if (!current || !stored || stored.hostTokenHash === undefined || !tableHashes.includes(stored.hostTokenHash)) {
          return "bad-table-host";
        }
        // Host succession (#884): the table's host is back inside the grace, or arrived after a hand-over, so its vacancy
        // and reattach window end in the same write that records it.
        const arrived = this.limits.hostMigration ? withHostPresent(current.hosting, hostedTable) : current.hosting;
        if (stored.host === you.id && arrived === current.hosting) {
          if (current.hosting?.[hostedTable]?.vacantAt !== undefined) this.broadcastHostState(current, hostedTable);
          return null;
        }
        const before = this.lobbyBefore(current);
        stored.host = you.id;
        if (arrived) current.hosting = arrived;
        this.collected.delete(hostedTable);
        if (!(await this.saveLobby(before))) return "not-saved";
        if (this.limits.hostMigration) this.broadcastHostState(current, hostedTable);
        return null;
      });
      if (refusal) {
        this.participants.delete(you.id);
        this.sockets.delete(you.id);
        try {
          socket.clearParticipant();
        } catch {
          // The socket is closing.
        }
        this.refuse(socket, refusal);
        socket.close(1013, "table host not saved");
        return;
      }
    }

    this.sendSocket(socket, {
      v: 1,
      ch: "room",
      kind: "welcome",
      you: this.publicParticipant(you),
      caps: lobbyRoom
        ? [
            ...LOBBY_ROOM_CAPS,
            ...(this.limits.hostMigration ? (["succession"] as const) : []),
            ...(this.limits.adminReadsChat ? (["admin-reads-chat"] as const) : []),
            ...(this.limits.liveList === false ? (["no-live-list"] as const) : []),
            ...(this.limits.roomPasswords ? (["room-password"] as const) : []),
            ...(this.limits.verifyListPass && !this.limits.listAll ? (["list-pass"] as const) : []),
          ]
        : ROOM_CAPS,
      participants: this.rosterList(),
      tables: [...this.tables.values()].map((t) => this.info(t)),
    });
    this.broadcastRoster();
    if (lobbyRoom) await this.joinLobby(socket, you, seatHashes, message.seatTokens ?? []);
    // The room's host is told how many it keeps out (a count only).
    if (lobbyRoom && this.isOrganizer(you)) {
      // A failed read leaves the count unsent, not the rest of the host's reconnect undone.
      await this.loadBlocked().then(
        () => this.sendBlockedCount(socket),
        () => undefined,
      );
    }
    // A co-host who comes back after the grace is offered the slot now, not at someone's claim. The offer saved here
    // reaches it through `sendHostStates` below, so it is not sent twice.
    if (lobbyRoom && this.limits.hostMigration && you.role !== "host" && this.hostedSlots().length > 0) {
      await this.lobbyLock(async () => {
        const lobby = this.lobby;
        if (!lobby) return;
        for (const slot of this.hostedSlots()) {
          // In an Epic room only the tables this joiner holds a seat at can offer it anything; the others are left alone.
          if (this.epic() && !lobby.seats.some((s) => s.holder === you.id && this.seatTable(s) === slot)) continue;
          await this.advanceVacancy(lobby, slot, you.id);
        }
      }).catch(() => undefined);
    }
    if (lobbyRoom && this.lobby) this.sendHostStates(socket, this.lobby, you);
    this.scheduleListing();
    if (lobbyRoom && this.podState !== undefined) {
      this.sendSocket(socket, { v: 1, ch: "pod", kind: "state", state: this.podState });
    }
    const own = you.table ? this.tableOf(you.table) : undefined;
    if (you.role === "host") {
      await this.touchHost();
      if (own) {
        this.resendAsked.delete(own.id);
        this.broadcastTable(own);
      }
    }
    // Every other table it follows: the log so far. A host does not get its own table's back.
    for (const table of this.tables.values()) {
      if (table === own || !this.follows(you.id, table.id)) continue;
      if (table.hasHeader) this.sendLog(socket, table);
    }
    // The host's welcome already says what the room holds, so it is not asked here. A participant joining while a table's
    // host is connected and the room's tail of that table is unconfirmed (it woke, or is new) makes the room ask that
    // host for what it lacks.
    for (const table of this.tables.values()) {
      if (table === own || !this.follows(you.id, table.id) || !table.unverified) continue;
      this.askResend(table.id, table.hasHeader ? table.commands.length : 0);
    }
  }

  /** Whether a host's `lobbyRev` no longer matches the lobby: any change since, except its own Competitive admission. */
  private lobbyRevStale(lobby: LobbyRow, lobbyRev: number, table: Table): boolean {
    const rev = lobby.rev ?? 0;
    if (rev === lobbyRev) return false;
    // The admission saved the sides (R to R+1) and then the table's write failed: the same game's retry, still carrying
    // R, resumes it. Any other lobby change moves the revision past R+1, so this stops matching.
    return !(
      lobby.competitive?.admitFrom === lobbyRev &&
      rev === lobbyRev + 1 &&
      (!table.hasHeader || table.unsaved || table.ended)
    );
  }

  /**
   * A Competitive game's admission, shared by `start` and `log` (run inside one lobby turn): a pending reset is retried
   * first, the reveal must stand, and the sides are saved (`admitFrom` records the revision they were saved from, so a
   * retry after a failed header write resumes instead of saving again). Marks the table starting until `game` ends.
   */
  private async admitCompetitive(
    lobbyRev: number | undefined,
    table: Table,
    gid: string | undefined,
  ): Promise<Refusal | null> {
    // A game ended but its reset was never saved: the old reveal and sealed row would replay spent scenarios.
    // Retry the reset now; the start then needs a fresh reveal, so it is refused either way.
    if (this.competitiveResetPending) return (await this.resetCompetitive()) ? "out-of-order" : "not-saved";
    const lobby = this.lobby;
    const comp = lobby?.competitive;
    const game = gid ?? table.gid ?? "";
    // The reveal was consumed by an admitted game (stored with the admission, so it outlives a wake): another game
    // needs fresh submissions and a fresh reveal. When that game has ended, its reset is finished here (a failed one
    // is not remembered across an eviction).
    if (comp?.consumedBy !== undefined && comp.consumedBy !== game) {
      if (table.ended && !(await this.resetCompetitive())) return "not-saved";
      return "out-of-order";
    }
    if (this.competitive() && comp?.revealed !== true) return "out-of-order";
    if (lobby && comp) {
      const resumed = lobbyRev !== undefined && comp.admitFrom === lobbyRev && (lobby.rev ?? 0) === lobbyRev + 1;
      if (!resumed) {
        const before = this.lobbyBefore(lobby);
        this.noteSides(lobby);
        comp.admitFrom = lobby.rev ?? 0;
        comp.consumedBy = game;
        if (!(await this.saveLobby(before))) return "not-saved";
      }
      // The table is live from here (its header lands outside this turn): a queued team change is refused.
      this.competitiveStarting = true;
    }
    return null;
  }

  private async game(
    socket: RoomSocket,
    host: Participant,
    table: Table,
    message: Exclude<
      ClientMessage,
      | { ch: "room" }
      | { ch: "chat" }
      | { kind: "propose" | "proposal-refused" | "proposal-accepted" | "request" | "request-answer" }
    >,
    lockHeld = false,
  ): Promise<void> {
    // The awaits since the handler's checks (a load, the host stamp) may have let a hand-over commit.
    const gone = this.hostMayAppend(host, table);
    if (gone) return this.refuse(socket, gone);
    try {
      await this.gameMessage(socket, host, table, message, lockHeld);
    } finally {
      // An admission's mark ends with its message: installed (the table is live itself now) or failed.
      this.competitiveStarting = false;
    }
  }

  private async gameMessage(
    socket: RoomSocket,
    host: Participant,
    table: Table,
    message: Exclude<
      ClientMessage,
      | { ch: "room" }
      | { ch: "chat" }
      | { kind: "propose" | "proposal-refused" | "proposal-accepted" | "request" | "request-answer" }
    >,
    lockHeld = false,
  ): Promise<void> {
    switch (message.kind) {
      case "start": {
        // A retry of a start the room already admitted (its ack was lost): confirm it, change nothing. The lobby
        // revision has moved on since (Competitive's own side save advances it), which must not retire the game.
        // A start with the table's current gid and no lobbyRev (admission is over) is a same-game repair instead
        // (below) unless it changes nothing (an empty table with the same header): the log is replaced, the gid kept.
        const sameGame =
          message.gid !== undefined &&
          table.hasHeader &&
          table.gid === message.gid &&
          !table.unsaved &&
          !table.headerDirty;
        if (
          sameGame &&
          (message.lobbyRev !== undefined ||
            (table.commands.length === 0 && JSON.stringify(table.header) === JSON.stringify(message.header)))
        ) {
          this.sendSocket(socket, { v: 1, ch: "game", kind: "started", table: table.id, gid: message.gid });
          return;
        }
        // The host's game was built from lobby revision `lobbyRev`: if the lobby has moved on (a deck or seat change
        // got here first), refuse before anything is stored, so the host's game is never the room's table.
        if (message.lobbyRev !== undefined) {
          const lobby = await this.loadLobby();
          if (lobby && this.lobbyRevStale(lobby, message.lobbyRev, table))
            return this.refuse(socket, "lobby-changed", { gid: message.gid });
        }
        // A Competitive game starts only after the host has had both teams' sealed scenarios (and nobody changed since).
        // Judged and saved inside the lobby turn, so a reveal or team change cannot land between the check and the write.
        const notStarted = await this.lobbyTurn_(lockHeld, () =>
          this.admitCompetitive(message.lobbyRev, table, message.gid),
        );
        if (notStarted) return this.refuse(socket, notStarted, { gid: message.gid });
        try {
          // A message without a gid never erases the admitted one; a repair keeps it.
          const gid = message.gid ?? table.gid;
          // A lobby room hosts one game after another (a rematch): `start` on an ended table reopens it first. Any other
          // room's ended table stays ended.
          if (table.ended && this.meta?.code === undefined)
            return this.refuse(socket, "not-allowed", { gid: message.gid });
          // The new admission is committed first, under the next generation: a failed put leaves the old game whole
          // (header, rows and lifecycle), and the old rows are deleted only once the new header is stored.
          const storeGen = nextGen(table);
          // A new game under the table: no result of the old one may settle a proposal against it, and its log is a new
          // epoch (stored in the header row, so it survives a wake).
          const epoch = table.epoch + 1;
          const wasEnded = table.ended;
          const oldGen = table.storeGen;
          const newHeader = {
            h: message.header,
            ...(gid !== undefined ? { g: gid } : {}),
            e: epoch,
            sg: storeGen,
          };
          if (wasEnded && this.meta) {
            // A rematch's header and its reopened lifecycle are one put: a wake never sees the new game next to the old
            // game's ended meta. (A stale end alarm is harmless: the alarm reads meta, finds it open and moves out.)
            await this.storage.put({ [headerKey(table.id)]: newHeader, meta: this.reopenedMeta() });
          } else {
            await this.storage.put(headerKey(table.id), newHeader);
          }
          this.dropResults(table, 0);
          Object.assign(table, newTable(table.id), {
            epoch,
            header: message.header,
            hasHeader: true,
            gid,
            storeGen,
            committedGid: gid,
            loaded: true,
          });
          if (wasEnded) {
            this.reopenInMemory(table);
            this.lifecycleDirty = true;
          }
          // This table's own end row (several tables) goes before the ack, so a wake does not find the rematch ended.
          if (wasEnded && this.tables.size > 1) await this.storage.delete(endKey(table.id));
          // The reopened meta is already durable with the header; the alarm swap (and the in-memory meta) is retried until
          // it lands. Clearing the old game is best effort: a row of another generation is ignored by a load.
          await this.flushLifecycle().catch(() => undefined);
          await this.clearSlot(table.id, oldGen).catch(() => undefined);
          await this.clearSlot(table.id, storeGen).catch(() => undefined);
          table.unverified = false;
          this.startedSeen = true;
          this.scheduleListing();
          this.resendAsked.delete(table.id);
          const said = (this.pendingActivity?.step ?? this.activity)?.scenario;
          const playing = scenarioIdOf(table.header);
          // Another game of the same scenario, or an Epic room's next table, starts with no status line of its own.
          if (said) this.startedAs = { id: playing, name: said };
          else if (this.startedAs?.id !== playing) this.startedAs = null;
          // The game has started: the host's setup status line is over.
          this.setActivity(null);
          this.setPlan(null);
          // The asker started a game: their ready check is over. A same-game repair (the host resending its log on a
          // reconnect) starts nothing, and in an Epic room another table's host starting their own table does not end
          // the organizer's room-wide check either.
          if (!sameGame && mayAskReady(host, this.epic())) {
            await this.loadReady();
            this.endReady("started");
          }
          this.broadcastLog(table, host.id);
          this.broadcastTable(table);
          this.sendSocket(socket, {
            v: 1,
            ch: "game",
            kind: "started",
            table: table.id,
            ...(gid !== undefined ? { gid } : {}),
          });
          return;
        } finally {
          // Installed (hasHeader now says live) or failed (the table is not live, so the room is not either).
          this.competitiveStarting = false;
        }
      }
      case "log": {
        const checksums = cleanChecksums(message.checksums);
        if (!checksums) return this.refuse(socket, "bad-message");
        // The same admitted game again (its ack was lost): confirm it and leave the log as it is.
        // A retry still carrying its lobbyRev, or one identical to the table, changes nothing; any other log with
        // the table's gid is a same-game repair (below) that keeps the gid.
        const sameGame =
          message.gid !== undefined &&
          table.hasHeader &&
          table.gid === message.gid &&
          !table.unsaved &&
          !table.headerDirty;
        if (
          sameGame &&
          (message.lobbyRev !== undefined ||
            (JSON.stringify(table.header) === JSON.stringify(message.header) &&
              JSON.stringify(table.commands) === JSON.stringify(message.commands) &&
              JSON.stringify(table.checksums) === JSON.stringify(checksums)))
        ) {
          this.sendSocket(socket, { v: 1, ch: "game", kind: "started", table: table.id, gid: message.gid });
          return;
        }
        // A replacement from a host whose game was never confirmed installs a header like `start` does.
        if (message.lobbyRev !== undefined) {
          const lobby = await this.loadLobby();
          if (lobby && this.lobbyRevStale(lobby, message.lobbyRev, table))
            return this.refuse(socket, "lobby-changed", { gid: message.gid });
          // The same admission a `start` gets: a Competitive game needs its reveal, a settled reset and its sides saved.
          const notAdmitted = await this.lobbyTurn_(lockHeld, () =>
            this.admitCompetitive(message.lobbyRev, table, message.gid),
          );
          if (notAdmitted) return this.refuse(socket, notAdmitted, { gid: message.gid });
        }
        if (table.overflow) return this.refuse(socket, "too-large", { gid: message.gid });
        const bytes = sizeOfAll(message.commands);
        if (bytes > this.limits.maxLogBytes) {
          this.refuse(socket, "too-large", { gid: message.gid });
          await this.endTable(table, null, true, false, lockHeld);
          return;
        }
        // Cleared only once every write below has landed: until then a retry of this log is not "the same game".
        table.unsaved = true;
        // The replacement is staged under the next generation (the other row slot) and committed by its header put; a
        // retry of a staged log reuses its generation, so the committed one's slot is never touched before the switch.
        if (!table.staging) {
          table.staging = true;
          table.priorGen = table.storeGen;
          table.storeGen = nextGen(table);
        }
        table.tailStored = false;
        table.header = message.header;
        table.hasHeader = true;
        this.startedSeen = true;
        this.scheduleListing();
        const gid = message.gid ?? table.gid;
        // A result for a position at or past where the replaced log first differs (all of them for another game) was
        // earned against a log that is gone: it may not settle a proposal against the new one.
        let firstDiff = 0;
        if (gid === table.gid) {
          while (
            firstDiff < table.commands.length &&
            firstDiff < message.commands.length &&
            JSON.stringify(table.commands[firstDiff]) === JSON.stringify(message.commands[firstDiff])
          ) {
            firstDiff++;
          }
        }
        this.dropResults(table, firstDiff);
        // The new epoch is stored with the header the repair below writes.
        if (gid !== table.gid || firstDiff < table.commands.length) table.epoch += 1;
        // Another game replacing the table starts un-adjusted; the same game's repair keeps the latch.
        if (gid !== table.gid) table.gameAdjusted = false;
        table.gid = gid;
        table.commands = [...message.commands];
        table.checksums = { ...checksums };
        table.persisted = 0;
        table.bytes = bytes;
        // A replacement log carries no outcome: an ended table reopens (outcome cleared, end alarm swapped for the idle
        // one) and the host's `end` follows if its game is still over, so the room never keeps an old outcome for a
        // new log. A game reopened and then ended again restarts the end grace period.
        const reopened = table.ended;
        if (reopened) this.reopenInMemory(table);
        table.unverified = false;
        this.resendAsked.delete(table.id);
        // The room now holds the new log, so watchers get it before any write that may fail.
        this.broadcastLog(table, host.id);
        this.broadcastTable(table);
        // The header stays dirty until its put lands: the welcome does not claim a checkpoint meanwhile, and the next
        // chunk or tail write, or the host leaving, stores it first.
        table.headerDirty = true;
        if (reopened) {
          this.lifecycleDirty = true;
          table.reopening = true;
        }
        // The staged rows, the header and the reopened meta commit together (repairHeader); the alarm swap that follows
        // is best effort (a stale end alarm reads the open meta and moves out) and is retried by flushLifecycle.
        await this.repairHeader(table);
        await this.flushLifecycle().catch(() => undefined);
        // The header put committed the staged generation (its chunks and tail were written first, and the old log's
        // rows are deleted after), or it threw and the previous generation is still the stored game.
        table.unsaved = false;
        // The proof withheld while unsaved (`info`) is the room's to show now.
        this.broadcastTable(table);
        // The admission is acknowledged only once the log is saved.
        if (gid !== undefined) {
          this.sendSocket(socket, { v: 1, ch: "game", kind: "started", table: table.id, gid });
        }
        return;
      }
      case "commands": {
        const checksums = cleanChecksums(message.checksums);
        if (!checksums) return this.refuse(socket, "bad-message");
        if (table.overflow) return this.refuse(socket, "too-large");
        await this.flushLifecycle().catch(() => undefined);
        // Right before appending: a hand-over that committed during the awaits above has demoted this host.
        const demoted = this.hostMayAppend(host, table);
        if (demoted) return this.refuse(socket, demoted);
        if (!table.hasHeader || message.from !== table.commands.length) {
          this.refuse(socket, "out-of-order");
          this.askResend(table.id, table.hasHeader ? table.commands.length : 0);
          return;
        }
        const added = sizeOfAll(message.commands);
        if (table.bytes + added > this.limits.maxLogBytes) {
          this.refuse(socket, "too-large");
          await this.endTable(table, null, true);
          return;
        }
        table.commands.push(...message.commands);
        table.checksums = { ...table.checksums, ...checksums };
        table.bytes += added;
        if (table.rewindWatchers) {
          // Watchers may hold commands the room lost with its tail: cut them back to what the room held, then the
          // host's batch re-appends from there.
          table.rewindWatchers = false;
          this.sendGame(
            table.id,
            { v: 1, ch: "game", kind: "rewind", table: table.id, to: message.from, epoch: table.epoch },
            host.id,
          );
        }
        table.unverified = false;
        this.resendAsked.delete(table.id);
        // The batch is accepted in memory (the welcome counts it), so watchers get it before any write that may
        // fail: a rejected put must not leave a connected watcher behind with nothing to make it catch up.
        this.sendGame(
          table.id,
          {
            v: 1,
            ch: "game",
            kind: "commands",
            table: table.id,
            from: message.from,
            commands: message.commands,
            ...(Object.keys(checksums).length > 0 ? { checksums } : {}),
          },
          host.id,
        );
        // A batch that fills a gap after the table ended (the end overtook a lost batch): watchers clear their ended
        // state on any batch, so the end follows it, once the room holds the log the end closed.
        if (table.ended) {
          this.sendGame(table.id, { v: 1, ch: "game", kind: "end", table: table.id, outcome: table.outcome }, host.id);
        }
        this.broadcastTable(table);
        await this.persistChunks(table);
        // A host that closes the app may never return to write the tail: refresh it while it streams, at most once a
        // minute, so an evicted room still has the commands past the last chunk.
        // The first batch of a table (or of a woken room with no stored tail) writes it at once, so a quiet host that
        // then hibernates and closes never leaves watchers an empty log; after that at most once a minute.
        // endTable stamped the tail when the table is already ended, so the refresh rule would skip this batch: save it.
        if (table.ended || table.tailAt === undefined || this.clock() - table.tailAt >= TAIL_REFRESH_MS) {
          await this.writeTail(table);
        }
        return;
      }
      case "rewind": {
        if (!table.hasHeader || message.to > table.commands.length) {
          this.refuse(socket, "out-of-order");
          this.askResend(table.id, table.hasHeader ? table.commands.length : 0);
          return;
        }
        const cut = message.to < table.commands.length;
        const keep = Math.floor(message.to / ROOM_CHUNK_COMMANDS);
        // Authority is judged once, before the first delete, and the rewind then runs to its end as one tracked write: a
        // hand-over that fences the table meanwhile waits for it (`commitHandOver` awaits `logWrites`) and then finds the log
        // moved (a stale claim). Refusing half way would leave the deletes in storage while memory keeps the longer log, and
        // an eviction would then load a truncated one.
        const gone = this.hostMayAppend(host, table);
        if (gone) return this.refuse(socket, gone);
        const running = this.rewindLog(host, table, message, cut, keep);
        this.trackLogWrite(table.id, running);
        return running;
      }
      case "end": {
        await this.endTable(table, message.outcome ?? null, false, message.adjusted === true);
        return;
      }
    }
  }

  /** In-flight destructive log writes (a rewind's deletes) per table: a hand-over commit waits for them before it judges. */
  private readonly logWrites = new Map<string, Set<Promise<void>>>();
  /** Tables whose last tracked log write failed part way: their stored rows may lag memory until rewritten. */
  private readonly logBroken = new Set<string>();

  private trackLogWrite(tableId: string, write: Promise<void>): void {
    const set = this.logWrites.get(tableId) ?? new Set<Promise<void>>();
    this.logWrites.set(tableId, set);
    const done = write.then(
      () => {
        this.logBroken.delete(tableId);
      },
      () => {
        this.logBroken.add(tableId);
      },
    );
    set.add(done);
    void done.then(() => {
      set.delete(done);
      if (set.size === 0 && this.logWrites.get(tableId) === set) this.logWrites.delete(tableId);
    });
  }

  /** Resolves once every tracked log write of the table in flight now has settled. */
  private async logWritesSettled(tableId: string): Promise<void> {
    const set = this.logWrites.get(tableId);
    if (set && set.size > 0) await Promise.all([...set]);
  }

  /** A rewind after its authority check: the deletes, the cut, the new epoch and the tail, uninterrupted. */
  private async rewindLog(
    host: Participant,
    table: Table,
    message: Extract<ClientMessage, { ch: "game"; kind: "rewind" }>,
    cut: boolean,
    keep: number,
  ): Promise<void> {
    if (cut) await this.dropTail(table);
    if (keep < table.persisted) await this.dropChunks(table, keep);
    table.commands.length = message.to;
    // A held result for a command in the cut range (an acceptance a away seat never saw) must not come back and
    // credit whatever is played at that position next, even if it is byte-identical.
    this.dropResults(table, message.to);
    // A flagged rewind latches the game as adjusted. A cut already rewrites the header (new epoch), which carries the
    // latch; one that cuts nothing writes it best effort, and a failed write still reaches readers in memory (the
    // next header write, or a flagged end, stores it).
    if (message.adjusted === true && !table.gameAdjusted) {
      table.gameAdjusted = true;
      table.adjustedDirty = true;
    }
    if (cut) await this.bumpEpoch(table);
    else await this.flushAdjusted();
    for (const key of Object.keys(table.checksums)) if (Number(key) > message.to) delete table.checksums[key];
    table.bytes = sizeOfAll(table.commands);
    // An Undo past the end reopens the game: the end alarm is cancelled and the idle one re-armed.
    // A rewind to the current count reopens too: a resumed host whose game is not over says so that way.
    const reopened = table.ended;
    if (reopened) this.reopenInMemory(table);
    // The room holds the cut log, so watchers are told before any write that may fail.
    this.sendGame(
      table.id,
      {
        v: 1,
        ch: "game",
        kind: "rewind",
        table: table.id,
        to: message.to,
        epoch: table.epoch,
        ...(message.adjusted === true ? { adjusted: true as const } : {}),
      },
      host.id,
    );
    this.broadcastTable(table);
    // What remains of the cut chunk is the new tail: store it, or an evicted room would serve only the frozen chunks.
    if (reopened) this.lifecycleDirty = true;
    try {
      if (cut) await this.writeTail(table);
    } finally {
      // Reopening is stored whether or not the tail write landed, so the old end alarm cannot close a resumed room.
      await this.flushLifecycle();
    }
  }

  /** The room's meta once its game is open again (no end, outcome or end time). */
  private reopenedMeta(): RoomMeta {
    const { endedAt: _endedAt, roomEndedAt: _roomEndedAt, adjusted: _adjusted, ...rest } = this.meta!;
    // Several tables keep their ends in their own rows (flushLifecycle); the room-level fields are a single table's.
    return this.tables.size > 1 ? { ...rest } : { ...rest, ended: false, outcome: null, overflow: false };
  }

  /** A new epoch for the table's log (it was cut back, replaced or started over); stored before anyone is told. */
  private async bumpEpoch(table: Table): Promise<void> {
    table.epoch += 1;
    // A staged replacement's header is its commit point: it is written (with this epoch) only after its rows are durable.
    if (table.staging) return;
    // The rows stay this game's: a rewind is a new epoch, never a new storage generation.
    await this.storage.put(headerKey(table.id), this.headerRow(table));
    table.adjustedDirty = false;
  }

  /**
   * Stores a latched `adjusted` whose header write has not landed. Never throws: a failure leaves it dirty for the next
   * call. A staged replacement or a dirty header is written by `repairHeader` (the row carries the latch), not here.
   */
  private async flushAdjusted(): Promise<void> {
    for (const table of this.tables.values()) {
      if (!table.adjustedDirty || !table.loaded || !table.hasHeader || table.staging || table.headerDirty) continue;
      try {
        await this.storage.put(headerKey(table.id), this.headerRow(table));
        table.adjustedDirty = false;
      } catch {
        // Still dirty: the next host message, the alarm or the host leaving tries again.
      }
    }
  }

  /** The table's header row as stored: the game's header, admission id, log epoch, storage generation and adjusted latch. */
  private headerRow(table: Table): Record<string, unknown> {
    return {
      h: table.header,
      ...(table.gid !== undefined ? { g: table.gid } : {}),
      e: table.epoch,
      ...(table.storeGen !== undefined ? { sg: table.storeGen } : {}),
      ...(table.gameAdjusted ? { a: true as const } : {}),
    };
  }

  /** Forgets the kept `proposal-accepted` / `proposal-refused` results for positions from `from` on (the cut or replaced log). */
  private dropResults(table: Table, from: number): void {
    for (const [seatId, ledger] of this.resultLedger) {
      const kept = ledger.filter(
        (m) =>
          !(m.ch === "game" && (m.kind === "proposal-accepted" || m.kind === "proposal-refused")) ||
          m.table !== table.id ||
          m.base < from,
      );
      if (kept.length === ledger.length) continue;
      if (kept.length === 0) this.resultLedger.delete(seatId);
      else this.resultLedger.set(seatId, kept);
    }
  }

  private reopenInMemory(table: Table): void {
    table.ended = false;
    table.outcome = null;
    table.adjusted = false;
    table.overflow = false;
  }

  /**
   * The room's lifecycle (meta, each table's end row and the alarm) is not stored yet: whatever the tables say now is
   * retried on every host message and at the alarm until it lands. It is state, not an intent, so a later end supersedes
   * a pending reopen. Several tables: each table's end is its own row, and `roomEndedAt` says when the last one ended.
   */
  private lifecycleDirty = false;

  /** When each table ended in this lifetime (a table ended before a wake falls back to the flush time). */
  private readonly tableEndedAt = new Map<string, number>();

  private async flushLifecycle(): Promise<void> {
    await this.flushAdjusted();
    if (!this.lifecycleDirty || !this.meta) return;
    // A replacement log still being staged commits its reopened lifecycle with its header: nothing earlier.
    if ([...this.tables.values()].some((t) => t.staging)) return;
    const tables = [...this.tables.values()];
    const multi = tables.length > 1;
    // A table's end (its own row, or the room's ended meta) is stored only after the log it closed: a failed tail write
    // leaves that game open in storage (and this dirty), so a wake never serves a finished game with a truncated log;
    // the host's retry completes it.
    for (const t of tables) if (t.ended) await this.writeTail(t);
    if (multi) {
      for (const t of tables) {
        if (t.ended) {
          await this.storage.put(endKey(t.id), {
            outcome: t.outcome,
            ...(t.adjusted ? { adjusted: true as const } : {}),
            overflow: t.overflow,
            endedAt: this.tableEndedAt.get(t.id) ?? this.clock(),
          } satisfies StoredEnd);
        } else await this.storage.delete(endKey(t.id));
      }
    }
    if (tables.every((t) => t.ended)) {
      const first = tables[0]!;
      const endedAt = (multi ? this.meta.roomEndedAt : this.meta.endedAt) ?? this.clock();
      this.meta = multi
        ? { ...this.meta, roomEndedAt: endedAt }
        : {
            ...this.meta,
            ended: true,
            outcome: first.outcome,
            ...(first.adjusted ? { adjusted: true as const } : {}),
            endedAt,
            ...(first.overflow ? { overflow: true } : {}),
          };
      await this.storage.put("meta", this.meta);
      await this.setRoomAlarm(endedAt + ROOM_END_GRACE_MS);
    } else {
      const { endedAt: _endedAt, roomEndedAt: _roomEndedAt, adjusted: _adjusted, ...rest } = this.meta;
      this.meta = multi ? { ...rest } : { ...rest, ended: false, outcome: null, overflow: false };
      await this.storage.put("meta", this.meta);
      const last = Math.max(this.lastHostMessageAt ?? 0, this.meta.lastHostAt ?? this.meta.createdAt);
      await this.setRoomAlarm(last + ROOM_IDLE_MS);
      this.scheduleListing();
    }
    this.lifecycleDirty = false;
  }

  /** Ends a table once: a second `end` writes and changes nothing. */
  private async endTable(
    table: Table,
    outcome: unknown,
    overflow: boolean,
    adjusted = false,
    lockHeld = false,
  ): Promise<void> {
    if (table.ended) {
      await this.flushLifecycle().catch(() => undefined);
      return;
    }
    table.ended = true;
    table.outcome = outcome;
    table.adjusted = adjusted;
    if (adjusted) table.gameAdjusted = true;
    if (overflow) table.overflow = true;
    this.sendGame(table.id, {
      v: 1,
      ch: "game",
      kind: "end",
      table: table.id,
      outcome,
      ...(adjusted ? { adjusted: true as const } : {}),
    });
    this.broadcastTable(table);
    const now = this.clock();
    this.tableEndedAt.set(table.id, now);
    // A pending reopen is superseded: the lifecycle written is whatever the tables say now (ended, with this outcome).
    if (this.meta) {
      this.meta = this.tables.size > 1 ? { ...this.meta, roomEndedAt: now } : { ...this.meta, endedAt: now };
    }
    this.lifecycleDirty = true;
    // The game is over and the host may never come back: the flush stores the tail, then the end.
    await this.flushLifecycle();
    // A Competitive game is over: its scenarios are spent (a rematch builds and submits new ones).
    if (this.lobby?.competitive) {
      await this.lobbyTurn_(lockHeld, () => this.resetCompetitive());
    }
  }

  /**
   * Resets a Competitive room after its game: new scenarios and a fresh reveal. Runs in the lobby turn. A failed save
   * puts the old state back (the sealed row untouched) and marks the reset pending, so a rematch start is refused and
   * retries it; the reset lobby is broadcast once stored, and only then is the spent sealed row deleted (a stale row
   * that survives a failed delete is harmless: a reveal needs both teams to submit again).
   */
  private async resetCompetitive(): Promise<boolean> {
    const lobby = this.lobby;
    if (!lobby?.competitive) {
      this.competitiveResetPending = false;
      return true;
    }
    const before = this.lobbyBefore(lobby);
    lobby.competitive = newCompetitive(lobby.competitive);
    this.sealed = {};
    if (!(await this.saveLobby(before))) {
      this.competitiveResetPending = true;
      this.broadcastLobby(lobby);
      return false;
    }
    this.competitiveResetPending = false;
    this.broadcastLobby(lobby);
    try {
      await this.storage.delete(SEALED_KEY);
    } catch {
      // The stale row is overwritten by the next submissions.
    }
    return true;
  }

  // ----------------------------------------------------------------------------------------------------------
  // Lobby: settings, seats and chat (docs/live-game-rooms.md section 8)

  private sameBuild(build: RoomBuild | undefined, settings: LobbySettings): boolean {
    // One rule for the room and the list (#1598): a host that sent no build leaves the versions empty, which nobody matches.
    return sameRoomBuild(build, settings);
  }

  /**
   * Whether the game on this seat's own table (an Epic seat's table; otherwise the first) is running. It loads the table
   * first: after a cold wake the header is not in memory until something loads it, and a policy decision (handover,
   * discarding a deck) must not read an unloaded table.
   */
  private async seatPlaying(seat: StoredSeat): Promise<boolean> {
    const table = this.tables.get(this.seatTable(seat));
    if (!table) return false;
    await this.ensureLoaded(table);
    return table.hasHeader && !table.ended;
  }

  /** Opens a held seat for someone else; the caller saves the lobby. */
  private async freeSeat(seat: StoredSeat): Promise<void> {
    this.resultLedger.delete(seat.id);
    delete seat.holder;
    delete seat.holderName;
    delete seat.hostGen;
    delete seat.tokenHash;
    delete seat.ident;
    delete seat.device;
    delete seat.moveCode;
    delete seat.takenOver;
    delete seat.showsHand;
    delete seat.wonPreviousGame;
    delete seat.factReq;
    delete seat.left;
    // The holder's own deck goes with them (the next holder brings theirs); the host's preset stays, and one the
    // holder had replaced comes back. During a live game the hero is fixed (the frozen seat-to-player mapping), so the
    // deck summary stays: a vacant seat still names its hero, and whoever takes it plays that hero.
    if (!seat.deckPreset && !(await this.seatPlaying(seat))) {
      delete seat.deck;
      if (seat.presetDeck) {
        seat.deck = seat.presetDeck;
        seat.deckPreset = true;
      }
      delete seat.presetDeck;
    }
  }

  /** Keeps a Competitive lobby's teams right after a change to its seats; `holders` is who held them before it. */
  private async noteTeams(lobby: LobbyRow, holders: string): Promise<void> {
    if (!lobby.competitive) return;
    if (await this.gameLive()) this.noteSides(lobby);
    else if (holdersOf(lobby) !== holders) {
      // Another player on a team is another team: both must say ready again (and the host reveal again).
      lobby.competitive.ready = { registration: false, resistance: false };
      lobby.competitive.revealed = false;
      bumpRev(lobby.competitive);
    }
  }

  private dropRequest(seatId: string, id: string): boolean {
    const list = this.requests.get(seatId);
    if (!list?.includes(id)) return false;
    const rest = list.filter((r) => r !== id);
    if (rest.length > 0) this.requests.set(seatId, rest);
    else this.requests.delete(seatId);
    return true;
  }

  /** Whether the participant holds a seat at a table other than `tableId` (a participant plays at one table). */
  private holdsElsewhere(lobby: LobbyRow, id: string, tableId: string): boolean {
    return lobby.seats.some((seat) => seat.holder === id && this.seatTable(seat) !== tableId);
  }

  private seatsHeldBy(lobby: LobbyRow, id: string): number {
    return lobby.seats.filter((seat) => seat.holder === id).length;
  }

  /** The seat-move state of a seat whose holder changes to somebody else: their key, a new generation, no old code. */
  private seatChangedHands(seat: StoredSeat, who: Participant): void {
    seat.gen = (seat.gen ?? 0) + 1;
    delete seat.moveCode;
    if (who.seatIdent !== undefined) seat.ident = who.seatIdent;
    else delete seat.ident;
  }

  /**
   * Gives the seat to the participant: a new token (only its hash is stored) is returned as a send for the caller to run
   * once the lobby row holding its hash is saved. The caller has checked everything; this changes memory only, so the
   * caller saves, then sends the token and broadcasts.
   */
  private async grant(seat: StoredSeat, who: Participant): Promise<() => void> {
    const token = newSeatToken();
    // A change of holder clears the previous holder's own deck; the host's preset stays.
    if (seat.holder !== who.id && !seat.deckPreset) delete seat.deck;
    // Holder first: the hash below is an await, and a second message must already see the seat taken.
    if (seat.holder !== who.id) {
      this.resultLedger.delete(seat.id);
      delete seat.showsHand;
      delete seat.wonPreviousGame;
      delete seat.factReq;
    }
    if (seat.holder !== who.id) this.seatChangedHands(seat, who);
    this.seatHolder(seat, who);
    delete seat.takenOver;
    this.dropRequest(seat.id, who.id);
    seat.tokenHash = await sha256Hex(token);
    return () => this.sendTo(who.id, { v: 1, ch: "room", kind: "seat-token", seat: seat.id, token });
  }

  /**
   * A participant has joined a lobby room: stamps the host's build into the settings, puts the participant back in the
   * seats its tokens open, then sends the lobby (everyone when it changed, else just the joiner) and the chat backlog.
   */
  private joinLobby(
    socket: RoomSocket,
    you: Participant,
    seatHashes: readonly string[],
    seatTokens: readonly string[],
  ): Promise<void> {
    return this.lobbyLock(() => this.joinLobbyLocked(socket, you, seatHashes, seatTokens));
  }

  /** `seatTokens` are the hello's own, in the order of their hashes. */
  private async joinLobbyLocked(
    socket: RoomSocket,
    you: Participant,
    seatHashes: readonly string[],
    seatTokens: readonly string[],
  ): Promise<void> {
    this.joining.delete(you.id);
    if (!this.participants.has(you.id)) return;
    const lobby = await this.loadLobby();
    if (!lobby) return;
    const before = this.lobbyBefore(lobby);
    let changed = false;
    // A seat its holder (same name, not away) takes back on a reconnect: only the participant id is new, so the lobby
    // is stored and sent but its revision stays, or a host's Start judged just before the drop is refused `lobby-changed`.
    let reattached = false;
    const opened: { seat: string; token: string }[] = [];
    if (this.isOrganizer(you) && you.build) {
      const { appVersion, contentVersion, rules } = you.build;
      if (
        lobby.settings.appVersion !== appVersion ||
        lobby.settings.contentVersion !== contentVersion ||
        lobby.settings.rules !== (rules || undefined)
      ) {
        const { rules: _old, ...rest } = lobby.settings;
        lobby.settings = { ...rest, appVersion, contentVersion, ...(rules ? { rules } : {}) };
        changed = true;
      }
    }
    for (const seat of lobby.seats) {
      if (!seat.tokenHash || !seatHashes.includes(seat.tokenHash)) continue;
      // The token is the credential, but not a way round the multi-seat rule: an extra seat stays with its old holder.
      // A build that is not the host's keeps the seat held and shows as `mismatch` in the lobby (derived, not stored).
      if (this.holdsElsewhere(lobby, you.id, this.seatTable(seat))) {
        this.refuse(socket, "other-table");
        continue;
      }
      if (!lobby.settings.multiSeat && this.seatsHeldBy(lobby, you.id) > 0) {
        this.refuse(socket, "multi-seat");
        continue;
      }
      if (this.holdsOtherTeam(lobby, you.id, seat.id, seat.team)) {
        this.refuse(socket, "other-team");
        continue;
      }
      if (seat.holder !== undefined && seat.holderName === (you.name ?? "") && seat.left === undefined)
        reattached = true;
      else changed = true;
      if (seat.holder && seat.holder !== you.id) {
        this.successors.set(seat.holder, you.id);
        while (this.successors.size > 64) this.successors.delete(this.successors.keys().next().value as string);
      }
      opened.push({ seat: seat.id, token: seatTokens[seatHashes.indexOf(seat.tokenHash)]! });
      this.seatHolder(seat, you);
      // The token proves the holder, so the key this device now has becomes the seat's (signed in since, or in to another
      // account). A device with none leaves the old one: the player's other devices still find the seat.
      if (you.seatIdent !== undefined) seat.ident = you.seatIdent;
      delete seat.left;
      // The results the host sent while this seat's holder was away (or whose socket died first).
      for (const result of this.resultLedger.get(seat.id) ?? []) this.sendSocket(socket, result);
    }
    if (changed || reattached) {
      // A failed save leaves the lobby as it was: the joiner is told, and its token reclaims the seat on its next reconnect.
      if (!(await this.saveLobby(before, changed))) {
        // Nothing was committed. The joiner is told and sent the lobby as it is, so its view and its kept tokens agree.
        this.refuse(socket, "not-saved");
        this.sendSocket(socket, { v: 1, ch: "room", kind: "lobby", ...this.lobbyState(lobby) });
        this.tellElsewhere(lobby);
      } else {
        // Which of the secrets it showed opened each seat: a device that lost a claim's answer (#886) may hold an older one
        // for the same seat, and cannot tell from the lobby.
        for (const { seat, token } of opened)
          this.sendSocket(socket, { v: 1, ch: "room", kind: "seat-token", seat, token });
        // Back from Away, a seat in a running ready check is Waiting again, not its old answer (#1490).
        if (opened.length > 0) {
          await this.loadReady();
          for (const { seat } of opened) this.readyClearSeat(seat);
        }
        this.broadcastRoster();
        this.broadcastLobby(lobby);
      }
    } else {
      this.sendSocket(socket, { v: 1, ch: "room", kind: "lobby", ...this.lobbyState(lobby) });
      this.tellElsewhere(lobby);
    }
    await this.loadBacklog();
    // An empty one too where an admin can take lines out: someone coming back may still show one that went meanwhile.
    if (lobby.settings.chat && (this.backlog.length > 0 || this.limits.adminReadsChat)) {
      this.sendSocket(socket, { v: 1, ch: "chat", kind: "backlog", lines: [...this.backlog] });
    }
    // Whether or not chat is on: the host may turn it on later, and the game shows the line only while it is.
    const { welcome } = this.limits;
    if (welcome) {
      this.sendSocket(socket, { v: 1, ch: "chat", kind: "server-welcome", text: welcome, at: this.clock() });
    }
    if (this.activity) this.sendSocket(socket, { v: 1, ch: "room", kind: "host-activity", ...this.activity });
    // A joiner (or a guest that reconnected) is told where the host's villain phase screen is.
    if (you.role !== "host") {
      for (const [table, cursor] of this.cursors) {
        // An Epic room: only the tables this joiner follows (its own table's host leads it).
        if (!this.follows(you.id, table)) continue;
        this.sendSocket(socket, { v: 1, ch: "room", kind: "villain-cursor", table, ...cursor });
      }
    }
    await this.loadPlan();
    if (this.plan) this.sendSocket(socket, { v: 1, ch: "room", kind: "table-plan", plan: this.plan });
    // A joiner (or a player who came back) meets a running ready check with the time left now.
    await this.loadReady();
    this.readyExpire();
    const running = this.readyRunning();
    if (running) this.sendSocket(socket, { v: 1, ch: "room", kind: "ready-check", check: this.readyView(running) });
    await this.loadCampaignCopy();
    if (this.campaignCopy && this.campaignCopy.runId === lobby.settings.campaign?.runId) {
      this.sendSocket(socket, { v: 1, ch: "room", kind: "campaign-copy", ...this.campaignCopy });
    }
    await this.loadCampaignBetween();
    if (this.campaignBetween && this.campaignBetween.runId === lobby.settings.campaign?.runId) {
      this.sendSocket(socket, this.campaignBetween);
    }
    // The copies the others hold (the host's included), so a joiner can compare its own with the table's.
    for (const have of this.campaignHaves.values()) {
      if (have.runId === lobby.settings.campaign?.runId) this.sendSocket(socket, have);
    }
  }

  /** Loads the stored between-scenarios state once per lifetime, unless one arrived since the wake. */
  private loadCampaignBetween(): Promise<void> {
    this.campaignBetweenLoad ??= (async () => {
      const stored = await this.storage.get<CampaignBetween>(CAMPAIGN_BETWEEN_KEY);
      if (stored && this.campaignBetween === null) this.campaignBetween = stored;
    })();
    return this.campaignBetweenLoad;
  }

  /**
   * The host's between-scenarios state (docs/online-campaigns.md section 5.3): stored in its own row, then relayed to
   * everyone (the host included, as an acknowledgement). Host only, only while the lobby names that campaign run. For
   * the same run a lower `rev` than the kept one is ignored, and so is an equal `rev` whose `seq` (when both carry one) is lower;
   * an equal or higher one replaces it.
   */
  private campaignBetweenIn(
    socket: RoomSocket,
    who: Participant,
    message: Extract<ClientMessage, { kind: "campaign-between" }>,
  ): Promise<void> {
    if (!this.isOrganizer(who) || this.meta?.code === undefined) {
      this.refuse(socket, "not-allowed");
      return Promise.resolve();
    }
    return this.lobbyLock(async () => {
      // Host only, judged again inside the turn: a hand-over may have demoted the sender while this waited.
      const current = this.participants.get(who.id);
      if (!current) return;
      if (!this.isOrganizer(current)) return this.refuse(socket, "not-allowed");
      const lobby = await this.loadLobby();
      if (lobby?.settings.campaign?.runId !== message.runId) return this.refuse(socket, "out-of-order");
      await this.loadCampaignBetween();
      const kept = this.campaignBetween;
      let staleSeq = false;
      if (kept !== null && kept.runId === message.runId) {
        if (message.rev < kept.rev) return;
        // Order inside one rev is the publish number `seq`, which a driver keeps fixed across the retries of one state and
        // takes above every number it has seen (the kept one included) for a new one. An equal one is a retry (stored again,
        // echoed again); a lower one is an older send, e.g. a stopped driver's `done` resend after a newer driver published,
        // and never replaces the kept state. It is not dropped silently: the sender gets the kept state back (to it alone),
        // so a driver that started below what the room keeps (another device, a clock that ran differently) learns the number
        // to go above and sends again, and a stopped driver learns it was outranked and stops.
        // An equal number is a retry only when it carries the same state: two drivers (two tabs) can number different states
        // alike, and the one that is not the kept state must not replace it. It is bounced the same way.
        staleSeq =
          message.rev === kept.rev &&
          message.seq !== undefined &&
          kept.seq !== undefined &&
          (message.seq < kept.seq ||
            (message.seq === kept.seq && betweenContentKey(message) !== betweenContentKey(kept)));
      }
      if (!takeToken(this.campaignBetweenBucket, who.id, CAMPAIGN_BETWEEN_BURST, 1, this.clock())) {
        return this.refuse(socket, "rate-limited");
      }
      if (staleSeq && kept) {
        this.sendSocket(socket, kept);
        return;
      }
      // Only the fields of the protocol are kept, never the caller's object.
      const next: CampaignBetween = {
        v: 1,
        ch: "room",
        kind: "campaign-between",
        runId: message.runId,
        rev: message.rev,
        step: message.step,
        prompts: message.prompts,
        proposals: message.proposals,
        locked: message.locked,
        seats: message.seats,
        ...(message.seq === undefined ? {} : { seq: message.seq }),
      };
      try {
        await this.storage.put(CAMPAIGN_BETWEEN_KEY, next);
      } catch {
        // Not stored, so neither kept in memory nor relayed nor echoed: the host's driver counts only the echo of its `seq`
        // as delivered and sends this state again, which the unchanged kept state lets through.
        return;
      }
      this.campaignBetween = next;
      this.broadcast(next);
    });
  }

  /**
   * A seat holder's answer, edit or mark, relayed to the host only. The room stamps `seat` from the seats the sender
   * holds (an absent one is filled in when the sender holds exactly one) and refuses `campaign` for a seat it does not
   * hold, so a guest cannot act for another seat. Never stored.
   */
  private campaignRequestIn(
    socket: RoomSocket,
    who: Participant,
    message: Extract<ClientMessage, { kind: "campaign-answer" | "campaign-edit" | "campaign-mark" }>,
  ): Promise<void> {
    // The host acts on its own seats on its own screen; a request from it has no meaning.
    if (this.isOrganizer(who) || this.meta?.code === undefined) {
      this.refuse(socket, "not-allowed", { ref: message.ref });
      return Promise.resolve();
    }
    return this.lobbyLock(async () => {
      // Judged again inside the turn: a sender promoted to host while this waited has no request to make.
      const current = this.participants.get(who.id);
      if (!current) return;
      if (this.isOrganizer(current)) return this.refuse(socket, "not-allowed", { ref: message.ref });
      const lobby = await this.loadLobby();
      if (lobby?.settings.campaign?.runId !== message.runId)
        return this.refuse(socket, "out-of-order", { ref: message.ref });
      const held = lobby.seats.filter((seat) => seat.holder === who.id);
      const seat = message.seat === undefined && held.length === 1 ? held[0]!.id : message.seat;
      if (seat === undefined || !held.some((s) => s.id === seat))
        return this.refuse(socket, "campaign", { ref: message.ref });
      const host = this.organizerOf();
      if (!host) return this.refuse(socket, "out-of-order", { ref: message.ref });
      if (!takeToken(this.campaignRequestBucket, who.id, CAMPAIGN_REQUEST_BURST, 0.5, this.clock())) {
        return this.refuse(socket, "rate-limited", { ref: message.ref });
      }
      // `from` names the requester, so the host's reply finds them even if the seat has changed hands by then.
      const base = {
        v: 1,
        ch: "room",
        runId: message.runId,
        rev: message.rev,
        ref: message.ref,
        seat,
        from: who.id,
      } as const;
      if (message.kind === "campaign-answer") {
        this.sendTo(host.id, { ...base, kind: message.kind, key: message.key, picked: message.picked });
      } else if (message.kind === "campaign-edit") {
        this.sendTo(host.id, {
          ...base,
          kind: message.kind,
          edit: message.edit,
          ...(message.payload === undefined ? {} : { payload: message.payload }),
        });
      } else {
        this.sendTo(host.id, { ...base, kind: message.kind, proposalKey: message.proposalKey, mark: message.mark });
      }
    });
  }

  /**
   * Which copy of the run a participant holds (docs/online-campaigns.md section 6.3). The host or a seat holder, only
   * while the lobby names that run (`out-of-order` before a binding, `campaign` for another run). The room stamps `from`,
   * keeps the newest per participant in memory (no storage row) and relays it to everyone, the sender included.
   */
  private campaignHaveIn(
    socket: RoomSocket,
    who: Participant,
    message: Extract<ClientMessage, { kind: "campaign-have" }>,
  ): Promise<void> {
    if (this.meta?.code === undefined) {
      this.refuse(socket, "not-allowed");
      return Promise.resolve();
    }
    return this.lobbyLock(async () => {
      // The role is read again inside the turn (a hand-over may have changed it while this waited).
      const current = this.participants.get(who.id);
      if (!current) return;
      who = current;
      const lobby = await this.loadLobby();
      const bound = lobby?.settings.campaign?.runId;
      if (bound === undefined) return this.refuse(socket, "out-of-order");
      if (bound !== message.runId) return this.refuse(socket, "campaign");
      if (!this.isOrganizer(who) && !lobby?.seats.some((seat) => seat.holder === who.id)) {
        return this.refuse(socket, "not-allowed");
      }
      if (!takeToken(this.campaignHaveBucket, who.id, CAMPAIGN_HAVE_BURST, 0.5, this.clock())) {
        return this.refuse(socket, "rate-limited");
      }
      // Only the protocol's fields are kept, never the caller's object, and `from` is the room's.
      const next: CampaignHave = {
        v: 1,
        ch: "room",
        kind: "campaign-have",
        runId: message.runId,
        from: who.id,
        stamp:
          message.stamp === null
            ? null
            : {
                branch: message.stamp.branch,
                rev: message.stamp.rev,
                writeId: message.stamp.writeId,
                ...(message.stamp.recent
                  ? { recent: message.stamp.recent.map((w) => ({ rev: w.rev, id: w.id })) }
                  : {}),
                ancestry: message.stamp.ancestry.map((a) => ({
                  branch: a.branch,
                  atRev: a.atRev,
                  ...(a.id === undefined ? {} : { id: a.id }),
                  ...(a.recent ? { recent: a.recent.map((w) => ({ rev: w.rev, id: w.id })) } : {}),
                })),
                ...(message.stamp.legacy ? { legacy: true as const } : {}),
              },
        ...(message.seatHint === undefined ? {} : { seatHint: message.seatHint }),
      };
      this.campaignHaves.set(who.id, next);
      // The newest one rides in the sender's attachment, so a woken room still has it; a stale one never lingers.
      const kept = this.attachableHave(who, next);
      const { campaignHave: _old, ...rest } = this.participants.get(who.id) ?? who;
      this.setParticipantState(kept ? { ...rest, campaignHave: kept } : rest);
      this.broadcast(next);
    });
  }

  /** The host's reply to a request, sent to the participant that asked (`to`; nobody when they are gone). */
  private campaignResultIn(
    socket: RoomSocket,
    who: Participant,
    message: Extract<ClientMessage, { kind: "campaign-result" }>,
  ): Promise<void> {
    if (!this.isOrganizer(who) || this.meta?.code === undefined) {
      this.refuse(socket, "not-allowed");
      return Promise.resolve();
    }
    return this.lobbyLock(async () => {
      // Host only, judged again inside the turn: a hand-over may have demoted the sender while this waited.
      const current = this.participants.get(who.id);
      if (!current) return;
      if (!this.isOrganizer(current)) return this.refuse(socket, "not-allowed");
      const lobby = await this.loadLobby();
      if (lobby?.settings.campaign?.runId !== message.runId) return this.refuse(socket, "out-of-order");
      const seat = lobby.seats.find((s) => s.id === message.seat);
      if (!seat) return this.refuse(socket, "no-such-seat");
      if (!takeToken(this.campaignResultBucket, who.id, CAMPAIGN_RESULT_BURST, 5, this.clock())) {
        return this.refuse(socket, "rate-limited");
      }
      // To the requester alone, never to whoever holds the seat now (a hand-over must not move a result to another guest);
      // `sendTo` drops it when that participant is gone. Never to the host itself.
      if (message.to !== who.id) {
        this.sendTo(message.to, {
          v: 1,
          ch: "room",
          kind: "campaign-result",
          runId: message.runId,
          rev: message.rev,
          ref: message.ref,
          seat: message.seat,
          to: message.to,
          ...(message.refused === undefined ? {} : { refused: message.refused }),
          ...(message.reason === undefined ? {} : { reason: message.reason }),
        });
      }
    });
  }

  /** Loads the stored campaign copy once per lifetime, unless one arrived since the wake. */
  private loadCampaignCopy(): Promise<void> {
    this.campaignLoad ??= (async () => {
      const stored = await this.storage.get<{ runId: string; rev: number; record: string }>(CAMPAIGN_COPY_KEY);
      if (stored && this.campaignCopy === null) this.campaignCopy = stored;
    })();
    return this.campaignLoad;
  }

  /**
   * The host's campaign run copy, relayed to everyone (the host included, as an acknowledgement) and kept in its own row
   * (never the lobby row or revision). Host only, and only while the lobby names a campaign. A higher `rev` replaces what
   * is kept; a lower or equal one is ignored.
   */
  private campaignCopyIn(
    socket: RoomSocket,
    who: Participant,
    message: Extract<ClientMessage, { kind: "campaign-copy" }>,
  ): Promise<void> {
    if (!this.isOrganizer(who) || this.meta?.code === undefined) {
      this.refuse(socket, "not-allowed");
      return Promise.resolve();
    }
    // In a lobby turn, so a `lobby-set` that clears or swaps the campaign cannot interleave with the load and the write.
    return this.lobbyLock(async () => {
      // Host only, judged again inside the turn: a hand-over may have demoted the sender while this waited.
      const current = this.participants.get(who.id);
      if (!current) return;
      if (!this.isOrganizer(current)) return this.refuse(socket, "not-allowed");
      const lobby = await this.loadLobby();
      // The copy belongs to the run the lobby names now.
      if (lobby?.settings.campaign?.runId !== message.runId) return this.refuse(socket, "out-of-order");
      await this.loadCampaignCopy();
      const kept = this.campaignCopy;
      if (kept !== null && kept.runId === message.runId && message.rev <= kept.rev) return;
      if (!takeToken(this.campaignBucket, who.id, CAMPAIGN_COPY_BURST, 0.2, this.clock())) {
        return this.refuse(socket, "rate-limited");
      }
      const next = { runId: message.runId, rev: message.rev, record: message.record };
      try {
        await this.storage.put(CAMPAIGN_COPY_KEY, next);
      } catch {
        // Not stored, so not acknowledged: the host's sender counts only an echo as delivered and sends this revision
        // again, which the unchanged kept revision lets through.
        return;
      }
      this.campaignCopy = next;
      this.broadcast({ v: 1, ch: "room", kind: "campaign-copy", ...next });
    });
  }

  /** The lobby's campaign was cleared: the copy goes with it. */
  private dropCampaignCopy(): void {
    this.campaignLoad ??= Promise.resolve();
    this.campaignCopy = null;
    void this.storage.delete(CAMPAIGN_COPY_KEY).catch(() => undefined);
    // The between-scenarios state belongs to the run too.
    this.campaignBetweenLoad ??= Promise.resolve();
    this.campaignBetween = null;
    void this.storage.delete(CAMPAIGN_BETWEEN_KEY).catch(() => undefined);
    // So do the copies the participants said they hold, in memory and in their attachments.
    for (const id of [...this.campaignHaves.keys()]) this.dropCampaignHave(id, false);
  }

  /** Loads the stored plan once per lifetime, unless a plan was set since the wake. */
  private loadPlan(): Promise<void> {
    this.planLoad ??= (async () => {
      const stored = await this.storage.get<TablePlan>("plan");
      if (stored && this.plan === null) this.plan = stored;
    })();
    return this.planLoad;
  }

  /**
   * The host's table plan, relayed to everyone and kept in its own row (never the lobby row or revision). Host only, rate limited
   * (over the limit is refused; the host's client sends its newest plan again on reconnect). An unchanged plan is not
   * relayed again, and a clear always goes through.
   */
  private async tablePlan(
    socket: RoomSocket,
    who: Participant,
    message: Extract<ClientMessage, { kind: "table-plan" }>,
  ): Promise<void> {
    if (who.role !== "host" || this.meta?.code === undefined) return this.refuse(socket, "not-allowed");
    await this.loadPlan();
    // Judged again after the load: a hand-over may have demoted the sender while it ran.
    if (this.participants.get(who.id)?.role !== "host") return this.refuse(socket, "not-allowed");
    const incoming = message.plan;
    const next: TablePlan | null = incoming
      ? {
          scenarioId: incoming.scenarioId,
          modularSetIds: [...incoming.modularSetIds],
          difficulty: incoming.difficulty,
          ...(incoming.heroicLevel ? { heroicLevel: incoming.heroicLevel } : {}),
          ...(incoming.skirmish ? { skirmish: true } : {}),
        }
      : null;
    if (JSON.stringify(next) === JSON.stringify(this.plan)) return;
    if (next !== null && !takeToken(this.planBucket, who.id, TABLE_PLAN_BURST, 0.5, this.clock())) {
      return this.refuse(socket, "rate-limited");
    }
    this.setPlan(next);
  }

  // ----------------------------------------------------------------------------------------------------------
  // Ready check (#1490): the host asks everyone seated whether they are ready. Advice only: no game effect, no lobby
  // revision, nothing in the log. Its own storage row, so it outlives the room sleeping.

  /** Loads the stored check once per lifetime, unless one was started since the wake. A passed deadline ends it. */
  private loadReady(): Promise<void> {
    this.readyLoad ??= (async () => {
      const stored = await this.storage.get<ReadyRow>("ready");
      if (stored && this.ready === null) this.ready = stored;
      this.readyExpire();
      this.armReadyTimer();
    })();
    return this.readyLoad;
  }

  private readyRunning(): ReadyRow | null {
    return this.ready && this.ready.ended === undefined ? this.ready : null;
  }

  private storeReady(): void {
    this.readyLoad ??= Promise.resolve();
    if (this.ready) void this.storage.put("ready", this.ready).catch(() => undefined);
  }

  /** The check as clients see it: the time left now, and the answers still on seats the same holders hold. */
  private readyView(row: ReadyRow): ReadyCheckState {
    const answers: Record<string, ReadyCheckAnswer> = {};
    for (const seat of this.lobby?.seats ?? []) {
      const given = row.answers[seat.id];
      if (given && seat.holder !== undefined && given.h === (seat.tokenHash ?? "")) answers[seat.id] = given.a;
    }
    return {
      id: row.id,
      durationMs: READY_CHECK_MS,
      leftMs: row.ended === undefined ? Math.max(0, row.endsAt - this.clock()) : 0,
      answers,
      ...(row.ended === undefined ? {} : { ended: row.ended }),
    };
  }

  private broadcastReady(row: ReadyRow): void {
    this.broadcast({ v: 1, ch: "room", kind: "ready-check", check: this.readyView(row) });
  }

  /** Ends the running check (if any) for `why`: stored, told to everyone. */
  private endReady(why: ReadyCheckEnd): void {
    const row = this.readyRunning();
    if (!row) return;
    row.ended = why;
    if (this.readyTimer !== null) clearTimeout(this.readyTimer);
    this.readyTimer = null;
    this.storeReady();
    this.broadcastReady(row);
  }

  /** A running check whose deadline has passed ends as `timeout`. */
  private readyExpire(): void {
    const row = this.readyRunning();
    if (row && this.clock() >= row.endsAt) this.endReady("timeout");
  }

  private armReadyTimer(): void {
    if (this.readyTimer !== null) clearTimeout(this.readyTimer);
    this.readyTimer = null;
    const row = this.readyRunning();
    if (!row) return;
    const id = row.id;
    this.readyTimer = setTimeout(
      () => {
        this.readyTimer = null;
        if (this.ready?.id === id) this.endReady("timeout");
      },
      Math.max(0, row.endsAt - this.clock()),
    );
  }

  /** The running check after a change (an answer, seats, decks): over when everyone is ready, else told to everyone. */
  private readyEvaluate(): void {
    this.readyExpire();
    const row = this.readyRunning();
    if (!row || !this.lobby) return;
    const view = this.readyView(row);
    const people = readyCheckPeople(view, this.lobby.seats, [...this.participants.values()], this.epic());
    if (everyoneReady(people)) this.endReady("all-ready");
    else this.broadcastReady(row);
  }

  /** A seat's answer is Waiting again (its holder changed deck). Told with the lobby that follows. */
  /**
   * A seat's holder changed deck: they are Waiting again. Every seat they hold loses its answer, since a person's answer
   * stands on each of their seats and any Ready among them would still count.
   */
  private readyClearSeat(seatId: string): void {
    const row = this.readyRunning();
    if (!row) return;
    const holder = this.lobby?.seats.find((s) => s.id === seatId)?.holder;
    const seats =
      holder === undefined ? [seatId] : (this.lobby?.seats.filter((s) => s.holder === holder) ?? []).map((s) => s.id);
    let changed = false;
    for (const id of seats) {
      if (row.answers[id] === undefined) continue;
      delete row.answers[id];
      changed = true;
    }
    if (changed) this.storeReady();
  }

  /** One seat's answer goes (its holder left it mid-game), the holder's other seats keep theirs. */
  private readyDropSeatAnswer(seatId: string): void {
    const row = this.readyRunning();
    if (!row || row.answers[seatId] === undefined) return;
    delete row.answers[seatId];
    this.storeReady();
  }

  /** `ready-check-start`: the host (the organizer in an Epic room) asks. A running check is replaced by a fresh one. */
  private async readyStart(socket: RoomSocket, who: Participant): Promise<void> {
    if (this.meta?.code === undefined || !mayAskReady(who, this.epic())) return this.refuse(socket, "not-allowed");
    await this.loadReady();
    const lobby = this.lobby;
    // Judged again after the load: a hand-over may have demoted the sender while it ran.
    const current = this.participants.get(who.id);
    if (!lobby || !current || !mayAskReady(current, this.epic())) return this.refuse(socket, "not-allowed");
    const asked = readyCheckPeople({ answers: {} }, lobby.seats, [...this.participants.values()], this.epic());
    if (!asked.some((p) => !p.asker)) return this.refuse(socket, "out-of-order");
    const now = this.clock();
    // One bucket for the room: the host's id changes when it reconnects, the right to ask does not.
    if (!takeToken(this.readyBucket, "room", READY_CHECK_BURST, 1000 / READY_CHECK_REFILL_MS, now)) {
      return this.refuse(socket, "rate-limited");
    }
    this.ready = { id: (this.ready?.id ?? 0) + 1, startedAt: now, endsAt: now + READY_CHECK_MS, answers: {} };
    this.storeReady();
    this.armReadyTimer();
    this.readyEvaluate();
  }

  /** `ready-check-answer`: a seat holder answers for every seat they hold. An older or ended check is ignored. */
  private async readyAnswer(
    socket: RoomSocket,
    who: Participant,
    message: Extract<ClientMessage, { kind: "ready-check-answer" }>,
  ): Promise<void> {
    if (this.meta?.code === undefined) return this.refuse(socket, "not-allowed");
    // A seat its holder left during a game is not asked, so it takes no answer either.
    const mine = (this.lobby?.seats ?? []).filter((seat) => seat.holder === who.id && seat.left !== true);
    if (mine.length === 0) return this.refuse(socket, "not-seated");
    if (!takeToken(this.lobbyBuckets, who.id, LOBBY_MESSAGE_BURST, 2, this.clock())) {
      return this.refuse(socket, "rate-limited");
    }
    this.readyExpire();
    const row = this.readyRunning();
    if (!row || row.id !== message.id) return;
    for (const seat of mine) row.answers[seat.id] = { a: message.answer, h: seat.tokenHash ?? "" };
    this.storeReady();
    this.readyEvaluate();
  }

  /** `ready-check-cancel`: the asker ends the running check `id`. */
  private async readyCancel(
    socket: RoomSocket,
    who: Participant,
    message: Extract<ClientMessage, { kind: "ready-check-cancel" }>,
  ): Promise<void> {
    if (this.meta?.code === undefined || !mayAskReady(who, this.epic())) return this.refuse(socket, "not-allowed");
    this.readyExpire();
    const row = this.readyRunning();
    if (row && row.id === message.id) this.endReady("cancelled");
  }

  private setPlan(next: TablePlan | null): void {
    if (JSON.stringify(next) === JSON.stringify(this.plan)) return;
    this.plan = next;
    this.scheduleListing();
    // Stored only when it changes (a clear deletes the row); a failed write leaves memory right for this lifetime.
    this.planLoad ??= Promise.resolve();
    void (next ? this.storage.put("plan", next) : this.storage.delete("plan")).catch(() => undefined);
    this.broadcast({ v: 1, ch: "room", kind: "table-plan", plan: next });
  }

  /** Loads the stored chat backlog once per lifetime; lines said since the wake (already in memory) stay last. */
  private async loadBacklog(): Promise<void> {
    this.backlogLoad ??= (async () => {
      const stored = await this.storage.get<ChatLine[]>("chat");
      if (stored && stored.length > 0) this.backlog = [...stored, ...this.backlog].slice(-CHAT_BACKLOG_LINES);
    })();
    return this.backlogLoad;
  }

  /**
   * The host's setup step, relayed to everyone as a status line. Memory only: no row, no lobby revision. Rate limited
   * per host (over the limit is dropped, not refused); an unchanged step is not relayed again.
   */
  private hostActivity(
    socket: RoomSocket,
    who: Participant,
    message: Extract<ClientMessage, { kind: "host-activity" }>,
  ): void {
    if (who.role !== "host" || this.meta?.code === undefined) return this.refuse(socket, "not-allowed");
    const scenario = message.scenario ? clip(cleanText(message.scenario), MAX_ACTIVITY_SCENARIO_CHARS) : "";
    const next = message.step === "idle" ? null : { step: message.step, ...(scenario ? { scenario } : {}) };
    // An unchanged step costs nothing; an `idle` always goes through (guests must not keep a stale line); over the
    // limit, the update is dropped quietly (the host's next step replaces it), not refused.
    if (JSON.stringify(next) === JSON.stringify(this.activity)) {
      this.dropPendingActivity();
      return;
    }
    if (next === null) return this.setActivity(null);
    if (!takeToken(this.activityBucket, who.id, HOST_ACTIVITY_BURST, 1, this.clock())) {
      // Kept (the newest wins) and relayed when the bucket has refilled; the host is not told.
      this.pendingActivity = { who: who.id, step: next };
      this.pendingTimer ??= setTimeout(() => this.flushActivity(), 1000);
      return;
    }
    this.pendingActivity = null;
    this.setActivity(next);
  }

  private flushActivity(): void {
    this.pendingTimer = null;
    const pending = this.pendingActivity;
    if (!pending || this.meta === null) return;
    if (!takeToken(this.activityBucket, pending.who, HOST_ACTIVITY_BURST, 1, this.clock())) {
      this.pendingTimer = setTimeout(() => this.flushActivity(), 1000);
      return;
    }
    this.pendingActivity = null;
    this.setActivity(pending.step);
  }

  private dropPendingActivity(): void {
    this.pendingActivity = null;
    if (this.pendingTimer !== null) clearTimeout(this.pendingTimer);
    this.pendingTimer = null;
  }

  /** Sets (or clears) the host activity and tells everyone when it changed. */
  private setActivity(next: { step: HostActivityStep; scenario?: string } | null): void {
    if (next === null) this.dropPendingActivity();
    if (JSON.stringify(next) === JSON.stringify(this.activity)) return;
    this.activity = next;
    this.scheduleListing();
    this.broadcast({ v: 1, ch: "room", kind: "host-activity", ...(next ?? { step: "idle" }) });
  }

  /**
   * The table host's villain phase cursor, relayed to everyone but the host (guests follow it when the lobby says the
   * host leads). Memory only: no row, no lobby revision. Rate limited per host; over the limit the newest is kept and
   * relayed when a token is free, never refused. An unchanged cursor is not relayed again. Only the host of the table
   * it names may send one.
   */
  private villainCursor(
    socket: RoomSocket,
    who: Participant,
    message: Extract<ClientMessage, { kind: "villain-cursor" }>,
  ): void {
    if (who.role !== "host" || who.table !== message.table || !this.tables.has(message.table)) {
      return this.refuse(socket, "not-allowed");
    }
    const next: VillainCursor = { key: message.key, at: message.at, state: message.state };
    const kept = this.cursors.get(message.table);
    if (kept && sameCursor(kept, next)) {
      this.pendingCursors.delete(message.table);
      return;
    }
    if (!takeToken(this.cursorBucket, who.id, VILLAIN_CURSOR_BURST, VILLAIN_CURSOR_PER_SECOND, this.clock())) {
      this.pendingCursors.set(message.table, { who: who.id, cursor: next });
      this.cursorTimer ??= setTimeout(() => this.flushCursors(), 500);
      return;
    }
    this.pendingCursors.delete(message.table);
    this.setCursor(message.table, next, who.id);
  }

  private flushCursors(): void {
    this.cursorTimer = null;
    if (this.meta === null) return;
    for (const [table, pending] of [...this.pendingCursors]) {
      if (!takeToken(this.cursorBucket, pending.who, VILLAIN_CURSOR_BURST, VILLAIN_CURSOR_PER_SECOND, this.clock())) {
        continue;
      }
      this.pendingCursors.delete(table);
      this.setCursor(table, pending.cursor, pending.who);
    }
    if (this.pendingCursors.size > 0) this.cursorTimer = setTimeout(() => this.flushCursors(), 500);
  }

  private setCursor(table: string, cursor: VillainCursor, host: string): void {
    const kept = this.cursors.get(table);
    if (kept && sameCursor(kept, cursor)) return;
    this.cursors.set(table, cursor);
    this.sendGame(table, { v: 1, ch: "room", kind: "villain-cursor", table, ...cursor }, host);
  }

  /** The table's game was started over, rewound or ended: the cursor belongs to a phase that is gone. */
  private clearCursor(table: string, except?: string): void {
    this.pendingCursors.delete(table);
    if (!this.cursors.delete(table)) return;
    this.sendGame(table, { v: 1, ch: "room", kind: "villain-cursor", table, key: "-", at: 0, state: "none" }, except);
  }

  /** A participant left: whatever seats it asked for are no longer asked for. Its held seats stay, for a token rejoin. */
  private withdrawRequests(id: string): Promise<void> {
    // Under the lock, so a rollback never restores a request a leaving participant withdrew.
    return this.lobbyLock(() => this.withdrawRequestsLocked(id));
  }

  private async withdrawRequestsLocked(id: string): Promise<void> {
    const lobby = await this.loadLobby();
    if (!lobby) return;
    let changed = false;
    for (const seat of lobby.seats) if (this.dropRequest(seat.id, id)) changed = true;
    // Requests live in memory: nothing to store. Either way a player's other device hears that the one holding their seat
    // dropped, in a lobby turn, so never of a claim that is still being saved.
    if (changed) this.broadcastLobby(lobby);
    else this.tellElsewhere(lobby);
  }

  /**
   * The organizer's `lobby-set`: settings, seats and (Epic) tables, pods and each table's host. Validates everything
   * first, then changes the lobby in memory; the caller saves and broadcasts. Returns null when it refused, else the
   * changes to the room beyond the lobby row (participants' roles, table-host tokens, the pod state), which the caller
   * applies only once the row is saved, so a failed save leaves roles, tokens and pods as they were.
   */
  private async lobbySet(
    socket: RoomSocket,
    who: Participant,
    lobby: LobbyRow,
    message: Extract<ClientMessage, { kind: "lobby-set" }>,
  ): Promise<(() => void) | null> {
    const { settings } = lobby;
    const patch = message.settings;
    // Cheats are fixed once the game has started: a table's header is the room's sign of that.
    // So is "Everyone sees every hand": the watcher header's `roomHandsHidden` is written once, at the start.
    const changesCheats = patch?.cheats !== undefined && patch.cheats !== (settings.cheats === true);
    const changesOpen = patch?.openHands !== undefined && patch.openHands !== (settings.openHands === true);
    if (changesCheats || changesOpen) {
      for (const t of this.tables.values()) {
        await this.ensureLoaded(t);
        if (t.hasHeader) {
          this.refuse(socket, "not-allowed");
          return null;
        }
      }
    }
    const playMode = patch?.playMode ?? settings.playMode;
    // Switching to Host control without naming one starts at Own (each player undoes their own moves); Strict forces Off.
    const undoChoice = patch?.undo ?? (playMode !== settings.playMode ? undefined : settings.undo);
    let next: LobbySettings = {
      ...settings,
      playMode,
      undo: lobbyUndoFor(playMode, undoChoice),
      cheats: patch?.cheats ?? settings.cheats === true,
      ...(patch?.playMode !== undefined ? { playMode: patch.playMode } : {}),
      ...(patch?.tableRules !== undefined ? { tableRules: patch.tableRules } : {}),
      ...(patch?.mods !== undefined ? { mods: patch.mods.map((m) => ({ ...m })) } : {}),
      ...(patch?.multiSeat !== undefined ? { multiSeat: patch.multiSeat } : {}),
      ...(patch?.handover !== undefined ? { handover: patch.handover } : {}),
      ...(patch?.hostSeesHands !== undefined ? { hostSeesHands: patch.hostSeesHands } : {}),
      ...(patch?.openHands !== undefined ? { openHands: patch.openHands } : {}),
      ...(patch?.perilHidesHands !== undefined ? { perilHidesHands: patch.perilHidesHands } : {}),
      ...(patch?.villainPacing !== undefined ? { villainPacing: patch.villainPacing } : {}),
      ...(patch?.askToSit !== undefined ? { askToSit: patch.askToSit } : {}),
      ...(patch?.listed !== undefined ? { listed: patch.listed } : {}),
      ...(patch?.chat !== undefined ? { chat: patch.chat } : {}),
      ...(patch?.mode !== undefined ? { mode: patch.mode } : {}),
      ...(patch?.tieBreaks !== undefined ? { tieBreaks: patch.tieBreaks } : {}),
    };
    // A campaign run: `null` clears it, absent keeps it; the patch's own copy is stored, never the caller's object.
    if (patch?.campaign === null) {
      const { campaign: _cleared, ...rest } = next;
      next = rest;
    } else if (patch?.campaign !== undefined) {
      const { runId, campaignId, name, issue, finished, toRecord, heroes } = patch.campaign;
      next = {
        ...next,
        campaign: {
          runId,
          campaignId,
          name,
          ...(issue !== undefined ? { issue } : {}),
          ...(finished === true ? { finished } : {}),
          ...(toRecord !== undefined ? { toRecord } : {}),
          heroes: [...heroes],
        },
      };
    }
    // Only what the change adds: a mod the room had before the owner changed the rule stays until the host turns it off.
    const allowed = this.limits.allowedMods ?? null;
    if (patch?.mods?.some(({ id }) => !modAllowed(allowed, id) && !settings.mods.some((had) => had.id === id))) {
      this.refuse(socket, "server-mods");
      return null;
    }
    const wasEpic = settings.mode === "epic";
    const epic = next.mode === "epic";
    const wasCompetitive = settings.mode === "competitive";
    const competitive = next.mode === "competitive";
    const refuse = (reason: Refusal): null => {
      this.refuse(socket, reason);
      return null;
    };
    // Whether a table has a game needs its header: read once, only when tables or the mode change, or in an Epic room
    // (whose topology freezes once a table has started), or in a Competitive room.
    if (
      message.tables !== undefined ||
      message.pods !== undefined ||
      message.seats !== undefined ||
      epic !== wasEpic ||
      wasEpic ||
      competitive ||
      wasCompetitive
    ) {
      for (const t of this.tables.values()) await this.ensureLoaded(t);
    }
    // An Epic game that has started is a fixed set of tables, pods, hosts, seats and players: the coordinator, each
    // table's engine and every client's view were built from them, and a change would leave them disagreeing. Only
    // cosmetic edits (a table's or pod's name, a seat's label) and the play settings below stay open.
    // What the checks below judged: a table's header and end as read now. Hashing a new host's token awaits (no input
    // gate), and a start may land meanwhile, so the same read is compared again before anything changes.
    const startedNow = (): string => [...this.tables.values()].map((t) => `${t.hasHeader}${t.ended}`).join();
    const startedAtChecks = startedNow();
    const frozen = wasEpic && [...this.tables.values()].some((t) => t.hasHeader);
    const same = (a: unknown, b: unknown): boolean => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
    // An ordinary room's running game (issue #881): the seat-to-player mapping is the host engine's, and guests'
    // proposals are judged by it, so a seat may not be added, removed, reordered or given another player until the
    // table ends. Labels and holder handovers stay open.
    const seatsLive = !wasEpic && [...this.tables.values()].some((t) => t.hasHeader && !t.ended);
    if (frozen) {
      if (next.mode !== settings.mode) return refuse("out-of-order");
      if (patch?.mods !== undefined && !same(patch.mods, settings.mods)) return refuse("out-of-order");
      if (patch?.tableRules !== undefined && !same(patch.tableRules, settings.tableRules)) {
        return refuse("out-of-order");
      }
    }
    // Competitive: the mode, and while a game runs the teams, are locked (a team's scenario was already traded).
    const live = [...this.tables.values()].some((t) => t.hasHeader && !t.ended);
    if (live && competitive !== wasCompetitive) return refuse("out-of-order");
    // What the running game was built on (the rules and the tie-break option) is fixed while it runs; before it, a change
    // takes both teams' readiness back, since they agreed to other rules.
    const rulesSig = (s: LobbySettings): string =>
      JSON.stringify([s.playMode, s.tableRules, s.mods, s.tieBreaks !== false]);
    const settingsChanged = wasCompetitive && competitive && rulesSig(settings) !== rulesSig(next);
    if (
      live &&
      settingsChanged &&
      (settings.playMode !== next.playMode || (settings.tieBreaks !== false) !== (next.tieBreaks !== false))
    ) {
      return refuse("out-of-order");
    }

    let seats = lobby.seats;
    if (message.seats) {
      const ids = new Set(message.seats.map((s) => s.id));
      // Every seat holder must fit in the room, so the seats are capped by the participant limit too.
      const cap = Math.min(epic ? MAX_LOBBY_SEATS * MAX_LOBBY_TABLES : MAX_LOBBY_SEATS, this.limits.maxParticipants);
      if (ids.size !== message.seats.length || message.seats.length > cap) return refuse("bad-message");
      if (!epic && message.seats.some((s) => s.table !== undefined && s.table !== FIRST_TABLE)) {
        return refuse("bad-message");
      }
      // A seat id that stays keeps its holder, requests and token; its label may change; a removed one is gone. A seat
      // that moves to another table loses its holder (a participant plays at one table).
      if (frozen) {
        // The same seats at the same tables, each playing the same hero.
        const same1 = message.seats.length === lobby.seats.length;
        const unchanged = message.seats.every((spec) => {
          const kept = lobby.seats.find((s) => s.id === spec.id);
          if (!kept || (spec.table ?? FIRST_TABLE) !== this.seatTable(kept)) return false;
          return spec.player === undefined || String(spec.player) === String(kept.player);
        });
        if (!same1 || !unchanged) return refuse("out-of-order");
      }
      if (seatsLive) {
        const unchanged =
          message.seats.length === lobby.seats.length &&
          message.seats.every((spec, i) => {
            const kept = lobby.seats[i]!;
            return spec.id === kept.id && (spec.player === undefined || String(spec.player) === String(kept.player));
          });
        if (!unchanged) return refuse("not-allowed");
      }
      seats = message.seats.map((spec) => {
        const kept = lobby.seats.find((s) => s.id === spec.id);
        const table = epic ? (spec.table ?? FIRST_TABLE) : undefined;
        const moved = kept !== undefined && epic && this.seatTable(kept) !== table;
        // An Epic seat keeps its player when the spec leaves it out: the table's engine seated its heroes by it.
        const keptPlayer =
          (epic || seatsLive) && kept && !moved && kept.player !== undefined ? { player: kept.player } : {};
        const player = spec.player === undefined ? keptPlayer : { player: spec.player };
        const label = spec.label === undefined ? {} : { label: spec.label };
        const {
          label: _label,
          player: _old,
          table: _table,
          team: _team,
          ...rest
        } = moved || !kept ? ({ id: spec.id } as StoredSeat) : kept;
        // A seat's team is kept when the host's list omits it, so a guest's `team-set` is not undone by the next set.
        const team = competitive ? (spec.team ?? (moved ? undefined : kept?.team)) : undefined;
        return {
          ...rest,
          ...label,
          ...player,
          ...(table !== undefined ? { table } : {}),
          ...(team !== undefined ? { team } : {}),
        };
      });
    } else if (!epic && seats.some((s) => this.seatTable(s) !== FIRST_TABLE)) {
      return refuse("bad-message");
    }
    // Epic: seat n of a table plays that table's engine player p<n> (setup built each group's players in seat order), so
    // a seat with no player yet gets the next free one at its table. It is set here, once, so no client path can leave
    // a table without it, and the freeze above keeps it from then on.
    if (epic) {
      const used = new Map<string, Set<string>>();
      for (const seat of seats) {
        if (seat.player === undefined) continue;
        const at = this.seatTable(seat);
        used.set(at, (used.get(at) ?? new Set()).add(String(seat.player)));
      }
      const counts = new Map<string, number>();
      seats = seats.map((seat) => {
        const at = this.seatTable(seat);
        if (seat.player !== undefined) return seat;
        const taken = used.get(at) ?? new Set<string>();
        let n = counts.get(at) ?? 0;
        let id: string;
        do id = `p${++n}`;
        while (taken.has(id));
        counts.set(at, n);
        taken.add(id);
        used.set(at, taken);
        return { ...seat, player: id };
      });
    }
    if (!competitive) seats = seats.map(({ team: _team, ...rest }) => rest);
    // A campaign run seats one player per hero, in a standard room only.
    if (next.campaign) {
      if (epic || competitive || seats.length !== next.campaign.heroes.length) return refuse("campaign");
    }
    let teamsChanged = false;
    if (competitive) {
      for (const team of TEAMS) if (seats.filter((s) => s.team === team).length > 2) return refuse("team-size");
      const sig = (list: readonly StoredSeat[]) => list.map((s) => `${s.id}:${s.team ?? ""}`).join();
      teamsChanged = !wasCompetitive || sig(seats) !== sig(lobby.seats);
      // Changing who is on which team while a game runs is refused (the engine built its two areas from them).
      if (live && wasCompetitive && teamsChanged) return refuse("out-of-order");
      // A player is on one team.
      const side = new Map<string, TeamId>();
      for (const seat of seats) {
        if (!seat.holder || !seat.team) continue;
        const had = side.get(seat.holder);
        if (had !== undefined && had !== seat.team) return refuse("other-team");
        side.set(seat.holder, seat.team);
      }
    }
    if (!next.multiSeat) {
      // Turning multi-seat off cannot quietly take a seat from someone who holds two.
      const counts = new Map<string, number>();
      for (const seat of seats) if (seat.holder) counts.set(seat.holder, (counts.get(seat.holder) ?? 0) + 1);
      if ([...counts.values()].some((n) => n > 1)) return refuse("multi-seat");
    }

    let tablesNext: StoredTable[] | undefined;
    let podsNext: LobbyPod[] | undefined;
    let organizerTable: string | undefined;
    const newHosts: { table: string; id: string; token: string; hash: string }[] = [];
    const demote: string[] = [];
    const old = lobby.tables ?? [];

    if (!epic) {
      if (message.tables !== undefined || message.pods !== undefined) return refuse("bad-message");
      if (wasEpic) {
        // Any table with a log (t1 too: its end would move between rows) keeps the room Epic.
        if ([...this.tables.values()].some((t) => t.hasHeader)) return refuse("out-of-order");
        if (old.some((t) => t.host !== undefined)) return refuse("bad-table-host");
      }
    } else {
      const specs: readonly {
        id: string;
        name: string;
        pod: string;
        difficulty?: unknown;
        host?: string | null;
      }[] = message.tables ?? old.map(({ id, name, pod, difficulty }) => ({ id, name, pod, difficulty }));
      if (specs.length < 2 || specs.length > MAX_LOBBY_TABLES) return refuse("bad-message");
      const ids = new Set(specs.map((t) => t.id));
      if (ids.size !== specs.length || !ids.has(FIRST_TABLE)) return refuse("bad-message");
      for (const o of old) if (!ids.has(o.id) && this.tables.get(o.id)?.hasHeader) return refuse("out-of-order");
      if (frozen) {
        // The same tables, each in the same pod with the same difficulty; names may change.
        if (specs.length !== old.length) return refuse("out-of-order");
        for (const spec of specs) {
          const was = old.find((t) => t.id === spec.id);
          if (!was || was.pod !== spec.pod) return refuse("out-of-order");
          if (spec.difficulty !== undefined && !same(spec.difficulty, was.difficulty)) return refuse("out-of-order");
        }
        const podIds = new Set((lobby.pods ?? []).map((p) => p.id));
        if (message.pods && (message.pods.length !== podIds.size || message.pods.some((p) => !podIds.has(p.id)))) {
          return refuse("out-of-order");
        }
      }
      // A removed table's host is a plain participant again.
      for (const o of old) if (!ids.has(o.id) && o.host !== undefined) demote.push(o.host);
      if (!wasEpic && [...this.tables.values()].some((t) => t.hasHeader)) return refuse("out-of-order");
      // Pods: as given, else named by the tables' own pod ids (keeping any name already set).
      const podNames = new Map((lobby.pods ?? []).map((p) => [p.id, p.name]));
      const podSpecs =
        message.pods ?? [...new Set(specs.map((t) => t.pod))].map((id) => ({ id, name: podNames.get(id) ?? id }));
      podsNext = [];
      for (const pod of podSpecs) {
        const name = clip(cleanText(pod.name).replace(/\s+/g, " "), MAX_TABLE_NAME_CHARS);
        if (!hasVisible(name) || podsNext.some((p) => p.id === pod.id)) return refuse("bad-message");
        podsNext.push({ id: pod.id, name });
      }
      for (const seat of seats) if (!ids.has(this.seatTable(seat))) return refuse("no-such-table");
      for (const id of ids) {
        if (seats.filter((s) => this.seatTable(s) === id).length > MAX_LOBBY_SEATS) return refuse("bad-message");
      }

      // Who hosts each table. Keep what is there unless a spec says otherwise; one participant hosts at most one table.
      const ORGANIZER = Symbol("organizer");
      const desired = new Map<string, string | typeof ORGANIZER | null>();
      for (const spec of specs) {
        const was = old.find((t) => t.id === spec.id);
        if (spec.host === undefined) {
          desired.set(spec.id, lobby.organizerTable === spec.id ? ORGANIZER : (was?.host ?? null));
        } else if (spec.host === null) desired.set(spec.id, null);
        else desired.set(spec.id, spec.host === who.id ? ORGANIZER : spec.host);
      }
      const seen = new Set<string | typeof ORGANIZER>();
      for (const [tableId, d] of desired) {
        if (d === null) continue;
        if (seen.has(d)) return refuse("bad-table-host");
        seen.add(d);
        if (d === ORGANIZER) {
          organizerTable = tableId;
          continue;
        }
        if (old.find((t) => t.id === tableId)?.host === d) continue; // already its host
        const p = this.participants.get(d);
        if (!p) return refuse("no-such-participant");
        const holds = seats.some((s) => s.holder === d && this.seatTable(s) === tableId);
        if (!holds || this.isOrganizer(p)) return refuse("bad-table-host");
      }
      for (const [tableId, d] of desired) {
        const was = old.find((t) => t.id === tableId)?.host;
        if (typeof d === "string" && d !== was) {
          const token = newSeatToken();
          newHosts.push({ table: tableId, id: d, token, hash: await sha256Hex(token) });
        }
        if (was !== undefined && was !== d) demote.push(was);
      }
      // Nobody takes a table over, and no table changes hands, once it has started.
      if (frozen && (newHosts.length > 0 || demote.length > 0 || organizerTable !== lobby.organizerTable)) {
        return refuse("out-of-order");
      }
      tablesNext = [];
      for (const spec of specs) {
        const name = clip(cleanText(spec.name).replace(/\s+/g, " "), MAX_TABLE_NAME_CHARS);
        if (!hasVisible(name) || !podsNext.some((p) => p.id === spec.pod)) return refuse("bad-message");
        const d = desired.get(spec.id);
        const fresh = newHosts.find((h) => h.table === spec.id);
        const was = old.find((t) => t.id === spec.id);
        const hash = fresh ? fresh.hash : typeof d === "string" ? was?.hostTokenHash : undefined;
        tablesNext.push({
          id: spec.id,
          name,
          pod: spec.pod,
          ...(spec.difficulty !== undefined ? { difficulty: spec.difficulty } : {}),
          ...(typeof d === "string" ? { host: d } : {}),
          ...(hash ? { hostTokenHash: hash } : {}),
        });
      }
    }

    if (startedNow() !== startedAtChecks) return refuse("out-of-order");
    // Everything checked: change the lobby.
    lobby.settings = next;
    lobby.seats = seats;
    if (!competitive) {
      // The sealed row is deleted once the lobby that leaves Competitive is saved (in the lobby turn).
      delete lobby.competitive;
      this.sealed = undefined;
    } else if (!lobby.competitive || !wasCompetitive) {
      lobby.competitive = newCompetitive(lobby.competitive);
      this.sealed = undefined;
    } else if (teamsChanged || settingsChanged) {
      lobby.competitive.ready = { registration: false, resistance: false };
      lobby.competitive.revealed = false;
      bumpRev(lobby.competitive);
    }
    if (epic) {
      lobby.tables = tablesNext!;
      lobby.pods = podsNext!;
      if (organizerTable !== undefined) lobby.organizerTable = organizerTable;
      else delete lobby.organizerTable;
    } else {
      delete lobby.tables;
      delete lobby.pods;
      delete lobby.organizerTable;
    }
    this.syncTables(lobby);
    for (const id of [...this.requests.keys()]) if (!seats.some((seat) => seat.id === id)) this.requests.delete(id);
    // The people, once the lobby row is saved: a replaced host is a plain participant again; the organizer hosts its
    // table (or none); a new host is promoted and told its token privately.
    // Cleared or swapped for another run: the old run's copy goes.
    const campaignCleared = settings.campaign !== undefined && settings.campaign.runId !== next.campaign?.runId;
    return () => {
      if (campaignCleared) this.dropCampaignCopy();
      if (wasEpic && !epic) this.podState = undefined;
      for (const id of demote) if (this.participants.has(id)) this.makeHost(id, undefined, false);
      if (epic || wasEpic) this.makeHost(who.id, epic ? organizerTable : FIRST_TABLE, epic, true);
      for (const h of newHosts) {
        this.makeHost(h.id, h.table, false);
        this.sendTo(h.id, { v: 1, ch: "room", kind: "table-host-token", table: h.table, token: h.token });
      }
      if (epic || wasEpic) for (const t of this.tables.values()) this.broadcastTable(t);
    };
  }

  private lobbyMessage(
    socket: RoomSocket,
    who: Participant,
    message: Exclude<
      Extract<ClientMessage, { ch: "room" }>,
      {
        kind:
          | "hello"
          | "room-close"
          | "room-set"
          | "participant-remove"
          | "participants-unblock"
          | "host-activity"
          | "villain-cursor"
          | "table-plan"
          | "ready-check-start"
          | "ready-check-answer"
          | "ready-check-cancel"
          | "campaign-copy"
          | CampaignKind;
      }
    >,
  ): Promise<void> {
    return this.lobbyLock(() => {
      // The role is read again inside the turn: `who` was captured before the lock, and a hand-over committed while this
      // waited may have demoted (or promoted) the sender, whose queued message must not run with the old role.
      const current = this.participants.get(who.id);
      return current ? this.lobbyMessageLocked(socket, current, message) : Promise.resolve();
    });
  }

  private async lobbyMessageLocked(
    socket: RoomSocket,
    who: Participant,
    message: Exclude<
      Extract<ClientMessage, { ch: "room" }>,
      {
        kind:
          | "hello"
          | "room-close"
          | "room-set"
          | "participant-remove"
          | "participants-unblock"
          | "host-activity"
          | "villain-cursor"
          | "table-plan"
          | "ready-check-start"
          | "ready-check-answer"
          | "ready-check-cancel"
          | "campaign-copy"
          | CampaignKind;
      }
    >,
  ): Promise<void> {
    // A turn that waited for the lock may belong to a participant who has left since: it must not add a request.
    if (!this.participants.has(who.id)) return;
    const lobby = await this.loadLobby();
    if (!lobby) return this.refuse(socket, "not-allowed");
    const isHost = this.isOrganizer(who);
    // A host's lobby edits count as host activity, like a game message does.
    if (who.role === "host") await this.touchHost();
    // A participant's lobby messages are rate limited, so a loop of requests cannot flood the room.
    if (!takeToken(this.lobbyBuckets, who.id, LOBBY_MESSAGE_BURST, 2, this.clock())) {
      return this.refuse(socket, "rate-limited", "rid" in message ? { rid: message.rid } : {});
    }
    const { settings } = lobby;
    const before = this.lobbyBefore(lobby);
    // Seat tokens wait here until the lobby row that holds their hashes is saved.
    const tokens: Array<() => void> = [];
    const seatOf = (id: string) => lobby.seats.find((seat) => seat.id === id);
    const handover = settings.handover !== false;
    // Whose seats' full decks this participant may read and refuse: the host's, all of them in a standard room; in an
    // Epic room the host of a table reads its own table's seats (the organizer too, only if it hosts a table).
    const inDeckScope = (): boolean => (this.epic() ? who.role === "host" && who.table !== undefined : isHost);
    const deckScope = (seat: StoredSeat): boolean => !this.epic() || this.seatTable(seat) === who.table;
    const gameLive = (seat: StoredSeat): Promise<boolean> => this.seatPlaying(seat);
    // Only a change of holder, or the host setting the lobby, is stored. A request or its withdrawal is memory only.
    let persist = false;
    // A stored change no Start has to judge again (a seat fact while its game runs) keeps the lobby's revision.
    let bump = true;
    const holdersBefore = holdersOf(lobby);
    let clearChat = false;
    // A lobby-set's changes to the room beyond the row (roles, table-host tokens): run once the row is saved.
    let leftCompetitive = false;
    let applyRoom: (() => void) | undefined;

    switch (message.kind) {
      case "host-order": {
        // The role is read again inside the turn: `who` was captured before the lock.
        const current = this.participants.get(who.id);
        if (!current) return;
        const ordered = this.hostOrder(current, lobby, message);
        if (typeof ordered === "string") return this.refuse(socket, ordered);
        if (ordered === null) return;
        lobby.hosting = ordered.hosting;
        // The order changes nothing a start judged, so the revision stays (like a seat fact).
        if (!(await this.saveLobby(before, false))) {
          this.refuse(socket, "not-saved");
          return;
        }
        this.broadcastHostState(lobby, message.slot);
        return;
      }
      case "host-handoff":
        return this.hostHandoff(socket, who, lobby, message, before);
      case "host-claim":
        return this.hostClaim(socket, who, lobby, message, before);
      case "host-decline":
        return this.hostDecline(socket, who, lobby, message, before);
      case "host-ready":
        return this.hostReady(socket, who, lobby, message, before);
      case "seat-code-request":
        return this.seatCode(socket, who, lobby, message, before);
      case "seat-claim":
        return this.seatClaim(socket, who, lobby, message, before);
      case "lobby-set": {
        if (!isHost) return this.refuse(socket, "not-allowed");
        if (message.ifRev !== undefined && (lobby.rev ?? 0) !== message.ifRev) {
          return this.refuse(socket, "lobby-changed");
        }
        // A change that changes nothing is not stored: it would bump the revision a host's start was judged at (#881).
        const rowBefore = JSON.stringify([lobby.settings, lobby.seats, lobby.tables, lobby.pods, lobby.organizerTable]);
        const chatWasOn = lobby.settings.chat;
        const listedWas = lobby.settings.listed;
        const askWas = lobby.settings.askToSit;
        // Listing a room on the official server needs an account (#1598): judged before anything is applied.
        let accepted: AcceptedListPass | undefined;
        const verify = this.limits.verifyListPass;
        if (verify && !this.limits.listAll && message.settings?.listed === true && listedWas !== true) {
          accepted = (message.listPass ? await verify(message.listPass, this.clock()) : null) ?? undefined;
          // A pass lists one room once: a reused one is no better than none.
          if (accepted === undefined || (await this.loadListPasses())[accepted.id] !== undefined) {
            return this.refuse(socket, "list-needs-account");
          }
        }
        const applied = await this.lobbySet(socket, who, lobby, message);
        if (!applied) return;
        applyRoom = applied;
        // Stored with the lobby row below (one put); `saveLobby` also clears it when listing is turned off.
        if (accepted) {
          this.listingStage = { by: accepted.player, passId: accepted.id, passExpiresAt: accepted.expiresAt };
        }
        if (chatWasOn && !lobby.settings.chat) {
          // Chat turned off: the stored lines go with it, so a later turn-on starts clean.
          clearChat = true;
        }
        if (listedWas === true && !this.isListed(lobby)) this.removalOwed = true;
        // Asking turned off: pending requests have no one to approve them now. They are dropped, and those guests see
        // Take on the seats that are still open.
        if (askWas === true && lobby.settings.askToSit !== true) this.requests.clear();
        persist =
          JSON.stringify([lobby.settings, lobby.seats, lobby.tables, lobby.pods, lobby.organizerTable]) !== rowBefore;
        break;
      }
      case "team-set":
      case "team-ready":
      case "scenario-submit":
      case "sealed-reveal": {
        if (!(await this.competitiveMessage(socket, who, lobby, message, before))) return;
        // A true return changed the lobby: save it (and its revision) so hibernation keeps teams, readiness and reveal.
        persist = true;
        break;
      }
      case "seat-request": {
        const seat = seatOf(message.seat);
        if (!seat) return this.refuse(socket, "no-such-seat");
        if (!isHost && !this.sameBuild(who.build, settings)) return this.refuse(socket, "build-mismatch");
        if (seat.holder === who.id) {
          // Already theirs; a seat they left mid-game (handover off) is theirs to take again.
          if (!seat.left) return;
          delete seat.left;
          persist = true;
          break;
        }
        if (seat.holder) return this.refuse(socket, "seat-taken");
        if (this.holdsElsewhere(lobby, who.id, this.seatTable(seat))) return this.refuse(socket, "other-table");
        if (!settings.multiSeat && this.seatsHeldBy(lobby, who.id) > 0) return this.refuse(socket, "multi-seat");
        if (this.holdsOtherTeam(lobby, who.id, seat.id, seat.team)) return this.refuse(socket, "other-team");
        if (await this.switchesSide(lobby, who.id, seat.team)) return this.refuse(socket, "other-team");
        // A guest claims an open seat at once unless the host has guests ask, or a game is running: a seat that opens
        // mid-game (its player left) is the host's to take over or give on, so a guest's request then waits for them.
        let claim = !isHost && settings.askToSit !== true;
        if (claim && (await gameLive(seat))) claim = false;
        if (claim) {
          const now = this.clock();
          const last = this.lastClaim.get(who.id);
          if (last !== undefined && now - last < CLAIM_COOLDOWN_MS) return this.refuse(socket, "rate-limited");
          this.lastClaim.set(who.id, now);
        }
        if (isHost || claim) {
          // The host approves their own request; a guest claims an open seat (above).
          tokens.push(await this.grant(seat, who));
          persist = true;
        } else {
          const list = this.requests.get(seat.id) ?? [];
          if (list.includes(who.id)) return;
          this.requests.set(seat.id, [...list, who.id]);
        }
        break;
      }
      case "seat-release": {
        const seat = seatOf(message.seat);
        if (!seat) return this.refuse(socket, "no-such-seat");
        if (seat.holder === who.id) {
          if (!handover && (await gameLive(seat))) {
            // Leaving a seat mid-game with handover off: it stays reserved for them (their token keeps working).
            seat.left = true;
            // Not asked while left, and Waiting again once they take it back: its ready check answer goes now (#1490).
            this.readyDropSeatAnswer(seat.id);
            delete seat.takenOver;
          } else await this.freeSeat(seat);
          persist = true;
        } else if (!this.dropRequest(seat.id, who.id)) {
          return this.refuse(socket, "not-allowed");
        }
        break;
      }
      case "seat-assign": {
        if (!isHost) return this.refuse(socket, "not-allowed");
        const seat = seatOf(message.seat);
        if (!seat) return this.refuse(socket, "no-such-seat");
        const target = this.participants.get(message.participant);
        if (!target) return this.refuse(socket, "no-such-participant");
        if (!this.isOrganizer(target) && !this.sameBuild(target.build, settings)) {
          return this.refuse(socket, "build-mismatch");
        }
        if (seat.holder && seat.holder !== target.id) {
          // A seat whose player left it or is away is not the host's to hand on while handover is off.
          const gone = seat.left === true || !this.participants.has(seat.holder);
          return this.refuse(socket, !handover && (await gameLive(seat)) && gone ? "handover-off" : "seat-taken");
        }
        if (seat.holder === target.id) {
          if (!seat.left) return;
          delete seat.left;
          persist = true;
          break;
        }
        if (this.holdsElsewhere(lobby, target.id, this.seatTable(seat))) return this.refuse(socket, "other-table");
        if (!settings.multiSeat && this.seatsHeldBy(lobby, target.id) > 0) return this.refuse(socket, "multi-seat");
        if (this.holdsOtherTeam(lobby, target.id, seat.id, seat.team)) return this.refuse(socket, "other-team");
        if (await this.switchesSide(lobby, target.id, seat.team)) return this.refuse(socket, "other-team");
        tokens.push(await this.grant(seat, target));
        persist = true;
        break;
      }
      case "take-over": {
        const seat = seatOf(message.seat);
        if (!isHost && !(who.role === "host" && seat && who.table === this.seatTable(seat))) {
          return this.refuse(socket, "not-allowed");
        }
        if (!seat) return this.refuse(socket, "no-such-seat");
        if (!handover) return this.refuse(socket, "handover-off");
        // An away seat (held, holder not connected) or a vacant one (its holder left it, Quin 2026-11-20: a seated player's
        // Concede is leaving the seat). A connected holder is the host's to deny instead.
        if (seat.holder && this.participants.has(seat.holder)) return this.refuse(socket, "not-away");
        if (seat.takenOver) return;
        seat.takenOver = true;
        persist = true;
        break;
      }
      case "give-back": {
        const seat = seatOf(message.seat);
        if (!isHost && !(who.role === "host" && seat && who.table === this.seatTable(seat))) {
          return this.refuse(socket, "not-allowed");
        }
        if (!seat) return this.refuse(socket, "no-such-seat");
        if (!seat.takenOver) return;
        delete seat.takenOver;
        persist = true;
        break;
      }
      case "seat-show-hand": {
        const seat = seatOf(message.seat);
        if (!seat) return this.refuse(socket, "no-such-seat");
        // The holder decides (an away holder too, so a taken-over seat can be flipped by both). The host decides too for a seat it acts for (taken over) and for one nobody holds.
        if (seat.holder !== who.id && !(isHost && (seat.takenOver === true || !seat.holder))) {
          return this.refuse(socket, "not-allowed");
        }
        if ((seat.showsHand === true) === message.on) return;
        if (message.on) seat.showsHand = true;
        else delete seat.showsHand;
        persist = true;
        break;
      }
      case "seat-fact": {
        const seat = seatOf(message.seat);
        if (!seat) return this.refuse(socket, "no-such-seat");
        // A fact about the person in the seat: only its holder says it, and the host reads it at Start.
        if (seat.holder !== who.id) return this.refuse(socket, "not-allowed");
        if (seat.wonPreviousGame === message.won && seat.factReq === message.req) return;
        // Only the answer to the seat's current ask is kept: an answer to an ask since replaced (its read was slower)
        // never overwrites the current one. Asks are matched by identity, never ordered: their numbers come from each
        // host's clock. A holder who answered past the limit is not told (they sent nothing themselves).
        const asked = this.factAsks.get(seat.id);
        if (asked !== undefined && asked !== message.req) return;
        if (!takeToken(this.factBuckets, who.id, FACT_BURST, 1 / FACT_REFILL_SECONDS, this.clock())) return;
        seat.wonPreviousGame = message.won;
        seat.factReq = message.req;
        // Start gathers the facts before it judges anything, so a fact moves no revision (as a re-attach does not).
        bump = false;
        persist = true;
        break;
      }
      case "seat-facts-request": {
        // The host's Start (an Epic table's host for its own seats) asks each other holder in its scope.
        if (!inDeckScope()) return this.refuse(socket, "not-allowed");
        // One a Start; past the limit the holders are not asked, and Start reads what it has.
        if (!takeToken(this.factBuckets, `ask:${who.id}`, FACT_ASK_BURST, 1 / FACT_REFILL_SECONDS, this.clock()))
          return;
        const asked = lobby.seats.filter((seat) => deckScope(seat) && seat.holder && seat.holder !== who.id);
        for (const seat of asked) this.factAsks.set(seat.id, message.req);
        const holders = new Set(asked.map((seat) => seat.holder!));
        for (const holder of holders) this.sendTo(holder, { v: 1, ch: "room", kind: "fact-request", req: message.req });
        return;
      }
      case "seat-deck": {
        const seat = seatOf(message.seat);
        if (!seat) return this.refuse(socket, "no-such-seat");
        // The hero and deck are fixed while a game runs (the engine's player and deck are set at Start): a different
        // deck waits for the next game, once the table has ended.
        if (await gameLive(seat)) return this.refuse(socket, "not-allowed");
        // A holder sets their own seat's deck; the host may set any seat's, which is then a preset.
        if (seat.holder !== who.id && !isHost) return this.refuse(socket, "not-allowed");
        const preset = isHost && seat.holder !== who.id;
        // A preset does not overwrite a deck its holder chose: take the seat back first.
        if (preset && seat.holder && !seat.deckPreset && seat.deck) return this.refuse(socket, "not-allowed");
        const now = this.clock();
        if (
          !takeToken(this.deckBuckets, who.id, DECK_MESSAGE_BURST, 1 / DECK_REFILL_SECONDS, now) ||
          !takeToken(this.roomDeckBucket, "room", ROOM_DECK_BURST, 1 / ROOM_DECK_REFILL_SECONDS, now)
        ) {
          return this.refuse(socket, "rate-limited");
        }
        // The size is the deck as sent, in bytes; the shape and counts were checked when the message was read.
        if (DECK_BYTES.encode(JSON.stringify(message.deck)).length > MAX_SEAT_DECK_BYTES) {
          return this.refuse(socket, "too-large");
        }
        const deck = cleanDeck(message.deck);
        if (!deck) return this.refuse(socket, "bad-message");
        // The same deck again changes nothing, so it writes nothing and tells no one.
        if (seat.deck && (seat.deckPreset === true) === preset && JSON.stringify(seat.deck) === JSON.stringify(deck)) {
          return;
        }
        // A holder's own deck over the host's preset keeps the preset behind it, for when they give the seat up.
        if (!preset && seat.deckPreset && seat.deck) seat.presetDeck = seat.deck;
        if (preset) delete seat.presetDeck;
        seat.deck = deck;
        if (preset) seat.deckPreset = true;
        else delete seat.deckPreset;
        // A new deck: that seat's ready check answer is Waiting again (#1490).
        this.readyClearSeat(seat.id);
        persist = true;
        break;
      }
      case "seat-decks-request": {
        // The full lists go to the host alone, on request, never in the lobby everyone gets. In an Epic room that is
        // each table's host, for the seats at its own table: it judges and deals that table's game.
        if (!inDeckScope()) return this.refuse(socket, "not-allowed");
        this.sendTo(who.id, {
          v: 1,
          ch: "room",
          kind: "seat-decks",
          decks: lobby.seats.filter(deckScope).flatMap((seat) =>
            seat.deck
              ? [
                  {
                    seat: seat.id,
                    ...(seat.holder ? { holder: seat.holder } : {}),
                    preset: seat.deckPreset === true,
                    deck: seat.deck,
                    ...(seat.holder && seat.wonPreviousGame !== undefined
                      ? {
                          wonPreviousGame: seat.wonPreviousGame,
                          ...(seat.factReq !== undefined ? { factReq: seat.factReq } : {}),
                        }
                      : {}),
                  },
                ]
              : [],
          ),
        });
        return;
      }
      case "deck-refused": {
        // The host's engine judged a deck at Start: only that seat's holder is told why.
        if (!inDeckScope()) return this.refuse(socket, "not-allowed");
        const seat = seatOf(message.seat);
        if (!seat) return this.refuse(socket, "no-such-seat");
        if (!deckScope(seat)) return this.refuse(socket, "not-allowed");
        const reason = clip(cleanText(message.reason), MAX_DECK_REFUSAL_CHARS);
        if (seat.holder && seat.holder !== who.id) {
          this.sendTo(seat.holder, {
            v: 1,
            ch: "room",
            kind: "deck-refused",
            seat: seat.id,
            code: message.code,
            reason,
          });
        }
        return;
      }
      case "seat-deny": {
        if (!isHost) return this.refuse(socket, "not-allowed");
        const seat = seatOf(message.seat);
        if (!seat) return this.refuse(socket, "no-such-seat");
        if (this.dropRequest(seat.id, message.participant)) {
          // A pending request: memory only. The requester is told, or it would keep asking after every reconnect.
          this.sendTo(message.participant, { v: 1, ch: "room", kind: "seat-denied", seat: seat.id });
        } else if (seat.holder === message.participant) {
          await this.freeSeat(seat);
          persist = true;
        } else {
          // The request is gone (the room woke from hibernation, or the requester withdrew): not an error, the host
          // just needs the current lobby.
          this.sendSocket(socket, { v: 1, ch: "room", kind: "lobby", ...this.lobbyState(lobby) });
          return;
        }
        break;
      }
    }
    if (persist) await this.noteTeams(lobby, holdersBefore);
    if (!persist) this.listingStage = undefined;
    if (persist) {
      if (!(await this.saveLobby(before, bump))) {
        // Nothing was committed: no token goes out and the lobby in memory is as it was. The sender is told to retry.
        this.refuse(socket, "not-saved");
        this.broadcastLobby(lobby);
        return;
      }
      // Left Competitive: the scenarios go with the mode, once the lobby that says so is stored (deleted after the
      // sends below: a stale row is harmless, a skipped token send is not).
      leftCompetitive = !!before.row.competitive && !lobby.competitive;
      for (const send of tokens) send();
      applyRoom?.();
      applyRoom = undefined;
      // A holder who plays is not counted as a watcher, so a change of holders changes the roster's count.
      this.broadcastRoster();
      if (clearChat) {
        // Only once the lobby that turned chat off is stored: a failed save leaves the lines where they were.
        this.backlog = [];
        this.backlogLoad = Promise.resolve();
        try {
          await this.storage.delete("chat");
        } catch {
          // The lobby is saved; stale lines in the chat row are cleared by the next chat write, so go on to the broadcast.
        }
      }
    }
    // A lobby-set that changed nothing stored still carries its room changes (a re-sent host, say).
    applyRoom?.();
    this.broadcastLobby(lobby);
    this.scheduleListing();
    if (leftCompetitive) {
      this.sealed = undefined;
      try {
        await this.storage.delete(SEALED_KEY);
      } catch {
        // A stale sealed row is harmless: a new Competitive lobby starts with nothing submitted.
      }
    }
  }

  /**
   * `seat-code-request` (#886): a one-time code for every seat the sender holds, to the sender alone. Only its hash is
   * stored, with when it runs out, so a code outlives the room's sleep. One lobby write.
   */
  private async seatCode(
    socket: RoomSocket,
    who: Participant,
    lobby: LobbyRow,
    message: Extract<ClientMessage, { kind: "seat-code-request" }>,
    before: LobbySnapshot,
  ): Promise<void> {
    const ask = { rid: message.rid };
    const mine = lobby.seats.filter((seat) => seat.holder === who.id);
    if (mine.length === 0) return this.refuse(socket, "not-seated", ask);
    const now = this.clock();
    if (!takeToken(this.seatCodeBuckets, who.id, SEAT_CODE_BURST, 1 / SEAT_CODE_REFILL_SECONDS, now)) {
      return this.refuse(socket, "rate-limited", ask);
    }
    const code = generateRoomCode(undefined, SEAT_CODE_LENGTH);
    const moveCode = { hash: await sha256Hex(code), until: now + SEAT_CODE_TTL_MS };
    for (const seat of mine) seat.moveCode = { ...moveCode };
    // Nothing a start judges has changed, and nobody else sees a difference: no revision, no broadcast.
    if (!(await this.saveLobby(before, false))) return this.refuse(socket, "not-saved", ask);
    this.sendSocket(socket, { v: 1, ch: "room", kind: "seat-code", code, ttlMs: SEAT_CODE_TTL_MS });
  }

  /**
   * `seat-claim` (#886, docs/seat-moves.md): a player takes every seat they hold on another device over to this one. The
   * proof is the one-time code that device shows, or this socket's seat key. One lobby turn and one write: two devices
   * racing queue here, the first changes the seats' generation (and spends the code), and the other is refused.
   *
   * To the rest of the room this is a reconnect, not a change of player: the deck, readiness, shown hand, a host's
   * take-over and the lobby's revision all stay, so nothing a start judged is undone.
   */
  private async seatClaim(
    socket: RoomSocket,
    who: Participant,
    lobby: LobbyRow,
    message: Extract<ClientMessage, { kind: "seat-claim" }>,
    before: LobbySnapshot,
  ): Promise<void> {
    const refuse = (reason: Refusal): void => this.refuse(socket, reason, { rid: message.rid });
    const now = this.clock();
    const found =
      message.code === undefined
        ? this.seatsByKey(lobby, who, message.seats ?? [])
        : await this.seatsByCode(lobby, who, message.code, now);
    if (typeof found === "string") return refuse(found);
    const { settings } = lobby;
    if (!this.isOrganizer(who) && !this.sameBuild(who.build, settings)) return refuse("build-mismatch");
    for (const seat of found) {
      if (this.holdsElsewhere(lobby, who.id, this.seatTable(seat))) return refuse("other-table");
      if (this.holdsOtherTeam(lobby, who.id, seat.id, seat.team)) return refuse("other-team");
      if (await this.switchesSide(lobby, who.id, seat.team)) return refuse("other-team");
    }
    // Each seat was held against those already here; now against each other. Two devices of one player may sit on opposing
    // teams or at two tables, and no one device may have both.
    const spread = this.seatsSpread(found);
    if (spread) return refuse(spread);
    // Several seats on the one device (the host allowed it once) move together as they are; they never add up to more.
    const from = new Set(found.flatMap((seat) => (seat.holder === undefined ? [] : [seat.holder])));
    if (!settings.multiSeat && this.seatsHeldBy(lobby, who.id) + from.size > 1) return refuse("multi-seat");
    const ids = found.map((seat) => seat.id);
    // The device being moved from is in the middle of becoming the host (an offer open to its seat, or a hand-over it has
    // not finished): its seat stays put until that settles, which is seconds away.
    for (const row of Object.values(lobby.hosting ?? {})) {
      const offer = openOffer(row, now);
      // Until the successor arrives, the role may still go back to the one before it, seat and all.
      const settling =
        row.reattachUntil !== undefined && row.reattachUntil > now ? [row.hostSeat, row.prior?.seat] : [];
      if ([offer?.seat, ...settling].some((id) => id !== undefined && ids.includes(id))) {
        return refuse("handing-over");
      }
    }
    if (!takeToken(this.seatMoveBucket, "room", SEAT_MOVE_BURST, 1 / SEAT_MOVE_REFILL_SECONDS, now)) {
      return refuse("rate-limited");
    }
    // One secret for them all, the claimant's own: it has kept it already, so nothing is lost with the answer.
    const tokenHash = await sha256Hex(message.token);
    const live = lobby.competitive !== undefined && (await this.gameLive());
    // Nothing awaits from here to the save. The claimant may have left during the hash.
    if (!this.participants.has(who.id)) return;
    const rehosted = new Set<string>();
    for (const seat of found) {
      const kept = seat.ident;
      const old = seat.holder === undefined ? undefined : this.participants.get(seat.holder);
      this.seatChangedHands(seat, who);
      // Moved by code to a device with no key of its own: the player's other devices can still take the seat back.
      if (who.seatIdent === undefined && kept !== undefined) seat.ident = kept;
      this.seatHolder(seat, who);
      seat.tokenHash = tokenHash;
      delete seat.left;
      for (const slot of [this.seatTable(seat), ORGANIZER_SLOT]) {
        const fromHost = old !== undefined && this.hostsSlot(old, slot);
        const hosting = this.hostsSlot(who, slot)
          ? withSeatAtHost(lobby.hosting, slot, seat.id)
          : withHostSeatMoved(lobby.hosting, slot, seat.id, this.seatFacts(lobby), fromHost);
        if (!hosting || hosting === lobby.hosting) continue;
        lobby.hosting = hosting;
        rehosted.add(slot);
      }
    }
    if (live) this.noteSides(lobby);
    if (!(await this.saveLobby(before, false))) {
      this.tellElsewhere(lobby);
      return refuse("not-saved");
    }
    for (const id of ids) {
      // The old device's answers stay with it (it is told them as they come); the new one starts from the log.
      this.resultLedger.delete(id);
      this.dropRequest(id, who.id);
    }
    for (const seat of ids)
      this.sendSocket(socket, { v: 1, ch: "room", kind: "seat-token", seat, token: message.token });
    for (const id of from) {
      this.sendTo(id, {
        v: 1,
        ch: "room",
        kind: "seat-moved",
        seats: ids,
        ...(who.device ? { device: who.device } : {}),
      });
    }
    this.broadcastRoster();
    this.broadcastLobby(lobby);
    this.scheduleListing();
    if (!this.limits.hostMigration) return;
    for (const slot of rehosted) this.broadcastHostState(lobby, slot);
    // As for a reconnect: a table with no host may be this device's to take now.
    for (const slot of new Set(found.map((seat) => this.seatTable(seat)))) {
      if (this.hostedSlots().includes(slot)) await this.advanceVacancy(lobby, slot, who.id);
    }
    this.sendHostStates(socket, lobby, this.participants.get(who.id));
  }

  /** Why these seats cannot be on one device together: they are at two tables, or on both teams. */
  private seatsSpread(seats: readonly StoredSeat[]): "other-table" | "other-team" | null {
    if (new Set(seats.map((seat) => this.seatTable(seat))).size > 1) return "other-table";
    return new Set(seats.flatMap((seat) => seat.team ?? [])).size > 1 ? "other-team" : null;
  }

  /** A key claim's seats: all the player's, exactly as the claimant was told (`seat-elsewhere`), or the refusal. */
  private seatsByKey(lobby: LobbyRow, who: Participant, refs: readonly SeatMoveRef[]): StoredSeat[] | Refusal {
    if (who.seatIdent === undefined) return "claimed";
    const mine = this.seatsOfIdent(lobby, who.seatIdent).filter((seat) => seat.holder !== who.id);
    const same =
      mine.length > 0 &&
      mine.length === refs.length &&
      mine.every((seat) => refs.some((ref) => ref.seat === seat.id && ref.gen === (seat.gen ?? 0)));
    return same ? mine : "claimed";
  }

  /** A code claim's seats: all those of the device showing the code, or the refusal. Every try spends from two buckets. */
  private async seatsByCode(
    lobby: LobbyRow,
    who: Participant,
    typed: string,
    now: number,
  ): Promise<StoredSeat[] | Refusal> {
    if (!takeToken(this.seatGuessBuckets, who.id, SEAT_GUESS_BURST, 1 / SEAT_GUESS_REFILL_SECONDS, now)) {
      return "rate-limited";
    }
    const holder = await this.codeHolder(lobby, typed, now);
    if (holder === "bad-code" || holder === "rate-limited") return holder;
    if (holder === who.id) return "bad-code";
    return lobby.seats.filter((seat) => seat.holder === holder);
  }

  /** The participant (their id) whose live claim code this is, or the refusal. */
  private async codeHolder(lobby: LobbyRow, typed: string, now: number): Promise<string> {
    const code = normalizeCodeInput(typed);
    if (!SEAT_CODE_PATTERN.test(code)) return "bad-code";
    // Only a guess that could be right spends from the room's share, so nobody empties it while there is nothing to guess.
    if (!lobby.seats.some((seat) => seat.moveCode !== undefined && seat.moveCode.until > now)) return "bad-code";
    if (!takeToken(this.seatGuessBuckets, "room", ROOM_GUESS_BURST, 1 / ROOM_GUESS_REFILL_SECONDS, now)) {
      return "rate-limited";
    }
    const hash = await sha256Hex(code);
    return lobby.seats.find((seat) => seat.moveCode?.hash === hash && seat.moveCode.until > now)?.holder ?? "bad-code";
  }

  /**
   * The Competitive lobby messages (docs/live-game-rooms.md section 11): `team-set`, `scenario-submit`, `team-ready` and
   * `sealed-reveal`. Changes the lobby in memory and returns true when the caller should save and broadcast it; `false`
   * when it refused or only answered the host (a first reveal saves and broadcasts the lobby itself, then answers), or
   * when it saved and broadcast the lobby itself (a submission, written with its sealed row in one put). A
   * team's scenario goes into its own row and nowhere else, until the host's
   * reveal sends it to the host alone.
   */
  private async competitiveMessage(
    socket: RoomSocket,
    who: Participant,
    lobby: LobbyRow,
    message: Extract<ClientMessage, { kind: "team-set" | "team-ready" | "scenario-submit" | "sealed-reveal" }>,
    before: LobbySnapshot,
  ): Promise<boolean> {
    const comp = lobby.competitive;
    if (lobby.settings.mode !== "competitive" || !comp) return this.refused(socket, "out-of-order");
    const isHost = this.isOrganizer(who);
    const live = await this.gameLive();
    if (message.kind === "sealed-reveal") {
      if (!isHost) return this.refused(socket, "not-allowed");
      const count = (team: TeamId) => lobby.seats.filter((seat) => seat.team === team).length;
      const sized = count("registration") === count("resistance") && [1, 2].includes(count("registration"));
      if (!sized || lobby.seats.length !== count("registration") * 2) return this.refused(socket, "team-size");
      if (!TEAMS.every((t) => comp.submitted[t] && comp.ready[t])) return this.refused(socket, "not-ready");
      const sealed = await this.loadSealed();
      if (!comp.revealed) {
        // The first reveal changes the lobby: save and broadcast it before the host gets the scenarios, so the lobby
        // revision the host's client holds when the reveal resolves is the saved one (its start compares and swaps on it).
        comp.revealed = true;
        delete comp.consumedBy; // a fresh reveal is a fresh game (a failed start's admission is over)
        if (!(await this.saveLobby(before))) return this.refused(socket, "not-saved");
        this.broadcastLobby(lobby);
      }
      this.sendTo(who.id, {
        v: 1,
        ch: "room",
        kind: "sealed",
        registration: sealed.registration,
        resistance: sealed.resistance,
        rev: lobby.competitive?.rev ?? 0,
      });
      return false;
    }
    // Everything else changes the lobby before the game: a running game's teams and scenarios are fixed.
    if (live) return this.refused(socket, "out-of-order");
    const holds = (team: TeamId) => lobby.seats.some((s) => s.holder === who.id && s.team === team);
    if (message.kind === "team-set") {
      const seat = lobby.seats.find((s) => s.id === message.seat);
      if (!seat) return this.refused(socket, "no-such-seat");
      if (!isHost && seat.holder !== who.id) return this.refused(socket, "not-allowed");
      if (seat.team === message.team) return false;
      if (lobby.seats.filter((s) => s.team === message.team).length >= 2) return this.refused(socket, "team-size");
      if (seat.holder && this.holdsOtherTeam(lobby, seat.holder, seat.id, message.team)) {
        return this.refused(socket, "other-team");
      }
      seat.team = message.team;
      comp.ready = { registration: false, resistance: false };
      comp.revealed = false;
      bumpRev(comp);
      return true;
    }
    // A team's scenario and readiness are its own: the host may speak for a team it sits on, or for either team when it
    // holds no seat (it only runs the table). Owner question pending; this is the recommended rule.
    const holdsAny = lobby.seats.some((s) => s.holder === who.id);
    const allowed = holds(message.team) && (isHost || this.sameBuild(who.build, lobby.settings));
    if (!allowed && !(isHost && !holdsAny)) return this.refused(socket, "not-seated");
    if (message.kind === "team-ready") {
      if (message.ready && !comp.submitted[message.team]) return this.refused(socket, "not-ready");
      if (comp.ready[message.team] === message.ready) return false;
      comp.ready[message.team] = message.ready;
      bumpRev(comp);
      if (!message.ready) comp.revealed = false;
      return true;
    }
    // scenario-submit: a row per submission, so a slower bucket than the lobby's.
    if (!takeToken(this.sealedBuckets, who.id, 3, 0.2, this.clock())) return this.refused(socket, "rate-limited");
    const sealed = await this.loadSealed();
    const next: SealedRow = { ...sealed, [message.team]: message.scenario };
    // The new scenario and the readiness, reveal and revisions it resets are one change: staged in copies and written
    // in one multi-key put (atomic on Durable Object storage), so a wake never finds a new scenario with the old team's
    // approval of the previous one. Memory changes only once the write lands; a failed write is refused unchanged. It
    // runs in the lobby turn, so the revision it bumps is the current one, and it bypasses `saveLobby` (which writes the
    // lobby row alone) because the sealed row must go in the same put.
    const staged: CompetitiveRow = {
      ...comp,
      submitted: { ...comp.submitted, [message.team]: true },
      ready: { ...comp.ready, [message.team]: false },
      revealed: false,
    };
    bumpRev(staged);
    const lobbyRev = (lobby.rev ?? 0) + 1;
    const stagedLobby: LobbyRow = { ...lobby, competitive: staged, rev: lobbyRev };
    try {
      await this.storage.put({ [SEALED_KEY]: next, lobby: stagedLobby });
    } catch {
      // Nothing changed in memory; the team can submit again.
      return this.refused(socket, "not-saved");
    }
    this.sealed = next;
    lobby.competitive = staged;
    lobby.rev = lobbyRev;
    // Saved already: broadcast here rather than have the caller write the lobby row a second time.
    this.broadcastLobby(lobby);
    this.scheduleListing();
    return false;
  }

  private refused(socket: RoomSocket, reason: Refusal): false {
    this.refuse(socket, reason);
    return false;
  }

  /** The seat ids `who` holds that may act: builds match and the host has not taken the seat over. */
  private actingSeats(
    lobby: LobbyRow,
    who: Participant,
    tableId: string,
  ): { ids: string[]; held: boolean; takenOver: boolean } {
    const held = lobby.seats.filter((seat) => seat.holder === who.id && this.seatTable(seat) === tableId);
    const free = held.filter((seat) => !seat.takenOver && !seat.left);
    const ids = this.sameBuild(who.build, lobby.settings) ? free.map((seat) => seat.id) : [];
    return { ids, held: free.length > 0, takenOver: held.length > free.length };
  }

  /**
   * A seat holder's `propose` or `request`, relayed to the table's host and never stored. Refusals are soft: a flood
   * only ends in the socket's own refusal limit, and nothing here writes a row.
   */
  private async fromSeat(
    socket: RoomSocket,
    who: Participant,
    message: Extract<ClientMessage, { kind: "propose" | "request" }>,
  ): Promise<void> {
    const askId = message.kind === "propose" ? { pid: message.pid } : { rid: message.rid };
    const lobby = await this.loadLobby();
    if (!lobby) return this.refuse(socket, "not-allowed", askId);
    const table = this.tableOf(message.table);
    if (!table) return this.refuse(socket, "not-allowed", askId);
    if (who.role === "host") return this.refuse(socket, "not-seated", askId);
    const { ids, held } = this.actingSeats(lobby, who, table.id);
    if (ids.length === 0) return this.refuse(socket, held ? "build-mismatch" : "not-seated", askId);
    if (message.kind === "request" && lobby.settings.playMode === "strict") return this.refuse(socket, "strict", askId);
    const propose = message.kind === "propose";
    const taken = takeToken(
      propose ? this.proposalBuckets : this.lobbyBuckets,
      who.id,
      propose ? PROPOSAL_BURST : LOBBY_MESSAGE_BURST,
      propose ? PROPOSAL_PER_SECOND : 2,
      this.clock(),
    );
    if (!taken) return this.refuse(socket, "rate-limited", askId);
    await this.ensureLoaded(table);
    if (!table.hasHeader || table.ended) return this.refuse(socket, "out-of-order", askId);
    // A planned hand-over keeps the log still while the successor builds its engine (#884, section 2.5): seats retry.
    if (this.frozen(table.id)) return this.refuse(socket, "handing-over", askId);
    // A bound Undo asked on a log the room has since cut or replaced is for a table that is gone.
    if (message.kind === "request" && message.epoch !== undefined && message.epoch !== table.epoch) {
      return this.refuse(socket, "out-of-order", askId);
    }
    const host = this.hostOf(table.id);
    if (!host) return this.refuse(socket, "no-such-participant", askId);
    if (message.kind === "propose") {
      this.sendTo(host.id, {
        v: 1,
        ch: "game",
        kind: "proposal",
        table: table.id,
        from: who.id,
        seats: ids,
        command: message.command,
        base: message.base,
        ...(message.pid === undefined ? {} : { pid: message.pid }),
        ...(message.stamp === undefined ? {} : { stamp: message.stamp }),
      });
      return;
    }
    const note = clip(cleanText(message.note ?? ""), MAX_REQUEST_NOTE_CHARS);
    this.sendTo(host.id, {
      v: 1,
      ch: "game",
      kind: "request",
      table: table.id,
      from: who.id,
      what: message.what,
      note,
      ...(message.rid === undefined ? {} : { rid: message.rid }),
      ...(message.base === undefined ? {} : { base: message.base }),
      ...(message.target === undefined ? {} : { target: message.target }),
      ...(message.moves === undefined ? {} : { moves: message.moves }),
      // The epoch it was admitted in: the host can tell it from a later log (`epoch` on its own table's messages).
      ...(message.base === undefined ? {} : { epoch: table.epoch }),
    });
  }

  /**
   * The host's `proposal-refused`, `proposal-accepted` or `request-answer`: relayed to the one participant it names, nobody
   * else. A proposal result also follows the seat, not only the socket: the seat's current holder gets it even when it
   * reconnected under a new participant id, and the result is kept per seat for a reclaim that comes later.
   */
  private answerSeat(
    socket: RoomSocket,
    who: Participant,
    message: Extract<ClientMessage, { kind: "proposal-refused" | "proposal-accepted" | "request-answer" }>,
  ): void {
    const table = this.tableOf(message.table);
    if (who.role !== "host" || who.table !== message.table || !table) return this.refuse(socket, "not-allowed");
    // The freeze that holds the log still holds the host's proposal results too: a hand-over fails every pending proposal
    // once, and a result sent into the freeze would be for a log the successor may not have.
    // A refusal changes nothing, so it goes through. An acceptance is held and delivered if the offer ends unclaimed.
    if (message.kind === "proposal-accepted" && this.frozen(table.id)) {
      // Only a planned offer's freeze is held through; a commit in flight drops them anyway.
      const held = this.heldAcceptances.get(table.id) ?? [];
      held.push(message);
      this.heldAcceptances.set(table.id, held);
      return;
    }
    const refused = this.relayAnswer(table, message);
    if (refused) this.refuse(socket, refused);
  }

  /** Delivers a host's proposal result or request answer to the participant it names; the refusal when it cannot. */
  private relayAnswer(
    table: Table,
    message: Extract<ClientMessage, { kind: "proposal-refused" | "proposal-accepted" | "request-answer" }>,
  ): Refusal | undefined {
    let to = message.to;
    for (let hops = 0; hops < 8 && !this.participants.has(to) && this.successors.has(to); hops++) {
      to = this.successors.get(to)!;
    }
    const seat = this.lobby?.seats.find((s) => s.holder === to);
    const result = message.kind !== "request-answer";
    if (!this.participants.has(to) && !(result && seat)) return "no-such-participant";
    let out: ServerMessage;
    if (message.kind === "proposal-refused") {
      out = {
        v: 1,
        ch: "game",
        kind: "proposal-refused",
        table: table.id,
        reason: message.reason,
        base: message.base,
        ...(message.pid === undefined ? {} : { pid: message.pid }),
      };
    } else if (message.kind === "proposal-accepted") {
      out = {
        v: 1,
        ch: "game",
        kind: "proposal-accepted",
        table: table.id,
        base: message.base,
        epoch: table.epoch,
        ...(message.pid === undefined ? {} : { pid: message.pid }),
      };
    } else {
      out = {
        v: 1,
        ch: "game",
        kind: "request-answer",
        table: table.id,
        accepted: message.accepted,
        ...(message.rid === undefined ? {} : { rid: message.rid }),
      };
    }
    if (result && seat) {
      const ledger = this.resultLedger.get(seat.id) ?? [];
      ledger.push(out);
      if (ledger.length > RESULT_LEDGER_SIZE) ledger.splice(0, ledger.length - RESULT_LEDGER_SIZE);
      this.resultLedger.set(seat.id, ledger);
    }
    this.sendTo(to, out);
    return undefined;
  }

  // ----------------------------------------------------------------------------------------------------------
  // Several tables: following, and the pod channel (docs/live-game-rooms.md section 10)

  /** A participant chooses which tables' logs it receives; newly followed tables send their log. */
  private async follow(socket: RoomSocket, who: Participant, tables: "all" | readonly string[]): Promise<void> {
    if (!takeToken(this.lobbyBuckets, who.id, LOBBY_MESSAGE_BURST, 2, this.clock())) {
      return this.refuse(socket, "rate-limited");
    }
    if (tables !== "all" && !tables.every((t) => this.tables.has(t))) return this.refuse(socket, "no-such-table");
    const before = who.follow;
    const next = tables === "all" ? undefined : [...new Set(tables)];
    const { follow: _old, ...rest } = who;
    this.setParticipantState(next ? { ...rest, follow: next } : rest);
    this.broadcastRoster();
    for (const table of this.tables.values()) {
      if (table.id === who.table) continue;
      const was = before === undefined || before.includes(table.id);
      const now = next === undefined || next.includes(table.id);
      if (!now || was) continue;
      await this.ensureLoaded(table);
      if (table.hasHeader) this.sendLog(socket, table);
      // The table host's villain phase screen, for a table this participant has just started to follow.
      const cursor = this.cursors.get(table.id);
      if (cursor) this.sendSocket(socket, { v: 1, ch: "room", kind: "villain-cursor", table: table.id, ...cursor });
      if (table.unverified) this.askResend(table.id, table.hasHeader ? table.commands.length : 0);
    }
  }

  /**
   * The pod channel (Epic rooms): a table host's event goes to the organizer only, the organizer's answer to that
   * table's host only, and the organizer's state to everyone. Opaque, size-capped, rate limited, never stored.
   */
  private pod(socket: RoomSocket, who: Participant, message: Extract<ClientMessage, { ch: "pod" }>): void {
    if (!this.epic()) return this.refuse(socket, "not-allowed");
    const organizer = this.isOrganizer(who);
    if (message.kind === "log-handoff") return this.relayLogHandoff(socket, who, message);
    if (message.kind === "state") {
      if (!organizer) return this.refuse(socket, "not-allowed");
      if (byteSize(message.state) > MAX_POD_STATE_BYTES) return this.refuse(socket, "too-large");
      if (!takeToken(this.podBuckets, who.id, POD_BURST, POD_PER_SECOND, this.clock())) {
        return this.refuse(socket, "rate-limited");
      }
      this.podState = message.state;
      this.broadcast({ v: 1, ch: "pod", kind: "state", state: message.state }, who.id);
      return;
    }
    if (byteSize(message.event) > MAX_POD_EVENT_BYTES) return this.refuse(socket, "too-large");
    if (!this.tables.has(message.table)) return this.refuse(socket, "no-such-table");
    if (message.kind === "event") {
      // From a table's own host; the organizer's own table needs no relay (the coordinator is on its device).
      if (who.role !== "host" || who.table !== message.table) return this.refuse(socket, "not-allowed");
      if (organizer) return;
      // A planned organizer hand-off freezes the pod: the event stays in its table's outbox and is sent again.
      if (this.organizerHandingOver()) return this.refuse(socket, "handing-over");
      if (!takeToken(this.podBuckets, who.id, POD_BURST, POD_PER_SECOND, this.clock())) {
        return this.refuse(socket, "rate-limited");
      }
      const target = this.organizerOf();
      if (!target) return this.refuse(socket, "no-such-participant");
      this.sendTo(target.id, {
        v: 1,
        ch: "pod",
        kind: "event",
        table: message.table,
        seq: message.seq,
        event: message.event,
      });
      return;
    }
    if (!organizer) return this.refuse(socket, "not-allowed");
    if (!takeToken(this.podBuckets, who.id, POD_BURST, POD_PER_SECOND, this.clock())) {
      return this.refuse(socket, "rate-limited");
    }
    const host = this.hostOf(message.table);
    if (!host) return this.refuse(socket, "no-such-participant");
    if (host.id === who.id) return;
    this.sendTo(host.id, {
      v: 1,
      ch: "pod",
      kind: "inbound",
      table: message.table,
      seq: message.seq,
      event: message.event,
    });
  }

  /**
   * `pod:log-handoff` (organizer only, during its planned hand-off): one part of the coordinator's record goes to the holder
   * of the offered seat and nowhere else. The room keeps only that it relayed the part.
   */
  private relayLogHandoff(
    socket: RoomSocket,
    who: Participant,
    message: Extract<ClientMessage, { ch: "pod"; kind: "log-handoff" }>,
  ): void {
    const row = this.lobby?.hosting?.[ORGANIZER_SLOT];
    const offer = openOffer(row, this.clock());
    if (!this.isOrganizer(who) || !offer?.planned || row?.gen !== message.gen)
      return this.refuse(socket, "not-allowed");
    if (byteSize(message) > MAX_POD_EVENT_BYTES) return this.refuse(socket, "too-large");
    if (!takeToken(this.handoffBuckets, who.id, LOG_HANDOFF_BURST, LOG_HANDOFF_PER_SECOND, this.clock())) {
      return this.refuse(socket, "rate-limited");
    }
    const holder = this.lobby?.seats.find((s) => s.id === offer.seat)?.holder;
    if (!holder || !this.sockets.has(holder)) return this.refuse(socket, "no-such-participant");
    // The tally belongs to one recipient: a seat that changed hands starts the count over for the new holder.
    if (this.logHandoffTo?.participant !== holder || this.logHandoffTo.seat !== offer.seat) {
      this.logHandoff.clear();
      this.logHandoffTo = { participant: holder, seat: offer.seat };
    }
    if (!this.logHandoff.note(message.gen, message.part, message.parts, message.snap))
      return this.refuse(socket, "bad-message");
    this.sendTo(holder, message);
  }

  /** One line of chat: lobby rooms with chat on, at most 280 characters, 1 a second with a burst of 5 per participant. */
  private async say(socket: RoomSocket, who: Participant, raw: string, cid?: string): Promise<void> {
    const lobby = await this.loadLobby();
    if (!lobby || !lobby.settings.chat) return this.refuse(socket, "not-allowed");
    // An over-long line is cut to 280 code points, not refused.
    const text = clip(cleanText(raw), MAX_CHAT_LENGTH);
    if (text.length === 0) return this.refuse(socket, "bad-message");
    const now = this.clock();
    if (!takeToken(this.chatBuckets, who.id, CHAT_BURST, 1, now)) return this.refuse(socket, "rate-limited");
    const line: ChatLine = {
      from: who.id,
      ...(who.name ? { name: who.name } : {}),
      text,
      at: now,
      ...(cid === undefined ? {} : { cid }),
    };
    await this.loadBacklog();
    this.backlog.push(line);
    if (this.backlog.length > CHAT_BACKLOG_LINES) this.backlog.splice(0, this.backlog.length - CHAT_BACKLOG_LINES);
    // One small bounded row (50 lines of at most 280 characters), written with each line.
    await this.storage.put("chat", this.backlog);
    this.broadcast({ v: 1, ch: "chat", kind: "said", ...line });
  }

  // ----------------------------------------------------------------------------------------------------------
  // Leaving and closing

  /** A socket closed or errored. A host replaced by a newer one is already gone and changes nothing. */
  async close(socket: RoomSocket): Promise<void> {
    const participant = socket.getParticipant();
    if (!participant || !this.participants.has(participant.id)) return;
    this.participants.delete(participant.id);
    this.latencyAt.delete(participant.id);
    this.sockets.delete(participant.id);
    this.chatBuckets.delete(participant.id);
    this.lobbyBuckets.delete(participant.id);
    this.proposalBuckets.delete(participant.id);
    this.podBuckets.delete(participant.id);
    this.handoffBuckets.delete(participant.id);
    this.deckBuckets.delete(participant.id);
    this.factBuckets.delete(participant.id);
    this.factBuckets.delete(`ask:${participant.id}`);
    this.activityBucket.delete(participant.id);
    this.cursorBucket.delete(participant.id);
    this.planBucket.delete(participant.id);
    this.campaignBucket.delete(participant.id);
    this.campaignBetweenBucket.delete(participant.id);
    this.campaignRequestBucket.delete(participant.id);
    this.campaignResultBucket.delete(participant.id);
    this.campaignHaveBucket.delete(participant.id);
    this.seatCodeBuckets.delete(participant.id);
    this.seatGuessBuckets.delete(participant.id);
    this.elsewhereSent.delete(participant.id);
    this.joining.delete(participant.id);
    this.dropCampaignHave(participant.id, true);
    this.broadcastRoster();
    // The host leaving ends its setup status line and its listing.
    if (participant.role === "host") {
      this.setActivity(null);
      this.setPlan(null);
    }
    this.scheduleListing();
    if (participant.role === "host" && participant.table) {
      const table = this.tableOf(participant.table);
      this.resendAsked.delete(participant.table);
      if (table) {
        this.broadcastTable(table);
        let tailStored = true;
        try {
          await this.flushAdjusted();
          await this.writeTail(table);
        } catch {
          // The tail did not land. Memory still holds the whole log (the table is not `unverified`, which means the room
          // lost it), so the log stays recoverable from here; the tail is owed and the vacancy below still starts.
          tailStored = false;
        }
        try {
          // A pending end follows the tail it was waiting for: never stored over a tail that did not land.
          if (tailStored) await this.flushLifecycle();
        } catch {
          // Still dirty: the alarm retries it.
        } finally {
          // A live game with no host: the slot is vacant from now, and the alarm waits out the grace. Whatever failed
          // above, the departed host is already out of the roster, so nothing else would ever start the vacancy.
          await this.markVacant(participant.table, participant.id, !tailStored);
        }
      }
    }
    // The organizer is gone (planned or not): everyone is told the pod waits. Derived from the connection: no write.
    if (
      participant.role === "host" &&
      participant.organizer &&
      this.limits.hostMigration &&
      this.lobby &&
      this.podLive()
    ) {
      this.broadcastHostState(this.lobby, ORGANIZER_SLOT);
    }
    await this.withdrawRequests(participant.id);
  }

  /**
   * The alarm: the room closes 12 hours after the last host message (the stored hourly stamp, or the newer one in
   * memory), or 5 minutes after every table ended. When the time has not come the alarm moves out, one row.
   */
  async alarm(now: number): Promise<"closed" | "rescheduled" | "gone"> {
    this.alarmAt = undefined; // the alarm that set it has fired
    await this.flushLifecycle().catch(() => undefined);
    const meta = await this.loadMeta();
    if (!meta) return "gone";
    // A one-table room ends with its table; a room with several ends when every table has (`roomEndedAt`).
    const endedAt = meta.roomEndedAt ?? (meta.ended ? meta.endedAt : undefined);
    if (endedAt !== undefined) {
      const closeAt = endedAt + ROOM_END_GRACE_MS;
      if (now >= closeAt) {
        await this.shutdown("ended");
        return "closed";
      }
      await this.setRoomAlarm(closeAt);
      await this.refreshCode(meta, closeAt);
      return "rescheduled";
    }
    const last = Math.max(this.lastHostMessageAt ?? 0, meta.lastHostAt ?? meta.createdAt);
    const due = last + ROOM_IDLE_MS;
    if (now >= due) {
      await this.shutdown("idle");
      return "closed";
    }
    // Hosting's deadlines ride on the same alarm: a planned offer's end, the grace, the offers, the reattach window.
    if (this.limits.hostMigration) {
      for (const [slot, owed] of [...this.hostingOwed]) if (owed.nextAt <= now) await this.settleOwed(slot, owed);
      await this.lobbyLock(async () => {
        const lobby = await this.loadLobby();
        // Every table is its own slot: each moves along on its own clock, and one's failure leaves the others alone.
        if (lobby) {
          for (const slot of this.hostedSlots()) await this.advanceVacancy(lobby, slot).catch(() => undefined);
          await this.expireOrganizerOffer(lobby).catch(() => undefined);
          await this.expireOrganizerReattach(lobby).catch(() => undefined);
        }
      }).catch(() => undefined);
    }
    await this.setRoomAlarm(due);
    await this.refreshCode(meta, due);
    return "rescheduled";
  }

  /** The room expiry last sent to the code directory (memory only; a wake sends it once more). */
  private codeSentUntil: number | undefined;

  /** Moves the lobby code's expiry to the room's own, so the two match. A failed call leaves the old expiry. */
  private async refreshCode(meta: RoomMeta, expiresAt: number): Promise<void> {
    if (!meta.code || !meta.roomId) return;
    // An early wake for hosting (grace, offers) leaves the expiry as it was: it is sent again only when it moved.
    if (this.codeSentUntil === expiresAt) return;
    try {
      await this.codeHooks?.refresh(meta.code, meta.roomId, expiresAt + ROOM_CODE_MARGIN_MS);
      this.codeSentUntil = expiresAt;
    } catch {
      // The directory entry expires on its own alarm.
    }
  }

  /** Closes the room for good: tells everyone, closes the sockets, and forgets the room so its id is a 404 again. */
  async shutdown(reason: Exclude<RoomClosedReason, "removed">): Promise<void> {
    this.broadcast({ v: 1, ch: "room", kind: "closed", reason });
    for (const socket of this.sockets.values()) {
      try {
        socket.close(1000, reason);
      } catch {
        // Already gone.
      }
    }
    this.sockets.clear();
    this.participants.clear();
    const meta = await this.loadMeta();
    if (this.listingTimer !== null) clearTimeout(this.listingTimer);
    this.listingTimer = null;
    if (meta?.code && this.directoryHooks && (this.listedKey !== null || this.isListed(await this.loadLobby()))) {
      try {
        await this.directoryHooks.remove(meta.code);
      } catch {
        // The directory entry expires on its own alarm.
      }
    }
    this.listedKey = null;
    this.removalOwed = false;
    this.startedSeen = false;
    if (meta?.code && meta.roomId) {
      try {
        await this.codeHooks?.release(meta.code, meta.roomId);
      } catch {
        // The directory entry expires on its own alarm.
      }
    }
    // After any lobby turn in flight, so it cannot write the lobby back into a closed room.
    await this.lobbyLock(async () => {
      await this.storage.deleteAlarm();
      await this.storage.deleteAll();
      this.meta = null;
      this.lobby = null;
      this.backlog = [];
      this.backlogLoad = Promise.resolve();
      this.activity = null;
      this.dropPendingActivity();
      this.activityBucket.clear();
      this.cursors.clear();
      this.pendingCursors.clear();
      this.cursorBucket.clear();
      if (this.cursorTimer !== null) clearTimeout(this.cursorTimer);
      this.cursorTimer = null;
      this.plan = null;
      this.planLoad = Promise.resolve();
      this.listing = undefined;
      this.listingLoad = null;
      this.listPasses = undefined;
      this.listPassesLoad = null;
      this.blocked = undefined;
      this.blockedLoad = null;
      this.blockSalt = undefined;
      this.ready = null;
      this.readyLoad = Promise.resolve();
      if (this.readyTimer !== null) clearTimeout(this.readyTimer);
      this.readyTimer = null;
      this.readyBucket.clear();
      this.campaignCopy = null;
      this.campaignLoad = Promise.resolve();
      this.campaignBetween = null;
      this.campaignBetweenLoad = Promise.resolve();
      this.campaignBetweenBucket.clear();
      this.campaignRequestBucket.clear();
      this.campaignResultBucket.clear();
      this.campaignHaveBucket.clear();
      this.campaignHaves.clear();
      this.planBucket.clear();
      this.campaignBucket.clear();
      this.chatBuckets.clear();
      this.lobbyBuckets.clear();
      this.sealedBuckets.clear();
      this.sealed = undefined;
      this.proposalBuckets.clear();
      this.podBuckets.clear();
      this.handoffBuckets.clear();
      this.podState = undefined;
      this.deckBuckets.clear();
      this.seatCodeBuckets.clear();
      this.seatGuessBuckets.clear();
      this.passwordGuessBuckets.clear();
      this.seatMoveBucket.clear();
      this.elsewhereSent.clear();
      this.joining.clear();
      this.factBuckets.clear();
      this.factAsks.clear();
      this.roomDeckBucket.clear();
      this.requests.clear();
    });
  }

  // Test and handler views.
  get participantCount(): number {
    return this.participants.size;
  }

  logLength(tableId: string = FIRST_TABLE): number {
    return this.tables.get(tableId)?.commands.length ?? 0;
  }

  checksums(tableId: string = FIRST_TABLE): TableChecksums {
    return this.tables.get(tableId)?.checksums ?? {};
  }
}
