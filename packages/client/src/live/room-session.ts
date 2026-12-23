/**
 * One room connection for this device (issue #880, docs/live-game-rooms.md section 8): the socket, the lobby model, the
 * seat tokens and, by role, either the host's game stream or the guest's feed to its watcher. The live-room worker's
 * controller owns at most one. Plain logic with the socket, timers, storage and `fetch` injected, so it is tested with
 * fakes.
 *
 * - **Host**: makes a lobby room (`POST /room { lobby: true }`), connects with the host token, name and build. Its
 *   game's publisher attaches to the same socket (`attachGame`), so the room's lobby and its log share one host
 *   connection; nothing here knows what a game is.
 * - **Guest**: resolves a code (`GET /room/code/:code`) or takes a room id, connects with name, build and the stored
 *   seat tokens, and keeps a `GameMirror` of the room's game; `follow(port)` hands that game to the watcher.
 * - **Seat tokens** are bearer secrets: kept here and in the store, never put into `RoomState` or logged.
 */
import { type LobbyRules, rulesOnTopOf, sameRules } from "./lobby-rules-patch.js";
import {
  FIRST_TABLE,
  ORGANIZER_SLOT,
  LOG_HANDOFF_BURST,
  LOG_HANDOFF_PER_SECOND,
  ROOM_PROTOCOL_VERSION,
  type CampaignStamp,
  type ClientMessage,
  type LobbyPod,
  type LobbyTableSpec,
  type DeckRefusalCode,
  type HostActivityStep,
  type HostLogProof,
  type HostLogStamp,
  type LobbyMod,
  type VillainCursorState,
  type TablePlan,
  type ReadyCheckAnswer,
  type RoomDeck,
  type RoomBuild,
  type RoomDevice,
  type ProposalRefusal,
  type ServerMessage,
  type TableInfo,
  type TeamId,
} from "@mc/sync-worker/room-protocol";
import { DoorTicket, knockAtDoor, passDoor } from "./room-door.js";
import { EpicCoordinator, type EpicCoordinatorOptions, type EpicLogStore } from "./epic-coordinator.js";
import { seatsAt, withEpicStart } from "./epic-start.js";
import { seatsLeavingEpic, tablesWithoutHosts } from "./leaving-epic.js";
import {
  LogHandoffReceiver,
  logRecordParts,
  splitLogRecord,
  type LogHandoffPart,
  type LogHandoffResult,
} from "./epic-handoff.js";
import type { PodCoordinatorGroupSetup } from "@mc/engine";
import { aliasTable } from "./table-alias.js";
import type { RoomTableState } from "./live-publisher.js";
import {
  createRoom as defaultCreateRoom,
  defaultSocketDeps,
  isRoomLocked,
  parseJoinTarget,
  reconnectDelay,
  RECONNECT_CAP_MS,
  resolveRoomCode as defaultResolveRoomCode,
  RoomSocket,
  type CreateRoomDeps,
  type CreateRoomResult,
  type ResolveCodeResult,
  type RoomLocked,
  type RoomSocketDeps,
} from "./room-socket.js";
import { noRoomAccess, onceEntered, type RoomAccess } from "./room-access.js";
import { GameMirror, type RoomGameSalvage } from "./room-game-mirror.js";
import { RoomModel } from "./room-model.js";
import { seatFeedMessage } from "./seat-protocol.js";
import { type RoomFacts, SeatMover, type SeatClaimBy } from "./seat-mover.js";
import { newClaimToken } from "./seat-key.js";
import { seatTokensFresh, type SeatTokens, type SeatTokenStore } from "./room-seat-store.js";
import {
  isShutOut,
  type LobbySeatSpec,
  type LobbySettingsPatch,
  type RoomProblem,
  type RoomState,
  type SeatDeckEntry,
} from "./room-state.js";
import type { LiveRoomHostOut, RoomFeedIn, RoomFeedOut, UndoBinding } from "./live-room-protocol.js";
import { askAllowedOf } from "../view/room-ask-policy.js";

type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;
type Body = DistributiveOmit<ClientMessage, "v">;
/** A between-scenarios message without its envelope (`v`, `ch`). */
type CampaignBody<K extends ClientMessage["kind"]> = DistributiveOmit<Extract<ClientMessage, { kind: K }>, "v" | "ch">;

/** What a host's game publisher needs from the room connection (see `LiveRoomController`). */
export interface GameHooks {
  /** The socket was welcomed (again): `table` is what the room holds of the first table. */
  readonly onWelcome: (table: RoomTableState | undefined) => void;
  readonly onDisconnected: () => void;
  /** Every room message, for `resend` and refusals of the log. */
  readonly onMessage: (message: ServerMessage) => void;
  /** The room is over for this device (closed, replaced, gone): stop streaming. */
  readonly onEnded: (problem: RoomProblem) => void;
  /**
   * A seat holder's proposal, with the engine players behind the seats it may act for (issue #881). Absent: the session
   * answers `stale` itself.
   */
  readonly onProposal?: (proposal: {
    readonly from: string;
    readonly players: readonly string[];
    readonly command: unknown;
    readonly base: number;
    readonly pid?: number;
    readonly stamp?: string;
  }) => void;
}

/** The slice of a `MessagePort` a feed uses. */
export interface FeedPort {
  onmessage: ((event: { readonly data: unknown }) => void) | null;
  postMessage(message: RoomFeedOut): void;
  start?(): void;
  close(): void;
}

export interface RoomSessionDeps {
  readonly syncUrl: string | null;
  /** The web version's address the join link hangs off. */
  readonly linkBase: string;
  readonly build: RoomBuild;
  readonly device?: RoomDevice;
  /** The player's game language, said in the hello (#1598). */
  readonly lang?: string;
  readonly seatStore: SeatTokenStore;
  /** Where the organizer keeps the pod coordinator's log (Epic Multiplayer). Absent: the coordinator is not saved. */
  readonly epicStore?: EpicLogStore;
  /** This player's key for a room (`live/seat-key.ts`); absent or null without a sync identity, or off the official server. */
  readonly seatKey?: (roomId: string) => Promise<string | null> | null;
  /** This device's key for a room (`live/device-key.ts`), every server and no sync identity needed: what keeps a removed guest out (#1598). */
  readonly deviceKey?: (roomId: string) => Promise<string | null>;
  readonly onState: (state: RoomState) => void;
  /** Competitive host: the room's `sealed` answer (both scenarios). Goes to this device's main thread, never into a state. */
  readonly onSealed?: (sealed: { readonly registration: unknown; readonly resistance: unknown }, rev: number) => void;
  /**
   * A between-scenarios message addressed to this device: a guest's request to the host (`campaign-answer`, `-edit`,
   * `-mark`, `seat` stamped by the room) or the host's `campaign-result` to a guest. Events only, never part of a state.
   */
  readonly onCampaign?: (
    message: Extract<
      ServerMessage,
      { kind: "campaign-answer" | "campaign-edit" | "campaign-mark" | "campaign-result" }
    >,
  ) => void;
  /**
   * Host hand-over (#884): this device was minted a host token (`room-host-token`, private) or `slot` changed hands
   * (`room-host-changed`; `mine` says the new host is this device). Events only; a room without `succession` sends none.
   * The session swap that acts on them is the controller's.
   */
  readonly onHost?: (event: LiveRoomHostOut) => void;
  /**
   * Host hand-over (#884): this host session's token is no longer honoured in a room that advertised `succession` (the
   * welcome says this device is not the host): another device was committed to host. The session does not end (that is
   * the `gone` of a room that does not know the token); the controller swaps it for a guest session. Absent: it ends as `gone`.
   */
  readonly onDemoted?: () => void;
  /**
   * Host hand-over (#884): the room refused something this guest sent, with the reason. A refusal names no slot or
   * generation, so the controller reads it against the one claim it has open (`not-saved` is retryable).
   */
  readonly onRefused?: (reason: string) => void;
  /**
   * Host hand-over (#884): a game message changed the mirror of the table this device follows while a `hostOffer` is open
   * for it, so a candidate that had to wait (`assessTakeover` `wait`) looks again.
   */
  readonly onMirror?: () => void;
  /**
   * Host hand-over (#884): the coordinator record of a planned organizer hand-off offered to this device arrived whole and
   * is saved, so the offer can be claimed (`podHandoffReady`).
   */
  readonly onHandoff?: () => void;
  readonly now?: () => number;
  readonly fetch?: typeof fetch;
  readonly createRoom?: (deps: CreateRoomDeps) => Promise<CreateRoomResult>;
  /**
   * Whether the server asks for a password in every room (its `/health`, #1454): the host then chooses one before the room is
   * made. Absent: not known, and a refused create asks instead.
   */
  readonly roomPasswordRequired?: (baseUrl: string) => Promise<boolean>;
  readonly resolveRoomCode?: (deps: CreateRoomDeps, code: string) => Promise<ResolveCodeResult>;
  readonly socket?: RoomSocketDeps;
  /**
   * A guest's room was closed under it with a game still being played: the game as this guest holds it, handed over
   * ahead of the end state so the device can keep it (`live/room-continue.ts`). Absent: nothing is kept.
   */
  readonly onSalvage?: (game: RoomGameSalvage) => void;
  /**
   * Whether this device's profile won its previous game (Deadpool's Git Gud, docs/phase7-wave7.md §4.1 Q48: each seat's
   * own local history, `engine/previous-game-facts.ts`). Read when the host's Start asks (`fact-request`), and by the
   * host for its own seats. Absent: nothing is said, and the host's game reads "did not win".
   */
  readonly previousGameWon?: () => Promise<boolean>;
}

/** `room-password` (#1454): this client asks for a locked room's password when `hello` is refused for it. */
const CAPS = ["watch", "chat", "seats", "tables", "teams", "ready-check", "room-password"] as const;
/** A host also judges seat holders' proposals (issue #881). */
const HOST_CAPS = ["watch", "chat", "seats", "play", "tables", "teams", "ready-check", "room-password"] as const;
/** A table host token is kept beside the seat tokens under this prefix (a seat id never has a colon). */
const TABLE_KEY = "table:";
/** The secret of a claim on the player's seats (#886), kept here until the lobby shows which seats it opens. */
const CLAIM_KEY = "claim:";
/** A seat secret's save gets this long: a claim is not made without it, and the saves after it wait no longer. */
const SEAT_SAVE_MS = 3_000;

/** How long the host's Start waits for the other holders' facts (`decksWithFacts`), and how often it looks. */
export const FACTS_WAIT_MS = 3000;
const FACTS_POLL_MS = 250;

/** How long the host waits for the room to hand over the decks before Start gives up. */
export const DECKS_REPLY_MS = 8000;

const FEED_ROOM_KINDS: ReadonlySet<string> = new Set(["welcome", "roster", "table", "closed", "refused"]);
/** Acceptances held for a dropped socket: a host answers a few proposals at a time, so this is never reached in play. */
const MAX_UNSENT_ACCEPTS = 50;
const SEAT_REFUSED_TO_CLOSE = new Set(["name-required", "full"]);

