/**
 * Live game rooms (`/room`, GitHub issue #876, docs/live-game-rooms.md): one Durable Object per room. Imported by the
 * client as `@mc/sync-worker/room-protocol`, so both sides share these shapes.
 *
 * A room is a gathering of **participants** around one or more **tables**. Each table is one game with its own
 * host-authoritative log: the device whose engine runs that table streams the log in, and the room fans it out. Built
 * now: one table, its host, and watchers. Shaped for what comes next (Quin, 2026-11-19): chat, then player seats that
 * propose commands to their table's host, then several tables in one room (Epic Multiplayer pods: one engine per group
 * and a pod coordinator, docs/epic-multiplayer-plan.md option B), whose shared state will travel as its own channel.
 *
 * Every message is an envelope `{ v, ch, kind, ... }` on a **channel**: `room` (membership, presence, lifecycle),
 * `game` (a table's log, every message names its `table`), `chat`. A side ignores a channel or kind it does not know,
 * and `hello`/`welcome` exchange capability lists, so a newer client and an older room (or the reverse) only lose the
 * features one of them lacks.
 *
 * The room never reads a game: headers, starting states, commands and outcomes are opaque JSON to it. It checks that
 * each batch continues its table's log and counts sizes. It keeps the log in frozen chunks of `ROOM_CHUNK_COMMANDS`
 * commands (one storage row per completed chunk, plus one for the header), with only the unfinished tail in memory; a
 * room that wakes from hibernation loads the chunks and asks the host for the tail with `resend { from }`.
 */

import { MAX_SERVER_PASS_LENGTH, SERVER_PLAYER_PATTERN } from "./server-pass-protocol.js";

export const ROOM_PROTOCOL_VERSION = 1;

/** A room's id: 12 characters of the URL-safe base64 alphabet, 72 random bits (the same shape as a replay id). */
export const ROOM_ID_PATTERN = /^[A-Za-z0-9_-]{12}$/;
/** A secret handed out by the room (the host's, later a seat's): 32 characters, 192 random bits. Stored hashed. */
export const ROOM_TOKEN_PATTERN = /^[A-Za-z0-9_-]{32}$/;
/** A table's id within its room. */
export const TABLE_ID_PATTERN = /^[a-z0-9-]{1,16}$/;
/** The one table a room has until multi-table play. */
export const FIRST_TABLE = "t1";

/** Defaults when the matching var is missing or not a positive number. */
export const DEFAULT_MAX_ROOM_PARTICIPANTS = 25;
/** Cap on one message, except a `start` or `log`, which may be up to `MAX_LOG_BYTES`. */
export const DEFAULT_MAX_ROOM_MESSAGE_BYTES = 64 * 1024;
/** Commands in one stored chunk of a table's log: a row is written when a chunk fills, never rewritten. */
export const ROOM_CHUNK_COMMANDS = 20;
/** The whole command log of one table, in JSON bytes; past it the room refuses `too-large` and ends the table. */
export const DEFAULT_MAX_ROOM_LOG_BYTES = 8 * 1024 * 1024;
/** The room sends a joining watcher the log in parts of about this many bytes (a `log`, then `commands`). */
export const LOG_PART_BYTES = 512 * 1024;
/** After this many refusals (not counting `out-of-order`) the room closes the socket. */
export const MAX_ROOM_REFUSALS = 5;
/** A starting state and header (or the first part of a log): under the WebSocket's own 1 MiB message cap. */
export const MAX_LOG_BYTES = 1024 * 1024 - 1024;
export const DEFAULT_ROOMS_PER_IP_PER_DAY = 20;
/**
 * A display name's length cap, after trimming. A lobby room (`POST /room { lobby: true }`) requires one in `hello`; any
 * other room ignores `hello.name`, so watching works as it did.
 */
export const MAX_NAME_LENGTH = 24;

/**
 * The name a lobby room gives a watch-only participant that said none (a watch link's socket, #1021). A watcher who has
 * set an online name sends it instead.
 */
export const WATCH_LINK_NAME = "Watcher";
/** What `hello` may carry as a name (watch rooms ignore it); a lobby room cuts it to `MAX_NAME_LENGTH` code points. */
export const MAX_HELLO_NAME_CHARS = 32;
/** A room code's directory entry outlives the room's own expiry by this much, so the two alarms never race. */
export const ROOM_CODE_MARGIN_MS = 60 * 60 * 1000;
/** Seat and lobby messages per participant: a burst of this many, then 2 a second. */
export const LOBBY_MESSAGE_BURST = 10;
/** The most characters one chat line may have (`say`). */
export const MAX_CHAT_LENGTH = 280;
/** Chat rate per participant: one line a second on average, with a burst of this many. */
export const CHAT_BURST = 5;
/** Lines the room keeps for a joiner (`backlog`): in memory and in one small storage row, so a woken room still has them. */
export const CHAT_BACKLOG_LINES = 50;
/** The host's setup steps a room relays as a status line (`host-activity`); `idle` clears it. */
export const HOST_ACTIVITY_STEPS = ["scenario", "table", "modular", "decks", "starting", "idle"] as const;
export type HostActivityStep = (typeof HOST_ACTIVITY_STEPS)[number];
/** Host activity messages: a burst of this many, then one a second. Memory only, never stored. */
export const HOST_ACTIVITY_BURST = 4;
/** Who paces a game's villain phase screen on a seated guest's device (`LobbySettings.villainPacing`). */
export const VILLAIN_PACINGS = ["host", "each"] as const;
export type VillainPacing = (typeof VILLAIN_PACINGS)[number];
/** Where the host is in its villain phase screen (`villain-cursor`): on the Start gate, showing beats, or closed. */
export const VILLAIN_CURSOR_STATES = ["gate", "playing", "closed"] as const;
export type VillainCursorState = (typeof VILLAIN_CURSOR_STATES)[number];
/** Villain cursor messages: a burst of this many, then `VILLAIN_CURSOR_PER_SECOND` a second. Memory only, never stored. */
export const VILLAIN_CURSOR_BURST = 8;
export const VILLAIN_CURSOR_PER_SECOND = 2;
/** The longest phase key and the highest beat count a cursor may carry. */
export const MAX_VILLAIN_KEY_CHARS = 24;
export const MAX_VILLAIN_CURSOR_AT = 5000;
/** The longest scenario name a host activity carries. */
export const MAX_ACTIVITY_SCENARIO_CHARS = 120;
/** The difficulties a table plan carries (the client's `SetupDifficulty`). */
export const TABLE_PLAN_DIFFICULTIES = ["standard", "expert", "extreme"] as const;
export type TablePlanDifficulty = (typeof TABLE_PLAN_DIFFICULTIES)[number];
/** The most modular sets, the longest id and the highest Heroic level a table plan carries. */
export const MAX_PLAN_MODULAR_SETS = 8;
export const MAX_PLAN_ID_CHARS = 64;
export const MAX_PLAN_HEROIC_LEVEL = 9;
/** Table plan messages: a burst of this many, then one every two seconds. */
export const TABLE_PLAN_BURST = 4;
/**
 * Ready checks (#1490): how long one runs, in milliseconds. The host asks; every other seated person answers until then.
 * Advice only: Start never waits on one, and the game never starts by itself when everyone is ready.
 */
export const READY_CHECK_MS = 30_000;
/** Ready check starts per host: a burst of this many, then one every `READY_CHECK_REFILL_MS`. */
export const READY_CHECK_BURST = 3;
export const READY_CHECK_REFILL_MS = 10_000;
/** A person's answer to a ready check: `ready` (pressed Ready) or `not-yet` (pressed Not yet). */
export const READY_CHECK_ANSWERS = ["ready", "not-yet"] as const;
export type ReadyCheckAnswer = (typeof READY_CHECK_ANSWERS)[number];
/**
 * Why a ready check ended: everyone seated was ready (`all-ready`), its time ran out (`timeout`), the host cancelled it
 * (`cancelled`), the host started the game (`started`), or the host role moved to someone else (`host-changed`).
 */
export const READY_CHECK_ENDS = ["all-ready", "timeout", "cancelled", "started", "host-changed"] as const;
export type ReadyCheckEnd = (typeof READY_CHECK_ENDS)[number];

/**
 * A ready check as the room sends it (`ready-check`, #1490). Who is asked is not listed: it is everyone holding a seat in
 * the lobby now (once per person, however many seats they hold), so a seat taken or left while it runs adds or drops
 * that person without a message of its own. The host's own seats (the organizer's in an Epic room) count as ready.
 */
export interface ReadyCheckState {
  /** Rises with every check the room starts, so an answer to an older one is dropped. */
  readonly id: number;
  /** How long it runs in all, in ms (`READY_CHECK_MS`). */
  readonly durationMs: number;
  /** Time left when the room sent this, in ms; 0 once it has ended. A device counts down from when it received it. */
  readonly leftMs: number;
  /**
   * Each seat's answer, by seat id. A person's answer is on every seat they hold. A seat that changed hands, or whose
   * holder changed deck after answering, has none (Waiting again).
   */
  readonly answers: Readonly<Record<string, ReadyCheckAnswer>>;
  /** Set once it has ended, and why. */
  readonly ended?: ReadyCheckEnd;
}

/**
 * Where one person stands in a ready check (#1490): `waiting` (asked, no answer yet), `ready`, `not-yet`, `no-answer`
 * (time ran out), `away` (disconnected; Waiting again when they reconnect) or `cannot-answer` (their
 * build is older than ready checks).
 */
export type ReadyCheckStatus = "waiting" | "ready" | "not-yet" | "no-answer" | "away" | "cannot-answer";

/** One person a ready check asks: everyone holding a seat, once however many seats they hold. */
export interface ReadyCheckPerson {
  /** The participant id holding their seats (absent from the roster when they are away). */
  readonly holder: string;
  readonly name: string;
  /** Their seats, in the lobby's order. */
  readonly seats: readonly string[];
  readonly status: ReadyCheckStatus;
  /** The host who asked (the organizer in an Epic room): ready by asking. */
  readonly asker: boolean;
}

/** Whether `p` may start or cancel a ready check: the host, or in an Epic room only the organizer. */
export const mayAskReady = (p: Pick<Participant, "role" | "organizer">, epic: boolean): boolean =>
  p.role === "host" && (!epic || p.organizer === true);

/**
 * The people a ready check asks and where each stands, read from the lobby's seats and the roster: the one reading the
 * room and every client use it, so they agree. Empty seats are skipped, and so is a seat its holder left during a game
 * (handover off: it stays theirs, but they have left it); a seat's holder who is not in the roster is away. A person with a Not yet on any of their seats is Not yet; one with Ready on any is Ready.
 */
export function readyCheckPeople(
  check: Pick<ReadyCheckState, "answers" | "ended">,
  seats: readonly Pick<LobbySeat, "id" | "holder" | "holderName" | "left">[],
  participants: readonly Pick<Participant, "id" | "role" | "organizer" | "name" | "readyCheck">[],
  epic: boolean,
): ReadyCheckPerson[] {
  const byId = new Map(participants.map((p) => [p.id, p]));
  const order: string[] = [];
  const held = new Map<string, { name: string; seats: string[] }>();
  for (const seat of seats) {
    if (seat.holder === undefined || seat.left === true) continue;
    let entry = held.get(seat.holder);
    if (!entry) {
      entry = { name: byId.get(seat.holder)?.name ?? seat.holderName ?? "", seats: [] };
      held.set(seat.holder, entry);
      order.push(seat.holder);
    }
    entry.seats.push(seat.id);
  }
  return order.map((holder) => {
    const { name, seats: own } = held.get(holder)!;
    const who = byId.get(holder);
    const asker = who !== undefined && mayAskReady(who, epic);
    const answers = own.map((seat) => check.answers[seat]);
    const status: ReadyCheckStatus = asker
      ? "ready"
      : who === undefined
        ? "away"
        : !who.readyCheck
          ? "cannot-answer"
          : answers.includes("not-yet")
            ? "not-yet"
            : answers.includes("ready")
              ? "ready"
              : check.ended === "timeout"
                ? "no-answer"
                : "waiting";
    return { holder, name, seats: own, status, asker };
  });
}

/** Whether everyone a ready check asks is ready, and someone besides the asker was asked. */
export function everyoneReady(people: readonly ReadyCheckPerson[]): boolean {
  return people.some((p) => !p.asker) && people.every((p) => p.status === "ready");
}

/**
 * What the host has picked for the table, as ids (each client names them from its own content). `modularSetIds` is the
 * resolved list, never "recommended".
 */
export interface TablePlan {
  readonly scenarioId: string;
  readonly modularSetIds: readonly string[];
  readonly difficulty: TablePlanDifficulty;
  readonly heroicLevel?: number;
  readonly skirmish?: boolean;
}

/** A table has at most this many seats (Marvel Champions has 1-4 heroes); a standard lobby is one table. */
export const MAX_LOBBY_SEATS = 4;
/** An Epic lobby has at most this many tables (each up to `MAX_LOBBY_SEATS` seats). */
export const MAX_LOBBY_TABLES = 8;
/**
 * Competitive rooms: the most bytes of JSON one team's sealed scenario submission may have. A submission fits the 64 KiB
 * message cap, and the two together (80 KiB) fit one stored row (128 KiB) and the reply to the host's reveal (under the
 * WebSocket's own 1 MiB message cap; the cap on ordinary messages applies to what a participant sends, not to the reply).
 */
export const MAX_SEALED_SCENARIO_BYTES = 40 * 1024;
const sealedBytes = (v: unknown): number => new TextEncoder().encode(JSON.stringify(v) ?? "").byteLength;
/** Epic lobby pods, table names and difficulty (opaque JSON, in characters). */
export const MAX_LOBBY_PODS = 8;
export const MAX_TABLE_NAME_CHARS = 40;
export const MAX_TABLE_DIFFICULTY_CHARS = 256;
/** Most table host tokens a `hello` may present. */
export const MAX_HELLO_TABLE_TOKENS = 4;
/** The pod channel: one relayed `event` or `inbound` message, and the broadcast `state`, in JSON bytes. */
export const MAX_POD_EVENT_BYTES = 16 * 1024;
export const MAX_POD_STATE_BYTES = 32 * 1024;
/**
 * A planned Epic organizer hand-off (#884, docs/host-migration.md 2.11): the coordinator's saved log travels from the
 * organizer to its successor as `pod:log-handoff` parts, relayed untouched and never stored. One part carries at most this
 * many characters of the record's JSON (it must fit `MAX_POD_EVENT_BYTES` once escaped). A record has at most
 * `MAX_LOG_HANDOFF_PARTS` parts, which is derived below from the offer's length and the parts' own pacing.
 */
export const MAX_LOG_HANDOFF_CHARS = 4000;
/**
 * The parts have a rate bucket of their own (a burst, then a steady rate), apart from the pod's events, so a busy pod
 * cannot starve a hand-off and the sender can pace to it.
 */
export const MAX_LOG_HANDOFF_SNAP_CHARS = 32;
export const LOG_HANDOFF_BURST = 20;
export const LOG_HANDOFF_PER_SECOND = 8;
/** Pod messages per participant: a burst of this many, then `POD_PER_SECOND` a second. */
export const POD_BURST = 30;
export const POD_PER_SECOND = 10;
/** Proposals per participant: a burst of this many, then `PROPOSAL_PER_SECOND` a second. */
export const PROPOSAL_BURST = 10;
export const PROPOSAL_PER_SECOND = 4;
/** The longest `moves` fingerprint on a bound Undo `request`, in characters. */
export const MAX_UNDO_MOVES_CHARS = 64;

/** The longest `note` on a `request`, in characters. */
export const MAX_REQUEST_NOTE_CHARS = 140;
/** The longest `player` string on a seat. */
export const MAX_SEAT_PLAYER_CHARS = 64;
/** A seat's id: chosen by the host's client (for example `s1`..`s4`). */
export const SEAT_ID_PATTERN = /^[A-Za-z0-9_-]{1,16}$/;
/** A room code: 6 characters of the transfer alphabet (`CODE_ALPHABET`, no look-alikes). */
export const LOBBY_CODE_LENGTH = 6;
/** The largest `tableRules` object, in JSON characters. */
export const MAX_TABLE_RULES_CHARS = 16 * 1024;
/**
 * One seat's deck list, in JSON bytes (`seat-deck`): a deck is about 40 lines of card id and count, so this is generous
 * and still keeps four seats' decks plus the rest of the lobby row well under a storage value's 128 KiB.
 */
export const MAX_SEAT_DECK_BYTES = 16 * 1024;
/** Most card lines (distinct card ids) in one deck list. */
export const MAX_DECK_LINES = 120;
/** `seat-deck` per participant: a burst of this many, then one every `DECK_REFILL_SECONDS` (each accepted change writes a row). */
export const DECK_MESSAGE_BURST = 4;
export const DECK_REFILL_SECONDS = 3;
/** The longest `reason` of a `deck-refused`, after the room cleans it. */
export const MAX_DECK_REFUSAL_CHARS = 400;
/** A lobby holds at most this many mods. */
export const MAX_LOBBY_MODS = 64;
/** Most seat tokens a `hello` may present. */
export const MAX_HELLO_SEAT_TOKENS = 8;
/** A room closes this long after any host last sent anything. */
export const ROOM_IDLE_MS = 12 * 60 * 60 * 1000;
/** After every table has ended, the room stays open this long. */
export const ROOM_END_GRACE_MS = 5 * 60 * 1000;

/** The "Live now" list (`GET /rooms/live`): at most this many entries, newest first. */
export const LIVE_LIST_MAX = 30;
/** The directory holds at most this many entries (the oldest go first); one storage row stays well under 128 KiB. */
export const LIVE_DIRECTORY_MAX = 100;
/** A listing not refreshed for this long is dropped on read and by the directory's alarm. */
export const LIVE_ENTRY_TTL_MS = 2 * 60 * 60 * 1000;
/** A room republishes its listing at most this often (changes inside the window are coalesced into one write). */
export const LIVE_PUBLISH_MIN_MS = 5_000;
/** Display strings in an entry are cut to this many characters. */
export const LIVE_TEXT_MAX = 60;