export class RoomSession {
  readonly role: "host" | "guest";
  readonly #deps: RoomSessionDeps;
  readonly #timers: RoomSocketDeps;
  readonly #access: RoomAccess;
  /** Waiting for the server's password before the room is made or found; calling it gives up. */
  #stopWaiting: (() => void) | null = null;
  readonly #model: RoomModel;
  readonly #name: string;
  #socket: RoomSocket | null = null;
  #hostToken: string | null = null;
  #tokens: Record<string, string> = {};
  /** The tokens as this session last loaded or saved them, and its saves in turn: each is the changes since the last. */
  #savedTokens: SeatTokens = {};
  #saving: Promise<unknown> = Promise.resolve();
  /** Secrets this session let go of that another tab may be using: no save takes one out of the store, under any key. */
  readonly #letGo = new Set<string>();
  #seatKey: string | null = null;
  /** This device's key for the room (`deps.deviceKey`), loaded before the socket opens; null: none, and the hello leaves it out. */
  #deviceKey: string | null = null;
  /**
   * What the player typed for a locked room (#1454), kept so the door can be gone through again when its ticket lapses or
   * the room's password changes. Memory only: never stored, put in an address or posted to another page, sent only to the
   * room's door (never in a hello), and gone when the session is.
   */
  #roomPassword: string | null = null;
  /** The ticket the room's door gave for that password (#1454): the hello carries it, and it lapses by itself. */
  readonly #roomTicket: DoorTicket;
  /** The ticket was got for the connection being made and no welcome has come since: a refusal now is a wrong password. */
  #ticketFresh = false;
  /** Counts the door walks, so one that was overtaken (the session left, a new question) ends without effect. */
  #doorWalk = 0;
  /** Stops the wait between two knocks at a busy door. */
  #stopDoorWait: (() => void) | null = null;
  /** The answer to the host's "choose a password" question (#1454), while it stands. */
  #answerCreate: ((password: string | null) => void) | null = null;
  readonly #mover: SeatMover;
  readonly #unsentAccepts: Body[] = [];
  #hooks: GameHooks | null = null;
  /**
   * The game of every table this device receives, by table: a seat holder's own table, the tables it follows. Kept for
   * all of them, so a log that arrives before the lobby says which table is "mine" is not lost, and switching the
   * watched table (`watchTable`) shows what has already arrived.
   */
  readonly #mirrors = new Map<string, GameMirror>();
  /** Each table's log epoch as the room last said it (`log`, `rewind`); a successor's claim names it (#884). */
  readonly #epochs = new Map<string, number>();
  /** A watcher's explicit choice of table (`watchTable`), for a device with no seat and no table of its own. */
  #watchOverride: string | null = null;
  /** Epic: the table of the last seat this device had. It goes on watching there when the seat moves to another device. */
  #seatTable: string | null = null;
  /** After a (re)connect and until the lobby arrives, the lobby we hold is of the old connection: keep the view. */
  #awaitingLobby = false;
  /** Epic Multiplayer: the organizer's pod coordinator (made when the first table speaks) and its start. */
  #coordinator: EpicCoordinator | null = null;
  #coordinatorStart: Promise<EpicCoordinator | null> | null = null;
  /** The groups the coordinator was made from, so a lobby edited before the game starts makes a new one. */
  #coordinatorKey = "";
  /** The coordinator's game is over (every table ended): the next game in this room gets a new coordinator. */
  #coordinatorGameOver = false;
  /** The old game's saved log being cleared: a new coordinator restores only after it. */
  #coordinatorClear: (() => Promise<void>) | null = null;
  /** The last start failed on storage (a clear or a read): a retry is scheduled, with backoff, until one succeeds. */
  #coordinatorStartFailed = false;
  #coordinatorRetry: unknown = null;
  #coordinatorRetryAttempt = 0;
  /** Each table's latest sync heard while no coordinator existed, delivered once one does (its ack must still go out). */
  #epochToAnnounce = false;
  readonly #pendingSyncs = new Map<string, { readonly seq: number; readonly event: unknown }>();
  /**
   * Organizer, planned hand-off (#884): the pod is frozen from the room's `handing-over` state until it commits, ends or
   * lapses. The coordinator is fed nothing: what the tables send meanwhile is held here (and the room refuses it besides, so
   * it also stays in each table's outbox). `gen` is the offer's generation.
   */
  #podFreeze: { readonly gen: number } | null = null;
  #heldPod: { readonly table: string; readonly seq: number; readonly event: unknown }[] = [];
  /** The parts of the record still to send, how many may go at once, and the timer that paces the rest. */
  #handoffQueue: LogHandoffPart[] = [];
  #handoffBurst = 0;
  #handoffTimer: unknown = null;
  /** The whole stream of the hand-off in flight (for sending again), and how many times it was sent again. */
  #handoffAll: readonly LogHandoffPart[] = [];
  #handoffResends = 0;
  /**
   * Old organizer: the generation of the hand-off it last handed over, while the pod log it kept for it waits to be
   * cleared. It is cleared once the room shows a generation at or past it `present` (the successor arrived); a refusal of
   * the successor (it never says hello) gives the role back, and the log is still here to resume from.
   */
  #podClearAt: number | null = null;
  /** Successor: the record being received, and the generation whose record is saved here. */
  readonly #handoffIn = new LogHandoffReceiver();
  #handoffSaved: { readonly gen: number; readonly snap: string } | null = null;
  /** The tables this device asked to follow (`followTables`); null until it chooses, then the room is told. */
  #followChosen: "all" | readonly string[] | null = null;
  /** The follow last sent, so a lobby message does not repeat it. Cleared on a new connection. */
  #followSent = "";
  #feed: FeedPort | null = null;
  #feedId: number | undefined;
  #closed = false;
  /** Resolves when the room is made (or failed): a game that starts meanwhile waits for it. */
  #ready: Promise<void> = Promise.resolve();
  /** Gap reconnects in a row (backoff), and the timer of the one pending. */
  #gapAttempt = 0;
  #gapTimer: unknown = null;
  #lastGapAt = Number.NEGATIVE_INFINITY;
  /** Bumped by each `start`/`close`, so a lookup that returns after the session was left does nothing. */
  #generation = 0;
  /** Host: callers waiting for the room's `seat-decks` answer. */
  readonly #deckWaiters: { done: (decks: readonly SeatDeckEntry[] | null) => void; timer: unknown }[] = [];
  /**
   * A sealed scenario submitted while the socket was down, sent again at the next welcome. Kept here and nowhere else:
   * never in the state, and dropped once it is sent (the room stores it).
   */
  #pendingScenario: { team: TeamId; scenario: unknown } | null = null;
  /** The last `seat-facts-request` number this host sent: each Start's is higher, so an old answer never passes. */
  #factReq = 0;

  constructor(role: "host" | "guest", name: string, deps: RoomSessionDeps) {
    this.role = role;
    this.#name = name;
    this.#deps = deps;
    this.#timers = deps.socket ?? defaultSocketDeps();
    this.#access = this.#timers.access ?? noRoomAccess;
    this.#roomTicket = new DoorTicket(() => (this.#deps.now ?? Date.now)());
    this.#model = new RoomModel({
      role,
      name,
      build: deps.build,
      linkBase: deps.linkBase,
      ...(deps.now ? { now: deps.now } : {}),
    });
    this.#mover = new SeatMover({
      say: (message) => this.#socket?.send(message) ?? false,
      claimToken: () => this.#claimToken(),
      room: () => this.#moveFacts(),
      publish: () => this.#publish(),
      now: deps.now ?? Date.now,
      linkBase: deps.linkBase,
      setTimer: this.#timers.setTimer,
      clearTimer: this.#timers.clearTimer,
    });
    // Records of rooms never come back to would pile up: drop the ones past the room's own idle limit.
    void deps.seatStore.sweep?.((deps.now ?? Date.now)()).catch(() => {});
  }

  state(): RoomState {
    const state = this.#model.state(this.#mover.kept);
    return { ...state, seatMove: this.#mover.state(state) };
  }

  /** Takes the player's seats over from their other device, by its claim code or the sync identity both share. */
  claimSeats(by: SeatClaimBy, mods: readonly LobbyMod[]): void {
    this.#mover.claim(by, mods, this.#moveFacts());
  }

  #moveFacts(): RoomFacts {
    const { lobby, meId, code } = this.#model;
    return {
      code,
      settings: lobby?.settings ?? null,
      mySeats: (lobby?.seats ?? []).filter((s) => meId !== null && s.holder === meId).map((s) => s.id),
      me: meId,
      holders: new Map((lobby?.seats ?? []).map((s) => [s.id, s.holder ?? null])),
    };
  }

  /** Asks the room for a claim code that moves this device's seats to another one. */
  requestSeatCode(): void {
    this.#mover.requestCode();
  }

  dismissSeatMoveProblem(): void {
    this.#mover.dismissProblem();
  }

  /** The room server this session was built on (#1395); every create, resolve, connect and resume of it uses this one. */
  get server(): string | null {
    return this.#deps.syncUrl;
  }

  get roomId(): string | null {
    return this.#model.roomId;
  }

  get code(): string | null {
    return this.#model.code;
  }

  get name(): string {
    return this.#name;
  }

  /** The host token, for the live record a resumed game finds again. Stays in the worker. */
  get hostToken(): string | null {
    return this.#hostToken;
  }

  get connected(): boolean {
    return this.#socket?.connected ?? false;
  }

  /** What the room holds of this device's table (the first, or its own in an Epic room), as the room last said. */
  get table(): TableInfo | null {
    return this.#model.table;
  }

  /**
   * This device runs a table's game: the room's host, or (Epic Multiplayer) a participant the organizer made a table
   * host. Its game streams into the room over this socket.
   */
  get hosting(): boolean {
    return this.role === "host" || this.#model.isHost;
  }

  /** The table this device hosts (the first in a standard room); null when it hosts none (an organizer with no table). */
  get hostedTable(): string | null {
    return this.#model.hostedTable ?? (this.role === "host" && !this.#epic() ? FIRST_TABLE : null);
  }

  /** A device that may stream a game: it holds the host token or a table host token. */
  get canHost(): boolean {
    return this.#hostToken !== null || Object.keys(this.#tokens).some((key) => key.startsWith(TABLE_KEY));
  }

  get ended(): boolean {
    return this.#closed || this.state().connection === "ended";
  }

  /** Nothing to connect to: the room never came up for this reason (no online name, say). */
  failWith(problem: RoomProblem): void {
    this.#generation++;
    this.#fail(problem);
  }

  // -- starting ---------------------------------------------------------------------------------------------------

  /** Host: makes the lobby room and connects to it. */
  startHost(): Promise<void> {
    this.#ready = this.#startHost();
    return this.#ready;
  }

  /** Settles once the lobby room exists (or could not be made). */
  get ready(): Promise<void> {
    return this.#ready;
  }

  async #startHost(): Promise<void> {
    const generation = ++this.#generation;
    this.#publish();
    const baseUrl = this.#deps.syncUrl;
    if (!baseUrl) return this.#fail("no-service");
    const create = this.#deps.createRoom ?? defaultCreateRoom;
    let password: string | undefined;
    let result: Awaited<ReturnType<typeof create>> | null;
    // A server that says so up front is not asked first without one; a stale answer is caught by the refusal below.
    if ((await this.#deps.roomPasswordRequired?.(baseUrl)) === true) {
      if (generation !== this.#generation) return;
      this.#model.setPasswordRequired(true);
      const chosen = await this.#chooseRoomPassword();
      if (generation !== this.#generation) return;
      if (chosen === null) return this.#fail("cancelled");
      password = chosen;
    }
    for (;;) {
      result = await this.#entered(baseUrl, generation, () =>
        create({ baseUrl, fetch: this.#fetch(), lobby: true, access: this.#access, ...(password ? { password } : {}) }),
      );
      if (!result || generation !== this.#generation) return;
      if (result.ok || result.failure !== "password-required") break;
      // The server asks for a password in every room and its health had not said so (#1454): the host chooses it now.
      this.#model.setPasswordRequired(true);
      const chosen = await this.#chooseRoomPassword();
      if (generation !== this.#generation) return;
      if (chosen === null) return this.#fail("cancelled");
      password = chosen;
    }
    if (!result.ok) {
      return this.#fail(result.failure === "rejected" ? "unavailable" : (result.failure as RoomProblem));
    }
    this.#hostToken = result.room.hostToken;
    this.#model.setRoom(result.room.roomId, result.room.code);
    const key = this.#deps.seatKey?.(result.room.roomId);
    if (key) await this.#loadSeatKey(key);
    await this.#loadDeviceKey(result.room.roomId);
    if (generation !== this.#generation) return;
    this.#connect(result.room.roomId);
  }

  /** Host: goes back to a room it made earlier (a resumed game after a reload). */
  resumeHost(roomId: string, hostToken: string, code?: string): void {
    const generation = ++this.#generation;
    this.#hostToken = hostToken;
    this.#model.setRoom(roomId, code);
    this.#publish();
    // The host's own seat tokens go on the hello, or the room still holds its seat for the old connection.
    void this.#loadTokens(roomId).then(() => {
      if (generation === this.#generation) this.#connect(roomId);
    });
  }

  /** Guest: `target` is a room code (looked up) or a room id (a link's own); `move` takes the player's seats over there. */
  async startGuest(
    target: string,
    move: { readonly continueSeat?: boolean; readonly mods?: readonly LobbyMod[] } = {},
  ): Promise<void> {
    const generation = ++this.#generation;
    this.#publish();
    const baseUrl = this.#deps.syncUrl;
    if (!baseUrl) return this.#fail("no-service");
    const parsed = parseJoinTarget(target);
    if (!parsed) return this.#fail("not-found");
    let roomId: string;
    // A link with a claim code, or Continue here, asks for the seats as soon as the room's lobby is here.
    const seatCode = "code" in parsed ? parsed.seatCode : undefined;
    if (seatCode || move.continueSeat) this.claimSeats(seatCode ? { code: seatCode } : "continue", move.mods ?? []);
    if ("roomId" in parsed) roomId = parsed.roomId;
    else {
      const resolve = this.#deps.resolveRoomCode ?? defaultResolveRoomCode;
      const result = await this.#entered(baseUrl, generation, () =>
        resolve({ baseUrl, fetch: this.#fetch(), access: this.#access }, parsed.code),
      );
      if (!result || generation !== this.#generation) return;
      if (!result.ok) return this.#fail(result.failure);
      roomId = result.roomId;
    }
    this.#model.setRoom(roomId, "roomId" in parsed ? undefined : parsed.code);
    await this.#loadTokens(roomId);
    if (generation !== this.#generation) return;
    this.#connect(roomId);
  }

  /** `call`'s answer, asked again each time the player has entered the password its server wants; null once left. */
  async #entered<T extends { readonly ok: boolean }>(
    server: string,
    generation: number,
    call: () => Promise<T | RoomLocked>,
  ): Promise<T | null> {
    for (;;) {
      const result = await call();
      if (generation !== this.#generation) return null;
      if (!isRoomLocked(result)) return result;
      await new Promise<void>((resolve) => {
        const stop = onceEntered(this.#access, server, result.refused, resolve);
        this.#stopWaiting = () => {
          stop();
          resolve();
        };
        this.#lock(true);
      });
      if (generation !== this.#generation) return null;
      this.#stopWaiting = null;
      this.#lock(false);
    }
  }

  #lock(locked: boolean): void {
    this.#model.setLocked(locked);
    this.#mover.hold(locked);
    this.#publish();
  }

  /**
   * Leaves the room: the socket closes, the seat tokens stay (joining again restores the seats). A host with
   * `closeRoom` first asks the room to close for everyone (guests are told, the code is released, the room is gone).
   */
  close(options: { readonly closeRoom?: boolean } = {}): void {
    if (options.closeRoom && this.role === "host" && !this.#closed) this.#say({ ch: "room", kind: "room-close" });
    this.#generation++;
    this.#closed = true;
    this.#roomPassword = null;
    this.#roomTicket.clear();
    this.#doorWalk++;
    this.#stopDoorWait?.();
    this.#stopWaiting?.();
    this.#stopWaiting = null;
    this.#clearGapTimer();
    this.#cancelCoordinatorRetry();
    this.#socket?.close();
    this.#socket = null;
    this.#hooks = null;
    this.#coordinator?.dispose();
    this.#mover.dispose();
    this.unfollow();
    for (const mirror of this.#mirrors.values()) mirror.clear();
    this.#answerDecks(null);
    this.#model.ended(this.#model.state().problem ?? "closed-ended");
    this.#armOfferTimer();
  }

  // -- the game ---------------------------------------------------------------------------------------------------

  /** Host: the game's publisher uses this socket. Welcomes it at once when the socket is already up. */
  attachGame(hooks: GameHooks): void {
    this.#hooks = hooks;
    this.#model.setHostStarted(true);
    this.#publish();
    if (this.#socket?.connected) hooks.onWelcome(this.#tableInfo());
  }

  detachGame(): void {
    this.#hooks = null;
    this.#model.setHostStarted(false);
    this.#publish();
  }

  /** Sends one message on the room's socket; false when it is not up. */
  send(message: ClientMessage): boolean {
    return this.#socket?.send(message) ?? false;
  }

  // -- the lobby --------------------------------------------------------------------------------------------------

  /** The table rules last sent, until the room shows them (`lobby-rules-patch.ts`). */
  #sentRules: LobbyRules | null = null;

  /** Every message that replaces the room's table rules goes through here; one that never went out is not waited for. */
  #sayRules(body: Body, rules: LobbyRules): void {
    if (this.#trySay(body)) this.#sentRules = rules;
  }

  /** The room showed the rules sent, refused a lobby change (it names no request of another kind), or starts over. */
  #settleRules(message: ServerMessage): void {
    if (message.ch !== "room") return;
    if (
      message.kind === "welcome" ||
      (message.kind === "lobby" && sameRules(message.settings.tableRules, this.#sentRules)) ||
      (message.kind === "refused" &&
        [message.pid, message.rid, message.ref, message.gid].every((id) => id === undefined))
    )
      this.#sentRules = null;
  }

  lobbySet(change: {
    readonly settings?: LobbySettingsPatch;
    readonly rulesSeen?: LobbyRules;
    readonly seats?: readonly LobbySeatSpec[];
    readonly ifRev?: number;
    readonly listPass?: string;
  }): void {
    // Once the table has its game the seats are fixed, and so is who plays which hero (`player`): a seat list changed
    // under a running game would repoint proposals at other heroes. Settings stay the host's to change.
    const frozen = this.#model.state().started && !this.#model.state().gameOver;
    const seats = frozen ? undefined : change.seats;
    if (this.role !== "host" || (!change.settings && !seats)) return;
    const leaving = this.#leavesEpic(change.settings);
    const ifRev = leaving ? this.#clearTableHosts(change.ifRev) : change.ifRev;
    const nextSeats = seats ?? (leaving && !frozen ? seatsLeavingEpic(this.#model.lobby?.seats ?? []) : undefined);
    const shown = this.#model.lobby?.settings.tableRules ?? {};
    const wanted = change.settings?.tableRules;
    const rules = wanted && rulesOnTopOf(this.#sentRules ?? shown, change.rulesSeen ?? shown, wanted);
    const body: Body = {
      ch: "room",
      kind: "lobby-set",
      ...(change.settings ? { settings: { ...change.settings, ...(rules ? { tableRules: rules } : {}) } } : {}),
      ...(ifRev !== undefined ? { ifRev } : {}),
      ...(change.listPass !== undefined && change.settings?.listed === true ? { listPass: change.listPass } : {}),
      // The room drops a seat's `player` unless every `lobby-set` repeats it: seat n plays engine player p<n> (the order
      // setup built the game's players in), so a spec without one gets it from its position.
      ...(nextSeats ? { seats: this.#withPlayers(nextSeats) } : {}),
    };
    if (rules) this.#sayRules(body, rules);
    else this.#say(body);
  }

  /** Whether this change takes an Epic room to another mode. */
  #leavesEpic(settings: LobbySettingsPatch | undefined): boolean {
    return this.#epic() && settings?.mode !== undefined && settings.mode !== "epic";
  }

  /**
   * Before the room leaves Epic: the guests who host its tables stop hosting, in a message of its own, since the room
   * refuses to leave while a guest hosts one and takes tables only while it is Epic. Answers the lobby revision the next
   * change is to name: one on from `ifRev` when this one goes out. If the lobby had moved on, the room refuses this one
   * and, with those guests still hosting, the next as well.
   */
  #clearTableHosts(ifRev?: number): number | undefined {
    const tables = tablesWithoutHosts(this.#model.lobby?.tables, this.#model.state().me?.id);
    if (!tables) return ifRev;
    this.#say({ ch: "room", kind: "lobby-set", tables, ...(ifRev !== undefined ? { ifRev } : {}) });
    return ifRev === undefined ? undefined : ifRev + 1;
  }

  /**
   * Host: the room's own name and password (#1454, a server with `room-password`): a string sets it, null takes it away, a
   * field left out stays. Never sent to a room that did not advertise the capability.
   */
  roomSet(change: { readonly name?: string | null; readonly password?: string | null }): void {
    if (this.role !== "host" || !this.#model.state().roomPasswords) return;
    if (change.name === undefined && change.password === undefined) return;
    this.#say({
      ch: "room",
      kind: "room-set",
      ...(change.name !== undefined ? { name: change.name } : {}),
      ...(change.password !== undefined ? { password: change.password } : {}),
    });
  }

  /** The seat list with each seat's player: its position in its table (the first table, or all one in a standard room). */
  #withPlayers(seats: readonly LobbySeatSpec[]): LobbySeatSpec[] {
    const counts = new Map<string, number>();
    return seats.map((spec) => {
      const table = spec.table ?? FIRST_TABLE;
      const index = counts.get(table) ?? 0;
      counts.set(table, index + 1);
      return { ...spec, player: spec.player ?? `p${index + 1}` };
    });
  }

  // -- Civil War Competitive (issue #883) ----------------------------------------------------------------------------

  /** Host: Competitive mode with these seats (each naming its team) and, optionally, the tie-break option. */
  setCompetitive(seats: readonly LobbySeatSpec[], tieBreaks?: boolean): void {
    if (this.role !== "host") return;
    if (this.#epic()) this.#clearTableHosts();
    this.#say({
      ch: "room",
      kind: "lobby-set",
      settings: { mode: "competitive", ...(tieBreaks === undefined ? {} : { tieBreaks }) },
      seats: this.#withPlayers(seats),
    });
  }

  /** Puts a seat on a team: the host's, or its holder's. The room refuses a third seat on a team or a player on both. */
  setTeam(seat: string, team: TeamId): void {
    this.#say({ ch: "room", kind: "team-set", seat, team });
  }

  /**
   * Seals the scenario `team` built for the other team in the room (the host's, or a holder of a seat on `team`'s).
   * It goes to the room and nowhere else: not into the state, not echoed. Sent again after a reconnect if the socket
   * was down.
   */
  submitScenario(team: TeamId, scenario: unknown): void {
    this.#pendingScenario = null;
    if (!this.#socket?.send({ v: ROOM_PROTOCOL_VERSION, ch: "room", kind: "scenario-submit", team, scenario })) {
      this.#pendingScenario = { team, scenario };
    }
  }

  setTeamReady(team: TeamId, ready: boolean): void {
    this.#say({ ch: "room", kind: "team-ready", team, ready });
  }

  /** Host: the tie-break option (default on). */
  setTieBreaks(on: boolean): void {
    if (this.role !== "host") return;
    this.#say({ ch: "room", kind: "lobby-set", settings: { tieBreaks: on } });
  }

  /** Host: asks the room for both teams' scenarios; the answer arrives as `deps.onSealed`. */
  revealSealed(): void {
    if (this.role !== "host") return;
    this.#say({ ch: "room", kind: "sealed-reveal" });
  }

  // -- Epic Multiplayer (issue #882) -----------------------------------------------------------------------------------

  #epic(): boolean {
    return this.#model.lobby?.settings.mode === "epic";
  }

  /** Organizer: Epic mode with these tables, pods and seats. Locked, like the seats, once a game is running. */
  setEpic(tables: readonly LobbyTableSpec[], pods: readonly LobbyPod[], seats: readonly LobbySeatSpec[]): void {
    if (this.role !== "host") return;
    this.#say({
      ch: "room",
      kind: "lobby-set",
      settings: { mode: "epic" },
      tables,
      pods,
      seats: this.#withPlayers(seats),
    });
  }

  /** Organizer: makes `participant` (or nobody) the host of `table`; the other tables keep their hosts. */
  assignTableHost(table: string, participant: string | null): void {
    const lobby = this.#model.lobby;
    if (this.role !== "host" || !lobby?.tables) return;
    this.#say({
      ch: "room",
      kind: "lobby-set",
      tables: lobby.tables.map((t) => ({
        id: t.id,
        name: t.name,
        pod: t.pod,
        ...(t.difficulty === undefined ? {} : { difficulty: t.difficulty }),
        ...(t.id === table ? { host: participant } : {}),
      })),
    });
  }

  /** Organizer: starts the game: every table host sees the start in the lobby and starts its own group. */
  startEpic(start: { readonly id: string; readonly seed: number; readonly at?: number }): void {
    const settings = this.#model.lobby?.settings;
    if (this.role !== "host" || settings?.mode !== "epic") return;
    const tableRules = withEpicStart(this.#sentRules ?? settings.tableRules, start);
    this.#sayRules({ ch: "room", kind: "lobby-set", settings: { tableRules } }, tableRules);
  }

  /** Table host: its wait for the pod coordinator has stuck (or cleared); the state carries it for the UI. */
  setPodStuck(stuck: boolean): void {
    this.#model.setPodStuck(stuck);
    this.#publish();
  }

  /** Chooses which tables' logs this device receives. A table it hosts or holds a seat at always comes. */
  followTables(tables: "all" | readonly string[]): void {
    this.#followChosen = tables;
    // A watcher's own choice: no longer the table it once had a seat at.
    if (this.#ownSeats().length === 0) this.#seatTable = null;
    this.#syncView();
    this.#syncFollow();
    this.#publish();
  }

  /** The organizer gives up a table (plan Q-C (b)); the game goes on without it. */
  dropTable(table: string): void {
    if (this.#podFreeze) return;
    this.#coordinator?.dropTable(table);
  }

  /**
   * Where a table host puts a pod message: the socket, or (the organizer's own table) the coordinator on this device.
   * False when it could not be sent.
   */
  podSend(message: ClientMessage): boolean {
    if (message.ch === "pod" && message.kind === "event" && this.role === "host") {
      if (message.table === this.hostedTable) {
        this.#receivePod(message.table, message.seq, message.event);
        return true;
      }
    }
    return this.#socket?.send(message) ?? false;
  }

  /** The groups of the game as the lobby sets them, in table order. Null until the lobby has tables. */
  #podGroups(): readonly PodCoordinatorGroupSetup[] | null {
    const lobby = this.#model.lobby;
    if (!lobby?.tables || lobby.tables.length === 0) return null;
    return lobby.tables.map((t) => ({
      groupId: t.id as PodCoordinatorGroupSetup["groupId"],
      podId: t.pod,
      players: Math.min(4, Math.max(1, seatsAt(lobby.seats, t.id, FIRST_TABLE))),
    }));
  }

  /**
   * A table host's pod event for the coordinator. A sync is kept (the latest per table) until a coordinator has taken
   * it, so a start that failed on storage and recovers later still answers it without another inbound message.
   */
  #receivePod(table: string, seq: number, event: Parameters<EpicCoordinator["receive"]>[2]): void {
    if (this.#podFreeze) {
      this.#heldPod.push({ table, seq, event });
      return;
    }
    const sync = (event as { type?: string }).type === "podSync";
    if (sync) this.#pendingSyncs.set(table, { seq, event });
    void this.#withCoordinator((coordinator) => {
      if (!sync) coordinator.receive(table, seq, event);
      this.#drainSyncs(coordinator);
    });
  }

  #drainSyncs(coordinator: EpicCoordinator): void {
    const pending = [...this.#pendingSyncs];
    this.#pendingSyncs.clear();
    for (const [table, p] of pending)
      coordinator.receive(table, p.seq, p.event as Parameters<EpicCoordinator["receive"]>[2]);
  }

  #cancelCoordinatorRetry(): void {
    if (this.#coordinatorRetry !== null) this.#timers.clearTimer(this.#coordinatorRetry);
    this.#coordinatorRetry = null;
    this.#pendingSyncs.clear();
  }

  /** A clear or a restore failed: the pod is stuck, and the start is tried again after 1 s, 2 s, 4 s... up to 30 s. */
  #scheduleCoordinatorRetry(): void {
    this.setPodStuck(true);
    if (this.#coordinatorRetry !== null || this.#closed) return;
    const delay = Math.min(30_000, 1000 * 2 ** this.#coordinatorRetryAttempt++);
    this.#coordinatorRetry = this.#timers.setTimer(() => {
      this.#coordinatorRetry = null;
      if (this.#closed) return;
      void this.#withCoordinator((coordinator) => this.#drainSyncs(coordinator));
    }, delay);
  }

  /** Runs `use` on the organizer's coordinator, once it exists (it restores its saved log first). */
  #withCoordinator(use: (coordinator: EpicCoordinator) => void): Promise<void> {
    if (this.role !== "host") return Promise.resolve();
    this.#refreshCoordinator();
    const start = (this.#coordinatorStart ??= this.#startCoordinator());
    return start.then((coordinator) => {
      // No lobby tables yet: nothing to coordinate, and the next call tries again.
      if (!coordinator && this.#coordinatorStart === start) this.#coordinatorStart = null;
      if (!coordinator && this.#coordinatorStartFailed && !this.#closed) this.#scheduleCoordinatorRetry();
      if (coordinator && !this.#closed) {
        // The organizer's welcome came while no coordinator could start: announce the new epoch as soon as one exists, so
        // table hosts that stayed connected sync again and re-send what the room dropped.
        if (this.#epochToAnnounce) {
          this.#epochToAnnounce = false;
          coordinator.renewEpoch();
          coordinator.broadcast();
        }
        use(coordinator);
      }
    });
  }

  /**
   * A coordinator made from an earlier lobby (tables, pods or seat counts edited since) that has heard nothing yet is
   * thrown away: the next one is made from the lobby as it stands. Once a game has begun the room locks the lobby.
   */
  #refreshCoordinator(): void {
    // One coordinator per game: the tables ended, and then one begins again (a rematch in this room, perhaps with the
    // very same tables, pods and seats). The old log and counts would answer the new game's first events as duplicates.
    const over = this.#model.allTablesEnded;
    if (this.#coordinator?.state && over && !this.#coordinatorGameOver) {
      this.#coordinatorGameOver = true;
      // Saved as finished, so a reload before the rematch (when no table has spoken yet) does not restore it for the new game.
      void this.#coordinator.markEnded();
    }
    if (this.#coordinatorGameOver && !over) {
      const old = this.#coordinator;
      old?.dispose();
      if (old) this.#coordinatorClear = () => old.clearSaved();
      this.#coordinator = null;
      this.#coordinatorStart = null;
      this.#coordinatorGameOver = false;
    }
    const key = JSON.stringify(this.#podGroups());
    if (this.#coordinatorStart === null || key === this.#coordinatorKey) return;
    const current = this.#coordinator;
    if (current?.state) return;
    current?.dispose();
    this.#coordinator = null;
    this.#coordinatorStart = null;
  }

  async #startCoordinator(): Promise<EpicCoordinator | null> {
    const groups = this.#podGroups();
    this.#coordinatorKey = JSON.stringify(groups);
    const roomId = this.#model.roomId;
    this.#coordinatorStartFailed = false;
    if (!groups || !roomId) return null;
    // The old game's record must be gone before a restore could read it: if the delete fails, no coordinator is made
    // (the next event tries again) rather than one that carries the old game's log and counts.
    while (this.#coordinatorClear) {
      try {
        await this.#coordinatorClear();
        this.#coordinatorClear = null;
      } catch {
        this.#coordinatorStartFailed = true;
        return null;
      }
    }
    // The organizer's own table, read at each delivery: the coordinator starts with the first lobby broadcast, before the
    // room has named this device its own table's host, so a table read now would send its answers (the sync ack above
    // all) to the socket instead of its own link, which then never syncs and holds its events.
    const localOf = (): EpicCoordinatorOptions["local"] | undefined => {
      const table = this.hostedTable;
      return table
        ? {
            table,
            deliver: (seq, event) =>
              this.#hooks?.onMessage({ v: 1, ch: "pod", kind: "inbound", table, seq, event } as ServerMessage),
          }
        : undefined;
    };
    let coordinator: EpicCoordinator;
    try {
      coordinator = await EpicCoordinator.restore({
        roomId,
        groups,
        send: (message) => this.#socket?.send(message as ClientMessage) ?? false,
        get local() {
          return localOf();
        },
        ...(this.#deps.epicStore ? { store: this.#deps.epicStore } : {}),
        ...(this.#deps.now ? { now: this.#deps.now } : {}),
        setTimer: (run, ms) => this.#timers.setTimer(run, ms),
        clearTimer: (handle) => this.#timers.clearTimer(handle),
        // The log will not save: what depends on it is held, and the pod shows as stuck until a save commits.
        onSaveStatus: (status) => this.setPodStuck(status.stuck),
        onState: (state) => {
          this.#model.setPodState(state);
          // The organizer's own table's link reads the broadcast too (how many of its events the coordinator has).
          this.#hooks?.onMessage({ v: 1, ch: "pod", kind: "state", state });
          this.#publish();
        },
      });
    } catch {
      // The record would not read or delete: no coordinator, so none answers from nothing. A retry starts again.
      this.#coordinatorStartFailed = true;
      return null;
    }
    this.#coordinator = coordinator;
    if (this.#coordinatorRetry !== null) this.#timers.clearTimer(this.#coordinatorRetry);
    this.#coordinatorRetry = null;
    this.#coordinatorRetryAttempt = 0;
    this.setPodStuck(false);
    // A reload after the game ended (the organizer was away when the last table finished): the record restored here
    // belongs to that game, so it is marked finished now, before a rematch's first table can speak to it.
    if (coordinator.state && this.#model.allTablesEnded && !this.#coordinatorGameOver) {
      this.#coordinatorGameOver = true;
      void coordinator.markEnded();
    }
    return coordinator;
  }

  /** This device's game is another table's to watch: it has no seat and runs no table (an organizer with none, a guest). */
  get canWatch(): boolean {
    return this.role === "guest" || (this.hostedTable === null && this.#epic());
  }

  /**
   * Epic: watch `table` in place of whatever this device watches now. Only a device with no seat and no table of its
   * own may (a seat holder watches its own table). Follows just that table and shows what has arrived of it; an open
   * feed is closed, and its owner opens the new table's (`platform/room.ts` `watchTable`). False when it cannot.
   */
  watchTable(table: string): boolean {
    const lobby = this.#model.lobby;
    if (!this.canWatch || !lobby?.tables?.some((t) => t.id === table)) return false;
    if (this.#ownSeats().length > 0 || this.#model.hostedTable !== null) return false;
    this.#watchOverride = table;
    this.followTables([table]);
    return true;
  }

  /**
   * Tells the room which tables this device follows: its choice, else only its own table once it has one. The table it
   * shows is always among them by name (the host of one has its game already). The room sends a seat's table unasked only
   * while it has this device in that seat, which is not so after a drop or once the seat has moved away; and one claimed
   * after watching another table is new to the list, which is what makes the room send its log so far.
   */
  #syncFollow(): void {
    if (!this.#epic()) return;
    const own = this.hostedTable !== null || this.#ownSeats().length > 0;
    const chosen = this.#followChosen ?? (own ? [] : "all");
    const shown = this.hostedTable === null ? [this.#model.view] : [];
    const follow = chosen === "all" ? chosen : [...new Set([...chosen, ...shown])];
    this.#model.setFollow(follow);
    const key = JSON.stringify(follow);
    // (The lobby still held after a reconnect may name a table the room no longer has. Until it hears, it sends them all.)
    if (key === this.#followSent || this.#awaitingLobby) return;
    if (this.#socket?.send({ v: ROOM_PROTOCOL_VERSION, ch: "room", kind: "follow", tables: follow })) {
      this.#followSent = key;
    }
  }

  /** This device's seats: the ones the lobby shows here, else the ones it keeps through a reconnect (`SeatMover.kept`). */
  #ownSeats(): readonly string[] {
    const { mySeats } = this.#moveFacts();
    return mySeats.length > 0 ? mySeats : this.#mover.kept;
  }

  #tablesOf(seats: readonly string[]): readonly string[] {
    return (this.#model.lobby?.seats ?? []).filter((s) => seats.includes(s.id)).map((s) => s.table ?? FIRST_TABLE);
  }

  /** The table whose game this device shows: its own (or its last seat's), else the first it follows, else the first. */
  #syncView(): void {
    const lobby = this.#model.lobby;
    let view = FIRST_TABLE;
    if (lobby?.settings.mode === "epic") {
      const [own] = this.#tablesOf(this.#ownSeats());
      if (own !== undefined) {
        this.#seatTable = own;
        // It plays now: the table it picked to watch before is over, with the list that came with it.
        if (this.#watchOverride !== null) this.#followChosen = null;
        this.#watchOverride = null;
      }
      const follow = this.#followChosen;
      view =
        this.#model.hostedTable ??
        this.#watchOverride ??
        lobby.tables?.find((t) => t.id === this.#seatTable)?.id ??
        (Array.isArray(follow) ? follow[0] : undefined) ??
        lobby.tables?.[0]?.id ??
        FIRST_TABLE;
    }
    if (view === this.#model.view) return;
    this.#model.setView(view);
    // A game feed already open was following another table: it is closed, and its owner opens the new one.
    this.unfollow();
    this.#publish();
  }

  /**
   * What a successor judges its claim from (#884): the mirror of the table this device follows, the table's log epoch as
   * the room last said it (absent from an older room) and its admission id. The mirror is the session's own: read, never kept.
   */
  takeoverView(): {
    /** The table the mirror is of (an Epic seat holder's own table; the one table elsewhere). */
    readonly table: string;
    readonly mirror: GameMirror;
    readonly epoch: number | undefined;
    readonly gid: string | undefined;
    /** The commands the room last counted in the table's log (0 before it said). */
    readonly commands: number;
  } {
    const table = this.#model.view;
    return {
      table,
      mirror: this.#mirrorOf(table),
      epoch: this.#epochs.get(table),
      gid: this.#model.table?.gid,
      commands: this.#model.table?.commands ?? 0,
    };
  }

  #mirrorOf(table: string): GameMirror {
    let mirror = this.#mirrors.get(table);
    if (!mirror) {
      mirror = new GameMirror(table);
      this.#mirrors.set(table, mirror);
    }
    return mirror;
  }

  seat(
    op: "request" | "release" | "assign" | "deny" | "take-over" | "give-back",
    seat: string,
    participant?: string,
  ): void {
    if (op === "take-over" || op === "give-back") {
      if (this.role === "host") this.#say({ ch: "room", kind: op, seat });
      return;
    }
    if (op === "request") {
      this.#model.noteRequest(seat);
      this.#model.want(seat, true);
      this.#say({ ch: "room", kind: "seat-request", seat });
    } else if (op === "release") {
      this.#model.want(seat, false);
      this.#say({ ch: "room", kind: "seat-release", seat });
    } else if (this.role === "host" && participant) {
      if (op === "assign") this.#model.noteRequest(seat);
      this.#say({ ch: "room", kind: op === "assign" ? "seat-assign" : "seat-deny", seat, participant });
    }
  }

  /** Host: the successors of `slot` (seat ids, at most `MAX_SUCCESSORS`). Only in a room that advertised `succession`. */
  hostOrder(slot: string, order: readonly string[]): void {
    if (!this.#model.succession || !this.#model.isHost) return;
    this.#say({ ch: "room", kind: "host-order", slot, order: [...order] });
  }

  /** Host: starts a planned hand-over of `slot` to the holder of seat `to`. */
  hostHandoff(slot: string, to: string): void {
    if (!this.#model.succession || !this.#model.isHost) return;
    if (slot !== ORGANIZER_SLOT) {
      this.#say({ ch: "room", kind: "host-handoff", slot, to });
      return;
    }
    // The organizer's record is cut into parts to be relayed inside one offer: the room is told how many it will take, and
    // refuses an oversized one before the pod freezes for it.
    void this.#withCoordinator(() => {}).then(() => {
      if (this.#closed) return;
      const record = this.#coordinator?.snapshot();
      this.#say({
        ch: "room",
        kind: "host-handoff",
        slot,
        to,
        ...(record === undefined || this.#coordinatorStartFailed ? {} : { parts: logRecordParts(record) }),
      });
    });
  }

  /**
   * A seat holder will host `slot`: answers the offer, or takes a vacant slot. `stamp`, `proof` and `mods` come from
   * `assessTakeover`'s `ready`. Returns false when it could not be sent (no `succession`, socket down): the caller retries.
   */
  hostClaim(
    slot: string,
    gen: number,
    claim: {
      stamp: HostLogStamp;
      proof?: HostLogProof;
      mods: readonly LobbyMod[];
      /** The room's campaign copy this claim's preflight approved (a campaign-bound room with a copy). */
      campaign?: { runId: string; rev: number };
    },
  ): boolean {
    if (!this.#model.succession) return false;
    return this.#trySay({
      ch: "room",
      kind: "host-claim",
      slot,
      gen,
      stamp: claim.stamp,
      ...(claim.proof ? { proof: claim.proof } : {}),
      mods: claim.mods,
      ...(claim.campaign ? { campaign: claim.campaign } : {}),
    });
  }

  /**
   * Epic: this device hosts the table `slot` as the room promoted it in place and its game is built and streaming, so the
   * room's reattach window for the claim ends (docs/host-migration.md 2.5). A socket that is down says nothing: its next
   * `hello` on the table token ends the window the same way.
   */
  hostReady(slot: string): void {
    if (!this.#model.succession || this.role !== "guest") return;
    this.#say({ ch: "room", kind: "host-ready", slot });
  }

  /**
   * Epic: forgets the table token the room sent for `slot` (a claimed table this device could not host), so no later
   * `hello` presents it. The caller gives the table back with `hostDecline`.
   */
  forgetTableToken(slot: string): void {
    if (delete this.#tokens[`${TABLE_KEY}${slot}`]) void this.#saveTokens();
  }

  /** The offered seat will not host `slot` (`why`: a short lowercase code). The offer is closed here at once. */
  hostDecline(slot: string, gen: number, why?: string): void {
    if (!this.#model.succession) return;
    this.#say({ ch: "room", kind: "host-decline", slot, gen, ...(why === undefined ? {} : { why }) });
    if (this.#model.clearHostOffer(slot)) this.#publish();
  }

  /** Shows or hides a seat's hand to the table; the room refuses a seat this device may not set. */
  showHand(seat: string, on: boolean): void {
    this.#say({ ch: "room", kind: "seat-show-hand", seat, on });
  }

  /**
   * Host: answers a seat holder's request (`RoomState.requests`); the caller has already done what an accepted one asks.
   * A request already gone (answered, or its asker left) is ignored.
   */
  answerRequest(id: string, accepted: boolean): void {
    if (!this.hosting) return;
    const request = this.#model.takeRequest(id);
    if (!request) return;
    this.#say({
      ch: "game",
      kind: "request-answer",
      table: this.hostedTable ?? FIRST_TABLE,
      to: request.from,
      accepted,
      ...(request.rid === undefined ? {} : { rid: request.rid }),
    });
    this.#publish();
  }

  /** Guest: asks the host to undo or change something (Host control rooms; the room refuses it in a Strict one). */
  askHost(what: "undo" | "adjust", note: string, bind?: UndoBinding): void {
    if (this.role !== "guest") return;
    const rid = this.#model.noteAsk(what);
    this.#say({
      ch: "game",
      kind: "request",
      table: this.#model.view,
      what,
      note: note.trim().slice(0, 140),
      rid,
      ...(bind
        ? {
            base: bind.base,
            target: bind.target,
            moves: bind.moves,
            ...(bind.epoch === undefined ? {} : { epoch: bind.epoch }),
          }
        : {}),
    });
    this.#publish();
  }

  /** Guest: dismisses the answer to my last request. */
  clearAsk(): void {
    this.#model.clearAsk();
    this.#publish();
  }

  /** Host: turns a proposal down (the engine worker's verdict); the room tells the proposer alone. */
  refuseProposal(to: string, reason: ProposalRefusal, base: number, pid?: number): void {
    if (!this.hosting) return;
    this.#say({
      ch: "game",
      kind: "proposal-refused",
      table: this.hostedTable ?? FIRST_TABLE,
      to,
      reason,
      base,
      ...(pid === undefined ? {} : { pid }),
    });
  }

  /**
   * Host: the log was cut back to `to`. An acceptance still held for a dropped socket names a command at or past the cut,
   * which no longer exists: sent later it would credit whatever is played at that position next, so it is forgotten.
   */
  dropHeldAcceptances(to: number): void {
    for (let i = this.#unsentAccepts.length - 1; i >= 0; i--) {
      if ((this.#unsentAccepts[i] as { base: number }).base >= to) this.#unsentAccepts.splice(i, 1);
    }
  }

  /** Host: tells a proposer its proposal was applied (the engine worker's verdict); the room tells the proposer alone. */
  acceptProposal(to: string, base: number, pid?: number): void {
    if (!this.hosting) return;
    const body: Body = {
      ch: "game",
      kind: "proposal-accepted",
      table: this.hostedTable ?? FIRST_TABLE,
      to,
      base,
      ...(pid === undefined ? {} : { pid }),
    };
    // A dropped socket loses it, and the proposer would then report a move that landed as unanswered: it is kept and
    // sent again on the next welcome, ahead of the publisher's catch-up of the log.
    if (!this.#trySay(body)) {
      this.#unsentAccepts.push(body);
      if (this.#unsentAccepts.length > MAX_UNSENT_ACCEPTS) this.#unsentAccepts.shift();
    }
  }

  /**
   * Sets the deck in a seat: a seat's holder sends their own, the host may send one for any seat (a preset the holder
   * can replace). Whatever the host said about the seat's old deck no longer applies. The room checks the size and
   * rate; its refusal shows as `state.refusal`.
   */
  chooseDeck(seat: string, deck: RoomDeck): void {
    this.#model.clearDeckProblem(seat);
    this.#say({ ch: "room", kind: "seat-deck", seat, deck });
    this.#publish();
  }

  /**
   * Host only: asks the room for every seat's full deck list and resolves with it, or null when the room did not answer
   * in time, the socket is down or this is not the host. A guest never gets another seat's list.
   */
  requestDecks(timeoutMs: number = DECKS_REPLY_MS): Promise<readonly SeatDeckEntry[] | null> {
    // The room's host, or an Epic table host (which gets its own table's seats only).
    if (!this.hosting || !this.#socket?.connected) return Promise.resolve(null);
    return new Promise((resolve) => {
      const waiter = {
        done: (decks: readonly SeatDeckEntry[] | null) => {
          this.#timers.clearTimer(waiter.timer);
          const at = this.#deckWaiters.indexOf(waiter);
          if (at >= 0) this.#deckWaiters.splice(at, 1);
          resolve(decks);
        },
        timer: this.#timers.setTimer(() => waiter.done(null), timeoutMs),
      };
      this.#deckWaiters.push(waiter);
      this.#say({ ch: "room", kind: "seat-decks-request" });
    });
  }

  /**
   * Host's Start: every seat's deck with its holder's facts from outside the game read now (Git Gud, Q48). The other
   * holders are asked (`fact-request`) and the decks fetched again until each has answered this very ask, for up to
   * `FACTS_WAIT_MS`. Only an answer to this ask is used: a holder who has not answered by then (offline, or their read
   * failed) says nothing, which reads as "did not win", never what they said before a game since. The seats this
   * device holds take its own history, read here. Null when the room did not hand the decks over.
   */
  async decksWithFacts(): Promise<readonly SeatDeckEntry[] | null> {
    if (!this.hosting || !this.#socket?.connected) return null;
    const now = this.#deps.now ?? Date.now;
    const req = (this.#factReq = Math.max(this.#factReq + 1, now()));
    const me = this.#model.state().me?.id;
    // The room asks the holders connected now: one away or reconnecting is not waited for (they read "did not win").
    const connected = (): Set<string> =>
      new Set(
        this.#model
          .state()
          .seats.flatMap((seat) => (seat.holder && seat.holderConnected && !seat.takenOver ? [seat.holder] : [])),
      );
    const askedHolders = connected();
    const asked = this.#trySay({ ch: "room", kind: "seat-facts-request", req });
    const deadline = now() + FACTS_WAIT_MS;
    let decks = await this.requestDecks();
    const waiting = (list: readonly SeatDeckEntry[]): boolean => {
      const still = connected();
      return list.some(
        (entry) =>
          entry.holder !== undefined &&
          entry.holder !== me &&
          askedHolders.has(entry.holder) &&
          still.has(entry.holder) &&
          entry.factReq !== req,
      );
    };
    while (asked && decks && waiting(decks) && now() < deadline && !this.#closed) {
      await new Promise<void>((done) => this.#timers.setTimer(done, FACTS_POLL_MS));
      // A lost reply mid-wait keeps the decks already in hand.
      // Each look waits no longer than the ask has left, so Start stays inside the main thread's own wait.
      decks = (await this.requestDecks(Math.max(FACTS_POLL_MS, deadline - now()))) ?? decks;
    }
    if (!decks) return null;
    const answered = decks.map((entry) => {
      if (entry.factReq === req || entry.wonPreviousGame === undefined) return entry;
      const { wonPreviousGame: _stale, ...rest } = entry;
      return rest;
    });
    return this.#withOwnFacts(answered);
  }

  #heldSeats(): readonly string[] {
    const me = this.#model.state().me?.id;
    return me
      ? this.#model
          .state()
          .seats.filter((seat) => seat.holder === me)
          .map((seat) => seat.id)
      : [];
  }

  /** The host's Start asked (`fact-request`): each seat I hold answers with my history, read now. */
  async #answerFacts(req: number): Promise<void> {
    const read = this.#deps.previousGameWon;
    if (!read) return;
    let won: boolean;
    try {
      won = await read();
    } catch {
      // Nothing said: the host's Start keeps what it last heard, or reads "did not win".
      return;
    }
    if (this.#closed) return;
    for (const seat of this.#heldSeats()) this.#say({ ch: "room", kind: "seat-fact", seat, won, req });
  }

  /** The decks with this device's own history, read now, on the seats it holds (the host's own seats, Q48). */
  async #withOwnFacts(decks: readonly SeatDeckEntry[]): Promise<readonly SeatDeckEntry[]> {
    const read = this.#deps.previousGameWon;
    const me = this.#model.state().me?.id;
    if (!read || !me || !decks.some((entry) => entry.holder === me)) return decks;
    let won: boolean;
    try {
      won = await read();
    } catch {
      return decks;
    }
    return decks.map((entry) => (entry.holder === me ? { ...entry, wonPreviousGame: won } : entry));
  }

  /** Host only: tells a seat's holder, and only them, why the host's engine refused their deck at Start. */
  refuseDeck(seat: string, code: DeckRefusalCode, reason: string): void {
    if (!this.hosting) return;
    this.#say({ ch: "room", kind: "deck-refused", seat, code, reason });
  }

  /** Host only: which setup step I am in. Ephemeral: the room relays it, keeps it in memory and never stores it. */
  hostActivity(step: HostActivityStep, scenario?: string): void {
    if (this.role !== "host") return;
    this.#say({ ch: "room", kind: "host-activity", step, ...(scenario ? { scenario } : {}) });
  }

  /** Host only: where my villain phase screen is. Ephemeral: the room relays it to the guests, memory only, never stored. */
  villainCursor(key: string, at: number, state: VillainCursorState): void {
    if (this.role !== "host") return;
    // The host of an Epic table leads that table; a standard room's host leads the first (only) one.
    this.#say({ ch: "room", kind: "villain-cursor", table: this.hostedTable ?? FIRST_TABLE, key, at, state });
  }

  /** Host only: the table the host picked (`null` clears it). Memory only in the room, never the lobby revision. */
  tablePlan(plan: TablePlan | null): void {
    if (this.role !== "host") return;
    this.#say({ ch: "room", kind: "table-plan", plan });
  }

  /** Host only (the organizer in an Epic room; the room refuses anyone else): asks everyone seated if they are ready (#1490). */
  readyCheckStart(): void {
    if (this.role !== "host") return;
    this.#say({ ch: "room", kind: "ready-check-start" });
  }

  /**
   * Host only (the organizer in an Epic room; the room refuses anyone else): puts a participant out of the room, and with
   * `block` keeps them out (a rejoin under another name from the same device, account or network is turned away too).
   */
  participantRemove(participant: string, block: boolean): void {
    if (this.role !== "host") return;
    this.#say({ ch: "room", kind: "participant-remove", participant, block });
  }

  /** Host only: lets everyone the room kept out come back. */
  participantsUnblock(): void {
    if (this.role !== "host") return;
    this.#say({ ch: "room", kind: "participants-unblock" });
  }

  /** A seat holder's answer to the running ready check `id`, for every seat they hold; they may change it until it ends. */
  readyCheckAnswer(id: number, answer: ReadyCheckAnswer): void {
    this.#say({ ch: "room", kind: "ready-check-answer", id, answer });
  }

  /** Host only: ends the running ready check `id`. */
  readyCheckCancel(id: number): void {
    if (this.role !== "host") return;
    this.#say({ ch: "room", kind: "ready-check-cancel", id });
  }

  /** Host only: the campaign run as JSON at revision `rev`; the room keeps the newest and relays it to everyone. */
  campaignCopy(runId: string, rev: number, record: string): void {
    if (this.role !== "host") return;
    this.#say({ ch: "room", kind: "campaign-copy", runId, rev, record });
  }

  /**
   * The host or a seat holder: which copy of the bound run this device holds (`null`: none). A device with no seat says
   * nothing (the room would refuse it).
   */
  campaignHave(runId: string, stamp: CampaignStamp | null, seatHint?: string): void {
    if (this.role !== "host" && this.#model.state().mySeats.length === 0) return;
    this.#say({ ch: "room", kind: "campaign-have", runId, stamp, ...(seatHint === undefined ? {} : { seatHint }) });
  }

  /** Host only: the between-scenarios state; the room keeps the latest and relays it to everyone. */
  campaignBetween(body: CampaignBody<"campaign-between">): void {
    if (this.role !== "host") return;
    this.#say({ ch: "room", ...body });
  }

  /** Guest only: a request for my own seat (the room stamps and relays it to the host). */
  campaignRequest(body: CampaignBody<"campaign-answer" | "campaign-edit" | "campaign-mark">): void {
    if (this.role === "host") return;
    this.#say({ ch: "room", ...body });
  }

  /** Host only: the answer to a guest's request. */
  campaignResult(body: CampaignBody<"campaign-result">): void {
    if (this.role !== "host") return;
    this.#say({ ch: "room", ...body });
  }

  chat(text: string, cid?: string): void {
    if (text.trim().length === 0) return;
    this.#say({ ch: "chat", kind: "say", text, ...(cid === undefined ? {} : { cid }) });
  }

  // -- a guest's feed ---------------------------------------------------------------------------------------------

  /** Guest: the watcher takes the room's game over `port`: first what has arrived, then everything as it comes. */
  follow(port: FeedPort, feedId?: number): void {
    this.unfollow();
    this.#feed = port;
    this.#feedId = feedId;
    port.onmessage = (event) => {
      if ((event.data as RoomFeedIn | undefined)?.kind === "resync") this.#sendSnapshot();
      else this.#sendSeatMessage(event.data);
    };
    port.start?.();
    this.#sendSnapshot();
    if (this.#socket && !this.#socket.connected) port.postMessage({ kind: "connection", connected: false });
  }

  /** A seated guest's proposal over the feed (`live/seat-protocol.ts`): sent to the room for the table's host to judge. */
  #sendSeatMessage(data: unknown): void {
    const message = seatFeedMessage(data);
    // The seat worker thinks it is in a one-table room: its proposal goes to the table it really follows.
    if (message) this.#say({ ...message, table: this.#model.view });
  }

  /** Closes the feed (`feedId`, when given, must be the open one: a closed old watch must not close its successor). */
  unfollow(feedId?: number): void {
    if (feedId !== undefined && feedId !== this.#feedId) return;
    const port = this.#feed;
    this.#feed = null;
    if (!port) return;
    port.onmessage = null;
    port.postMessage({ kind: "gone" });
    try {
      port.close();
    } catch {
      // already closed
    }
  }

  // -- internals --------------------------------------------------------------------------------------------------

  #fetch(): typeof fetch {
    return this.#deps.fetch ?? ((...args) => globalThis.fetch(...args));
  }

  /**
   * What the room holds of the hosted table, whole: its admission id, checkpoint and dirty/adjusted marks are how a
   * publisher tells its own game's table from another's (a resume must never be taken for the table it finds).
   */
  #tableInfo(): RoomTableState | undefined {
    const t = this.#model.tableInfo(this.hostedTable ?? FIRST_TABLE) ?? this.#model.table;
    return t
      ? {
          commands: t.commands,
          ended: t.ended,
          hasHeader: t.hasHeader,
          ...(t.gid !== undefined ? { gid: t.gid } : {}),
          ...(t.checkpoint !== undefined ? { checkpoint: t.checkpoint } : {}),
          ...(t.dirty ? { dirty: true as const } : {}),
          ...(t.adjusted ? { adjusted: true as const } : {}),
        }
      : undefined;
  }

  #offerTimer: ReturnType<typeof setTimeout> | null = null;
  #offerTimerUntil: number | null = null;

  #publish(): void {
    this.#deps.onState(this.state());
    this.#armOfferTimer();
  }

  /** Republishes when the open host offer lapses, so the published `hostOffer` clears on its own (#884). */
  #armOfferTimer(): void {
    const offer = this.#closed ? null : this.#model.hostOffer;
    if (offer?.until === this.#offerTimerUntil) return;
    if (this.#offerTimer !== null) clearTimeout(this.#offerTimer);
    this.#offerTimer = null;
    this.#offerTimerUntil = offer?.until ?? null;
    if (!offer) return;
    this.#offerTimer = setTimeout(
      () => {
        this.#offerTimer = null;
        this.#offerTimerUntil = null;
        this.#publish();
      },
      Math.max(0, offer.until - (this.#deps.now ?? Date.now)()) + 1,
    );
  }

  #fail(problem: RoomProblem): void {
    this.#mover.roomOver();
    this.#model.ended(problem);
    this.#publish();
  }

  #say(body: Body): void {
    this.#trySay(body);
  }

  #trySay(body: Body): boolean {
    return this.#socket?.send({ v: ROOM_PROTOCOL_VERSION, ...body } as ClientMessage) ?? false;
  }

  async #loadTokens(roomId: string): Promise<void> {
    const key = this.#deps.seatKey?.(roomId);
    if (key) await this.#loadSeatKey(key);
    await this.#loadDeviceKey(roomId);
    try {
      // Asked twice: a connection that stalled is opened again, and without the record the player comes back to no seat.
      const store = this.#deps.seatStore;
      const record = await store.load(roomId).catch(() => store.load(roomId));
      if (!record) return;
      // (A record too old is the sweep's to drop, in one step: another tab may just have saved to it.)
      if (seatTokensFresh(record, (this.#deps.now ?? Date.now)())) {
        this.#tokens = { ...record.tokens };
        this.#savedTokens = record.tokens;
      }
    } catch {
      // No stored seats: the player asks again.
    }
  }

  /** Whether they are saved. Never rejects: what could not be is still in memory. */
  #saveTokens(): Promise<boolean> {
    const roomId = this.#model.roomId;
    if (!roomId) return Promise.resolve(false);
    const save = async () => {
      // As they are by its turn: a token let go meanwhile is not put back over the one another tab has saved.
      const tokens = { ...this.#tokens };
      const savedAt = (this.#deps.now ?? Date.now)();
      const had = Object.fromEntries(
        Object.entries(this.#savedTokens).filter(([key, token]) => key in tokens || !this.#letGo.has(token)),
      );
      const stored = this.#deps.seatStore.save({ roomId, tokens, savedAt }, had);
      if (!(await this.#inTime(stored.then(() => true)))) return false;
      this.#savedTokens = tokens;
      return true;
    };
    // Tried twice: nothing else may come to be saved, and a page that slept through the first try gave it up on waking.
    const saved = this.#saving.then(async () => (await save()) || (await save()));
    this.#saving = saved;
    return saved;
  }

  /**
   * What the seat store answers, or null when it fails (full, blocked) or takes too long: a write that never ends must
   * not hold up the next. One that ends late after all still comes before the next in the store, which then makes its
   * changes again, as none of these counted as saved.
   */
  async #inTime<T>(stored: Promise<T>): Promise<T | null> {
    const { setTimer, clearTimer } = this.#timers;
    let timer: unknown;
    const late = new Promise<null>((resolve) => (timer = setTimer(() => resolve(null), SEAT_SAVE_MS)));
    const answer = await Promise.race([stored.catch(() => null), late]);
    clearTimer(timer);
    return answer;
  }

  #connect(roomId: string): void {
    const baseUrl = this.#deps.syncUrl;
    if (!baseUrl || this.#closed) return;
    let asked = false;
    /** This connection is the session's, and the room has not let it in yet. */
    const entering = (): boolean => this.#socket === socket && this.state().connection === "connecting";
    const over = (): void => this.#over(this.role === "host" ? "gone" : "not-found");
    const socket: RoomSocket = new RoomSocket({
      baseUrl,
      roomId,
      ...(this.#hostToken ? { token: this.#hostToken } : {}),
      caps: this.role === "host" ? HOST_CAPS : CAPS,
      name: this.#name,
      build: this.#deps.build,
      ...(this.#deps.device ? { device: this.#deps.device } : {}),
      ...(this.#deps.lang ? { lang: this.#deps.lang } : {}),
      seatTokens: () =>
        Object.entries(this.#tokens)
          .filter(([key]) => !key.startsWith(TABLE_KEY))
          .map(([, token]) => token),
      seatKey: () => {
        this.#mover.connecting(this.#seatKey !== null);
        return this.#seatKey;
      },
      deviceKey: () => this.#deviceKey,
      seatCode: () => this.#mover.helloCode(),
      roomTicket: () => {
        const ticket = this.#roomTicket.current();
        // A hello that carries no ticket cannot have its ticket refused: its refusal is not a wrong password.
        if (ticket === null) this.#ticketFresh = false;
        return ticket;
      },
      tableTokens: () =>
        Object.entries(this.#tokens)
          .filter(([key]) => key.startsWith(TABLE_KEY))
          .map(([, token]) => token),
      deps: this.#timers,
      onConnection: (connected) => {
        if (this.#socket === socket && connected) this.#ticketFresh = false;
        if (this.#socket !== socket || connected) return;
        this.#model.dropped();
        this.#followSent = "";
        this.#hooks?.onDisconnected();
        this.#feed?.postMessage({ kind: "connection", connected: false });
        this.#publish();
      },
      onMessage: (message) => {
        if (this.#socket === socket) this.#onMessage(message);
      },
      onLatency: (ms) => {
        if (this.#socket === socket && this.#model.latency(ms)) this.#publish();
      },
      onReplaced: () => this.#over("replaced"),
      onBlocked: (scope) => {
        if (this.#socket === socket) this.#over(scope === "room" ? "blocked-room" : "blocked");
      },
      onRetry: () => {
        // Asked once on the way in, so a room that is gone is said at once, not after every try.
        if (asked || !entering()) return;
        asked = true;
        void this.#roomStands(roomId).then((stands) => {
          if (stands === false && entering()) over();
        });
      },
      onGone: (why) => {
        if (why === "no-room" || !entering()) return over();
        // Nothing got through to the room. It is gone only if the server says so: one that is down may have it again.
        void this.#roomStands(roomId).then((stands) => {
          if (!entering()) return;
          if (stands === false || !this.code) over();
          else this.#over("unavailable");
        });
      },
      onLocked: (locked) => {
        if (this.#socket === socket) this.#lock(locked);
      },
    });
    this.#socket = socket;
    this.#publish();
    socket.connect();
  }

  /** Whether the room still has its code, by asking the server; null when it doesn't say, or the code isn't known. */
  async #roomStands(roomId: string): Promise<boolean | null> {
    const baseUrl = this.#deps.syncUrl;
    const code = this.code;
    if (!baseUrl || !code) return null;
    const resolve = this.#deps.resolveRoomCode ?? defaultResolveRoomCode;
    const result = await resolve({ baseUrl, fetch: this.#fetch(), access: this.#access }, code);
    // Codes are used again: another room's means this one is closed.
    if (result.ok) return result.roomId === roomId;
    return result.failure === "not-found" ? false : null;
  }

  /**
   * The room is locked (#1454) and `hello` brought no ticket, or one it no longer takes (it lapsed, or the password
   * changed): the door is gone through with the password the player typed, or the player is asked (`roomPasswordAsk`) when
   * none is remembered. The socket is closed here, before the room's own close makes it retry the same hello.
   */
  #roomLocked(): void {
    const roomId = this.#model.roomId;
    // A ticket got for this very connection and still refused: the password changed in between, or the room does not
    // honour it. Going back to the door would loop, so the player is asked again instead.
    const refusedFresh = this.#ticketFresh;
    this.#ticketFresh = false;
    this.#roomTicket.clear();
    this.#socket?.close();
    this.#socket = null;
    if (refusedFresh) this.#roomPassword = null;
    if (this.#roomPassword === null || !roomId) {
      this.#model.setBusy(false);
      this.#model.setPasswordAsk(refusedFresh ? "wrong" : "ask");
      this.#publish();
      return;
    }
    void this.#goThroughDoor(roomId);
  }

  /**
   * Gives the remembered password to the room's door and connects with the ticket it answers (#1454). Busy answers are
   * waited out a few times (the lobby says so), then the join ends busy; a wrong password asks the player again; too many
   * tries end the join; no such room, a server that has switched rooms off, or no answer end it as those do.
   */
  async #goThroughDoor(roomId: string): Promise<void> {
    const baseUrl = this.#deps.syncUrl;
    const password = this.#roomPassword;
    if (!baseUrl || password === null || this.#closed) return;
    const walk = ++this.#doorWalk;
    const current = (): boolean => walk === this.#doorWalk && !this.#closed;
    const deps = { fetch: this.#fetch(), access: this.#access };
    const { setTimer, clearTimer } = this.#timers;
    const outcome = await passDoor({
      knock: () => knockAtDoor(deps, baseUrl, roomId, password),
      wait: (ms) =>
        new Promise<void>((resolve) => {
          const timer = setTimer(resolve, ms);
          this.#stopDoorWait = () => {
            clearTimer(timer);
            resolve();
          };
        }),
      alive: current,
      random: this.#timers.random,
      now: () => (this.#deps.now ?? Date.now)(),
      onBusy: (busy) => {
        if (!current()) return;
        this.#model.setBusy(busy);
        this.#publish();
      },
    });
    this.#stopDoorWait = null;
    if (!current()) return;
    switch (outcome.kind) {
      case "ticket":
        this.#roomTicket.hold(outcome.ticket);
        this.#ticketFresh = true;
        this.#connect(roomId);
        return;
      case "server-password": {
        // The server's own password (not the room's) stands in the way: wait for it as the socket does, then knock again.
        await new Promise<void>((resolve) => {
          const stop = onceEntered(this.#access, baseUrl, outcome.refused, resolve);
          this.#stopWaiting = () => {
            stop();
            resolve();
          };
          this.#lock(true);
        });
        if (!current()) return;
        this.#stopWaiting = null;
        this.#lock(false);
        return this.#goThroughDoor(roomId);
      }
      case "blocked":
        return this.#over("blocked");
      case "wrong-password":
        this.#roomPassword = null;
        this.#model.setPasswordAsk("wrong");
        this.#publish();
        return;
      case "rate-limited":
        return this.#over("rate-limited");
      case "room-busy":
        return this.#over("room-busy");
      case "disabled":
        return this.#over("disabled");
      case "not-found":
        return this.#over(this.role === "host" ? "gone" : "not-found");
      case "unavailable":
        return this.#over("unavailable");
      case "cancelled":
        return;
    }
  }

  /**
   * The player's answer to the question: the password they typed, or null when they backed out (the room then ends for them
   * as a refused join does). Without a question open it does nothing.
   */
  enterRoomPassword(password: string | null): void {
    // The host's own question, before its room exists (#1454): the answer goes to the create call waiting for it.
    if (this.#model.state().roomPasswordAsk === "create") {
      this.#answerCreate?.(password === "" ? null : password);
      return;
    }
    const roomId = this.#model.roomId;
    if (this.#closed || !roomId || !this.#model.state().roomPasswordAsk) return;
    if (password === null || password === "") {
      this.#over("room-password");
      return;
    }
    this.#roomPassword = password;
    this.#model.setPasswordAsk(null);
    this.#publish();
    void this.#goThroughDoor(roomId);
  }

  /**
   * The host is asked for a password for the room it is opening (`roomPasswordAsk` `create`): resolves with what it typed,
   * or null when it backed out (or the session was left while the question stood).
   */
  #chooseRoomPassword(): Promise<string | null> {
    return new Promise<string | null>((resolve) => {
      const done = (password: string | null): void => {
        this.#answerCreate = null;
        this.#stopWaiting = null;
        this.#model.setPasswordAsk(null);
        this.#publish();
        resolve(password);
      };
      this.#answerCreate = done;
      this.#stopWaiting = () => done(null);
      this.#model.setPasswordAsk("create");
      this.#publish();
    });
  }

  /** Nothing more will come from the room: say why, stop the socket and the game's stream. */
  #over(problem: RoomProblem): void {
    // A guest whose room was closed, or who was taken out of it (not one that was replaced or is gone), keeps the game it
    // holds: the log is complete.
    if (this.role === "guest" && (problem.startsWith("closed-") || isShutOut(problem)) && !this.#closed) {
      // The guest's own table (in an Epic room, the one this device follows) is the game it keeps.
      const game = this.#mirrorOf(this.#model.view).salvage();
      if (game) this.#deps.onSalvage?.(game);
    }
    this.#mover.roomOver();
    this.#model.ended(problem);
    this.#answerDecks(null);
    this.#socket?.close();
    this.#socket = null;
    const hooks = this.#hooks;
    this.#hooks = null;
    this.#clearGapTimer();
    this.#cancelCoordinatorRetry();
    this.#coordinator?.dispose();
    // The room is gone or ended for good: its pod log has nothing left to resume (a replaced socket keeps it).
    const epicRoom = this.#model.roomId;
    if (this.role === "host" && epicRoom && (problem === "gone" || problem.startsWith("closed-")))
      void this.#deps.epicStore?.clear(epicRoom).catch(() => {});
    // A closed room (or being taken out of it) already reached the watcher as a `closed` message; any other end tells it to
    // stop following.
    this.#feed?.postMessage(
      problem.startsWith("closed-") || problem === "removed"
        ? { kind: "connection", connected: false }
        : { kind: "gone" },
    );
    this.#publish();
    hooks?.onEnded(problem);
  }

  /**
   * The pod channel (Epic rooms). The organizer's coordinator takes the table hosts' events; a table host's link takes the
   * organizer's answers and state; everyone's model takes the shared state.
   */
  #onPod(message: Extract<ServerMessage, { ch: "pod" }>): void {
    if (message.kind === "log-handoff") {
      this.#onLogHandoff(message);
      return;
    }
    if (message.kind === "event") {
      if (this.role !== "host") return;
      const { table, seq, event } = message;
      this.#receivePod(table, seq, event);
      return;
    }
    if (message.kind === "state" && this.role !== "host" && this.#model.onMessage(message)) this.#publish();
    this.#hooks?.onMessage(message);
  }

  // -- the organizer's planned hand-off (#884, docs/host-migration.md 2.11, answer 3A) ---------------------------------------

  /**
   * The room's state for `@organizer`, seen by the organizer: `handing-over` freezes the pod and sends the coordinator's
   * record to the offered seat; anything else ends a freeze. A generation past the frozen one means the hand-off committed:
   * what was held is not replayed (this session is about to be swapped for a guest one, and the tables re-send it).
   */
  #onOrganizerState(state: string, gen: number): void {
    const freeze = this.#podFreeze;
    if (state === "handing-over") {
      // Told again for the same offer: the successor reconnected, so it holds none of what was sent.
      if (freeze?.gen === gen) this.#resendHandoff();
      else void this.#beginHandoff(gen);
      return;
    }
    if (freeze) this.#endFreeze(gen > freeze.gen);
  }

  async #beginHandoff(gen: number): Promise<void> {
    this.#cancelHandoffSend();
    this.#heldPod = [];
    this.#podFreeze = { gen };
    // The coordinator is started (restoring its saved log) if it has not been: what is sent is what a reload would hold.
    await this.#withCoordinator(() => {});
    if (this.#podFreeze?.gen !== gen || this.#closed) return;
    if (this.#coordinatorStartFailed) {
      // Its log cannot be read: handing over from nothing would lose it. The offer lapses and the pod thaws.
      this.#endFreeze(false);
      return;
    }
    const parts = splitLogRecord(this.#coordinator?.snapshot() ?? null, gen);
    if (!parts) {
      this.#endFreeze(false);
      return;
    }
    this.#handoffAll = parts;
    this.#handoffResends = 0;
    this.#sendHandoffStream();
  }

  /** Queues the whole record, from its first part, at the start of the parts' own burst (a little under the room's). */
  #sendHandoffStream(burst: number = LOG_HANDOFF_BURST - 4): void {
    this.#cancelHandoffSend();
    this.#handoffQueue = [...this.#handoffAll];
    this.#handoffBurst = burst;
    this.#sendHandoffParts();
  }

  /**
   * The record has to go again: a part was refused (`rate-limited`), or the successor reconnected mid-transfer and what it
   * held is gone. The receiver and the room's count take a part twice, so the whole stream is simply sent once more. A
   * bounded number of times, so a room that keeps refusing cannot make it loop within the offer.
   */
  #resendHandoff(refused = false): void {
    if (!this.#podFreeze || this.#handoffAll.length === 0 || this.#handoffResends >= 4) return;
    this.#handoffResends += 1;
    // After a refusal the room's bucket is empty: the parts go at its steady rate, from none in hand. After a reconnect it
    // is untouched, so the stream starts with a burst again.
    this.#sendHandoffStream(refused ? 0 : LOG_HANDOFF_BURST - 4);
  }

  #sendHandoffParts(): void {
    const socket = this.#socket;
    while (this.#handoffQueue.length > 0 && this.#handoffBurst >= 1 && socket) {
      const part = this.#handoffQueue[0] as LogHandoffPart;
      if (!socket.send({ v: ROOM_PROTOCOL_VERSION, ch: "pod", kind: "log-handoff", ...part })) break;
      this.#handoffQueue.shift();
      this.#handoffBurst -= 1;
    }
    if (this.#handoffQueue.length === 0 || this.#handoffTimer !== null) return;
    // The room's pod limit is a burst, then a steady rate: one part a tick, a little slower than it.
    this.#handoffTimer = this.#timers.setTimer(
      () => {
        this.#handoffTimer = null;
        this.#handoffBurst = Math.max(this.#handoffBurst, 0) + 1;
        this.#sendHandoffParts();
      },
      Math.ceil(1000 / LOG_HANDOFF_PER_SECOND) + 10,
    );
  }

  #cancelHandoffSend(): void {
    if (this.#handoffTimer !== null) this.#timers.clearTimer(this.#handoffTimer);
    this.#handoffTimer = null;
    this.#handoffQueue = [];
  }

  /** The freeze is over: the coordinator is fed again (the held events in order) unless the hand-off committed. */
  #endFreeze(committed: boolean): void {
    this.#cancelHandoffSend();
    this.#podFreeze = null;
    this.#handoffAll = [];
    const held = this.#heldPod;
    this.#heldPod = [];
    if (committed) return;
    for (const h of held) this.#receivePod(h.table, h.seq, h.event as Parameters<EpicCoordinator["receive"]>[2]);
  }

  /** A part of the outgoing organizer's record, offered to this device: saved once whole, then the offer can be claimed. */
  #onLogHandoff(message: Extract<ServerMessage, { ch: "pod"; kind: "log-handoff" }>): void {
    if (this.role !== "guest" || this.#model.hostOffer?.slot !== ORGANIZER_SLOT) return;
    const before = this.#handoffIn.snap;
    const result = this.#handoffIn.add(message);
    // Another snapshot of the record began: what was saved from the first is not the record to claim with.
    if (this.#handoffIn.snap !== before) this.#handoffSaved = null;
    const saved = this.#handoffSaved;
    if (result && !(saved?.gen === result.gen && saved.snap === result.snap)) void this.#saveHandoff(result);
  }

  async #saveHandoff(result: LogHandoffResult): Promise<void> {
    const store = this.#deps.epicStore;
    const roomId = this.#model.roomId;
    if (!store || !roomId) return;
    try {
      // A record of another room is nobody's to restore; an empty one clears whatever an earlier game left here.
      if (result.record && result.record.roomId !== roomId) return;
      if (result.record) await store.save({ ...result.record, savedAt: (this.#deps.now ?? Date.now)() });
      else await store.clear(roomId);
    } catch {
      return;
    }
    if (this.#closed) return;
    if (this.#handoffIn.snap !== result.snap) return;
    this.#handoffSaved = { gen: result.gen, snap: result.snap };
    this.#deps.onHandoff?.();
  }

  /** Successor: the offered organizer record (generation `gen`) is whole and saved on this device. */
  podHandoffReady(gen: number): boolean {
    return this.#handoffSaved?.gen === gen;
  }

  /**
   * Old organizer: keep the pod log until the room shows generation `gen` (or later) `present`, then clear it. The
   * successor may never arrive; the room then gives the role back (`takeBackOrganizer`), and the log is still here.
   */
  clearPodLogWhenPresent(gen: number): void {
    this.#podClearAt = gen;
  }

  /**
   * The role was handed over and the successor has not shown yet (the pod log is being kept for a resume), and `gen` is a
   * generation the room made after that hand-off: a token of it is the room giving the role back.
   */
  canTakeBack(gen: number): boolean {
    return this.#podClearAt !== null && gen > this.#podClearAt;
  }

  /** The room gave the organizer role back to this device: the log it kept is the one to resume from. */
  takeBackOrganizer(): void {
    this.#podClearAt = null;
  }

  /** The pod log this device holds for the room is no use now (it handed the organizer role over). */
  clearPodLog(): void {
    const roomId = this.#model.roomId;
    const store = this.#deps.epicStore;
    if (!roomId || !store) return;
    // After a coordinator's own save that may still be under way, or it would write the record back.
    const written = this.#coordinator?.flushed() ?? Promise.resolve();
    void written.then(() => store.clear(roomId)).catch(() => {});
  }

  /** The table host token this session holds for `slot`, or null. Only the controller reads it, to write its record. */
  tableTokenOf(slot: string): string | null {
    return this.#tokens[`${TABLE_KEY}${slot}`] ?? null;
  }

  /** A seat holder's proposal: the engine worker judges it, with the players behind the seats the room named. */
  #onProposal(message: Extract<ServerMessage, { kind: "proposal" }>): void {
    const onProposal = this.#hooks?.onProposal;
    if (!onProposal) {
      // No game attached to judge it (a reload, or the stream ended): the proposer keeps following the log.
      this.refuseProposal(message.from, "stale", message.base, message.pid);
      return;
    }
    onProposal({
      from: message.from,
      players: this.#model.playersOfSeats(message.seats),
      command: message.command,
      base: message.base,
      ...(message.pid === undefined ? {} : { pid: message.pid }),
      ...(message.stamp === undefined ? {} : { stamp: message.stamp }),
    });
  }

  #onMessage(message: ServerMessage): void {
    if (message.ch === "room" && message.kind === "welcome" && this.role === "host" && message.you.role !== "host") {
      if (this.#deps.onDemoted && message.caps.includes("succession")) {
        // The room honours hand-over, so a token it no longer knows was revoked by a commit: this device was demoted.
        this.#deps.onDemoted();
        return;
      }
      // A token the room no longer honours silently joins as a watcher: this room is not ours to stream into.
      this.#over("gone");
      return;
    }
    if (
      message.ch === "room" &&
      message.kind === "welcome" &&
      this.role === "guest" &&
      message.you.role !== "host" &&
      Object.keys(this.#tokens).some((key) => key.startsWith(TABLE_KEY))
    ) {
      // Table host tokens the room no longer honours: this device hosts no table any more.
      for (const key of Object.keys(this.#tokens)) if (key.startsWith(TABLE_KEY)) delete this.#tokens[key];
      void this.#saveTokens();
      const hooks = this.#hooks;
      this.#hooks = null;
      hooks?.onEnded("gone");
    }
    if (message.ch === "room" && message.kind === "sealed") {
      // Only the host's own reveal answer, never a state: the scenarios leave this worker once, to the main thread.
      if (this.role === "host")
        this.#deps.onSealed?.({ registration: message.registration, resistance: message.resistance }, message.rev ?? 0);
      return;
    }
    if (message.ch === "room" && message.kind === "welcome" && this.#pendingScenario) {
      const { team, scenario } = this.#pendingScenario;
      this.#pendingScenario = null;
      this.submitScenario(team, scenario);
    }
    if (message.ch === "room" && message.kind === "table-host-token") {
      // Private to this device: kept and presented as `hello.tableTokens`, never shown. It makes this device a host.
      this.#tokens[`${TABLE_KEY}${message.table}`] = message.token;
      void this.#saveTokens();
      return;
    }
    if (message.ch === "room" && message.kind === "host-token") {
      // Private to this device and never kept here: it goes to the controller once, which keeps it with the claimed game.
      // A token for a generation older than the held slot's is stale: the slot has moved on.
      const held = this.#model.hostSlot(message.slot);
      if (this.#model.succession && !(held && message.gen < held.gen))
        this.#deps.onHost?.({ kind: "room-host-token", slot: message.slot, gen: message.gen, token: message.token });
      return;
    }
    if (message.ch === "pod") {
      this.#onPod(message);
      return;
    }
    if (message.ch === "room" && message.kind === "seat-token") {
      // Private to this device: kept and presented on the next hello, never shown. (A seat opened again says which of the
      // secrets shown did it, most often the one already kept here.)
      if (this.#tokens[message.seat] === message.token && this.#savedTokens[message.seat] === message.token) return;
      this.#tokens[message.seat] = message.token;
      void this.#saveTokens();
      return;
    }
    if (message.ch === "room" && message.kind === "seat-decks") {
      // The full lists are for the host's Start only: handed to the waiting caller, never kept in the state.
      if (this.hosting) this.#answerDecks(message.decks);
      return;
    }
    if (
      message.ch === "room" &&
      (message.kind === "campaign-answer" ||
        message.kind === "campaign-edit" ||
        message.kind === "campaign-mark" ||
        message.kind === "campaign-result")
    ) {
      this.#deps.onCampaign?.(message);
      return;
    }
    if (message.ch === "room" && message.kind === "fact-request") {
      void this.#answerFacts(message.req);
      return;
    }
    if (message.ch === "room" && message.kind === "refused" && message.reason === "room-password") {
      this.#roomLocked();
      return;
    }
    if (this.#mover.takeRefusal(message)) return;
    if (message.ch === "room" && message.kind === "seat-moved") {
      // Spent, unless another tab of this browser took the seats with the claim secret this one had.
      for (const seat of message.seats) this.#leaveToken(seat);
    }
    if (message.ch === "room" && message.kind === "refused" && this.role === "guest")
      this.#deps.onRefused?.(message.reason);
    if (message.ch === "room" && message.kind === "refused" && SEAT_REFUSED_TO_CLOSE.has(message.reason)) {
      this.#model.onMessage(message);
      this.#over(message.reason === "full" ? "full" : "no-name");
      return;
    }
    if (this.hosting && message.ch === "game" && message.kind === "proposal") {
      this.#onProposal(message);
      return;
    }
    if (this.hosting && message.ch === "game" && message.kind === "request") {
      // The room refuses requests in a Strict room itself; one that slips through is declined, never listed.
      if (!askAllowedOf(message.what, this.#model.state().settings)) {
        this.#say({
          ch: "game",
          kind: "request-answer",
          table: this.hostedTable ?? FIRST_TABLE,
          to: message.from,
          accepted: false,
          ...(message.rid === undefined ? {} : { rid: message.rid }),
        });
        return;
      }
    }
    // A new offer of the organizer slot is a new transfer: what an earlier, lapsed one left is not this one's record.
    if (message.ch === "room" && message.kind === "host-offer" && message.slot === ORGANIZER_SLOT) {
      this.#handoffIn.clear();
      this.#handoffSaved = null;
    }
    this.#settleRules(message);
    const changed = this.#model.onMessage(message);
    if (message.ch === "room" && message.kind === "lobby") this.#takeClaimed();
    if (message.ch === "room") this.#mover.onMessage(message, this.#moveFacts());
    if (
      this.#podClearAt !== null &&
      message.ch === "room" &&
      message.kind === "host-state" &&
      message.slot === ORGANIZER_SLOT &&
      message.state === "present" &&
      message.gen >= this.#podClearAt
    ) {
      this.#podClearAt = null;
      this.clearPodLog();
    }
    // A part the room refused for its rate: the record is sent again once the bucket has refilled.
    if (
      this.role === "host" &&
      message.ch === "room" &&
      message.kind === "refused" &&
      message.reason === "rate-limited" &&
      this.#podFreeze &&
      this.#handoffAll.length > 0
    ) {
      this.#resendHandoff(true);
    }
    if (
      this.role === "host" &&
      message.ch === "room" &&
      message.kind === "host-state" &&
      message.slot === ORGANIZER_SLOT
    ) {
      this.#onOrganizerState(message.state, message.gen);
    }
    if (message.ch === "room" && message.kind === "host-changed" && changed) {
      this.#deps.onHost?.({
        kind: "room-host-changed",
        slot: message.slot,
        gen: message.gen,
        host: message.host,
        ...(message.hostSeat === undefined ? {} : { hostSeat: message.hostSeat }),
        mine: message.host === this.#model.meId,
      });
    }
    if (
      this.role === "host" &&
      ((message.ch === "room" && message.kind === "table") || (message.ch === "game" && message.kind === "end"))
    )
      this.#refreshCoordinator();
    if (message.ch === "room" && message.kind === "lobby") {
      this.#awaitingLobby = false;
      this.#pruneTokens();
      this.#syncView();
      this.#syncFollow();
      // A request the lobby no longer lists (the room woke from hibernation and forgot it; the socket survives that, so
      // there is no welcome) is sent again. A denied one was told to us (`seat-denied`) and is no longer wanted.
      for (const seat of this.#model.lostRequests()) this.#say({ ch: "room", kind: "seat-request", seat });
    }
    if (this.role === "host" && message.ch === "room" && message.kind === "welcome") {
      // The organizer is back (or new): a new epoch makes every table host sync again and re-send what the room dropped
      // while it was away; its coordinator, when it has state, says so to everyone.
      this.#epochToAnnounce = true;
      void this.#withCoordinator(() => {});
    }
    if (this.role === "host" && message.ch === "room" && message.kind === "lobby" && this.#epic()) {
      void this.#withCoordinator((coordinator) => coordinator.broadcast());
    }
    if (message.ch === "room" && (message.kind === "welcome" || message.kind === "roster")) {
      // Who runs which table can change with the roster (a promotion to table host): the view and follow follow it.
      if (message.kind === "welcome") {
        this.#followSent = "";
        this.#awaitingLobby = true;
      }
      if (!this.#awaitingLobby) this.#syncView();
      this.#syncFollow();
    }
    if (this.canWatch) this.#guestMessage(message);
    if (this.hosting && message.ch === "room" && message.kind === "welcome") {
      // Only what went out is dropped: a socket that fails mid-flush keeps that acceptance and the rest for the next one.
      let sent = 0;
      while (sent < this.#unsentAccepts.length && this.#trySay(this.#unsentAccepts[sent]!)) sent++;
      this.#unsentAccepts.splice(0, sent);
      this.#hooks?.onWelcome(this.#tableInfo());
    }
    this.#hooks?.onMessage(message);
    if (message.ch === "room" && message.kind === "closed") {
      this.#over(this.#model.state().problem ?? "closed-ended");
      return;
    }
    if (changed) this.#publish();
  }

  /** A token whose seat I do not hold any more (released, taken back, never honoured) is dropped. */
  #pruneTokens(): void {
    const lobby = this.#model.lobby;
    const me = this.#model.meId;
    if (!lobby || !me) return;
    let dropped = false;
    const here = new Set(this.#model.state().participants.map((p) => p.id));
    for (const seat of Object.keys(this.#tokens)) {
      if (seat === CLAIM_KEY) continue;
      if (seat.startsWith(TABLE_KEY)) {
        // A table host token whose table another host took over (or that has none now) is of no more use.
        const table = lobby.tables?.find((t) => `${TABLE_KEY}${t.id}` === seat);
        if (lobby.tables !== undefined && (!table || (table.host !== undefined && table.host !== me))) {
          delete this.#tokens[seat];
          dropped = true;
        }
        continue;
      }
      // A seat whose holder is someone not connected may still carry my token's hash (a rejoin the room could not
      // save), so only a free seat, a missing seat or one held by a connected other is a seat I have lost.
      // Keeping that token is on purpose (a not-saved rejoin): the room matches the hash, so a token that is not the
      // seat's current one is refused there, and a kept stale token costs nothing.
      const held = lobby.seats.some((s) => s.id === seat && (s.holder === me || (s.holder && !here.has(s.holder))));
      if (held) continue;
      if (lobby.seats.some((s) => s.id === seat && s.holder)) this.#leaveToken(seat);
      else {
        delete this.#tokens[seat];
        dropped = true;
      }
    }
    if (dropped) void this.#saveTokens();
  }

  /**
   * Forgets a token here but not in the store: whoever sits there now may be another tab of this browser, which opened the
   * seat with that very token and reads it from the same record on its next reload.
   */
  #leaveToken(seat: string): void {
    const token = this.#tokens[seat];
    if (token !== undefined) this.#letGo.add(token);
    delete this.#tokens[seat];
  }

  /**
   * A claim's secret goes to the seats it opened. Its answer may have been lost, but the room names the secret that opened
   * each seat before the lobby that shows it here. A room server from before it did leaves it to the lobby: a seat of mine
   * that no other token accounts for came by the claim.
   */
  #takeClaimed(): void {
    const claim = this.#tokens[CLAIM_KEY];
    if (claim === undefined) return;
    const came = this.#moveFacts().mySeats.filter((seat) => (this.#tokens[seat] ?? claim) === claim);
    if (came.length === 0) return;
    for (const seat of came) this.#tokens[seat] = claim;
    delete this.#tokens[CLAIM_KEY];
    void this.#saveTokens();
    this.#mover.seatsCame(came);
  }

  /**
   * One secret until it has opened a seat: an unanswered claim may have been stored, so the next one reuses it, also after
   * a reload or from another tab. The store decides, not this tab's memory: what it no longer has, another tab has spent.
   * Null when this device could not save it: a claim sent then could leave the seat with a secret that nobody has after a
   * reload.
   */
  #claimToken(): Promise<string | null> {
    return this.#inTime(this.#keptClaimToken());
  }

  #keptClaimToken(): Promise<string | null> {
    const roomId = this.#model.roomId;
    if (!roomId) return Promise.resolve(null);
    const kept = this.#saving.then(async () => {
      const now = (this.#deps.now ?? Date.now)();
      const token = await this.#inTime(this.#deps.seatStore.keep(roomId, CLAIM_KEY, newClaimToken(), now));
      if (token === null || this.#model.roomId !== roomId) return null;
      this.#tokens[CLAIM_KEY] = token;
      this.#savedTokens = { ...this.#savedTokens, [CLAIM_KEY]: token };
      return token;
    });
    this.#saving = kept;
    return kept;
  }

  async #loadSeatKey(key: Promise<string | null>): Promise<void> {
    try {
      this.#seatKey = await key;
    } catch {
      this.#seatKey = null;
    }
  }

  /** Never rejects: a device whose key cannot be made still joins, only without one. */
  async #loadDeviceKey(roomId: string): Promise<void> {
    try {
      this.#deviceKey = (await this.#deps.deviceKey?.(roomId)) ?? null;
    } catch {
      this.#deviceKey = null;
    }
  }

  #guestMessage(message: ServerMessage): void {
    if (message.ch === "room" && message.kind === "welcome") {
      // A reconnect: the room sends the whole log again, which resets the mirror.
      this.#feed?.postMessage({ kind: "connection", connected: true });
    }
    // A hand-over's epoch carrier with a `floor` is epoch-only here: it never cuts a follower's log, since a follower may
    // hold more than the winner claimed and must keep it in case the winner never publishes (the winner's first `log`
    // replaces it). The mirror and the feed see it as a rewind past anything they hold, which they ignore.
    if (message.ch === "game" && message.kind === "rewind" && message.floor !== undefined) {
      message = { ...message, to: Number.MAX_SAFE_INTEGER };
    }
    if (message.ch === "game" && "table" in message) {
      const result = this.#mirrorOf(message.table).apply(message);
      // The mirror's epoch is the epoch of the log it actually applied. A `rewind` the mirror could not take (it holds
      // fewer commands than the cut) leaves its epoch behind, so a claim from it is not mistaken for the room's current
      // log. A rewind to exactly the held count cuts nothing and is accepted.
      const mirror = this.#mirrorOf(message.table);
      const sameCut = message.kind === "rewind" && mirror.has && message.to === mirror.count;
      const epoch = message.kind === "log" || message.kind === "rewind" ? message.epoch : undefined;
      // A carrier that names a longer log than the room recovered (`floor`): a mirror holding at least what the room vouches
      // for takes the epoch and keeps its whole log; one holding fewer is left behind.
      const floored =
        message.kind === "rewind" && message.floor !== undefined && mirror.has && mirror.count >= message.floor;
      const tookEpoch = epoch !== undefined && (result === "applied" || sameCut || floored);
      if (tookEpoch) this.#epochs.set(message.table, epoch);
      if ((result === "applied" || tookEpoch) && message.table === this.#model.view && this.#model.hostOffer)
        this.#deps.onMirror?.();
      if (result === "gap") {
        // Not a log this side can follow: the room sends a fresh one on the next connection.
        this.#reconnect();
        return;
      }
    }
    // The watcher follows the game and who is in the room; chat, the lobby and tokens are the lobby's own.
    if (message.ch === "game" || (message.ch === "room" && FEED_ROOM_KINDS.has(message.kind))) {
      const aliased = aliasTable(message, this.#model.view, FIRST_TABLE);
      if (aliased) this.#feed?.postMessage({ kind: "server", message: aliased });
    }
  }

  /**
   * Drops the socket and connects again after a backoff (a new hello): the room answers with the whole log. Repeated
   * gaps wait longer each time (the socket's own schedule, capped), so a room that keeps sending bad batches is not hammered.
   */
  #reconnect(): void {
    const roomId = this.#model.roomId;
    this.#socket?.close();
    this.#socket = null;
    for (const mirror of this.#mirrors.values()) mirror.clear(true);
    // The fresh `log` the room sends on the new connection names the epoch again.
    this.#epochs.clear();
    this.#model.dropped();
    this.#publish();
    this.#feed?.postMessage({ kind: "connection", connected: false });
    if (!roomId || this.#closed || this.#gapTimer !== null) return;
    // A gap long after the last one starts the schedule again; gaps close together climb it.
    const now = (this.#deps.now ?? Date.now)();
    if (now - this.#lastGapAt > RECONNECT_CAP_MS) this.#gapAttempt = 0;
    this.#lastGapAt = now;
    this.#gapTimer = this.#timers.setTimer(
      () => {
        this.#gapTimer = null;
        if (!this.#closed && !this.#socket) this.#connect(roomId);
      },
      reconnectDelay(this.#gapAttempt++, this.#timers.random),
    );
  }

  #answerDecks(decks: readonly SeatDeckEntry[] | null): void {
    for (const waiter of [...this.#deckWaiters]) waiter.done(decks);
  }

  #clearGapTimer(): void {
    if (this.#gapTimer === null) return;
    this.#timers.clearTimer(this.#gapTimer);
    this.#gapTimer = null;
  }

  #sendSnapshot(): void {
    const feed = this.#feed;
    if (!feed) return;
    // What a joiner's `welcome` tells it: who is here (the watchers count), whether the host is, and whether the game started.
    const welcome = this.#model.welcomeFor();
    const aliasedWelcome = welcome ? aliasTable(welcome, this.#model.view, FIRST_TABLE) : null;
    if (aliasedWelcome) feed.postMessage({ kind: "server", message: aliasedWelcome });
    for (const message of this.#mirrorOf(this.#model.view).snapshot()) {
      const aliased = aliasTable(message, this.#model.view, FIRST_TABLE);
      if (aliased) feed.postMessage({ kind: "server", message: aliased });
    }
  }
}