/** One listed room, as the directory holds it and `GET /rooms/live` returns it. Only names the room already shows. */
export interface LiveRoomEntry {
  /** The lobby code that opens the room. */
  readonly code: string;
  /** The host's online name. */
  readonly host: string;
  readonly mode: LobbyPlayMode;
  /** The scenario the host picked, when it has said. */
  readonly scenario?: string;
  /** The room's name, when an admin of a self-hosted server gave it one (#1454). */
  readonly name?: string;
  /** Joining asks for a password (#1454). */
  readonly locked?: true;
  readonly seatsTaken: number;
  readonly seatsTotal: number;
  readonly started: boolean;
  /** Epoch milliseconds of the room's last publish; the directory sets it. */
  readonly updatedAt: number;
  /** The room's mode (`LobbySettings.mode`) when it is not Standard (#1598). */
  readonly kind?: Exclude<LobbyMode, "standard">;
  /** The room plays a campaign run (`LobbySettings.campaign`). */
  readonly campaign?: true;
  /** The difficulty of the host's table plan, once it has one. */
  readonly difficulty?: TablePlanDifficulty;
  /** The host's game language (`hello.lang`), when it said. */
  readonly lang?: string;
  /**
   * The id of the scenario in the host's table plan, once it has one (`TablePlan.scenarioId`). `scenario` is a name for
   * display; Quick match (#1599) matches on this id.
   */
  readonly scenarioId?: string;
  /** The build the room seats (`LobbySettings` versions); a player on another build can only watch. */
  readonly build?: RoomBuild;
  /**
   * Who listed the room, on a server that asks for an account to list one (capability `list-pass`): the pass's `player`
   * for `LISTING_SERVER_ID`, the same for every room that account lists and another for every other account. A player can
   * hide a host by it (#1598). Rooms on other servers carry none.
   */
  readonly hostId?: string;
  /** The host approves each seat (`LobbySettings.askToSit`); Quick match (#1599) cannot seat a player in such a room. */
  readonly askToSit?: true;
}

/** A scenario id as Quick match asks for it and an entry carries it (`LiveRoomEntry.scenarioId`): short, no spaces. */
export const LIVE_SCENARIO_ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,63}$/;

/** A `hello.lang` / `LiveRoomEntry.lang`: a lowercase two- or three-letter language code. */
export const LIVE_LANG_PATTERN = /^[a-z]{2,3}$/;

/**
 * Whether a player on `build` can take a seat in a room seating `room` (the room's own `sameBuild` check): both versions
 * equal, and the rules fingerprints too when both sides have one. A room with no versions seats nobody.
 */
export function sameRoomBuild(build: RoomBuild | undefined, room: RoomBuild): boolean {
  return (
    build !== undefined &&
    room.appVersion !== "" &&
    build.appVersion === room.appVersion &&
    build.contentVersion === room.contentVersion &&
    (!build.rules || !room.rules || build.rules === room.rules)
  );
}

/** `GET /rooms/live` answers this. */
export interface LiveRoomList {
  readonly rooms: readonly LiveRoomEntry[];
}

/** Checks one entry from the wire (the client's side); null when it is not one. */
export function parseLiveRoomEntry(v: unknown): LiveRoomEntry | null {
  if (typeof v !== "object" || v === null) return null;
  const r = v as Record<string, unknown>;
  const text = (x: unknown): x is string => typeof x === "string" && x.length <= LIVE_TEXT_MAX * 2;
  if (!text(r.code) || r.code.length !== LOBBY_CODE_LENGTH || !text(r.host) || r.host.trim() === "") return null;
  if (r.mode !== "strict" && r.mode !== "host") return null;
  if (r.scenario !== undefined && !text(r.scenario)) return null;
  if (r.name !== undefined && !text(r.name)) return null;
  if (r.locked !== undefined && r.locked !== true) return null;
  const n = (x: unknown): x is number => typeof x === "number" && Number.isInteger(x) && x >= 0 && x <= 99;
  if (!n(r.seatsTaken) || !n(r.seatsTotal) || typeof r.started !== "boolean") return null;
  if (typeof r.updatedAt !== "number" || !Number.isFinite(r.updatedAt)) return null;
  return {
    code: r.code,
    host: r.host,
    mode: r.mode,
    ...(r.scenario ? { scenario: r.scenario } : {}),
    ...(r.name ? { name: r.name } : {}),
    ...(r.locked ? { locked: true as const } : {}),
    seatsTaken: r.seatsTaken,
    seatsTotal: r.seatsTotal,
    started: r.started,
    updatedAt: r.updatedAt,
    ...liveExtras(r),
  };
}

/**
 * The newer optional fields of a listed room (#1598), cleaned: a bad one is dropped rather than the whole entry, so an
 * older directory's or a newer one's rooms still list. Shared by the client's parse and the directory's input check.
 */
export function liveExtras(r: Record<string, unknown>): Partial<LiveRoomEntry> {
  const kind = r.kind === "epic" || r.kind === "competitive" ? r.kind : undefined;
  const difficulty = TABLE_PLAN_DIFFICULTIES.find((d) => d === r.difficulty);
  const lang = typeof r.lang === "string" && LIVE_LANG_PATTERN.test(r.lang) ? r.lang : undefined;
  const scenarioId =
    typeof r.scenarioId === "string" && LIVE_SCENARIO_ID_PATTERN.test(r.scenarioId) ? r.scenarioId : undefined;
  const build = isLiveBuild(r.build) ? r.build : undefined;
  const hostId = typeof r.hostId === "string" && SERVER_PLAYER_PATTERN.test(r.hostId) ? r.hostId : undefined;
  return {
    ...(kind ? { kind } : {}),
    ...(r.campaign === true ? { campaign: true as const } : {}),
    ...(difficulty ? { difficulty } : {}),
    ...(lang ? { lang } : {}),
    ...(scenarioId ? { scenarioId } : {}),
    ...(build
      ? {
          build: {
            appVersion: build.appVersion,
            contentVersion: build.contentVersion,
            ...(build.rules ? { rules: build.rules } : {}),
          },
        }
      : {}),
    ...(hostId ? { hostId } : {}),
    ...(r.askToSit === true ? { askToSit: true as const } : {}),
  };
}

/** A listed room's build: the version strings, each a short string. */
function isLiveBuild(v: unknown): v is RoomBuild {
  if (typeof v !== "object" || v === null) return false;
  const b = v as Record<string, unknown>;
  const short = (x: unknown): x is string => typeof x === "string" && x.length <= LIVE_TEXT_MAX * 2;
  return short(b.appVersion) && short(b.contentVersion) && (b.rules === undefined || short(b.rules));
}

/**
 * Capabilities a side may list in `hello` / `welcome`. `watch` is every room's; a room created with `lobby: true`
 * also advertises `chat`, `seats`, `play` (seat holders propose commands to the host, docs/live-game-rooms.md
 * section 9), `tables` (several tables in one room, the Epic mode, section 10) and `teams` (two teams at one table with
 * sealed scenario submissions, the Competitive mode, section 11). `ping` (#1419): the room answers a plain `ROOM_PING`
 * text frame with `ROOM_PONG` and takes `latency` reports; a client sends neither to a room that does not list it.
 * `succession` (#884, docs/host-migration.md): the room can hand its host role to a seat holder (`host-order`,
 * `host-handoff`, `host-claim`). Only the Cloudflare Durable Object wrapper lists it; a client shows hand-off UI and sends
 * the `host-*` messages only to a room that does.
 */
export type RoomCapability =
  | "watch"
  | "chat"
  | "seats"
  | "play"
  | "tables"
  | "teams"
  | "ping"
  | "succession"
  /** A player can move their own seats to another of their devices (#886, docs/seat-moves.md). Every lobby room has it. */
  | "seat-move"
  /** The people who run this server can read the chat (a self-hosted one, #1454): the game says so beside it. */
  | "admin-reads-chat"
  /** This server does not list rooms in Live now (a self-hosted one, #1454): the host's "List in Live now" switch is off. */
  | "no-live-list"
  /**
   * Listing a room in Live now needs an account (the official server, #1598): a `lobby-set` that turns `settings.listed`
   * on carries `listPass`, a pass from the official service for `LISTING_SERVER_ID` made for an account
   * (`server-pass-protocol.ts`). Without a good one it is refused `list-needs-account` and nothing changes.
   */
  | "list-pass"
  /**
   * Room names and passwords (a self-hosted server, #1454). From the server: its admins can name a room and lock it with
   * a password, so the lobby may carry `name` and `locked`, and its `POST /room/<id>/door` answers a password with a ticket
   * (`RoomDoorTicket`). From a client: it can go to the door when `hello` is refused `room-password`, and sends the ticket
   * it got as `hello.roomTicket`. The password itself never goes in a `hello`.
   */
  | "room-password"
  /**
   * Ready checks (#1490): the host may ask everyone seated whether they are ready (`ready-check-start`). A client lists
   * it in `hello` when it can answer one, and the room marks that participant `readyCheck`; a host gets the Ready check
   * button only from a room that lists it in `welcome`.
   */
  | "ready-check"
  /**
   * The host may put a participant out of the room (`participant-remove`) and keep them out (`block`, so they can't come back
   * under a new name), and let the kept-out back in (`participants-unblock`). The room tells the host how many are kept out
   * (`blocked`). A host shows the controls only for a room that lists it in `welcome`.
   */
  | "remove";

/** A room's name, as an admin of a self-hosted server gives it (#1454): trimmed, at most this many characters. */
export const MAX_ROOM_NAME_LENGTH = 40;
/** People a room keeps out after the host removed them with `block` (`participant-remove`): the last this many, the oldest dropped. */
export const MAX_BLOCKED_PEOPLE = 50;
/** A room's password (#1454): what a player types, at most this many code points (an emoji counts once). */
export const MAX_ROOM_PASSWORD_LENGTH = 64;
/** The most UTF-16 units a password message may carry: a raw cap on the wire, since 64 code points never need more. */
export const MAX_ROOM_PASSWORD_UNITS = MAX_ROOM_PASSWORD_LENGTH * 2;

/**
 * The door (#1454): a locked room's password is checked once over HTTP, `POST /room/<room id>/door`, and the `hello`
 * carries the short signed ticket it answers with. The path takes the room id (what `GET /room/code/<code>` resolves a
 * lobby code to, and what `/ws` takes), so no second lookup of the code is needed.
 *
 * Request: `RoomDoorRequest`, JSON, at most `ROOM_DOOR_BODY_MAX` characters. Answers (JSON, `Cache-Control: no-store`):
 * 200 `RoomDoorTicket` for the right password, and also for a room with no password (so a client has one path; the
 * ticket then opens nothing until a password is set, which replaces the room's ticket key); 401 `wrong-password`; 429
 * `rate-limited` (this address's own tries are spent) or `room-busy` (the room's, or the server's, are), both with
 * `retryAfterMs` and a `Retry-After` header; 404 `not-found` for no such open room, or a server without room passwords;
 * 409 `watch-only` for a room that is not a lobby room (it has no password to give); 400 `bad-request` for a body that is
 * not `{ "password": <string within the length rule> }`. Wrong guesses cost: see `DOOR_*` in game-room.ts.
 */
export interface RoomDoorRequest {
  readonly password: string;
}
export interface RoomDoorTicket {
  /** `<expiresAt>.<base64url HMAC-SHA256>`: sent as `hello.roomTicket`. Opaque to the client. */
  readonly ticket: string;
  /** Epoch ms after which the room no longer takes the ticket. */
  readonly expiresAt: number;
}
export type RoomDoorReason =
  | "wrong-password"
  | "rate-limited"
  | "room-busy"
  | "not-found"
  | "watch-only"
  | "bad-request"
  | "disabled"
  | "server";
export interface RoomDoorError {
  readonly reason: RoomDoorReason;
  readonly error?: string;
  readonly retryAfterMs?: number;
}
/** How long a ticket lasts: a reconnect inside it needs no password, after it the game goes to the door again. */
export const ROOM_TICKET_LIFETIME_MS = 60 * 60_000;
/** The longest `hello.roomTicket`: 16 digits, a dot and a 43 character MAC fit with room to spare. */
export const MAX_ROOM_TICKET_LENGTH = 96;
/** The door's body, in characters: a password at its widest in JSON escapes plus the key. */
export const ROOM_DOOR_BODY_MAX = 1024;

/** A lone surrogate: not text a URL or a hash can take. */
const LONE_SURROGATE = /[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/;

/** Whether a string holds no lone surrogate (so `encodeURIComponent` and a TextEncoder take it as it is). */
export const isWellFormedText = (text: string): boolean => !LONE_SURROGATE.test(text);

/** Whether a password is over `MAX_ROOM_PASSWORD_LENGTH` code points: the one length rule the panel and the game share. */
export const roomPasswordTooLong = (text: string): boolean => [...text].length > MAX_ROOM_PASSWORD_LENGTH;

/** A password as typed, made comparable: the same trim and NFKC on both sides of a match. */
export const normalizeRoomPassword = (password: string): string => password.trim().normalize("NFKC");

/** Whether a password can be carried and compared at all: well-formed text within the limit (it may still be empty). */
export const roomPasswordInRange = (value: unknown): value is string =>
  typeof value === "string" &&
  value.length <= MAX_ROOM_PASSWORD_UNITS &&
  !roomPasswordTooLong(value) &&
  isWellFormedText(value);

/** Whether a password can be set on a room: in range, and something visible is left after the trim. The one rule everywhere. */
export const roomPasswordUsable = (value: unknown): value is string =>
  roomPasswordInRange(value) && normalizeRoomPassword(value) !== "";

/** The shape of a ticket (`<digits>.<base64url>`), cheap to check before the room looks at it. */
export const isRoomTicket = (value: unknown): value is string =>
  typeof value === "string" && value.length <= MAX_ROOM_TICKET_LENGTH && /^\d{1,16}\.[A-Za-z0-9_-]{1,64}$/.test(value);

/** A room's name as it is kept and shown: spaces run together, trimmed, cut; null when nothing visible is left. */
export function cleanRoomName(value: unknown): string | null {
  if (typeof value !== "string" || value.length > MAX_ROOM_NAME_LENGTH * 4) return null;
  const name = [
    ...value
      .normalize("NFC")
      // Format characters (zero-width, bidi overrides) vanish, as they do from a player's name.
      .replace(/\p{Cf}/gu, "")
      .replace(/\s+/g, " ")
      .replace(/\p{Cc}/gu, "")
      .trim(),
  ]
    .slice(0, MAX_ROOM_NAME_LENGTH)
    .join("")
    .trim();
  return name === "" ? null : name;
}

/**
 * Why the room closed, or closed to one person: its games are over, nobody played for 12 hours, rooms were switched off,
 * the host closed it, an admin of a self-hosted server closed it (#1454), or one removed this person. A game older than a
 * reason takes it for `disabled`.
 */
export type RoomClosedReason = "ended" | "idle" | "disabled" | "host" | "admin" | "removed";

/**
 * Moving a seat to another device (#886, docs/seat-moves.md). A claim code is `SEAT_CODE_LENGTH` characters of the room
 * code alphabet, good once and for `SEAT_CODE_TTL_MS`. A seat key is 32 bytes in base64url that every device on one sync
 * identity derives for this one room; the room keeps only its SHA-256, and it names no account.
 */
export const SEAT_CODE_LENGTH = 6;
export const SEAT_CODE_PATTERN = /^[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{6}$/;
export const SEAT_CODE_TTL_MS = 5 * 60 * 1000;
export const SEAT_KEY_PATTERN = /^[A-Za-z0-9_-]{43}$/;
/**
 * `hello.deviceKey`: what a device shows one room, from a secret only that device holds (HMAC of the room id, the first 22
 * base64url characters, 132 bits). Every client sends one, sync identity or not; two rooms cannot tell it is one device.
 */
export const DEVICE_KEY_PATTERN = /^[A-Za-z0-9_-]{22}$/;
/** `seat-claim.token`: 32 random bytes in base64url. */
export const SEAT_CLAIM_TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;

/** A seat as a mover names it: `gen` counts its changes of holder, so a claim made on a stale view loses. */
export interface SeatMoveRef {
  readonly seat: string;
  readonly gen: number;
}

/**
 * Connection quality (#1419). A client sends the plain text frame `ROOM_PING` every `ROOM_PING_INTERVAL_MS` and times
 * the `ROOM_PONG`: on Cloudflare the Durable Object's WebSocket auto-response answers it without waking the room, and
 * the room's own logic answers it too (a self-hosted server, a room that is awake). Not JSON, so an older side that
 * reads only envelopes never sees one.
 */
export const ROOM_PING = "ping";
export const ROOM_PONG = "pong";
/** The keepalive's interval: the Live now socket's own, so an online player's traffic stays as it was. */
export const ROOM_PING_INTERVAL_MS = 30_000;
/** A reported ping above this is cut to it (a minute: anything slower is no connection at all). */
export const MAX_PING_MS = 60_000;
/** The room takes one `latency` report per participant this often; reports in between are dropped without a refusal. */
export const LATENCY_REPORT_MIN_MS = 10_000;

/** A ping in words' terms: under 100 ms plays as if local, under 250 ms is noticeable, past that is slow. */
export type PingQuality = "good" | "fair" | "poor";

export function pingQuality(ms: number): PingQuality {
  return ms < 100 ? "good" : ms < 250 ? "fair" : "poor";
}

/**
 * Whether a new measurement is worth telling the room (and so every device's roster): the first one, a change of
 * quality, or a jump of at least 50 ms and half the last value. Small wobbles stay on this device.
 */
export function latencyWorthReporting(last: number | null, next: number): boolean {
  if (last === null) return true;
  if (pingQuality(last) !== pingQuality(next)) return true;
  return Math.abs(next - last) >= Math.max(50, last * 0.5);
}

/** `POST /room` answers 201 with this: the room, and the token that makes its holder the first table's host. */
export interface RoomCreated {
  readonly roomId: string;
  readonly hostToken: string;
  readonly table: string;
  /** Only for a room created with `{ lobby: true }`: the 6-character code that `GET /room/code/:code` resolves. */
  readonly code?: string;
}

/** The body of `POST /room`. Optional; a body that is not this (or is empty) creates a plain watch room. */
export interface RoomCreateRequest {
  readonly lobby?: boolean;
  /**
   * A lobby room's password, chosen by its host as it opens (#1454): at most `MAX_ROOM_PASSWORD_LENGTH` code points, and something
   * visible. A self-hosted server whose admin asks for one in every room refuses a lobby room without it, 400
   * `password-required`; a server without room passwords (the official one, a LAN game) ignores it.
   */
  readonly password?: string;
}

/** `GET /room/code/:code` answers 200 with this, or 404 `not-found` (an unknown, expired or closed code). */
export interface RoomCodeResolved {
  readonly roomId: string;
}

export type RoomErrorReason =
  | "disabled"
  | "origin"
  | "bad-request"
  | "rate-limited"
  | "turnstile"
  | "not-found"
  | "full"
  | "server";

export interface RoomError {
  readonly reason: RoomErrorReason;
  readonly error: string;
}

/** Opaque to the room: on the client, the replay file's header fields plus the starting state (`replay/live-*`). */
export type TableHeader = unknown;
/** One engine command, opaque to the room. */
export type TableCommand = unknown;
/** Replay checksums (every `CHECKSUM_EVERY` commands), keyed by command count. Opaque to the room. */
export type TableChecksums = Readonly<Record<string, string>>;

/**
 * How someone is in the room. `seat` (a player at a table who may propose) is reserved for multiplayer: a participant
 * who holds a lobby seat is still a `watcher` here; the seat's `holder` in the `lobby` message says who holds it.
 */
export type ParticipantRole = "host" | "seat" | "watcher";

/** The client build a participant runs. A seat requires it to equal the host's. */
export const DEVICE_PLATFORMS = ["web", "windows", "macos", "linux", "android", "ios"] as const;
export const DEVICE_FORMS = ["desktop", "tablet", "phone"] as const;

/** What a participant plays on, as two coarse values (no model, OS version or screen size). Shown in the roster. */
export interface RoomDevice {
  readonly platform: (typeof DEVICE_PLATFORMS)[number];
  readonly form: (typeof DEVICE_FORMS)[number];
}

/** A `device` from a `hello`, or undefined when it is missing or not exactly those two known values. */
export function cleanDevice(value: unknown): RoomDevice | undefined {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return undefined;
  const { platform, form } = value as Record<string, unknown>;
  const p = DEVICE_PLATFORMS.find((x) => x === platform);
  const f = DEVICE_FORMS.find((x) => x === form);
  return p && f ? { platform: p, form: f } : undefined;
}

export interface RoomBuild {
  readonly appVersion: string;
  readonly contentVersion: string;
  /**
   * Fingerprint of the rules code (engine, cards, content) the client was built from. Guests replay the host's log, so
   * the same version strings on different rules code still desync. Absent from older clients: then only the versions
   * are compared.
   */
  readonly rules?: string;
}

export interface Participant {
  /** Stable for the connection's life; given by the room. A reconnect is a new id (seats follow the seat token). */
  readonly id: string;
  readonly role: ParticipantRole;
  /**
   * The table a host or seat belongs to; absent for a watcher. In an Epic room a host is a table host (or the
   * organizer, who hosts one table or none).
   */
  readonly table?: string;
  /**
   * Epic rooms only: this host is the room's organizer (the room token's holder), who owns the lobby and the pod
   * channel's coordinator. Absent in every other room, where the one host is the organizer.
   */
  readonly organizer?: true;
  /**
   * A watcher's chosen tables in a room with several (`hello.follow`, `follow`): the room sends it those tables' logs
   * only. Absent means every table.
   */
  readonly follow?: readonly string[];
  /** Trimmed, at most `MAX_NAME_LENGTH`; present for every participant of a lobby room, never in another room. */
  readonly name?: string;
  /** What the participant's `hello` said it runs, so a lobby can show a mismatch. */
  readonly build?: RoomBuild;
  /** From the participant's `hello`, in every room (watch rooms too); absent when it sent none or an unknown one. */
  readonly device?: RoomDevice;
  /** From the participant's `hello.lang` (#1598); kept in the attachment, never sent to the room's roster. */
  readonly lang?: string;
  /**
   * Their last reported round trip to the room server, in whole milliseconds (`latency`, #1419); absent until they
   * report one (an older client never does).
   */
  readonly ping?: number;
  /**
   * A lobby room's watcher let in from a watch link without a name (#1021): it may only watch and choose what it
   * follows. Chat, seats and every other lobby message are refused. Kept on the socket, so it survives hibernation.
   */
  readonly watchOnly?: true;
  /**
   * Their `hello` listed `ready-check` (#1490): they can answer a ready check. A seated person without it runs an older
   * build, and the lobby says they cannot answer rather than that they are ignoring it.
   */
  readonly readyCheck?: true;
  /**
   * Internal, never sent to clients (the roster strips it): the participant's newest `campaign-have`, kept in the
   * socket attachment so it survives hibernation (docs/online-campaigns.md section 6.3). The stamp's `ancestry` may be
   * trimmed to fit the attachment's size limit.
   */
  readonly campaignHave?: {
    readonly runId: string;
    readonly stamp: CampaignStamp | null;
    readonly seatHint?: string;
  };
  /**
   * Internal, never sent to clients (the roster and the welcome strip it): the SHA-256 of the `hello.seatKey`, kept in
   * the socket attachment so it survives hibernation (docs/seat-moves.md).
   */
  readonly seatIdent?: string;
  /** Internal, like `seatIdent`: the SHA-256 of the `hello.deviceKey` (what keeps a removed guest out, #1598). */
  readonly deviceIdent?: string;
}

/**
 * `standard` is one table; `epic` is several tables in one room (Trickster Takeover Epic Multiplayer); `competitive` is
 * one table with two teams, 1v1 or 2v2 (Civil War Competitive, docs/live-game-rooms.md section 11).
 */
export type LobbyMode = "standard" | "epic" | "competitive";

/** The two sides of a Competitive room. */
export const TEAMS = ["registration", "resistance"] as const;
export type TeamId = (typeof TEAMS)[number];
const isTeam = (v: unknown): v is TeamId => v === "registration" || v === "resistance";

/** How the game is played: `strict` is the game as written, `host` lets the host allow Undo, Manual adjust and so on. */
export type LobbyPlayMode = "strict" | "host";

/**
 * Who may Undo in the room's game: `off` nobody, `host` the host alone (guests cannot ask), `ask` the host, and guests
 * may ask the host. Strict rules force `off`; Host control starts at `ask`. See `lobbyUndoFor`.
 */
/**
 * Who may Undo in a Host control room. `off`: nobody. `host`: the host only. `ask`: the host, and a guest by asking the
 * host, who accepts or declines. `own` (the default, GarethMagis and Quin, 2026-11-25): every player takes back their own
 * moves as single player's Undo does, back to a card draw or reveal or the start of their turn; a guest's Undo is done by
 * the host's device at once, with nothing for the host to answer.
 */
export type LobbyUndo = "off" | "host" | "ask" | "own";

const LOBBY_UNDO: ReadonlySet<unknown> = new Set<LobbyUndo>(["off", "host", "ask", "own"]);

/** The undo policy a mode allows: Strict is always `off`, otherwise the chosen one (`own` when none was or it is unreadable). */
export function lobbyUndoFor(playMode: LobbyPlayMode, undo: unknown): LobbyUndo {
  if (playMode === "strict") return "off";
  return LOBBY_UNDO.has(undo) ? (undo as LobbyUndo) : "own";
}

export interface LobbyMod {
  readonly id: string;
  readonly version: string;
}

// ---------------------------------------------------------------------------------------------------------------
// Host succession (#884, docs/host-migration.md section 2)

/** The organizer role of an Epic room, a host slot beside the table ids. */
export const ORGANIZER_SLOT = "@organizer";
/** Most seats in a slot's successor order (a co-host is an order of one). */
export const MAX_SUCCESSORS = 3;
/**
 * How long a vanished host gets to come back before offers start (question 1 in the doc: the owner chose C, 60 s; this
 * is the only place to change it).
 */
export const HOST_GRACE_MS = 60_000;
/** How long one candidate has to answer a `host-offer` (claim or decline). */
export const HOST_OFFER_MS = 20_000;
/**
 * The most parts one organizer record may have: what the pacing can send inside one offer, halved so a refused part or a
 * successor that reconnects mid-transfer can have the stream sent again within the same offer.
 */
export const MAX_LOG_HANDOFF_PARTS = Math.floor(
  (LOG_HANDOFF_BURST + (LOG_HANDOFF_PER_SECOND * HOST_OFFER_MS) / 1000) / 2,
);
/** After a committed claim, how long the new host has to say `hello { token }` before the slot is vacant again. */
export const HOST_REATTACH_MS = 30_000;
/** In `collect` mode (the room's own tail is unverified), how long the arbiter waits for claims before ranking them. */
export const HOST_COLLECT_MS = 3_000;
/** Most `tried` entries a `host-state` carries (a room seats at most `MAX_LOBBY_SEATS` per table). */
export const MAX_HOST_TRIED = MAX_LOBBY_SEATS;
/** Longest `why` text of a decline or a `tried` entry. */
/** A `host-decline` reason: a short lowercase code, not free text. */
export const HOST_WHY_PATTERN = /^[a-z-]{1,32}$/;
/** What `host-state` says about a slot. */
export const HOST_SLOT_STATES = ["present", "handing-over", "vacant", "offered", "claimed"] as const;
export type HostSlotState = (typeof HOST_SLOT_STATES)[number];

/** A host slot: a table id (`t1`, an Epic table) or `ORGANIZER_SLOT`. */
export const isHostSlot = (v: unknown): v is string =>
  typeof v === "string" && (v === ORGANIZER_SLOT || TABLE_ID_PATTERN.test(v));

/**
 * Where a device's copy of a table's log stands: the admission id, the log epoch, the command count and the checksum at
 * the last checkpoint count at or below `count` (`CHECKSUM_EVERY` = 10; below the first checkpoint it is `checksums[0]`,
 * never empty).
 * The room compares integers and strings only; it never reads game contents.
 */
export interface HostLogStamp {
  readonly gid: string;
  readonly epoch: number;
  readonly count: number;
  readonly sum: string;
}

/** A `HostLogStamp`'s shape: short strings, non-negative integers. */
export function isHostLogStamp(v: unknown): v is HostLogStamp {
  const count = (n: unknown): boolean => typeof n === "number" && Number.isInteger(n) && n >= 0;
  return (
    isRecord(v) &&
    typeof v.gid === "string" &&
    v.gid.length > 0 &&
    v.gid.length <= 64 &&
    count(v.epoch) &&
    count(v.count) &&
    typeof v.sum === "string" &&
    v.sum.length > 0 &&
    v.sum.length <= 64
  );
}

/**
 * A claimant's checksum at one earlier checkpoint (`at`), sent with a `host-claim` whose own checkpoint is past the room's:
 * it lets the room prove the claim's prefix at the room's last checkpoint (docs/host-migration.md 2.6 point 5).
 */
export interface HostLogProof {
  readonly at: number;
  readonly sum: string;
}

/** A `HostLogProof`'s shape: a non-negative integer and a short non-empty string. */
export function isHostLogProof(v: unknown): v is HostLogProof {
  return (
    isRecord(v) &&
    typeof v.at === "number" &&
    Number.isInteger(v.at) &&
    v.at >= 0 &&
    typeof v.sum === "string" &&
    v.sum.length > 0 &&
    v.sum.length <= 64
  );
}

/** A successor order: at most `MAX_SUCCESSORS` distinct seat ids. */
export function isHostOrder(v: unknown): v is string[] {
  return Array.isArray(v) && v.length <= MAX_SUCCESSORS && v.every(isSeatId) && new Set(v).size === v.length;
}

/** The most heroes a campaign run names (a room seats up to `MAX_LOBBY_SEATS`). */
export const MAX_CAMPAIGN_HEROES = 4;
/** The longest any string in `LobbyCampaign` may be. */
export const MAX_CAMPAIGN_CHARS = 80;
/** `campaign-between`: the state's JSON at most this long (one storage row, rewritten per accepted change). */
export const MAX_CAMPAIGN_BETWEEN_BYTES = 96 * 1024;
/** `campaign-between`: at most this many prompts, proposals and locked keys each (`seats` is capped at `MAX_CAMPAIGN_HEROES`). */
export const MAX_CAMPAIGN_BETWEEN_ITEMS = 64;
/** A guest request's `payload` / `picked` / `detail` JSON, at most this long (a deck edit is the largest). */
export const MAX_CAMPAIGN_REQUEST_BYTES = 32 * 1024;
/** The longest `key`, `proposalKey` or `reason` in the between-scenarios messages. */
export const MAX_CAMPAIGN_KEY_CHARS = 200;
/** The steps a `campaign-between` reports. */
export const CAMPAIGN_BETWEEN_STEPS = ["aftermath", "edit", "briefing", "done"] as const;
export type CampaignBetweenStep = (typeof CAMPAIGN_BETWEEN_STEPS)[number];
/** What a guest may ask the host to change on its hero. */
export const CAMPAIGN_EDIT_KINDS = ["deck", "reward", "switch", "freeze"] as const;
export type CampaignEditKind = (typeof CAMPAIGN_EDIT_KINDS)[number];
/** A seat's advisory mark on a group proposal. */
export const CAMPAIGN_MARKS = ["fine", "wait"] as const;
export type CampaignMark = (typeof CAMPAIGN_MARKS)[number];
/** `campaign-have`: the longest `ancestry` a stamp may carry (older entries are dropped by the sender). */
export const MAX_CAMPAIGN_ANCESTRY = 32;
/**
 * `campaign-have`: the most recent writes a stamp's line carries (newest first). A write is `{ rev, id }` with `id` the first
 * characters of its write id, about 29 bytes, so a full list is about 700 bytes: it fits the room's 1,536-byte attachment
 * budget with a few ancestry entries beside it, which is why the room trims the ancestry before it trims this list.
 */
export const MAX_CAMPAIGN_RECENT = 24;
/**
 * `campaign-have`: the most recent writes the first (newest) ancestry entry may carry: the ancestor line's latest writes, which
 * prove a copy that is an earlier write of that line (a catch-up across a promotion). About 230 bytes at most.
 */
export const MAX_CAMPAIGN_ANCESTOR_RECENT = 8;
/** `campaign-have`: the longest short write id (the client sends the first 8 characters of a write id). */
export const MAX_CAMPAIGN_WRITE_ID_CHARS = 16;
/** `campaign-have`: the whole message's JSON at most this long. */
export const MAX_CAMPAIGN_HAVE_BYTES = 4 * 1024;
/** `campaign-have`: a `seatHint` is a campaign room seat id, `h<n>` (the client's `campaignSeatId`). */
export const CAMPAIGN_SEAT_HINT = /^h\d{1,2}$/;
/**
 * A copy's portable "which line is newest" stamp (docs/online-campaigns.md section 6.2): `branch` a line of writes, `rev`
 * the counter on it, `writeId` the write at that revision, `recent` the line's latest writes (newest first, each a `rev` and
 * the short id of its write), `ancestry` the lines it grew out of, newest first, each with the write it grew out of.
 * `legacy`: derived from a run with no portable line, which compares equal only to the same write. The room relays a stamp
 * and never compares one; an absent `recent` or ancestry `id` (an older client) proves nothing to the comparing client.
 */
export interface CampaignStamp {
  readonly branch: string;
  readonly rev: number;
  readonly writeId: string;
  readonly recent?: readonly { readonly rev: number; readonly id: string }[];
  readonly ancestry: readonly {
    readonly branch: string;
    readonly atRev: number;
    readonly id?: string;
    /** Only on the first entry: the ancestor line's latest writes (see {@link MAX_CAMPAIGN_ANCESTOR_RECENT}). */
    readonly recent?: readonly { readonly rev: number; readonly id: string }[];
  }[];
  readonly legacy?: true;
}
/** Why the host refused a request (`campaign-result`). */
export const CAMPAIGN_RESULT_REFUSALS = ["stale", "not-offered", "illegal", "not-yours"] as const;
export type CampaignResultRefusal = (typeof CAMPAIGN_RESULT_REFUSALS)[number];

/**
 * The campaign run a room plays (docs/online-campaigns.md section 4.1), display only: the room stores and relays it and
 * never reads the run. `heroes` names the run's heroes, one seat each; `issue` names the issue the run plays next (or a
 * generic "chosen in the Briefing" label for a choice graph), and its absence only means unknown, never finished.
 * `finished` is true once the campaign is over (won or lost): the only state that says there is nothing left to open.
 * `toRecord` says `issue` was already played to the end and its result ("win" or "loss") waits to be recorded in the run's
 * log (issue #1568): the table left Game over without Continue the campaign, and the host's Briefing records it.
 */
export interface LobbyCampaign {
  readonly runId: string;
  readonly campaignId: string;
  readonly name: string;
  readonly issue?: string;
  readonly finished?: true;
  readonly toRecord?: "win" | "loss";
  readonly heroes: readonly string[];
}

/** The host's room settings, shown to everyone. `appVersion` and `contentVersion` are the host's build, set by the room. */
export interface LobbySettings {
  readonly playMode: LobbyPlayMode;
  /** Who may Undo (`LobbyUndo`); always `off` while `playMode` is `strict`. */
  readonly undo: LobbyUndo;
  /**
   * Cheats on or off (default off). On: the host's own Cheats (Undo past a turn, Manual adjust) work in the room's game
   * and the game counts for no one's stats or achievements. Fixed once the game starts.
   */
  readonly cheats: boolean;
  /** The game's `TableRules`, opaque to the room (at most `MAX_TABLE_RULES_CHARS` of JSON). */
  readonly tableRules: Readonly<Record<string, unknown>>;
  readonly mods: readonly LobbyMod[];
  /** May one participant hold more than one seat? */
  readonly multiSeat: boolean;
  /**
   * May the host take over or hand on a seat whose player left or is away, during a game? Default true. Off: the room
   * refuses `take-over` and a `seat-assign` of such a seat (`handover-off`), and a seat its holder leaves mid-game
   * stays theirs (`left`), to take again with their token.
   */
  readonly handover?: boolean;
  /** `epic`: several tables, each with its own host, joined by the pod channel (section 10). Absent means `standard`. */
  readonly mode?: LobbyMode;
  /**
   * Competitive rooms: apply the tie-break policy when both teams win in the same equal-phase window (plan Q9 C); off
   * reports a tie. Absent means on. The room stores and relays it; the host's engine applies it.
   */
  readonly tieBreaks?: boolean;
  /**
   * Standard rooms: the campaign run this room plays. While set, the room's seat count equals `heroes.length`. Refused on
   * Epic and Competitive rooms. Clearing it (`campaign: null` in a `lobby-set`) drops the room's `campaign-copy`.
   */
  readonly campaign?: LobbyCampaign;
  /**
   * Does the host's board show every seat's hand face up? Default false (#887): in a room game the host's board draws
   * other seats' hands face down, like a guest's, and watchers get the same hidden view. Only what is drawn: the engine
   * keeps every hand. Strict rules do not change it.
   */
  readonly hostSeesHands?: boolean;
  /**
   * Does every seated device draw every seat's hand face up? Default false. On, for a teaching table: each device shows
   * all hands, and the live header tells watchers the hands are not hidden. Only what is drawn: the engine keeps every
   * hand. A seat's own `showsHand` opens just that hand while this is off.
   */
  readonly openHands?: boolean;
  /**
   * While a Peril decision is open, does the deciding device draw the other seats' hands face down when it views them
   * (RRG Peril: no table talk; #1237)? Default true (absent reads as true). Only what is drawn.
   */
  readonly perilHidesHands?: boolean;
  /**
   * Who paces the villain phase screen on a seated guest's device. `host` (default; absent reads as `host`): the guest's
   * screen follows the host's reveal (`villain-cursor`) and has no controls to move on by itself. `each`: every player
   * steps through at their own pace. Presentation only: the engine's villain phase has already resolved either way.
   */
  readonly villainPacing?: VillainPacing;
  /**
   * Guests ask the host for a seat, and the host approves or denies (Quin, 2026-11-22). Absent or false: a guest who
   * asks for an open seat is seated at once, the room's default.
   */
  readonly askToSit?: boolean;
  readonly chat: boolean;
  /**
   * The host's opt-in to the public "Live now" list (`GET /rooms/live`). Absent reads as off; a room is never listed
   * unless its host turns this on. Listing shows the room's name, mode, scenario and seats; the code stays the way in.
   */
  readonly listed?: boolean;
  readonly contentVersion: string;
  readonly appVersion: string;
  /** The host's rules fingerprint (`RoomBuild.rules`), set by the room; absent when the host sent none. */
  readonly rules?: string;
}

/** What the host may change with `lobby-set`; `appVersion` and `contentVersion` are never taken from a client. */
export type LobbySettingsPatch = Partial<
  Omit<LobbySettings, "appVersion" | "contentVersion" | "rules" | "campaign">
> & {
  /** A campaign run to play (see `LobbySettings.campaign`); `null` clears it, absent keeps what is set. */
  readonly campaign?: LobbyCampaign | null;
};

/** One line of a deck list: a card id and how many copies. */
export interface RoomDeckLine {
  readonly cardId: string;
  readonly quantity: number;
}

/**
 * A player's own deck, as a plain list (Quin, 2026-11-20: each player brings their hero and deck). Built on the player's
 * device from a saved, imported or precon deck. The room stores it with the seat and never reads the cards; only the
 * host's engine judges it. `mods` names the custom packs the deck's cards come from (id and version), so the host can
 * tell a missing or different pack apart from an unknown card. At most `MAX_SEAT_DECK_BYTES` of JSON.
 */
export interface RoomDeck {
  /** The deck's name (at most 80 characters). */
  readonly name: string;
  /** The identity card id (the hero or alter-ego the deck belongs to). */
  readonly hero: string;
  /** The hero's display name, for the lobby (at most 80 characters). */
  readonly heroName: string;
  /** The chosen aspect(s), as their ids. */
  readonly aspects: readonly string[];
  /** The cards, without the identity card itself (a `Deck`'s own `cards`). */
  readonly cards: readonly RoomDeckLine[];
  /** The custom packs the deck's cards or hero come from; empty for a base-game deck. */
  readonly mods: readonly LobbyMod[];
  /**
   * Attribution only, never a rule input (like `CorePlayer.deckId`): the precon's starter deck id, or the player's own
   * deck id on their device, so stats and Past games can name the deck a room game was played with.
   */
  readonly deckId?: string;
  /**
   * The identity printing the deck seats (`Deck.identityPrinting`, issue #1186), a rules input: the host checks its pool
   * has it and seats it. Absent: the main printing.
   */
  readonly identityPrinting?: string;
  /**
   * The deck builder lifts the holder's own pack settings gave this deck (issue #1443 §1; `@mc/engine`'s
   * `DeckLiftSettings`), a rules input the host checks (`deckLiftSettingsProblem`, and only a loaded pack's own cards)
   * before it seats the deck. The room only keeps and relays it. Absent from a client that predates it: none.
   */
  readonly deckLifts?: RoomDeckLifts;
}

/** The kinds of limit a pack setting can lift for a card (`DECK_LIFT_KINDS` in `@mc/content`). */
export const ROOM_DECK_LIFT_KINDS: ReadonlySet<string> = new Set(["teamUp", "identityTrait", "limitedTo"]);
/** Most card ids one half of a deck's lifts may name. */
export const MAX_DECK_LIFT_CARDS = 200;

/** A deck's lifts: card id to the limits lifted (`on`: settings switched on; `off`: ones that would lift but are off). */
export interface RoomDeckLifts {
  readonly on?: Readonly<Record<string, readonly string[]>>;
  readonly off?: Readonly<Record<string, readonly string[]>>;
}

const isLiftHalf = (v: unknown): boolean => {
  if (v === undefined) return true;
  if (!isRecord(v)) return false;
  const entries = Object.entries(v);
  return (
    entries.length <= MAX_DECK_LIFT_CARDS &&
    entries.every(
      ([cardId, kinds]) =>
        cardId.length > 0 &&
        cardId.length <= 64 &&
        Array.isArray(kinds) &&
        kinds.length <= ROOM_DECK_LIFT_KINDS.size &&
        kinds.every((kind) => typeof kind === "string" && ROOM_DECK_LIFT_KINDS.has(kind)),
    )
  );
};

/** The shape and limits of a deck's lifts. */
export function isDeckLifts(v: unknown): v is RoomDeckLifts {
  return isRecord(v) && Object.keys(v).every((k) => k === "on" || k === "off") && isLiftHalf(v.on) && isLiftHalf(v.off);
}

/**
 * What the lobby shows everyone of a seat's deck: no card list. The full list goes only to the host (`seat-decks`), so
 * a guest cannot read another guest's deck.
 */
export interface RoomDeckSummary {
  readonly hero: string;
  readonly heroName: string;
  readonly aspects: readonly string[];
  readonly name: string;
  /** Total cards (the sum of the quantities). */
  readonly cards: number;
  readonly mods: readonly LobbyMod[];
  /** The host chose this deck for the seat (the holder may still replace it). */
  readonly preset?: true;
  /** The deck's chosen identity printing (issue #1186); absent: the main printing. A change alone refreshes the lobby. */
  readonly identityPrinting?: string;
}

/** Why a deck was turned down at Start; the `reason` carries the words (from the host's engine) for that player. */
export const DECK_REFUSAL_CODES = [
  "no-deck",
  "illegal",
  "unknown-card",
  "mod-missing",
  "mod-version",
  "mod-not-allowed",
] as const;
export type DeckRefusalCode = (typeof DECK_REFUSAL_CODES)[number];

/** A seat as the host defines it. */
export interface LobbySeatSpec {
  readonly id: string;
  /** An optional label, opaque to the room (at most 80 characters). The host sets a count of open seats; the hero is the deck's. */
  readonly label?: string;
  /**
   * The engine player (an id, or a seat index) the host assigns to this seat when it starts the game. Opaque to the
   * room, which only stores and relays it; a seat without one has none yet.
   */
  readonly player?: string | number;
  /**
   * Competitive rooms: the seat's team. A later `lobby-set` that omits it keeps the seat's team (unlike `player`); a seat
   * with none is not on a team yet and blocks `sealed-reveal`. A standard or Epic room drops it.
   */
  readonly team?: TeamId;
  /**
   * Epic rooms: the table the seat belongs to (required there, a known table id). Absent in a standard room, where
   * every seat is at `t1`.
   */
  readonly table?: string;
}

/** A pod: tables that share a pod's "your pod" abilities. A table names its pod by id. */
export interface LobbyPod {
  readonly id: string;
  readonly name: string;
}

/** A table as the organizer sets it in `lobby-set`. */
export interface LobbyTableSpec {
  readonly id: string;
  readonly name: string;
  /** The id of one of the lobby's pods. */
  readonly pod: string;
  /** The table's difficulty, opaque to the room (at most `MAX_TABLE_DIFFICULTY_CHARS` of JSON). */
  readonly difficulty?: unknown;
  /**
   * The participant who hosts the table (runs its engine): one of its seat holders, or the organizer; each participant
   * hosts at most one table. Absent keeps the table's host, `null` takes the host away. The new host is sent
   * `table-host-token`.
   */
  readonly host?: string | null;
}

/** A table in the lobby as everyone sees it. */
export interface LobbyTable {
  readonly id: string;
  readonly name: string;
  readonly pod: string;
  readonly difficulty?: unknown;
  /** The participant id of the table's host; it may have disconnected (the table's `hostConnected` says). */
  readonly host?: string;
}

export interface LobbySeat extends LobbySeatSpec {
  /** The participant holding the seat. A holder whose id is not in the roster has disconnected and may rejoin by token. */
  readonly holder?: string;
  /** The holder's name, kept while they are disconnected. */
  readonly holderName?: string;
  /**
   * The connected holder runs a build that is not the host's (a seat restored by token after an update, or the host
   * changed build). The seat stays held; its holder may not act for it until the builds match again.
   * Epic rooms: a `table` field on the seat says which table it is at (the room reads a missing one as `t1`).
   */
  readonly mismatch?: boolean;
  /**
   * The host acts for this seat (`take-over`) until it `give-back`s. While set, the holder's proposals for the seat are
   * refused, so two devices never act for one hero. Stored with the seat.
   */
  readonly takenOver?: boolean;
  /**
   * The seat's holder shows their hand to the table (`seat-show-hand`): every seated device draws it face up. Stored with
   * the seat and kept across a reconnect like `takenOver`; cleared when the seat changes holder.
   */
  readonly showsHand?: boolean;
  /**
   * The holder left the seat during a game while `handover` is off: it stays reserved for them and nobody acts for it
   * until they take it again (their seat token, or asking for it).
   */
  readonly left?: boolean;
  /** Participants who asked for the seat and await the host's answer. Memory only: a woken room starts with none. */
  readonly requested?: readonly string[];
  /** The seat's deck, summarized: set once the holder (or the host's preset) has sent one. Never the card list. */
  readonly deck?: RoomDeckSummary;
}

/**
 * What the lobby shows about a team's sealed scenario: only whether it exists and whether the team is ready, never its
 * contents (the room keeps those privately and gives them to the host's device alone, at `sealed-reveal`).
 */
export interface TeamStatus {
  readonly submitted: boolean;
  readonly ready: boolean;
}

/** Competitive rooms: both teams' status, sent to everyone. */
export interface CompetitiveLobby {
  readonly teams: Readonly<Record<TeamId, TeamStatus>>;
  /** Changes with every team, holder, readiness, scenario or settings change a reveal depends on. */
  readonly rev?: number;
}

/** The lobby: its code, the host's settings and the seats. Sent to everyone after each change, and to a joiner. */
export interface LobbyState {
  readonly code: string;
  /**
   * Rises on every stored change to the settings, a seat's holder or a seat's deck. The host's Start compares it before
   * and after its asynchronous checks, so a lobby that changed meanwhile is not started from stale decks.
   */
  readonly rev: number;
  readonly settings: LobbySettings;
  readonly seats: readonly LobbySeat[];
  /** Epic rooms only: the tables and the pods they belong to. */
  readonly tables?: readonly LobbyTable[];
  readonly pods?: readonly LobbyPod[];
  /** Competitive rooms only. */
  readonly competitive?: CompetitiveLobby;
  /** The name an admin of this self-hosted server gave the room (#1454); absent when it has none. */
  readonly name?: string;
  /** The room asks for a password of whoever joins or watches it from now on (#1454). Never the password itself. */
  readonly locked?: true;
  /** This server's rule is that every game room has a password, so it cannot be removed (#1454). Absent otherwise. */
  readonly passwordRequired?: true;
  /**
   * The only mods this server lets its rooms use, by id (#1454); empty: none. Absent where any mod may be used. Mods a
   * room already had when the owner changed the rule stay, so `settings.mods` may hold others.
   */
  readonly modsAllowed?: readonly string[];
}

/** One line of chat as the room relays it. */
export interface ChatLine {
  /** The sender's participant id. */
  readonly from: string;
  readonly name?: string;
  readonly text: string;
  /** Milliseconds since the epoch, by the room's clock. */
  readonly at: number;
  /**
   * The sender's own id for the line (`say.cid`), echoed so the sender can tell which of its sends this is (The Merc
   * with the Mouth, wave 7 Q50, keys a line by the phase it was sent in). Absent when the sender gave none.
   */
  readonly cid?: string;
}

/** A chat line's client id: up to 36 letters, digits and dashes (a UUID fits). */
export const isChatCid = (v: unknown): v is string => typeof v === "string" && /^[A-Za-z0-9-]{1,36}$/.test(v);

/** Why a table's host turned a proposal down: its `base` is behind the log, not that seat's turn, not legal, or Strict. */
export type ProposalRefusal = "stale" | "not-your-turn" | "illegal" | "strict";
const PROPOSAL_REFUSALS: readonly string[] = ["stale", "not-your-turn", "illegal", "strict"];

/** What a seat may ask the host for. */
export type RequestKind = "undo" | "adjust";

/** A table as the room reports it. */
export interface TableInfo {
  readonly id: string;
  readonly hostConnected: boolean;
  readonly commands: number;
  readonly ended: boolean;
  /** The room holds this table's header: false means it needs the host's `start` or `log`. */
  readonly hasHeader: boolean;
  /** The admission id (`gid`) of the game whose header the table holds; absent when none was given. */
  readonly gid?: string;
  /**
   * The latest checksum the room holds at or below its command count (`null`: none), so a host that resumes can prove
   * its saved log is the room's before it appends; absent from an older room.
   */
  readonly checkpoint?: { readonly count: number; readonly sum: string } | null;
  /**
   * The room holds a replacement for this table's log (or header) that it has not stored yet: `gid` is the admission
   * that is durable, and `commands` and `checkpoint` claim nothing. A host whose game is that admission resends its log
   * (a repair, not a new admission); any other host sees a game that is not its own.
   */
  readonly dirty?: true;
  /** The game at this table was adjusted (sticky until a new game replaces it, issue #909). Absent otherwise. */
  readonly adjusted?: true;
}

// ---------------------------------------------------------------------------------------------------------------
// Client to room

export type ClientMessage =
  /**
   * First message on a socket. A `token` the room issued makes the sender the host. In a lobby room `name` (trimmed,
   * at most `MAX_NAME_LENGTH`) is required and `build` is what a seat is checked against; `seatTokens` are seat tokens
   * from earlier `seat-token` messages, which put the sender back in those seats.
   */
  | {
      readonly v: 1;
      readonly ch: "room";
      readonly kind: "hello";
      readonly token?: string;
      readonly name?: string;
      readonly build?: RoomBuild;
      /** Optional and never refused: an unknown value is ignored. */
      readonly device?: RoomDevice;
      /** The player's game language (`LIVE_LANG_PATTERN`); the host's goes in the room's listing. Optional, never refused. */
      readonly lang?: string;
      readonly seatTokens?: readonly string[];
      /** Epic rooms: tokens from earlier `table-host-token` messages, which make the sender those tables' host again. */
      readonly tableTokens?: readonly string[];
      /**
       * The player's secret for this room, the same on each device of their sync identity (`SEAT_KEY_PATTERN`). It opens no
       * seat by itself: the room answers with `seat-elsewhere`, and the device asks with `seat-claim`.
       */
      readonly seatKey?: string;
      /**
       * This device's key for this room (`DEVICE_KEY_PATTERN`), from a secret kept on the device alone: the same on every
       * visit, never shared by two devices or two rooms. The room keeps only its hash, so a person the host removed and kept
       * out stays out when they send no `seatKey` and share the host's address (#1598). Optional: absent is never refused, a
       * malformed one is refused like a malformed `seatKey`; an older server ignores the field.
       */
      readonly deviceKey?: string;
      /**
       * The claim code this device is about to take a seat over with (`seat-claim`), so that a full room lets it in. The
       * room looks at it only then, and it is not spent by it.
       */
      readonly seatCode?: string;
      /** Tables to receive logs of: `all` (the default) or the given ids. */
      readonly follow?: "all" | readonly string[];
      /**
       * The ticket the room's door gave for its password (#1454, `RoomDoorTicket`). Only someone who brings nothing that
       * already holds a place in the room needs it: the host's or a table's token, a seat token or a seat key of a seat they
       * hold, come in without it. A missing, expired, forged or outdated ticket (the password changed since) is refused
       * `room-password`; the game then goes to the door again.
       */
      readonly roomTicket?: string;
      readonly caps: readonly RoomCapability[];
    }
  /** Choose which tables' logs you receive (`all` or a list). The room then sends the logs of newly followed tables. */
  | { readonly v: 1; readonly ch: "room"; readonly kind: "follow"; readonly tables: "all" | readonly string[] }
  /**
   * Rooms with `ping`: this participant's measured round trip to the room server, in whole milliseconds, at most
   * `MAX_PING_MS`. Sent only when it changes enough (`latencyWorthReporting`); the room keeps it on the participant and
   * sends the roster again, at most once per `LATENCY_REPORT_MIN_MS` each.
   */
  | { readonly v: 1; readonly ch: "room"; readonly kind: "latency"; readonly ms: number }
  /** Host only, lobby rooms only: change settings and/or replace the seat list (holders of kept seat ids stay). */
  | {
      readonly v: 1;
      readonly ch: "room";
      readonly kind: "lobby-set";
      readonly settings?: LobbySettingsPatch;
      readonly seats?: readonly LobbySeatSpec[];
      /** Epic rooms (`settings.mode` `epic`): 2 to `MAX_LOBBY_TABLES` tables, each seat naming its table. */
      readonly tables?: readonly LobbyTableSpec[];
      readonly pods?: readonly LobbyPod[];
      /** Rooms with `list-pass`: the account's pass, sent with a change that turns `settings.listed` on (#1598). */
      readonly listPass?: string;
      /**
       * Compare and swap: the lobby revision (`LobbyState.rev`) this change was worked out against. A room whose lobby
       * has moved on refuses it with `lobby-changed` and stores nothing; absent, the change applies as before.
       */
      readonly ifRev?: number;
    }
  /**
   * The organizer only, in a lobby room on a server with `room-password` (#1454): name the room or take its name away
   * (null), and set, change or take away (null) its password. A field left out stays as it is. Refused `not-allowed`
   * elsewhere, `password-required` for taking the password away where the server asks for one in every room, and
   * `bad-message` for a password with nothing visible in it. Whoever is already in the room stays.
   */
  | {
      readonly v: 1;
      readonly ch: "room";
      readonly kind: "room-set";
      readonly name?: string | null;
      readonly password?: string | null;
    }
  /** Host only: closes the room for everyone (`closed` with reason `host`, every socket closed, the code released). */
  | { readonly v: 1; readonly ch: "room"; readonly kind: "room-close" }
  /**
   * Competitive rooms, before the game starts: put a seat on a team. The host or the seat's holder may; any change of
   * teams clears both teams' readiness and any reveal.
   */
  | { readonly v: 1; readonly ch: "room"; readonly kind: "team-set"; readonly seat: string; readonly team: TeamId }
  /**
   * Competitive rooms: the sealed scenario `team` built for the other team, opaque to the room (at most
   * `MAX_SEALED_SCENARIO_BYTES` of JSON). A holder of a seat on `team` may send it, and the host too when it is on `team` or holds no seat at all. It replaces the team's
   * earlier one and clears that team's readiness. The room keeps it privately: it is never broadcast, never in the lobby,
   * and goes only to the host's device, in `sealed`, when the host asks with `sealed-reveal`.
   */
  | {
      readonly v: 1;
      readonly ch: "room";
      readonly kind: "scenario-submit";
      readonly team: TeamId;
      readonly scenario: unknown;
    }
  /** Competitive rooms: a team says it is ready (needs its scenario submitted) or takes it back. */
  | { readonly v: 1; readonly ch: "room"; readonly kind: "team-ready"; readonly team: TeamId; readonly ready: boolean }
  /**
   * Rooms with `ready-check` (#1490), the host only (the organizer in an Epic room): ask everyone seated whether they are
   * ready. A check already running is replaced by a new one with fresh answers ("Ask again"). Rate limited
   * (`READY_CHECK_BURST`). The room stores it with its deadline, so it outlives the room going to sleep.
   */
  | { readonly v: 1; readonly ch: "room"; readonly kind: "ready-check-start" }
  /**
   * Rooms with `ready-check`: a seat holder's answer to the running check `id`, for every seat they hold. They may
   * change it until the check ends; an answer to an ended or older check is ignored.
   */
  | {
      readonly v: 1;
      readonly ch: "room";
      readonly kind: "ready-check-answer";
      readonly id: number;
      readonly answer: ReadyCheckAnswer;
    }
  /** Rooms with `ready-check`, the host only: end the running check `id` (`cancelled`). */
  | { readonly v: 1; readonly ch: "room"; readonly kind: "ready-check-cancel"; readonly id: number }
  /**
   * Host only, Competitive rooms: ask for both teams' sealed scenarios, to start the game. Refused `team-size` unless the
   * seats make a 1v1 or a 2v2 (every seat on a team), `not-ready` unless both teams have submitted and are ready.
   * The room then sends `sealed` to the host alone; a `start` is refused until this has been answered, and a reload of the
   * host's device may ask again while the game is live. Nobody else ever receives a submission.
   */
  | { readonly v: 1; readonly ch: "room"; readonly kind: "sealed-reveal" }
  /**
   * The host only: which setup step it is in, so the lobby can say so ("The host is picking a scenario"). Relayed as it
   * is, kept in memory, never stored, and never part of the lobby revision. `scenario` names the chosen scenario.
   */
  | {
      readonly v: 1;
      readonly ch: "room";
      readonly kind: "host-activity";
      readonly step: HostActivityStep;
      readonly scenario?: string;
    }
  /**
   * The table's host only: where its villain phase screen is, for the guests' screens to follow (`villainPacing`
   * `host`). Relayed to everyone else as it is, kept in memory (the newest), never stored, never part of the lobby
   * revision. `key` names the phase (its round), `at` is how many beats the host has shown.
   */
  | {
      readonly v: 1;
      readonly ch: "room";
      readonly kind: "villain-cursor";
      readonly table: string;
      readonly key: string;
      readonly at: number;
      readonly state: VillainCursorState;
    }
  /**
   * The host only: the scenario, modular sets and difficulty it picked, so the lobby can show what the table is up
   * against. `plan: null` clears it. Relayed and kept in its own storage row (a woken room still has it), never part of the lobby row or revision.
   */
  | { readonly v: 1; readonly ch: "room"; readonly kind: "table-plan"; readonly plan: TablePlan | null }
  /**
   * Host only, rooms with `settings.campaign`: the campaign run as JSON (`record`) at revision `rev`. The room keeps the
   * newest per room and run (a different `runId` or a higher `rev` replaces it, a lower or equal one is ignored), relays it as `campaign-copy` and sends
   * it to a joiner. Its own storage row; no lobby revision. At most `MAX_LOG_BYTES`, like `start`.
   */
  | {
      readonly v: 1;
      readonly ch: "room";
      readonly kind: "campaign-copy";
      readonly runId: string;
      readonly rev: number;
      readonly record: string;
    }
  /**
   * Host only, rooms with `settings.campaign` (docs/online-campaigns.md section 5.3): the between-scenarios state. The
   * room keeps the latest per room in its own storage row (written before it relays), relays it as `campaign-between` to
   * everyone, and sends it to a joiner after `welcome`. A different `runId` replaces it; for the same run a lower `rev`
   * than the kept one is ignored (an equal or higher one replaces: the state changes many times within one `rev`).
   * `prompts`, `proposals`, `locked` and `seats` (one per hero) are opaque JSON to the room (at most `MAX_CAMPAIGN_BETWEEN_ITEMS` each); the
   * whole state is at most `MAX_CAMPAIGN_BETWEEN_BYTES`. Dropped with the campaign.
   */
  | {
      readonly v: 1;
      readonly ch: "room";
      readonly kind: "campaign-between";
      readonly runId: string;
      readonly rev: number;
      /**
       * The host's own publish number (it must grow from one publish to the next, across drivers too: a timestamp start
       * does). The room echoes it in the relay once the state is stored, so the host knows that publish was kept; a
       * publish the room could not store is not echoed, and the host sends it again.
       */
      readonly seq?: number;
      readonly step: CampaignBetweenStep;
      readonly prompts: readonly unknown[];
      readonly proposals: readonly unknown[];
      readonly locked: readonly unknown[];
      readonly seats: readonly unknown[];
    }
  /**
   * Guest to the host, through the room: an answer to a pending choice `key` (`campaignChoiceKey`). `seat` is a room seat
   * id the sender holds; when absent and the sender holds exactly one seat, the room fills it in. The room refuses
   * (`campaign`) a seat the sender does not hold, and relays to the host with `seat` always set. `ref` is the sender's own
   * number, echoed in the host's `campaign-result`.
   */
  | {
      readonly v: 1;
      readonly ch: "room";
      readonly kind: "campaign-answer";
      readonly runId: string;
      readonly rev: number;
      readonly ref: number;
      readonly seat?: string;
      readonly key: string;
      readonly picked: unknown;
    }
  /** Guest to the host, through the room: a deck, reward, switch or freeze request for the sender's own seat. Stamped as `campaign-answer`. */
  | {
      readonly v: 1;
      readonly ch: "room";
      readonly kind: "campaign-edit";
      readonly runId: string;
      readonly rev: number;
      readonly ref: number;
      readonly seat?: string;
      readonly edit: CampaignEditKind;
      readonly payload?: unknown;
    }
  /** Guest to the host, through the room: the seat's advisory mark on a group proposal. Stamped as `campaign-answer`. */
  | {
      readonly v: 1;
      readonly ch: "room";
      readonly kind: "campaign-mark";
      readonly runId: string;
      readonly rev: number;
      readonly ref: number;
      readonly seat?: string;
      readonly proposalKey: string;
      readonly mark: CampaignMark;
    }
  /**
   * Host to the participant that asked: the room sends it to `to` only (the `from` the room stamped on the request),
   * dropped when that participant is gone, whoever holds the seat now. `ref` and `seat` echo the request; `refused`
   * absent means accepted.
   */
  | {
      readonly v: 1;
      readonly ch: "room";
      readonly kind: "campaign-result";
      readonly runId: string;
      readonly rev: number;
      readonly ref: number;
      readonly seat: string;
      readonly to: string;
      readonly refused?: CampaignResultRefusal;
      readonly reason?: string;
    }
  /**
   * Host or a seat holder, rooms with `settings.campaign` (docs/online-campaigns.md section 6.3): which copy of the run
   * this device holds. `stamp: null` means none. The room stamps `from`, keeps the latest per participant in memory only
   * (no storage row), relays it as `campaign-have` to everyone and sends the kept ones to a joiner after `welcome`. Refused
   * `campaign` for another `runId` than the lobby names, `not-allowed` from a watcher. A burst of 4, then one every 2 seconds.
   */
  | {
      readonly v: 1;
      readonly ch: "room";
      readonly kind: "campaign-have";
      readonly runId: string;
      readonly stamp: CampaignStamp | null;
      readonly seatHint?: string;
    }
  /** Ask for a seat (the host's own request is granted at once); needs the host's build and fewer seats than allowed. */
  | { readonly v: 1; readonly ch: "room"; readonly kind: "seat-request"; readonly seat: string }
  /** Give up a seat you hold, or withdraw a request. */
  | { readonly v: 1; readonly ch: "room"; readonly kind: "seat-release"; readonly seat: string }
  /**
   * A seat holder asks for a one-time code that moves every seat it holds to another device (`seat-code`, to it alone).
   * A new code replaces the last. `rid` comes back on a refusal.
   */
  | { readonly v: 1; readonly ch: "room"; readonly kind: "seat-code-request"; readonly rid?: number }
  /**
   * Take my seats over from my other device, by exactly one of: `code`, the one-time code it shows; or `seats`, the ones
   * `seat-elsewhere` listed (this socket's `hello.seatKey` is the proof). All of them move or none. Refused `bad-code` for a wrong,
   * used or expired code, `claimed` when the seats changed hands since, `build-mismatch`, `multi-seat`, `other-table`,
   * `other-team`, `handing-over` or `not-saved`, with the claim's `rid`.
   */
  | {
      readonly v: 1;
      readonly ch: "room";
      readonly kind: "seat-claim";
      readonly code?: string;
      readonly seats?: readonly SeatMoveRef[];
      /**
       * The secret that opens the seats from now on (`SEAT_CLAIM_TOKEN_PATTERN`), made by the claimant and kept before it
       * asks: should the socket drop once the move is stored but before the answer, its next hello still has the seats.
       */
      readonly token: string;
      readonly rid?: number;
    }
  /** Host only: give a seat to a connected participant. The participant gets a private `seat-token`. */
  | {
      readonly v: 1;
      readonly ch: "room";
      readonly kind: "seat-assign";
      readonly seat: string;
      readonly participant: string;
    }
  /**
   * Rooms with `remove`; the room's host only (the organizer in an Epic room), refused `not-allowed` from anyone else, for
   * yourself or for the host, `no-such-participant` for an id the room does not hold. Puts the participant out: their socket gets
   * `closed { reason: "removed" }` and is closed, they leave the roster, the seats they held open (their seat tokens, seat key
   * and claim codes stop opening them; in a running game the seat is vacant for the host to take over or give on, as when its
   * player leaves), and a table they hosted has no host. With `block`, the room also refuses a later `hello` from them (by their
   * device key, seat key, server pass, or their network address where the room knows it; an address-only match spares
   * someone already seated who comes back with their seat token or key) with `closed { reason: "removed" }` and
   * closes that socket; the room keeps the last `MAX_BLOCKED_PEOPLE` and tells the host the count (`blocked`). Rate limited with
   * the other lobby messages.
   */
  | {
      readonly v: 1;
      readonly ch: "room";
      readonly kind: "participant-remove";
      readonly participant: string;
      readonly block: boolean;
    }
  /** Rooms with `remove`, host only: let everyone the room kept out come back (the host is told `blocked { count: 0 }`). */
  | { readonly v: 1; readonly ch: "room"; readonly kind: "participants-unblock" }
  /** Host only: turn down a request, or take the seat from its holder. */
  | {
      readonly v: 1;
      readonly ch: "room";
      readonly kind: "seat-deny";
      readonly seat: string;
      readonly participant: string;
    }
  /**
   * The seat's holder sets the seat's deck (the full list); the host may send one for any seat as a preset, which stays
   * through a change of holder where a holder's own deck does not. At most `MAX_SEAT_DECK_BYTES`, rate limited
   * (`DECK_MESSAGE_BURST`, then one per `DECK_REFILL_SECONDS`). Everyone sees only a summary; the host can ask for the lists.
   */
  | { readonly v: 1; readonly ch: "room"; readonly kind: "seat-deck"; readonly seat: string; readonly deck: RoomDeck }
  /** Host only: asks for every seat's full deck list (answered to the host alone with `seat-decks`). */
  | { readonly v: 1; readonly ch: "room"; readonly kind: "seat-decks-request" }
  /** Host only: tells a seat's holder, and only them, why the host's engine refused their deck at Start. */
  | {
      readonly v: 1;
      readonly ch: "room";
      readonly kind: "deck-refused";
      readonly seat: string;
      readonly code: DeckRefusalCode;
      readonly reason: string;
    }
  /**
   * The host's game header for the table. A lobby room's host adds `lobbyRev`, the lobby revision (`LobbyState.rev`) it
   * built the game from: a room whose lobby has moved on refuses it with `lobby-changed` and stores nothing. Absent
   * (an older build, a plain watch room): accepted as before.
   */
  | {
      readonly v: 1;
      readonly ch: "game";
      readonly kind: "start";
      readonly table: string;
      readonly header: TableHeader;
      readonly lobbyRev?: number;
      /**
       * The host's admission id for this game, stored with the table's header. A `start` (or `log`) whose `gid` is the
       * table's current one is a retry of an admitted game: answered `started` without rechecking `lobbyRev`.
       */
      readonly gid?: string;
    }
  /** The commands `from` .. `from + commands.length - 1`. A batch that does not continue the table's log is refused. */
  | {
      readonly v: 1;
      readonly ch: "game";
      readonly kind: "commands";
      readonly table: string;
      readonly from: number;
      readonly commands: readonly TableCommand[];
      readonly checksums?: TableChecksums;
    }
  /** A single-player Undo or Back out cut the log to its first `to` commands (never at a table with seats). */
  | {
      readonly v: 1;
      readonly ch: "game";
      readonly kind: "rewind";
      readonly table: string;
      readonly to: number;
      /** This cut adjusted the game (an acknowledged Undo past a reveal, issue #909): relayed to everyone. */
      readonly adjusted?: true;
    }
  /**
   * The table's log from its start, answering `resend { from: 0 }`. It may carry only the first commands: the rest
   * follows as ordinary `commands` batches, each under the message cap.
   */
  | {
      readonly v: 1;
      readonly ch: "game";
      readonly kind: "log";
      readonly table: string;
      readonly header: TableHeader;
      readonly commands: readonly TableCommand[];
      readonly checksums?: TableChecksums;
      /** As on `start`: a host whose game the room has not yet confirmed (`started`) repeats its lobby revision. */
      readonly lobbyRev?: number;
      /** As on `start`. */
      readonly gid?: string;
    }
  | {
      readonly v: 1;
      readonly ch: "game";
      readonly kind: "end";
      readonly table: string;
      readonly outcome: unknown;
      /** The game was adjusted (Manual adjust, or an Undo past a reveal, issue #909): counts for nothing. Absent otherwise. */
      readonly adjusted?: true;
    }
  /**
   * A seat holder's command for its table's host to judge. `base` is the log length the command was built on. The room
   * forwards it as `proposal`; it is never stored. Lobby rooms only; see `RefusalReason` for the soft refusals.
   */
  | {
      readonly v: 1;
      readonly ch: "game";
      readonly kind: "propose";
      readonly table: string;
      readonly command: TableCommand;
      readonly base: number;
      /** The proposer's id for this proposal, echoed in every refusal of it (the room's own and the host's). */
      readonly pid?: number;
      /**
       * The state the command was built on, as the proposer's engine has it (`replayChecksum` after `base` commands):
       * the host dispatches only when its own state at `base` is that one, so a rewind and a new move that reach the
       * same count never pass for the old position. Opaque to the room, which relays it.
       */
      readonly stamp?: string;
    }
  /** Host only: turn a proposal down. The room sends it to participant `to` alone, as `proposal-refused` without `to`. */
  | {
      readonly v: 1;
      readonly ch: "game";
      readonly kind: "proposal-refused";
      readonly table: string;
      readonly to: string;
      readonly reason: ProposalRefusal;
      readonly base: number;
      readonly pid?: number;
    }
  /**
   * Host only: the proposal `pid` built on `base` was applied to the log. The room sends it to participant `to` alone,
   * as `proposal-accepted` without `to`, ahead of the log's own echo of the command (the host says it first). It is
   * how a proposer knows its own proposal landed, rather than an identical command from someone else.
   */
  | {
      readonly v: 1;
      readonly ch: "game";
      readonly kind: "proposal-accepted";
      readonly table: string;
      readonly to: string;
      readonly base: number;
      readonly pid?: number;
    }
  /**
   * A seat holder asks the host for an Undo or a Manual adjust (Host control rooms only; Strict refuses `strict`).
   * `what` names it, because `kind` is the message's own discriminator.
   */
  | {
      readonly v: 1;
      readonly ch: "game";
      readonly kind: "request";
      readonly table: string;
      readonly what: RequestKind;
      readonly note?: string;
      /** The asker's id for this ask, echoed in the host's `request-answer` and in the room's refusal of it. */
      readonly rid?: number;
      /**
       * An Undo the host's device does by itself (`LobbyUndo` `own`) is bound to the table the asker saw: the command
       * count (`base`), the count the Undo goes back to (`target`) and the log epoch. The room refuses one from another
       * epoch (`out-of-order`); the host does it only when its own table still matches.
       */
      readonly base?: number;
      readonly target?: number;
      readonly epoch?: number;
      /** A fingerprint of every move up to `base` (at most `MAX_UNDO_MOVES_CHARS`), opaque to the room. */
      readonly moves?: string;
    }
  /** Host only: answer a `request`. The room sends it to participant `to` alone. */
  | {
      readonly v: 1;
      readonly ch: "game";
      readonly kind: "request-answer";
      readonly table: string;
      readonly to: string;
      readonly accepted: boolean;
      readonly rid?: number;
    }
  /** Host only: act for an away seat (its holder is disconnected), until `give-back`. */
  | { readonly v: 1; readonly ch: "room"; readonly kind: "take-over"; readonly seat: string }
  /** Host only: hand a taken-over seat back to its holder. */
  | { readonly v: 1; readonly ch: "room"; readonly kind: "give-back"; readonly seat: string }
  /**
   * Succession (#884, needs the `succession` cap). Host only: the slot's successors, seat ids, at most `MAX_SUCCESSORS`,
   * distinct. A co-host is an order of one. Stored in the lobby row; rate limited as a lobby message.
   */
  | { readonly v: 1; readonly ch: "room"; readonly kind: "host-order"; readonly slot: string; readonly order: string[] }
  /** Succession. Host only: start a planned hand-over to this seat. */
  | {
      readonly v: 1;
      readonly ch: "room";
      readonly kind: "host-handoff";
      readonly slot: string;
      readonly to: string;
      /**
       * `@organizer` only: how many `pod:log-handoff` parts the coordinator's record will take. More than
       * `MAX_LOG_HANDOFF_PARTS` is refused `too-large` before any offer is made.
       */
      readonly parts?: number;
    }
  /**
   * Succession. A seat holder says "I will host": answers a `host-offer`, or is a self-started take-over of a vacant slot.
   * `gen` is the slot's generation the claim was made against; `stamp` where the claimant's log stands; `mods` what it has
   * installed of the lobby's mods (id and version).
   */
  | {
      readonly v: 1;
      readonly ch: "room";
      readonly kind: "host-claim";
      readonly slot: string;
      readonly gen: number;
      readonly stamp: HostLogStamp;
      /** Collect mode: the claimant's checksum at the room's checkpoint (`host-offer.room.checkpoint`), when its own is past it. */
      readonly proof?: HostLogProof;
      readonly mods: readonly LobbyMod[];
      /**
       * A campaign-bound room: the room's campaign copy (run and revision) the claimant's preflight approved. The room
       * refuses `campaign-changed` when the copy it holds differs at the commit (a claim without one counts as "no copy").
       */
      readonly campaign?: { readonly runId: string; readonly rev: number };
    }
  /** Succession. The offered seat will not host (no pack, wrong build, the user said no). `why` is a short code (`HOST_WHY_PATTERN`). */
  | {
      readonly v: 1;
      readonly ch: "room";
      readonly kind: "host-decline";
      readonly slot: string;
      readonly gen: number;
      readonly why?: string;
    }
  /**
   * Succession, Epic rooms. A table host that a hand-over promoted in place says its game is built and streaming, which
   * ends its reattach window (docs/host-migration.md 2.5). A table host with no window open is answered with nothing.
   */
  | { readonly v: 1; readonly ch: "room"; readonly kind: "host-ready"; readonly slot: string }
  /**
   * Pod channel, Epic rooms. A table host's outbound coordinator event; the room relays it to the organizer only.
   * `seq` is the table's own counter (events are idempotent by `(table, seq)` and re-sent after a reconnect). Opaque,
   * at most `MAX_POD_EVENT_BYTES`, rate limited, never stored.
   */
  | {
      readonly v: 1;
      readonly ch: "pod";
      readonly kind: "event";
      readonly table: string;
      readonly seq: number;
      readonly event: unknown;
    }
  /** Organizer only: the coordinator's answer for `table`; the room relays it to that table's host only. */
  | {
      readonly v: 1;
      readonly ch: "pod";
      readonly kind: "inbound";
      readonly table: string;
      readonly seq: number;
      readonly event: unknown;
    }
  /** Organizer only: the shared state for every device's pod strip; broadcast to everyone, the last one kept in memory. */
  | { readonly v: 1; readonly ch: "pod"; readonly kind: "state"; readonly state: unknown }
  /**
   * Organizer only, during a planned hand-off of `@organizer` (#884): part `part` of `parts` of the coordinator's saved
   * record, for the seat the open offer names. `gen` is the offer's generation. The room relays it to that seat's holder
   * only and keeps just a count of the parts it relayed.
   */
  | {
      readonly v: 1;
      readonly ch: "pod";
      readonly kind: "log-handoff";
      readonly gen: number;
      /** Names the snapshot the parts are cut from (a digest of its JSON): parts of two snapshots are never joined. */
      readonly snap: string;
      readonly part: number;
      readonly parts: number;
      readonly data: string;
    }
  /**
   * Show or hide a seat's hand to the table. Its holder may set it; the host may also for a seat it has taken over or one
   * nobody holds (a hero it runs).
   */
  | { readonly v: 1; readonly ch: "room"; readonly kind: "seat-show-hand"; readonly seat: string; readonly on: boolean }
  /**
   * Host only (an Epic table's host for its own seats), at Start: asks every other seat holder for their facts from
   * outside the game (`fact-request`), so Start reads them fresh, not as they were when the seat was taken.
   */
  | { readonly v: 1; readonly ch: "room"; readonly kind: "seat-facts-request"; readonly req: number }
  /**
   * The seat's holder answers a `fact-request`: whether they won their previous game (Deadpool's Git Gud,
   * docs/phase7-wave7.md §4.1 Q48: each seat's own profile history, read on the holder's device). Stored with the seat,
   * with the request it answers, until its holder changes; handed to the host with the seat's deck (`seat-decks`), never
   * shown in the lobby. Rate limited like a deck. It moves no lobby revision: Start gathers the facts before it judges.
   */
  | {
      readonly v: 1;
      readonly ch: "room";
      readonly kind: "seat-fact";
      readonly seat: string;
      readonly won: boolean;
      readonly req: number;
    }
  /** Lobby rooms with chat on: at most `MAX_CHAT_LENGTH` characters; 1 a second per participant, burst `CHAT_BURST`. */
  | { readonly v: 1; readonly ch: "chat"; readonly kind: "say"; readonly text: string; readonly cid?: string };

// ---------------------------------------------------------------------------------------------------------------
// Room to client

export type ServerMessage =
  /** Answers `hello`: who you are, what the room supports, who is here and its tables. */
  | {
      readonly v: 1;
      readonly ch: "room";
      readonly kind: "welcome";
      readonly you: Participant;
      readonly caps: readonly RoomCapability[];
      readonly participants: readonly Participant[];
      readonly tables: readonly TableInfo[];
    }
  /** Someone joined, left or changed; `watchers` is the count of watchers, the number the presence card shows. */
  | {
      readonly v: 1;
      readonly ch: "room";
      readonly kind: "roster";
      readonly participants: readonly Participant[];
      readonly watchers: number;
      /** Epic rooms only: watchers (not seat holders) following each table; a watcher following all counts in each. */
      readonly watching?: Readonly<Record<string, number>>;
    }
  | { readonly v: 1; readonly ch: "room"; readonly kind: "table"; readonly table: TableInfo }
  /**
   * Rooms with `remove`, to the room's host only (a count, never who): how many people the room keeps out. Sent after the host's
   * `welcome`, whenever the count changes, and on `participants-unblock`.
   */
  | {
      readonly v: 1;
      readonly ch: "room";
      readonly kind: "blocked";
      readonly count: number;
      /** Only on the answer to a keep-out that kept nobody: the person was removed, but nothing identifies them. */
      readonly unmatched?: true;
    }
  /** The room is closing, or this one participant was put out (`removed`: the socket closes right after). */
  | {
      readonly v: 1;
      readonly ch: "room";
      readonly kind: "closed";
      readonly reason: RoomClosedReason;
    }
  /** A message was refused; the socket stays open unless the room closes it (or the refusal is `name-required`). */
  | {
      readonly v: 1;
      readonly ch: "room";
      readonly kind: "refused";
      readonly reason: RefusalReason;
      readonly pid?: number;
      readonly rid?: number;
      /** A refused `campaign-answer`, `campaign-edit` or `campaign-mark`: the request's own `ref`, so its sender can tell which one. */
      readonly ref?: number;
      /** The admission id of the `start` / `log` a refusal is about, so its sender can tell it from another game's. */
      readonly gid?: string;
    }
  /** Lobby rooms: everyone, after each change (and the joiner, after `welcome`). */
  | ({ readonly v: 1; readonly ch: "room"; readonly kind: "lobby" } & LobbyState)
  /**
   * To the host that asked with `sealed-reveal`, and to nobody else: both teams' submissions, each the scenario its team
   * built for the other. The host's engine applies each to the opposing team's area.
   */
  | {
      readonly v: 1;
      readonly ch: "room";
      readonly kind: "sealed";
      readonly registration: unknown;
      readonly resistance: unknown;
      /** The lobby's `competitive.rev` at this reveal: the host drops the reveal if the lobby moves past it. */
      readonly rev?: number;
    }
  /**
   * The host's current setup step, to everyone when it changes and to a joiner. `idle` means none (the host is in the
   * lobby, or the game started). Memory only; it does not touch the lobby revision.
   */
  | {
      readonly v: 1;
      readonly ch: "room";
      readonly kind: "host-activity";
      readonly step: HostActivityStep;
      readonly scenario?: string;
    }
  /**
   * The host's villain phase cursor, to every guest when it changes and to a joiner. `state: "none"` clears it (the
   * table's game was started over or rewound). Memory only; it does not touch the lobby revision.
   */
  | {
      readonly v: 1;
      readonly ch: "room";
      readonly kind: "villain-cursor";
      readonly table: string;
      readonly key: string;
      readonly at: number;
      readonly state: VillainCursorState | "none";
    }
  /** The host's table plan to everyone when it changes and to a joiner; `null` means none. Its own storage row; no lobby revision. */
  | { readonly v: 1; readonly ch: "room"; readonly kind: "table-plan"; readonly plan: TablePlan | null }
  /**
   * Rooms with `ready-check` (#1490): the ready check, to everyone when it starts, an answer changes, a seat changes or it
   * ends, and to a joiner while one runs. `check: null` means none. Its own storage row; no lobby revision.
   */
  | { readonly v: 1; readonly ch: "room"; readonly kind: "ready-check"; readonly check: ReadyCheckState | null }
  /** The host's campaign run copy to everyone when it changes and to a joiner after `welcome`. Its own storage row. */
  | {
      readonly v: 1;
      readonly ch: "room";
      readonly kind: "campaign-copy";
      readonly runId: string;
      readonly rev: number;
      readonly record: string;
    }
  /** The host's between-scenarios state to everyone when it changes and to a joiner after `welcome`. Its own storage row. */
  | {
      readonly v: 1;
      readonly ch: "room";
      readonly kind: "campaign-between";
      readonly runId: string;
      readonly rev: number;
      /** The host's publish number, echoed once the state is stored (absent when the host sent none). */
      readonly seq?: number;
      readonly step: CampaignBetweenStep;
      readonly prompts: readonly unknown[];
      readonly proposals: readonly unknown[];
      readonly locked: readonly unknown[];
      readonly seats: readonly unknown[];
    }
  /**
   * To the host only: a seat holder's request, with `seat` stamped by the room from the seats the sender holds and `from`
   * the sender's participant id (the host echoes it as `to` in its `campaign-result`).
   */
  | {
      readonly v: 1;
      readonly ch: "room";
      readonly kind: "campaign-answer";
      readonly runId: string;
      readonly rev: number;
      readonly ref: number;
      readonly seat: string;
      readonly from: string;
      readonly key: string;
      readonly picked: unknown;
    }
  | {
      readonly v: 1;
      readonly ch: "room";
      readonly kind: "campaign-edit";
      readonly runId: string;
      readonly rev: number;
      readonly ref: number;
      readonly seat: string;
      readonly from: string;
      readonly edit: CampaignEditKind;
      readonly payload?: unknown;
    }
  | {
      readonly v: 1;
      readonly ch: "room";
      readonly kind: "campaign-mark";
      readonly runId: string;
      readonly rev: number;
      readonly ref: number;
      readonly seat: string;
      readonly from: string;
      readonly proposalKey: string;
      readonly mark: CampaignMark;
    }
  /** To the requester only (the participant the request came from, never a later holder of the seat): the host's answer to its request `ref`. */
  | {
      readonly v: 1;
      readonly ch: "room";
      readonly kind: "campaign-result";
      readonly runId: string;
      readonly rev: number;
      readonly ref: number;
      readonly seat: string;
      readonly to: string;
      readonly refused?: CampaignResultRefusal;
      readonly reason?: string;
    }
  /**
   * A participant's `campaign-have`, with `from` stamped by the room: to everyone when it changes and to a joiner after
   * `welcome`. Kept in the sender's socket attachment (no storage row), so it survives hibernation.
   * `gone: true` (with `stamp: null`) says the room dropped `from`'s have because they left or released their last seat:
   * forget it. Absent on every other have, so an older client reads it as "holds nothing", which is also true.
   */
  | {
      readonly v: 1;
      readonly ch: "room";
      readonly kind: "campaign-have";
      readonly runId: string;
      readonly from: string;
      readonly stamp: CampaignStamp | null;
      readonly seatHint?: string;
      readonly gone?: true;
    }
  /**
   * To the one participant given the seat, never broadcast: keep it and present it in `hello.seatTokens`. Sent again when a
   * hello opens the seat, before the lobby that shows it: the one of its tokens that did.
   */
  | { readonly v: 1; readonly ch: "room"; readonly kind: "seat-token"; readonly seat: string; readonly token: string }
  /** To the seat holder that asked (`seat-code-request`), and to nobody else. `ttlMs` counts from now, whatever its clock says. */
  | { readonly v: 1; readonly ch: "room"; readonly kind: "seat-code"; readonly code: string; readonly ttlMs: number }
  /**
   * To a device that holds no seat itself: the seats another device of the same player (the same `hello.seatKey`) holds.
   * Sent again whenever the list changes; empty when there are none any more.
   */
  | {
      readonly v: 1;
      readonly ch: "room";
      readonly kind: "seat-elsewhere";
      readonly seats: readonly SeatMoveRef[];
      /** The kind of device that holds them, when it is connected and said. */
      readonly device?: RoomDevice;
    }
  /** To the device whose seats moved away: it only watches now, and its tokens for them are spent. */
  | {
      readonly v: 1;
      readonly ch: "room";
      readonly kind: "seat-moved";
      readonly seats: readonly string[];
      readonly device?: RoomDevice;
    }
  /** To each holder of a seat the host's Start covers: answer with a `seat-fact` per seat you hold, carrying `req`. */
  | { readonly v: 1; readonly ch: "room"; readonly kind: "fact-request"; readonly req: number }
  /**
   * To the participant just made a table's host, privately, never broadcast (only its SHA-256 is stored): keep it and
   * present it in `hello.tableTokens` to host the table again after a reconnect. A host may stream its own table only.
   */
  | {
      readonly v: 1;
      readonly ch: "room";
      readonly kind: "table-host-token";
      readonly table: string;
      readonly token: string;
    }
  /**
   * Succession (#884). Privately to one candidate (or, `collect`, to every eligible one): catch up to `count` commands of
   * `gid` at `epoch`, then `host-claim`. Valid for `HOST_OFFER_MS` (`HOST_COLLECT_MS` in collect mode).
   */
  | {
      readonly v: 1;
      readonly ch: "room";
      readonly kind: "host-offer";
      readonly slot: string;
      readonly gen: number;
      readonly count: number;
      readonly epoch: number;
      readonly gid: string;
      readonly collect?: true;
      /**
       * Collect mode: the room's verified point, its command `count` and the `checkpoint` it holds a checksum for (the last
       * at or below `count`), so a claimant longer than the room can send a `proof` at that checkpoint.
       */
      readonly room?: { readonly count: number; readonly checkpoint: number };
    }
  /**
   * Succession. To everyone, derived from the lobby row (also sent after `welcome`): who hosts a slot and whether it is
   * changing hands. `tried` lists seats that refused or declined this vacancy and why. `offerUntil` is the open offer's
   * deadline (ms). `claimsIn` (a vacant slot only) is the ms left until
   * claims open, when the grace ends: a duration, not a time, so the receiver adds it to its own clock and the two clocks
   * need not agree; 0 when they are open. `successorsPending` says an eligible successor in the order is still to be
   * offered the slot, so an ordinary seat may not take over yet. The Competitive team of a hosting seat is not carried yet (depends on owner question 2).
   */
  | {
      readonly v: 1;
      readonly ch: "room";
      readonly kind: "host-state";
      readonly slot: string;
      readonly gen: number;
      readonly state: HostSlotState;
      readonly hostSeat?: string;
      readonly tried?: readonly { readonly seat: string; readonly why: string }[];
      readonly offerUntil?: number;
      readonly claimsIn?: number;
      readonly successorsPending?: boolean;
      /** The seat the slot is offered to now, or the next one to be offered (a seat id, public in the roster); absent in collect mode. */
      readonly nextSeat?: string;
      /** The slot's successor order as the host last set it (seat ids, absent seats included); sent only when non-empty. */
      readonly order?: readonly string[];
    }
  /**
   * Succession. Privately to the new host, after the lobby row is saved and never broadcast (only its SHA-256 is stored):
   * present it in `hello.token` (or, for an Epic table, `tableTokens`) to host the slot.
   */
  | {
      readonly v: 1;
      readonly ch: "room";
      readonly kind: "host-token";
      readonly slot: string;
      readonly gen: number;
      readonly token: string;
    }
  /** Succession. To everyone once committed. The old host reads it as "you are no longer host". */
  | {
      readonly v: 1;
      readonly ch: "room";
      readonly kind: "host-changed";
      readonly slot: string;
      readonly gen: number;
      readonly host: string;
      readonly hostSeat?: string;
    }
  /** To the host alone, answering `seat-decks-request`: the full deck of every seat that has one. */
  | {
      readonly v: 1;
      readonly ch: "room";
      readonly kind: "seat-decks";
      readonly decks: readonly {
        readonly seat: string;
        readonly holder?: string;
        readonly preset: boolean;
        readonly deck: RoomDeck;
        /** The holder's last `seat-fact`: they won their previous game. Absent: they did not say (Q48: did not win). */
        readonly wonPreviousGame?: boolean;
        /** The `seat-facts-request` that fact answered. */
        readonly factReq?: number;
      }[];
    }
  /** To the holder of `seat` alone: the host's engine refused the seat's deck at Start, and why. */
  | {
      readonly v: 1;
      readonly ch: "room";
      readonly kind: "deck-refused";
      readonly seat: string;
      readonly code: DeckRefusalCode;
      readonly reason: string;
    }
  /** To a participant whose pending request for `seat` the host turned down: stop asking (the request is gone). */
  | { readonly v: 1; readonly ch: "room"; readonly kind: "seat-denied"; readonly seat: string }
  /**
   * To a table's host: the room holds `from` commands of the table (its stored chunks after a wake, or the point a
   * refused batch did not line up with). Answer with ordinary `commands` batches from there, or, when `from` is 0,
   * with a `log` (the header and the first commands) and then `commands` batches.
   */
  | { readonly v: 1; readonly ch: "game"; readonly kind: "resend"; readonly table: string; readonly from: number }
  /** To the host alone: its `start` was taken and the table now holds that game's header (the lobby revision is spent). */
  | { readonly v: 1; readonly ch: "game"; readonly kind: "started"; readonly table: string; readonly gid?: string }
  /**
   * To a watcher on join, and to everyone but the host when the host starts or replaces the table: the header and the
   * first commands (about `LOG_PART_BYTES`), followed by `commands` batches for the rest, then `end` when the table
   * ended. `outcome` is not used by the room now (`end` carries it).
   */
  | {
      readonly v: 1;
      readonly ch: "game";
      readonly kind: "log";
      readonly table: string;
      readonly header: TableHeader;
      readonly commands: readonly TableCommand[];
      readonly checksums: TableChecksums;
      readonly outcome?: unknown;
      /**
       * The table's log epoch: it changes whenever the log under the table is cut back, replaced or started over. A
       * seat accepts a `proposal-accepted` only for the epoch of the log it holds. Absent from an older room.
       */
      readonly epoch?: number;
      /**
       * The game was adjusted (a host `rewind {adjusted}` or an adjusted `end`, issue #909): sticky for the game, so a
       * reader that missed the flagged frame still latches it. Absent otherwise.
       */
      readonly adjusted?: true;
      /**
       * The table's full command count when the log goes out in parts: this `log` holds the first of them and `commands`
       * batches carry the rest up to `total`. A reader that must see the whole log (a seat, a watcher) waits for all of
       * it before acting on it. Absent from an older room (the `log` is then taken as it stands) and when one part holds all.
       */
      readonly total?: number;
    }
  | {
      readonly v: 1;
      readonly ch: "game";
      readonly kind: "commands";
      readonly table: string;
      readonly from: number;
      readonly commands: readonly TableCommand[];
      readonly checksums?: TableChecksums;
    }
  /** `epoch`: the table's log epoch after the cut (see `log`); absent from an older room. */
  | {
      readonly v: 1;
      readonly ch: "game";
      readonly kind: "rewind";
      readonly table: string;
      readonly to: number;
      /** This cut adjusted the game (an acknowledged Undo past a reveal, issue #909): relayed to everyone. */
      readonly adjusted?: true;
      readonly epoch?: number;
      /**
       * A hand-over's epoch carrier that names a longer log than the room recovered (a collect-mode winner's): `to` is the
       * winner's count, `floor` what the room itself holds and vouches for. A follower holding at least `floor` takes the
       * new epoch and keeps its whole log (nothing is cut: a follower may hold more than the winner, and the winner's first
       * `log` replaces it); one holding fewer ignores it. Absent: the plain cut to `to`.
       */
      readonly floor?: number;
    }
  | {
      readonly v: 1;
      readonly ch: "game";
      readonly kind: "end";
      readonly table: string;
      readonly outcome: unknown;
      /** The game was adjusted (Manual adjust, or an Undo past a reveal, issue #909): counts for nothing. Absent otherwise. */
      readonly adjusted?: true;
    }
  /**
   * To a table's host: a seat holder's `propose`. `from` is the proposer's participant id; `seats` are the seat ids it
   * holds that may act (not `mismatch`, not taken over), which the host checks against the engine's legal actions.
   */
  | {
      readonly v: 1;
      readonly ch: "game";
      readonly kind: "proposal";
      readonly table: string;
      readonly from: string;
      readonly seats: readonly string[];
      readonly command: TableCommand;
      readonly base: number;
      readonly pid?: number;
      /** The proposer's `stamp`, relayed untouched (absent when it sent none). */
      readonly stamp?: string;
    }
  /** To the proposer alone: the host turned its proposal down. Keep following the log. */
  | {
      readonly v: 1;
      readonly ch: "game";
      readonly kind: "proposal-refused";
      readonly table: string;
      readonly reason: ProposalRefusal;
      readonly base: number;
      readonly pid?: number;
    }
  /** To the proposer alone: the host applied its proposal (the log's echo of it follows). */
  | {
      readonly v: 1;
      readonly ch: "game";
      readonly kind: "proposal-accepted";
      readonly table: string;
      readonly base: number;
      /** The log epoch the room was in when it relayed this (see `log`). */
      readonly epoch?: number;
      readonly pid?: number;
    }
  /** To a table's host: a seat holder's request (`note` cleaned and cut to `MAX_REQUEST_NOTE_CHARS`; empty when none). */
  | {
      readonly v: 1;
      readonly ch: "game";
      readonly kind: "request";
      readonly table: string;
      readonly from: string;
      readonly what: RequestKind;
      readonly note: string;
      readonly rid?: number;
      /** The table a bound Undo was asked on (see the client's `request`), and the log epoch the room admitted it in. */
      readonly base?: number;
      readonly target?: number;
      readonly moves?: string;
      readonly epoch?: number;
    }
  /** To the requester alone: the host's answer. An accepted undo or adjust arrives as the log's own rewind or command. */
  | {
      readonly v: 1;
      readonly ch: "game";
      readonly kind: "request-answer";
      readonly table: string;
      readonly accepted: boolean;
      readonly rid?: number;
    }
  /** To the organizer only: a table host's `pod:event`, relayed untouched. */
  | {
      readonly v: 1;
      readonly ch: "pod";
      readonly kind: "event";
      readonly table: string;
      readonly seq: number;
      readonly event: unknown;
    }
  /** To the table's host only: the organizer's `pod:inbound`, relayed untouched. */
  | {
      readonly v: 1;
      readonly ch: "pod";
      readonly kind: "inbound";
      readonly table: string;
      readonly seq: number;
      readonly event: unknown;
    }
  /** To everyone (and a joiner, the last one the room holds): the organizer's shared pod state. */
  | { readonly v: 1; readonly ch: "pod"; readonly kind: "state"; readonly state: unknown }
  /** To the seat a planned organizer hand-off is offered to: one part of the outgoing organizer's coordinator record. */
  | {
      readonly v: 1;
      readonly ch: "pod";
      readonly kind: "log-handoff";
      readonly gen: number;
      /** Names the snapshot the parts are cut from (a digest of its JSON): parts of two snapshots are never joined. */
      readonly snap: string;
      readonly part: number;
      readonly parts: number;
      readonly data: string;
    }
  | ({ readonly v: 1; readonly ch: "chat"; readonly kind: "said" } & ChatLine)
  /** To a joiner of a lobby room with chat on, after `welcome`: the last `CHAT_BACKLOG_LINES` lines, oldest first. */
  | { readonly v: 1; readonly ch: "chat"; readonly kind: "backlog"; readonly lines: readonly ChatLine[] }
  /**
   * To a joiner of a lobby room, after the backlog: what this server's owner welcomes everyone with (#1454). Sent at every
   * join, a reconnect included, so the client shows the same words once. A client older than this ignores it.
   */
  | {
      readonly v: 1;
      readonly ch: "chat";
      readonly kind: "server-welcome";
      readonly text: string;
      readonly at: number;
    };

/**
 * Why a message was refused. `build-mismatch`: the participant's `build` is not the host's (a seat needs both versions
 * equal). `name-required`: a lobby room's `hello` had no usable name (the socket is closed). `rate-limited`: chat over
 * its limit. `multi-seat`: a second seat while the host has `multiSeat` off. `not-seated`: a `propose` or `request` from
 * someone who holds no seat at that table that may act (a mismatched or taken-over seat does not count). `strict`: a
 * `request` in a Strict room. `not-away`: `take-over` of a seat whose holder is connected. Only `bad-message`, `too-large` and
 * `not-allowed` count toward the room closing a noisy socket. `other-table`: a seat at a second table (a participant plays
 * at one table). `bad-table-host`: a table host that is neither the organizer nor one of that table's seat holders, or a
 * participant already hosting another table. `team-size`: a Competitive reveal whose seats are not a 1v1 or a 2v2 (or a
 * `lobby-set` with more than 2 seats on a team). `other-team`: a seat on one team for a participant who holds a seat on the
 * other (a Competitive player is on one team, or hidden hands would be shared). `not-ready`: a reveal before both teams have submitted and are ready, or
 * a `team-ready` without a submission. `no-such-table`: an unknown table in `follow` or `lobby-set`.
 */
export type RefusalReason =
  | "bad-message"
  | "too-large"
  | "not-allowed"
  | "out-of-order"
  | "full"
  | "rate-limited"
  | "name-required"
  /** `hello` at a locked room without a good ticket from its door (#1454); the socket is closed after it. */
  | "room-password"
  /** A `room-set` taking away the password of a room on a server that asks for one in every room (#1454). */
  | "password-required"
  | "build-mismatch"
  /** A `lobby-set` turning `settings.listed` on, in a `list-pass` room, without a good account pass (#1598). */
  | "list-needs-account"
  | "multi-seat"
  | "not-seated"
  | "strict"
  | "not-away"
  | "handover-off"
  | "seat-taken"
  | "other-table"
  | "bad-table-host"
  | "no-such-table"
  | "no-such-seat"
  | "team-size"
  | "other-team"
  | "not-ready"
  | "no-such-participant"
  | "lobby-changed"
  /**
   * A `lobby-set` whose campaign does not fit the room (an Epic or Competitive room, or seats not equal to its heroes), or
   * a between-scenarios request for a seat the sender does not hold.
   */
  | "campaign"
  /** A `lobby-set` turning on a mod this server's owner does not allow (#1454, `LobbyState.modsAllowed`). */
  | "server-mods"
  /** A lobby change could not be saved: nothing changed, and trying again is safe. */
  | "not-saved"
  /** A `seat-claim` code that is wrong, used, replaced or expired. */
  | "bad-code"
  /**
   * Host succession (#884). `host-present`: a `host-claim` for a slot whose host is connected and not handing over.
   * `claimed`: another claim committed first (the claim's `gen` is stale). `not-eligible`: the claimant is not connected,
   * holds no seat at that table, is watch-only or has left (or, in a Competitive room, fails the team rule).
   * `stale-log`: the claim's `LogStamp` does not match the room's table. `mods-mismatch`: the claimant lacks a lobby mod.
   * `handing-over`: a soft refusal of a proposal while a planned hand-over is in flight (seats retry; not counted toward
   * closing a noisy socket). `build-mismatch`, `not-seated`, `not-saved` and `lobby-changed` are reused.
   */
  | "host-present"
  | "claimed"
  | "not-eligible"
  | "stale-log"
  | "mods-mismatch"
  | "handing-over"
  /**
   * Host succession (#884). A `host-claim`'s approved campaign copy is not the one the room holds now (the old host stored a
   * newer one): nothing changed, the claimant judges the new copy and claims again.
   */
  | "campaign-changed";

const CHANNELS = new Set(["room", "game", "chat", "pod"]);

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const isSeatId = (v: unknown): v is string => typeof v === "string" && SEAT_ID_PATTERN.test(v);
/** One to `MAX_HELLO_SEAT_TOKENS` different seats, each with the generation the claimant saw. */
const isSeatMoveRefs = (v: unknown): boolean =>
  Array.isArray(v) &&
  v.length > 0 &&
  v.length <= MAX_HELLO_SEAT_TOKENS &&
  v.every((r) => isRecord(r) && isSeatId(r.seat) && Number.isInteger(r.gen) && (r.gen as number) >= 0) &&
  new Set(v.map((r: SeatMoveRef) => r.seat)).size === v.length;
const shortString = (v: unknown, max: number): v is string => typeof v === "string" && v.length <= max;

/** At most `MAX_CAMPAIGN_BETWEEN_ITEMS` entries (the entries themselves are the host's, opaque to the room). */
const isBoundedList = (v: unknown): v is unknown[] => Array.isArray(v) && v.length <= MAX_CAMPAIGN_BETWEEN_ITEMS;
/** The value's JSON is at most `max` characters (a parsed value always serializes). */
const jsonWithin = (v: unknown, max: number): boolean => JSON.stringify(v).length <= max;
/** The fields every guest request shares: the run, the revision it was made against, its own `ref` and an optional seat. */
const isCampaignRequest = (m: Record<string, unknown>): boolean =>
  shortString(m.runId, MAX_CAMPAIGN_CHARS) &&
  m.runId.length > 0 &&
  typeof m.rev === "number" &&
  Number.isInteger(m.rev) &&
  m.rev >= 0 &&
  typeof m.ref === "number" &&
  Number.isInteger(m.ref) &&
  m.ref >= 0 &&
  (m.seat === undefined || isSeatId(m.seat));

/**
 * A `CampaignStamp`: short strings, integer revisions, at most `MAX_CAMPAIGN_ANCESTRY` ancestry entries and
 * `MAX_CAMPAIGN_RECENT` recent writes, plus `MAX_CAMPAIGN_ANCESTOR_RECENT` on the first ancestry entry. With the longest of
 * each (36-character ids, 4-digit revisions) a whole have is about 3.7 KB, inside `MAX_CAMPAIGN_HAVE_BYTES`.
 */
export function isCampaignStamp(v: unknown): v is CampaignStamp {
  const count = (n: unknown): boolean => typeof n === "number" && Number.isInteger(n) && n >= 0;
  return (
    isRecord(v) &&
    shortString(v.branch, MAX_CAMPAIGN_CHARS) &&
    v.branch.length > 0 &&
    count(v.rev) &&
    shortString(v.writeId, MAX_CAMPAIGN_CHARS) &&
    v.writeId.length > 0 &&
    Array.isArray(v.ancestry) &&
    v.ancestry.length <= MAX_CAMPAIGN_ANCESTRY &&
    v.ancestry.every(
      (a, i) =>
        isRecord(a) &&
        shortString(a.branch, MAX_CAMPAIGN_CHARS) &&
        a.branch.length > 0 &&
        count(a.atRev) &&
        (a.id === undefined || (shortString(a.id, MAX_CAMPAIGN_WRITE_ID_CHARS) && a.id.length > 0)) &&
        (a.recent === undefined ||
          (i === 0 &&
            Array.isArray(a.recent) &&
            a.recent.length <= MAX_CAMPAIGN_ANCESTOR_RECENT &&
            a.recent.every(
              (w) =>
                isRecord(w) &&
                count(w.rev) &&
                shortString(w.id, MAX_CAMPAIGN_WRITE_ID_CHARS) &&
                (w.id as string).length > 0,
            ))),
    ) &&
    (v.recent === undefined ||
      (Array.isArray(v.recent) &&
        v.recent.length <= MAX_CAMPAIGN_RECENT &&
        v.recent.every(
          (w) =>
            isRecord(w) &&
            count(w.rev) &&
            shortString(w.id, MAX_CAMPAIGN_WRITE_ID_CHARS) &&
            (w.id as string).length > 0,
        ))) &&
    (v.legacy === undefined || v.legacy === true)
  );
}

export function isTablePlan(v: unknown): v is TablePlan {
  return (
    isRecord(v) &&
    shortString(v.scenarioId, MAX_PLAN_ID_CHARS) &&
    v.scenarioId.length > 0 &&
    Array.isArray(v.modularSetIds) &&
    v.modularSetIds.length <= MAX_PLAN_MODULAR_SETS &&
    v.modularSetIds.every((id) => shortString(id, MAX_PLAN_ID_CHARS) && id.length > 0) &&
    TABLE_PLAN_DIFFICULTIES.some((d) => d === v.difficulty) &&
    (v.heroicLevel === undefined ||
      (typeof v.heroicLevel === "number" &&
        Number.isInteger(v.heroicLevel) &&
        v.heroicLevel >= 0 &&
        v.heroicLevel <= MAX_PLAN_HEROIC_LEVEL)) &&
    (v.skirmish === undefined || typeof v.skirmish === "boolean")
  );
}

function isBuild(v: unknown): v is RoomBuild {
  return (
    isRecord(v) &&
    shortString(v.appVersion, 64) &&
    shortString(v.contentVersion, 64) &&
    (v.rules === undefined || shortString(v.rules, 64))
  );
}

const isTableId = (v: unknown): v is string => typeof v === "string" && TABLE_ID_PATTERN.test(v);

function isFollow(v: unknown): boolean {
  return v === "all" || (Array.isArray(v) && v.length <= MAX_LOBBY_TABLES && v.every(isTableId));
}

function isTableSpecs(v: unknown): boolean {
  return (
    Array.isArray(v) &&
    v.length <= MAX_LOBBY_TABLES &&
    v.every(
      (t) =>
        isRecord(t) &&
        isTableId(t.id) &&
        shortString(t.name, MAX_TABLE_NAME_CHARS * 4) &&
        isSeatId(t.pod) &&
        (JSON.stringify(t.difficulty ?? null)?.length ?? 0) <= MAX_TABLE_DIFFICULTY_CHARS &&
        (t.host === undefined || t.host === null || (typeof t.host === "string" && t.host.length <= 32)),
    )
  );
}

function isPods(v: unknown): boolean {
  return (
    Array.isArray(v) &&
    v.length <= MAX_LOBBY_PODS &&
    v.every((p) => isRecord(p) && isSeatId(p.id) && shortString(p.name, MAX_TABLE_NAME_CHARS * 4))
  );
}

function isSeatSpecs(v: unknown): boolean {
  return (
    Array.isArray(v) &&
    v.length <= MAX_LOBBY_SEATS * MAX_LOBBY_TABLES &&
    v.every(
      (s) =>
        isRecord(s) &&
        isSeatId(s.id) &&
        (s.label === undefined || shortString(s.label, 80)) &&
        (s.team === undefined || isTeam(s.team)) &&
        (s.table === undefined || isTableId(s.table)) &&
        (s.player === undefined ||
          (typeof s.player === "string" && s.player.length > 0 && s.player.length <= MAX_SEAT_PLAYER_CHARS) ||
          (typeof s.player === "number" && Number.isInteger(s.player) && s.player >= 0 && s.player < 1000)),
    )
  );
}

function isMods(v: unknown): boolean {
  return (
    Array.isArray(v) &&
    v.length <= MAX_LOBBY_MODS &&
    v.every((m) => isRecord(m) && shortString(m.id, 64) && shortString(m.version, 32))
  );
}

/** The shape and limits of a `RoomDeck`; the room cleans the text and checks the byte size after. */
function isDeck(v: unknown): v is RoomDeck {
  return (
    isRecord(v) &&
    shortString(v.name, 160) &&
    shortString(v.hero, 64) &&
    v.hero.length > 0 &&
    shortString(v.heroName, 160) &&
    Array.isArray(v.aspects) &&
    v.aspects.length <= 4 &&
    v.aspects.every((a) => shortString(a, 24)) &&
    Array.isArray(v.cards) &&
    v.cards.length <= MAX_DECK_LINES &&
    v.cards.every(
      (c) =>
        isRecord(c) &&
        shortString(c.cardId, 64) &&
        c.cardId.length > 0 &&
        typeof c.quantity === "number" &&
        Number.isInteger(c.quantity) &&
        c.quantity >= 1 &&
        c.quantity <= 99,
    ) &&
    isMods(v.mods) &&
    (v.deckId === undefined || (shortString(v.deckId, 64) && v.deckId.length > 0)) &&
    (v.identityPrinting === undefined || (shortString(v.identityPrinting, 64) && v.identityPrinting.length > 0)) &&
    (v.deckLifts === undefined || isDeckLifts(v.deckLifts))
  );
}

/** A `LobbyCampaign`: strings of at most `MAX_CAMPAIGN_CHARS`, 1 to `MAX_CAMPAIGN_HEROES` heroes. */
export function isLobbyCampaign(v: unknown): v is LobbyCampaign {
  return (
    isRecord(v) &&
    shortString(v.runId, MAX_CAMPAIGN_CHARS) &&
    v.runId.length > 0 &&
    shortString(v.campaignId, MAX_CAMPAIGN_CHARS) &&
    v.campaignId.length > 0 &&
    shortString(v.name, MAX_CAMPAIGN_CHARS) &&
    v.name.length > 0 &&
    (v.issue === undefined || (shortString(v.issue, MAX_CAMPAIGN_CHARS) && v.issue.length > 0)) &&
    (v.finished === undefined || v.finished === true) &&
    (v.toRecord === undefined || v.toRecord === "win" || v.toRecord === "loss") &&
    Array.isArray(v.heroes) &&
    v.heroes.length >= 1 &&
    v.heroes.length <= MAX_CAMPAIGN_HEROES &&
    v.heroes.every((h) => shortString(h, MAX_CAMPAIGN_CHARS) && h.length > 0)
  );
}

function isSettingsPatch(v: unknown): boolean {
  if (!isRecord(v)) return false;
  if (v.playMode !== undefined && v.playMode !== "strict" && v.playMode !== "host") return false;
  if (v.undo !== undefined && !LOBBY_UNDO.has(v.undo)) return false;
  if (v.cheats !== undefined && typeof v.cheats !== "boolean") return false;
  if (v.multiSeat !== undefined && typeof v.multiSeat !== "boolean") return false;
  if (v.handover !== undefined && typeof v.handover !== "boolean") return false;
  if (v.mode !== undefined && v.mode !== "standard" && v.mode !== "epic" && v.mode !== "competitive") return false;
  if (v.tieBreaks !== undefined && typeof v.tieBreaks !== "boolean") return false;
  if (v.campaign !== undefined && v.campaign !== null && !isLobbyCampaign(v.campaign)) return false;
  if (v.hostSeesHands !== undefined && typeof v.hostSeesHands !== "boolean") return false;
  if (v.openHands !== undefined && typeof v.openHands !== "boolean") return false;
  if (v.perilHidesHands !== undefined && typeof v.perilHidesHands !== "boolean") return false;
  if (v.villainPacing !== undefined && !VILLAIN_PACINGS.some((x) => x === v.villainPacing)) return false;
  if (v.askToSit !== undefined && typeof v.askToSit !== "boolean") return false;
  if (v.chat !== undefined && typeof v.chat !== "boolean") return false;
  if (v.listed !== undefined && typeof v.listed !== "boolean") return false;
  if (v.tableRules !== undefined) {
    if (!isRecord(v.tableRules) || (JSON.stringify(v.tableRules)?.length ?? 0) > MAX_TABLE_RULES_CHARS) return false;
  }
  if (v.mods !== undefined) {
    if (!Array.isArray(v.mods) || v.mods.length > MAX_LOBBY_MODS) return false;
    if (!v.mods.every((m) => isRecord(m) && shortString(m.id, 64) && shortString(m.version, 32))) return false;
  }
  return true;
}

/**
 * Parses a client message, or null when it is not one this room can read (bad JSON, another protocol version, an
 * unknown channel or kind, or a field of the wrong shape). Sizes, roles and log order are the room's to check.
 */
export function parseClientMessage(text: string): ClientMessage | null {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return null;
  }
  if (typeof value !== "object" || value === null || Array.isArray(value)) return null;
  const m = value as Record<string, unknown>;
  if (m.v !== ROOM_PROTOCOL_VERSION || typeof m.ch !== "string" || !CHANNELS.has(m.ch)) return null;
  const isGid = (g: unknown): boolean => g === undefined || (typeof g === "string" && g.length > 0 && g.length <= 64);
  const isCount = (n: unknown): n is number => typeof n === "number" && Number.isInteger(n) && n >= 0;
  const isTable = (t: unknown): t is string => typeof t === "string" && TABLE_ID_PATTERN.test(t);
  const checksumsOk =
    m.checksums === undefined ||
    (typeof m.checksums === "object" && m.checksums !== null && !Array.isArray(m.checksums));
  const ok = (cond: boolean): ClientMessage | null => (cond ? (m as unknown as ClientMessage) : null);
  switch (`${m.ch}:${String(m.kind)}`) {
    case "room:hello":
      return ok(
        Array.isArray(m.caps) &&
          (m.token === undefined || typeof m.token === "string") &&
          (m.name === undefined || (typeof m.name === "string" && m.name.trim().length <= MAX_HELLO_NAME_CHARS)) &&
          (m.build === undefined || isBuild(m.build)) &&
          (m.seatTokens === undefined ||
            (Array.isArray(m.seatTokens) &&
              m.seatTokens.length <= MAX_HELLO_SEAT_TOKENS &&
              m.seatTokens.every((t) => typeof t === "string" && t.length <= 64))) &&
          (m.tableTokens === undefined ||
            (Array.isArray(m.tableTokens) &&
              m.tableTokens.length <= MAX_HELLO_TABLE_TOKENS &&
              m.tableTokens.every((t) => typeof t === "string" && t.length <= 64))) &&
          (m.seatKey === undefined || (typeof m.seatKey === "string" && SEAT_KEY_PATTERN.test(m.seatKey))) &&
          (m.deviceKey === undefined || (typeof m.deviceKey === "string" && DEVICE_KEY_PATTERN.test(m.deviceKey))) &&
          (m.seatCode === undefined || (typeof m.seatCode === "string" && m.seatCode.length <= 32)) &&
          (m.roomTicket === undefined || isRoomTicket(m.roomTicket)) &&
          (m.follow === undefined || isFollow(m.follow)),
      );
    case "room:latency":
      return ok(isCount(m.ms) && m.ms <= MAX_PING_MS);
    case "room:follow":
      return ok(isFollow(m.tables));
    case "room:lobby-set":
      return ok(
        (m.settings === undefined || isSettingsPatch(m.settings)) &&
          (m.seats === undefined || isSeatSpecs(m.seats)) &&
          (m.tables === undefined || isTableSpecs(m.tables)) &&
          (m.pods === undefined || isPods(m.pods)) &&
          (m.ifRev === undefined || isCount(m.ifRev)) &&
          (m.listPass === undefined ||
            (typeof m.listPass === "string" && m.listPass.length <= MAX_SERVER_PASS_LENGTH)) &&
          (m.settings !== undefined || m.seats !== undefined || m.tables !== undefined || m.pods !== undefined),
      );
    case "room:seat-request":
    case "room:seat-release":
    case "room:take-over":
    case "room:give-back":
      return ok(isSeatId(m.seat));
    case "room:seat-code-request":
      return ok(m.rid === undefined || isCount(m.rid));
    case "room:seat-claim":
      return ok(
        (m.rid === undefined || isCount(m.rid)) &&
          typeof m.token === "string" &&
          SEAT_CLAIM_TOKEN_PATTERN.test(m.token) &&
          (m.code === undefined) !== (m.seats === undefined) &&
          (m.code === undefined || (typeof m.code === "string" && m.code.length <= 32)) &&
          (m.seats === undefined || isSeatMoveRefs(m.seats)),
      );
    case "room:host-order":
      return ok(isHostSlot(m.slot) && isHostOrder(m.order));
    case "room:host-handoff":
      return ok(isHostSlot(m.slot) && isSeatId(m.to) && (m.parts === undefined || isCount(m.parts)));
    case "room:host-claim":
      return ok(
        isHostSlot(m.slot) &&
          isCount(m.gen) &&
          isHostLogStamp(m.stamp) &&
          (m.proof === undefined || isHostLogProof(m.proof)) &&
          isMods(m.mods) &&
          (m.campaign === undefined ||
            (isRecord(m.campaign) && shortString(m.campaign.runId, 128) && isCount(m.campaign.rev))),
      );
    case "room:host-ready":
      return ok(isHostSlot(m.slot));
    case "room:host-decline":
      return ok(
        isHostSlot(m.slot) &&
          isCount(m.gen) &&
          (m.why === undefined || (typeof m.why === "string" && HOST_WHY_PATTERN.test(m.why))),
      );
    case "room:team-set":
      return ok(isSeatId(m.seat) && isTeam(m.team));
    case "room:team-ready":
      return ok(isTeam(m.team) && typeof m.ready === "boolean");
    case "room:ready-check-start":
      return ok(true);
    case "room:ready-check-answer":
      return ok(isCount(m.id) && READY_CHECK_ANSWERS.some((x) => x === m.answer));
    case "room:ready-check-cancel":
      return ok(isCount(m.id));
    case "room:scenario-submit":
      return ok(isTeam(m.team) && "scenario" in m && sealedBytes(m.scenario) <= MAX_SEALED_SCENARIO_BYTES);
    case "room:sealed-reveal":
      return ok(true);
    case "room:seat-show-hand":
      return ok(isSeatId(m.seat) && typeof m.on === "boolean");
    case "room:seat-fact":
      return ok(isSeatId(m.seat) && typeof m.won === "boolean" && isCount(m.req));
    case "room:seat-facts-request":
      return ok(isCount(m.req));
    case "room:seat-assign":
    case "room:seat-deny":
      return ok(isSeatId(m.seat) && typeof m.participant === "string" && m.participant.length <= 32);
    case "room:seat-deck":
      return ok(isSeatId(m.seat) && isDeck(m.deck));
    case "room:host-activity":
      return ok(
        HOST_ACTIVITY_STEPS.some((x) => x === m.step) &&
          (m.scenario === undefined ||
            (typeof m.scenario === "string" && m.scenario.length <= MAX_ACTIVITY_SCENARIO_CHARS * 4)),
      );
    case "room:villain-cursor":
      return ok(
        isTable(m.table) &&
          typeof m.key === "string" &&
          m.key.length > 0 &&
          m.key.length <= MAX_VILLAIN_KEY_CHARS &&
          isCount(m.at) &&
          m.at <= MAX_VILLAIN_CURSOR_AT &&
          VILLAIN_CURSOR_STATES.some((x) => x === m.state),
      );
    case "room:table-plan":
      return ok(m.plan === null || isTablePlan(m.plan));
    case "room:campaign-copy":
      return ok(
        shortString(m.runId, MAX_CAMPAIGN_CHARS) &&
          m.runId.length > 0 &&
          isCount(m.rev) &&
          typeof m.record === "string" &&
          m.record.length > 0,
      );
    case "room:campaign-between":
      return ok(
        shortString(m.runId, MAX_CAMPAIGN_CHARS) &&
          m.runId.length > 0 &&
          isCount(m.rev) &&
          (m.seq === undefined || isCount(m.seq)) &&
          CAMPAIGN_BETWEEN_STEPS.some((x) => x === m.step) &&
          isBoundedList(m.prompts) &&
          isBoundedList(m.proposals) &&
          isBoundedList(m.locked) &&
          Array.isArray(m.seats) &&
          m.seats.length <= MAX_CAMPAIGN_HEROES &&
          jsonWithin([m.prompts, m.proposals, m.locked, m.seats], MAX_CAMPAIGN_BETWEEN_BYTES),
      );
    case "room:campaign-answer":
      return ok(
        isCampaignRequest(m) &&
          shortString(m.key, MAX_CAMPAIGN_KEY_CHARS) &&
          m.key.length > 0 &&
          m.picked !== undefined &&
          jsonWithin(m.picked, MAX_CAMPAIGN_REQUEST_BYTES),
      );
    case "room:campaign-edit":
      return ok(
        isCampaignRequest(m) &&
          CAMPAIGN_EDIT_KINDS.some((x) => x === m.edit) &&
          // A freeze has nothing to carry; every other edit names what it changes.
          (m.payload === undefined ? m.edit === "freeze" : jsonWithin(m.payload, MAX_CAMPAIGN_REQUEST_BYTES)),
      );
    case "room:campaign-mark":
      return ok(
        isCampaignRequest(m) &&
          shortString(m.proposalKey, MAX_CAMPAIGN_KEY_CHARS) &&
          m.proposalKey.length > 0 &&
          CAMPAIGN_MARKS.some((x) => x === m.mark),
      );
    case "room:campaign-have":
      return ok(
        shortString(m.runId, MAX_CAMPAIGN_CHARS) &&
          m.runId.length > 0 &&
          (m.stamp === null || isCampaignStamp(m.stamp)) &&
          (m.seatHint === undefined || (typeof m.seatHint === "string" && CAMPAIGN_SEAT_HINT.test(m.seatHint))) &&
          jsonWithin(m, MAX_CAMPAIGN_HAVE_BYTES),
      );
    case "room:campaign-result":
      return ok(
        shortString(m.runId, MAX_CAMPAIGN_CHARS) &&
          m.runId.length > 0 &&
          isCount(m.rev) &&
          isCount(m.ref) &&
          isSeatId(m.seat) &&
          shortString(m.to, MAX_CAMPAIGN_CHARS) &&
          m.to.length > 0 &&
          (m.refused === undefined || CAMPAIGN_RESULT_REFUSALS.some((x) => x === m.refused)) &&
          (m.reason === undefined || shortString(m.reason, MAX_CAMPAIGN_KEY_CHARS)),
      );
    case "room:seat-decks-request":
    case "room:room-close":
    case "room:participants-unblock":
      return ok(true);
    case "room:participant-remove":
      return ok(
        typeof m.participant === "string" &&
          m.participant.length > 0 &&
          m.participant.length <= 32 &&
          typeof m.block === "boolean",
      );
    case "room:room-set":
      return ok(
        (m.name !== undefined || m.password !== undefined) &&
          (m.name === undefined || m.name === null || shortString(m.name, MAX_ROOM_NAME_LENGTH * 4)) &&
          (m.password === undefined || m.password === null || roomPasswordInRange(m.password)),
      );
    case "room:deck-refused":
      return ok(
        isSeatId(m.seat) &&
          DECK_REFUSAL_CODES.some((c) => c === m.code) &&
          typeof m.reason === "string" &&
          m.reason.length <= MAX_DECK_REFUSAL_CHARS * 4,
      );
    case "game:start":
      return ok(isTable(m.table) && "header" in m && (m.lobbyRev === undefined || isCount(m.lobbyRev)) && isGid(m.gid));
    case "game:commands":
      return ok(isTable(m.table) && isCount(m.from) && Array.isArray(m.commands) && checksumsOk);
    case "game:rewind":
      return ok(isTable(m.table) && isCount(m.to));
    case "game:log":
      return ok(
        isTable(m.table) &&
          "header" in m &&
          Array.isArray(m.commands) &&
          checksumsOk &&
          (m.lobbyRev === undefined || isCount(m.lobbyRev)) &&
          isGid(m.gid),
      );
    case "game:end":
      return ok(isTable(m.table));
    case "game:propose":
      return ok(
        isTable(m.table) &&
          "command" in m &&
          isCount(m.base) &&
          (m.pid === undefined || isCount(m.pid)) &&
          (m.stamp === undefined || (typeof m.stamp === "string" && m.stamp.length <= MAX_SEAT_PLAYER_CHARS)),
      );
    case "game:proposal-refused":
      return ok(
        isTable(m.table) &&
          typeof m.to === "string" &&
          m.to.length <= 32 &&
          typeof m.reason === "string" &&
          PROPOSAL_REFUSALS.includes(m.reason) &&
          isCount(m.base) &&
          (m.pid === undefined || isCount(m.pid)),
      );
    case "game:proposal-accepted":
      return ok(
        isTable(m.table) &&
          typeof m.to === "string" &&
          m.to.length <= 32 &&
          isCount(m.base) &&
          (m.pid === undefined || isCount(m.pid)),
      );
    case "game:request":
      return ok(
        isTable(m.table) &&
          (m.what === "undo" || m.what === "adjust") &&
          (m.rid === undefined || isCount(m.rid)) &&
          (m.base === undefined || isCount(m.base)) &&
          (m.target === undefined || isCount(m.target)) &&
          (m.epoch === undefined || isCount(m.epoch)) &&
          (m.moves === undefined || (typeof m.moves === "string" && m.moves.length <= MAX_UNDO_MOVES_CHARS)) &&
          (m.note === undefined || (typeof m.note === "string" && m.note.length <= MAX_REQUEST_NOTE_CHARS * 4)),
      );
    case "game:request-answer":
      return ok(
        isTable(m.table) &&
          typeof m.to === "string" &&
          m.to.length <= 32 &&
          typeof m.accepted === "boolean" &&
          (m.rid === undefined || isCount(m.rid)),
      );
    case "pod:event":
    case "pod:inbound":
      return ok(isTable(m.table) && isCount(m.seq) && "event" in m);
    case "pod:state":
      return ok("state" in m);
    case "pod:log-handoff":
      return ok(
        isCount(m.gen) &&
          typeof m.snap === "string" &&
          m.snap.length >= 1 &&
          m.snap.length <= MAX_LOG_HANDOFF_SNAP_CHARS &&
          isCount(m.part) &&
          isCount(m.parts) &&
          (m.parts as number) >= 1 &&
          (m.parts as number) <= MAX_LOG_HANDOFF_PARTS &&
          (m.part as number) < (m.parts as number) &&
          typeof m.data === "string" &&
          m.data.length <= MAX_LOG_HANDOFF_CHARS,
      );
    case "chat:say":
      return ok(
        typeof m.text === "string" && m.text.length <= MAX_CHAT_LENGTH * 4 && (m.cid === undefined || isChatCid(m.cid)),
      );
    default:
      return null;
  }
}
