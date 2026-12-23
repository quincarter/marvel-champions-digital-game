/**
 * What the live-room worker does, without the worker global so it can be tested: takes the engine worker's game
 * messages (sent only for a game whose setup is `watchable`), creates the room lazily on a game's first new command,
 * keeps a socket and a publisher for it, and reports status.
 *
 * - A new game key is a new room: the old room is told its table is over (`end`, no outcome) and left.
 * - The same game key again (a resume, a resync) keeps the room and reconciles the log (`replaceGame`).
 * - A room that is gone (no such room, never welcomed), or that honours no token of ours (we were made a watcher), is
 *   replaced once by a fresh room fed the same log; a room that closed, or that another device took over, ends the
 *   stream until the next game.
 * - A failed `POST /room` is retried with backoff unless the service said rate-limited or disabled.
 */
import {
  createRoom as defaultCreateRoom,
  defaultSocketDeps,
  parseJoinTarget,
  reconnectDelay,
  RoomSocket,
  type CreateRoomDeps,
  type CreateRoomResult,
  type RoomSocketDeps,
} from "./room-socket.js";
import { noRoomAccess, onceEntered, type RoomAccess } from "./room-access.js";
import { gidOfGame, LivePublisher, NO_LIVE_STATUS, shareableWatchLink, type LiveStatus } from "./live-publisher.js";
import {
  FIRST_TABLE,
  ORGANIZER_SLOT,
  type ClientMessage,
  type RoomBuild,
  type RoomDevice,
} from "@mc/sync-worker/room-protocol";
import {
  redactedHostEvent,
  type LiveControlMessage,
  type LiveGameMessage,
  type LiveRoomHostOut,
  type LiveRoomLogCountOut,
  type LiveRoomIn,
} from "./live-room-protocol.js";
import { assessTakeover, holdsOffered, type Takeover, type TakeoverOffer } from "./host-takeover.js";
import type { HandoverCheck } from "./campaign-handover.js";
import type { RoomGameSaveDeps } from "./room-continue.js";
import { roomHostFieldsOf } from "./room-host-fields.js";
import type { EpicLogStore } from "./epic-coordinator.js";
import { PodLink } from "./pod-link.js";
import { ServerScopedEpicStore, ServerScopedRoomStore, ServerScopedSeatStore } from "./room-server-scope.js";
import { lobbyRecordKey, recordFresh, type LiveRoomRecord, type LiveRoomStore } from "./live-room-store.js";
import { deviceKeyFor } from "./device-key.js";
import { seatKeyFor } from "./seat-key.js";
import { RoomSession, type FeedPort, type GameHooks, type RoomSessionDeps } from "./room-session.js";
import type { SeatTokenStore } from "./room-seat-store.js";
import { loadRoomBranding } from "./room-branding.js";
import { readRoomPasswordRule } from "./room-health.js";
import { RoomBrandingFeed, type RoomBrandingOut } from "./room-branding-feed.js";
import { NO_ROOM, type RoomProblem, type RoomState, type SeatDeckEntry } from "./room-state.js";

type GameMessage = Extract<LiveGameMessage, { kind: "game" }>;

/** How long entering a room waits for the seat master main said it would give. */
const SEAT_MASTER_WAIT_MS = 3000;

export interface LiveRoomControllerDeps {
  readonly syncUrl: string | null;
  /** The build's own room server (`syncServiceUrl()`): the server a record with none was made on. Default: `syncUrl` at construction. */
  readonly officialUrl?: string | null;
  readonly watchBase: string;
  readonly onStatus: (status: LiveStatus) => void;
  /** Tells the engine worker the stream is up (or not). */
  readonly onEnabledChange?: (on: boolean) => void;
  /** Asks the engine worker for the whole game again (a gap in the log). */
  readonly onResync?: () => void;
  /** Hands a seat holder's proposal to the engine worker to judge (issue #881). */
  readonly onProposal?: (proposal: Extract<LiveControlMessage, { kind: "proposal" }>) => void;
  /** Hands the pod coordinator's inbound event to the engine worker to apply as a command (Epic Multiplayer). */
  readonly onPodInbound?: (inbound: Extract<LiveControlMessage, { kind: "pod-inbound" | "pod-release" }>) => void;
  /** The room refused the host's game start because the lobby changed first: the game was dropped from the room. */
  readonly onStartRefused?: (gid: string) => void;
  /** A resumed game's publisher found the room does not hold it (it can never be admitted): the game's admission id. */
  readonly onGameNotAdmitted?: (gid: string) => void;
  /** Remembers each game's room, so a resumed game returns to it as the host. Absent: every game gets a new room. */
  readonly store?: LiveRoomStore;
  readonly now?: () => number;
  readonly createRoom?: (deps: CreateRoomDeps) => Promise<CreateRoomResult>;
  readonly fetch?: typeof fetch;
  /** The socket's and the retry timer's clock and WebSocket (tests). */
  readonly socket?: RoomSocketDeps;
  /** Rooms and the lobby (issue #880). Absent: the room commands do nothing. */
  readonly room?: {
    readonly build: RoomBuild;
    /** This device, said in every hello (the lobby's, and the publisher's for a plain watch room). */
    readonly device?: RoomDevice;
    /** The player's game language, said in every hello (#1598). */
    readonly lang?: string;
    /** This device's room secret (`live-room-protocol` `init.deviceSecret`): each room's `hello.deviceKey` comes from it (#1598). */
    readonly deviceSecret?: string;
    readonly seatStore: SeatTokenStore;
    /** Where the organizer keeps the pod coordinator's log, so a reload rebuilds it (Epic Multiplayer). */
    readonly epicStore?: EpicLogStore;
    /** The saved online name: what a lobby room resumed after a reload says hello with when its record has none. */
    readonly onlineName?: string;
    /** Main is about to give the seat master (`seat-master`): a room entered before it arrives waits for it. */
    readonly seatMasterComing?: boolean;
    readonly onState: (state: RoomState) => void;
    /** A self-hosted server's branding for the lobby (#1454), read once per room connection while the page wants it. */
    readonly onBranding?: (message: RoomBrandingOut) => void;
    /** The host's Start asked for the decks (`room-decks-request`): the answer, or null. */
    readonly onDecks?: (id: number, decks: readonly SeatDeckEntry[] | null) => void;
    /** A guest's room was closed mid-game: the game it held (`RoomSessionDeps.onSalvage`). */
    readonly onSalvage?: RoomSessionDeps["onSalvage"];
    /** Competitive host: both teams' sealed scenarios, in answer to `room-reveal`. */
    readonly onSealed?: RoomSessionDeps["onSealed"];
    /** A between-scenarios request (host) or result (guest) the room relayed to this device (`room-campaign`). */
    readonly onCampaign?: RoomSessionDeps["onCampaign"];
    /** A host's rejoin found a game in progress in its room: the save to resume (`room-resume-game`). */
    readonly onResumeGame?: (gameId: string) => void;
    /** Git Gud's fact from this device's own history (`RoomSessionDeps.previousGameWon`). */
    readonly previousGameWon?: RoomSessionDeps["previousGameWon"];
    readonly createRoom?: RoomSessionDeps["createRoom"];
    /** Whether a server asks for a password in every room (#1454); default: read its `/health`. */
    readonly roomPasswordRequired?: RoomSessionDeps["roomPasswordRequired"];
    readonly resolveRoomCode?: RoomSessionDeps["resolveRoomCode"];
    /** Host hand-over (#884): the hand-over events for main, `room-host-token` already stripped of its token. */
    readonly onHostEvent?: (event: LiveRoomHostOut | LiveRoomLogCountOut) => void;
    /**
     * Host hand-over (#884): what this device needs to take a room over from its own mirror, which only the app can say
     * (the installed packs) and do (write a saved game). Absent: every offer is declined (`unsupported`) and a vacant
     * slot is never claimed, so a worker without it never becomes a host.
     */
    readonly takeover?: {
      /** The device's side of `assessTakeover`: installed packs, clock and id source. */
      readonly save: () => RoomGameSaveDeps;
      /** Writes the claimed game as a local save, so the host path can resume it; its id, or null when it could not be kept. */
      readonly importGame: (save: Extract<Takeover, { kind: "ready" }>["save"]) => Promise<string | null>;
      /** `assessTakeover` by default; a test's own judge. */
      readonly assess?: typeof assessTakeover;
      /**
       * Read-only campaign check, run just before a claim (docs/host-migration.md 2.14): `platform/campaign-room.ts`'s
       * `campaignHostPreflight`, which needs the app's campaign store and packs (it is imported lazily by whoever supplies
       * it, never here). Null: not a campaign room. `ok: false`: do not claim. Absent: no campaign check.
       */
      readonly campaignPreflight?: (state: RoomState) => Promise<HandoverCheck | null>;
    };
  };
}

/** A command's fields without its `kind`, for a message of the room's protocol that carries the same ones. */
const withoutKind = <T extends { readonly kind: string }>({ kind: _kind, ...rest }: T): Omit<T, "kind"> => rest;

/** Problems after which a host's saved room can never be resumed. */
const HOST_ROOM_OVER: ReadonlySet<string> = new Set([
  "not-found",
  "gone",
  "closed-ended",
  "closed-idle",
  "closed-disabled",
  "closed-host",
  "closed-admin",
]);

/** Problems of this device with a room that goes on without it, so what it saved of the room stays. */
const KEEPS_RECORDS: ReadonlySet<RoomProblem> = new Set([
  "replaced",
  "unavailable",
  "room-busy",
  "blocked",
  "blocked-room",
]);

/** Refusals of a host claim that a later try can beat: the room could not save, or its lobby moved first. */
/** The claim of the organizer's slot names no game, so its stamp is a placeholder the room does not judge. */
const ORGANIZER_STAMP = { gid: "@pod", epoch: 0, count: 0, sum: "-" } as const;

const RETRYABLE_CLAIM_REFUSALS: ReadonlySet<string> = new Set(["not-saved", "lobby-changed", "campaign-changed"]);

/** Rooms one game may use up (the first, and one replacement for a gone room or a refused token). */
const MAX_ROOMS_PER_GAME = 2;

/** The saved record's last-activity stamp is rewritten at most this often (the room's own stamp is hourly). */
const TOUCH_EVERY_MS = 60_000;

/** Tries at reading the saved room before failing closed rather than creating a duplicate. */
const MAX_LOOKUPS = 5;

/** Tries at saving a new room's record before failing closed without ever publishing its link. */
const MAX_SAVES = 5;

interface Live {
  readonly gameKey: string;
  /**
   * The room server this stream is on (#1395): its records, create and connect all use it, whatever the setting is later.
   * Set once more by `#begin`, before any of them, when the game's record says its room is on the other server (#1456).
   */
  server: string | null;
  /** The server in use when the game opened (or its session's): where it looks for its record, and where a new room goes. */
  readonly home: string | null;
  /** The lobby room this game was started in (`SessionConfig.room`); only a host session for that room takes it. */
  readonly roomId: string | undefined;
  readonly publisher: LivePublisher;
  /** Epic Multiplayer: this table's side of the pod channel, when the game is a group of a pod. */
  readonly pod: PodLink | null;
  socket: RoomSocket | null;
  /** The lobby's room, when this game streams into the room the host made (its socket is the room session's). */
  room: RoomSession | null;
  rooms: number;
  /** The saved record of the room in use, and when its last-activity stamp was written. */
  record: LiveRoomRecord | null;
  touchedAt: number;
  createAttempts: number;
  retry: unknown;
  /** Its server wants the password before it makes the room; calling it stops waiting for that. */
  stopWaiting: (() => void) | null;
  /** Set when this game will not be streamed any more. */
  failed: boolean;
}

/** What a campaign preflight judges against: the run the room binds and the room copy's run, rev and size. */
/** Whether two passing checks judged the same local run (the source and the stamp it was hosted from). */
function sameJudgedRun(a: HandoverCheck, b: HandoverCheck): boolean {
  return (
    a.ok &&
    b.ok &&
    a.source === b.source &&
    a.stamp.branch === b.stamp.branch &&
    a.stamp.rev === b.stamp.rev &&
    a.stamp.writeId === b.stamp.writeId
  );
}

function campaignKeyOf(state: RoomState): string {
  const copy = state.campaignCopy;
  return `${state.settings?.campaign?.runId ?? ""}:${copy?.runId ?? ""}:${copy?.rev ?? ""}:${copy?.record.length ?? ""}`;
}

export class LiveRoomController {
  #deps: LiveRoomControllerDeps;
  readonly #timers: RoomSocketDeps;
  readonly #access: RoomAccess;
  #enabled = false;
  #pending: GameMessage | null = null;
  #live: Live | null = null;
  #status: LiveStatus = NO_LIVE_STATUS;
  #session: RoomSession | null = null;
  #roomState: RoomState = NO_ROOM;
  /** The name the last host or join call used. */
  #lastName = "";
  /** Bumped by every session change, so a rejoin whose record read returns late knows it was overtaken. */
  #rejoinTicket = 0;
  /** Rooms this worker left as host (Cancel, Back, Quit): a game still loading for one never reattaches to it. */
  readonly #leftRooms = new Map<string, "over" | "for-now">();
  /** A host session a rejoin resumed: when its room turns out gone, the code is joined as a guest instead. */
  #hostFallback: { readonly session: RoomSession; readonly name: string; readonly code: string } | null = null;
  /** When the lobby record's stamp was last written while hosting in the lobby. */
  #lobbyStampAt = 0;
  /**
   * Host hand-over (#884). The claim this guest session has sent and is waiting a `host-token` for, and the offers and
   * claims already answered (`slot:gen`), so a re-publish of the state never answers one twice. All dropped with the session.
   */
  #claim: {
    readonly session: RoomSession;
    readonly slot: string;
    readonly gen: number;
    readonly ready: Extract<Takeover, { kind: "ready" }>;
    /** The `#answered` key the claim was sent under, dropped again by a refusal a later try can beat. */
    readonly key: string;
  } | null = null;
  /**
   * Answered offers and claims. A key names the offer itself (its slot, generation and the `host-offer` message's identity,
   * `#offerIdOf`) or a vacancy claim (`#vacancySerial`): a generation moves only on a commit, so a declined or lapsed offer,
   * or a claim a dropped socket lost, never blocks the next offer at the same generation.
   */
  readonly #answered = new Set<string>();
  readonly #offerIds = new WeakMap<object, number>();
  #offerSerial = 0;
  /** Bumped by every change of the room connection, so a vacancy claim lost with the socket can be asked for again. */
  #vacancySerial = 0;
  #seenConnection: { readonly session: RoomSession; readonly connection: string } | null = null;
  /** Keys whose campaign preflight is still running, so a state publish during the await does not start a second one. */
  readonly #preflighting = new Set<string>();
  /**
   * A campaign preflight that passed, for the attempt key it ran for (one offer or one vacancy claim; a new key drops the
   * old entry). Started when an offer arrives, in parallel with the mirror's catch-up, so the claim itself does not wait for
   * main's lazy import and storage reads: a collect-mode offer lasts only HOST_COLLECT_MS (3 s). Valid while the room's
   * campaign copy (run and rev) is the one it judged against; this device's own run cannot change inside one offer. Failures
   * and refusals are never cached, so a vacancy claim asked again after the player fixed their run is judged afresh.
   */
  readonly #preflightCache = new Map<
    string,
    { readonly judged: string; readonly check: Promise<HandoverCheck | null> }
  >();
  readonly #preflightWarmed = new Set<string>();
  /** The newest command count this device's hosted game reached (`command` messages); 0 outside one. */
  #hostedCount = 0;
  /**
   * Set once this device was demoted (null otherwise): the newest log count it told room play as a guest (-1 before any). A
   * demoted host's share of the finished game is measured against the whole log, which no `command` message tells it now.
   */
  #mirrorCountSent: number | null = null;
  /** The command count of the claim last sent (its stamp), the successor's `atCount` for the events that follow. */
  #claimedCount: number | null = null;
  /** Games this device handed over: whatever the engine worker still streams for one is dropped, never made a room of its own. */
  readonly #handedOver = new Set<string>();

  /** The sync identity's seat master (#886), as main last said it; null without one. */
  #seatMaster: Uint8Array | null = null;
  #seatMasterHere: () => void = () => undefined;
  readonly #seatMasterReady: Promise<void> | null;

  readonly #official: string | null;
  readonly #scopedStore: ServerScopedRoomStore | null;
  readonly #branding: RoomBrandingFeed;

  constructor(deps: LiveRoomControllerDeps) {
    // Saved records are scoped to the room server they were made on (#1395, `room-server-scope.ts`).
    this.#official = deps.officialUrl === undefined ? deps.syncUrl : deps.officialUrl;
    this.#scopedStore = deps.store
      ? new ServerScopedRoomStore(deps.store, () => this.#deps.syncUrl, this.#official)
      : null;
    this.#deps = this.#scopedStore ? { ...deps, store: this.#scopedStore } : deps;
    this.#branding = new RoomBrandingFeed({
      load: (server) =>
        loadRoomBranding(server, {
          fetch: this.#deps.fetch ?? ((...args) => globalThis.fetch(...args)),
          timeout: (ms) => AbortSignal.timeout(ms),
        }),
      post: (message) => this.#deps.room?.onBranding?.(message),
      official: () => this.#official,
      chosen: () => this.#deps.syncUrl,
    });
    this.#timers = deps.socket ?? defaultSocketDeps();
    this.#access = this.#timers.access ?? noRoomAccess;
    // Never waited for long: without it the player's other devices only need a claim code to take the seat over.
    this.#seatMasterReady = deps.room?.seatMasterComing
      ? new Promise((resolve) => {
          const timer = this.#timers.setTimer(resolve, SEAT_MASTER_WAIT_MS);
          this.#seatMasterHere = () => {
            this.#timers.clearTimer(timer);
            resolve();
          };
        })
      : null;
  }

  /**
   * The default room server (#1395), for work that carries none of its own (a game that starts streaming). Every
   * session and stream pins the server it was made on (`Live.server`, `RoomSession.server`) and its records, create,
   * connect and resume all use that one, never this value read later, so a change here moves nothing already running
   * and no host or seat token is ever sent to a server other than the one that issued it.
   */
  setSyncUrl(syncUrl: string | null): void {
    this.#deps = { ...this.#deps, syncUrl };
  }

  /** The lobby is open and the player has server branding on, or not: the page says so (#1454). */
  setBrandingWanted(on: boolean, forget = false): void {
    this.#branding.setWanted(on, forget);
  }

  /** The record store of `server`: its keys and stamps only. */
  #storeAt(server: string | null): LiveRoomStore | undefined {
    return this.#scopedStore?.at(server);
  }

  /** The server an operation uses: the one the command carried, else the default. */
  #serverOf(sent: string | null | undefined): string | null {
    return sent === undefined ? this.#deps.syncUrl : sent;
  }

  /**
   * Resumes `session` as the host of a room from `record`, which was loaded from the store of `recordServer`. The one
   * place a host token meets a session: refused when the session is on another server than the record's.
   */
  #resumeHostOn(session: RoomSession, record: LiveRoomRecord, recordServer: string | null, code: string): void {
    if (session.server !== recordServer) {
      session.failWith("unavailable");
      return;
    }
    session.resumeHost(record.roomId, record.hostToken, code);
  }

  setEnabled(on: boolean): void {
    if (on === this.#enabled) return;
    this.#enabled = on;
    if (!on) this.#leave();
    this.#deps.onEnabledChange?.(on);
  }

  onGameMessage(message: LiveGameMessage): void {
    if (!this.#enabled) return;
    if ("gameKey" in message && this.#handedOver.has(message.gameKey)) return;
    switch (message.kind) {
      case "game": {
        if (this.#live?.gameKey === message.gameKey) {
          this.#live.publisher.replaceGame(message.game);
          if (message.pod) this.#live.pod?.game(message.pod);
          return;
        }
        if (this.#pending?.gameKey === message.gameKey) {
          this.#pending = message;
          return;
        }
        this.#leave();
        this.#pending = message;
        // A game started in a hosted lobby, or a lobby room's game resumed after a reload, joins its room at once
        // (the room shows it started) rather than at its first command.
        const session = this.#session;
        if (session && this.#takesGame(session, message.room)) this.#openPending(message.gameKey);
        // Its first command came while this worker was still loading: open the room now, as hearing that command would
        // have, and do not leave the game without a watch link until the next one. A lobby room's game waits for its room.
        else if (message.played && message.room === undefined) this.#openPending(message.gameKey);
        else if (this.#deps.room) void this.#resumeEarly(message.gameKey);
        return;
      }
      case "command": {
        if (!this.#live && this.#pending?.gameKey === message.gameKey) {
          this.#open(this.#pending);
          this.#pending = null;
        }
        const live = this.#live;
        if (live?.gameKey !== message.gameKey) return;
        live.publisher.command(message.command, message.count, message.checksum, message.outcome);
        // Room play (#884 2.13): the committed count, told before the state that ends the game.
        if (message.count !== this.#hostedCount) {
          this.#hostedCount = message.count;
          this.#deps.room?.onHostEvent?.({ kind: "room-log-count", count: message.count });
        }
        if (message.pod)
          live.pod?.outbound(message.pod.outbound, message.pod.inboundSeq, message.pod.awaiting === true);
        this.#touch(live);
        return;
      }
      case "none":
        this.#leave();
        return;
      case "refuse":
        // The engine worker turned a seat holder's proposal down: only the room can reach them.
        if (this.#live?.gameKey === message.gameKey) {
          this.#live.room?.refuseProposal(message.to, message.reason, message.base, message.pid);
        }
        return;
      case "accept":
        if (this.#live?.gameKey === message.gameKey) {
          this.#live.room?.acceptProposal(message.to, message.base, message.pid);
        }
        return;
      case "rewind": {
        if (!this.#live && this.#pending?.gameKey === message.gameKey) {
          // Not streamed yet: the held game just needs its log cut.
          const held = this.#pending.game;
          const checksums = Object.fromEntries(
            Object.entries(held.checksums ?? {}).filter(([count]) => Number(count) <= message.to),
          );
          this.#pending = {
            ...this.#pending,
            game: { ...held, commands: held.commands.slice(0, message.to), outcome: null, checksums },
          };
          return;
        }
        if (this.#live?.gameKey === message.gameKey) {
          // An acceptance held for a dropped socket for a command this cut removes must not reach the room afterwards.
          this.#live.room?.dropHeldAcceptances(message.to);
          this.#live.publisher.rewind(message.to, message.adjusted === true);
        }
        return;
      }
    }
  }

  // -- rooms and the lobby (issue #880) ---------------------------------------------------------------------------

  /** One call of `platform/room.ts`. Ignored where the worker was not given room dependencies. */
  onRoomCommand(message: LiveRoomIn): void {
    if (!this.#deps.room) return;
    switch (message.kind) {
      case "room-host": {
        this.#lastName = message.name.trim();
        const session = this.#newSession("host", message.name, this.#serverOf(message.syncUrl));
        if (message.name.trim() === "") session.failWith("no-name");
        else void session.startHost().then(() => this.#saveLobbyRecord(session));
        return;
      }
      case "room-rejoin":
        void this.#rejoin(message.code, message.name, this.#serverOf(message.syncUrl));
        return;
      case "room-join": {
        this.#lastName = message.name.trim();
        const session = this.#newSession("guest", message.name, this.#serverOf(message.syncUrl));
        if (message.name.trim() === "") session.failWith("no-name");
        else
          void session.startGuest(message.target, {
            ...(message.continueSeat ? { continueSeat: true } : {}),
            ...(message.mods ? { mods: message.mods } : {}),
          });
        return;
      }
      case "room-leave":
        this.#closeSession(message.closeRoom === true, message.keepRoom === true);
        return;
      case "room-password":
        this.#session?.enterRoomPassword(message.password);
        return;
      case "room-set":
        this.#session?.roomSet(message);
        return;
      case "room-lobby":
        this.#session?.lobbySet(message);
        this.#touchLobby();
        return;
      case "room-seat":
        this.#session?.seat(message.op, message.seat, message.participant);
        return;
      case "seat-master":
        this.#seatMaster = message.master;
        this.#seatMasterHere();
        return;
      case "room-seat-code":
        this.#session?.requestSeatCode();
        return;
      case "room-seat-claim":
        this.#session?.claimSeats(message.code === undefined ? "continue" : { code: message.code }, message.mods);
        return;
      case "room-seat-move-dismiss":
        this.#session?.dismissSeatMoveProblem();
        return;
      case "room-show-hand":
        this.#session?.showHand(message.seat, message.on);
        return;
      case "room-answer":
        this.#session?.answerRequest(message.id, message.accepted);
        return;
      case "room-ask":
        this.#session?.askHost(message.what, message.note, message.bind);
        return;
      case "room-ask-clear":
        this.#session?.clearAsk();
        return;
      case "room-say":
        this.#session?.chat(message.text, message.cid);
        this.#touchLobby();
        return;
      case "room-team":
        this.#session?.setTeam(message.seat, message.team);
        return;
      case "room-scenario":
        this.#session?.submitScenario(message.team, message.scenario);
        return;
      case "room-team-ready":
        this.#session?.setTeamReady(message.team, message.ready);
        return;
      case "room-tiebreaks":
        this.#session?.setTieBreaks(message.on);
        return;
      case "room-competitive":
        this.#session?.setCompetitive(message.seats, message.tieBreaks);
        return;
      case "room-reveal":
        this.#session?.revealSealed();
        return;
      case "room-epic":
        this.#session?.setEpic(message.tables, message.pods, message.seats);
        return;
      case "room-table-host":
        this.#session?.assignTableHost(message.table, message.participant);
        return;
      case "room-follow-tables":
        this.#session?.followTables(message.tables);
        return;
      case "room-epic-start":
        // One shared seed for the game; each table makes its own from it and its id (`tableSeedOf`).
        this.#session?.startEpic({
          id: Math.floor(this.#timers.random() * 0xffffffff).toString(36),
          seed: Math.floor(this.#timers.random() * 0xffffffff),
          at: Date.now(),
        });
        return;
      case "room-pod-release":
        // The table host ends a wait for the coordinator that has stuck: the engine refuses unless it really waits.
        if (this.#live) this.#deps.onPodInbound?.({ kind: "pod-release", gameKey: this.#live.gameKey });
        return;
      case "room-epic-drop":
        this.#session?.dropTable(message.table);
        return;
      case "room-activity":
        this.#session?.hostActivity(message.step, message.scenario);
        return;
      case "room-villain-cursor":
        this.#session?.villainCursor(message.key, message.at, message.state);
        return;
      case "room-table-plan":
        this.#session?.tablePlan(message.plan);
        return;
      case "room-ready-check-start":
        this.#session?.readyCheckStart();
        return;
      case "room-participant-remove":
        this.#session?.participantRemove(message.participant, message.block);
        return;
      case "room-participants-unblock":
        this.#session?.participantsUnblock();
        return;
      case "room-ready-check-answer":
        this.#session?.readyCheckAnswer(message.id, message.answer);
        return;
      case "room-ready-check-cancel":
        this.#session?.readyCheckCancel(message.id);
        return;
      case "room-campaign-copy":
        this.#session?.campaignCopy(message.runId, message.rev, message.record);
        return;
      case "room-campaign-have":
        this.#session?.campaignHave(message.runId, message.stamp, message.seatHint);
        return;
      case "room-campaign-between": {
        this.#session?.campaignBetween({ ...withoutKind(message), kind: "campaign-between" });
        return;
      }
      case "room-campaign-answer":
        this.#session?.campaignRequest({ ...withoutKind(message), kind: "campaign-answer" });
        return;
      case "room-campaign-edit":
        this.#session?.campaignRequest({ ...withoutKind(message), kind: "campaign-edit" });
        return;
      case "room-campaign-mark":
        this.#session?.campaignRequest({ ...withoutKind(message), kind: "campaign-mark" });
        return;
      case "room-campaign-result":
        this.#session?.campaignResult({ ...withoutKind(message), kind: "campaign-result" });
        return;
      case "room-deck":
        this.#session?.chooseDeck(message.seat, message.deck);
        return;
      case "room-decks-request": {
        const answer = this.#deps.room.onDecks;
        const session = this.#session;
        if (!session) answer?.(message.id, null);
        else void session.decksWithFacts().then((decks) => answer?.(message.id, decks));
        return;
      }
      case "room-deck-refuse":
        this.#session?.refuseDeck(message.seat, message.code, message.reason);
        return;
      case "room-host-order":
        this.#session?.hostOrder(message.slot, message.order);
        return;
      case "room-host-handoff":
        this.#session?.hostHandoff(message.slot, message.to);
        return;
      case "room-host-claim": {
        // A vacant slot (the explicit "Host this game" after the grace): the worker judges from its own mirror.
        const session = this.#session;
        if (session?.role === "guest") this.#claimVacant(session, message.slot, message.gen);
        return;
      }
      case "room-host-decline":
        this.#session?.hostDecline(message.slot, message.gen, message.why);
        return;
      case "room-follow": {
        const port = message.port as unknown as FeedPort;
        if (this.#session?.canWatch) this.#session.follow(port, message.feedId);
        else port.close();
        return;
      }
      case "room-unfollow":
        this.#session?.unfollow(message.feedId);
        return;
      case "room-dev-shared-damage": {
        const live = this.#live;
        if (__MC_TEST_HOOKS__ && live?.pod) {
          live.pod.injectOutbound({
            type: "sharedVillainDamaged",
            groupId: live.pod.table as never,
            amount: message.amount,
          });
        }
        return;
      }
      case "room-watch-table":
        this.#session?.watchTable(message.table);
        return;
      default:
        return;
    }
  }

  /**
   * `?room=<CODE>` after a reload: the host token saved for that code puts this device back as the room's host (lobby
   * and game), otherwise it joins as a guest (the stored seat tokens give its seats back).
   */
  async #rejoin(rawCode: string, rawName: string, server: string | null): Promise<void> {
    const name = rawName.trim();
    this.#lastName = name;
    const target = parseJoinTarget(rawCode);
    const code = target && "code" in target ? target.code : null;
    const ticket = ++this.#rejoinTicket;
    // The record is read from the keys of `server`, and the session built below is on that same server (#1395).
    const store = this.#storeAt(server);
    let record: LiveRoomRecord | null = null;
    if (code && name !== "") {
      try {
        record = (await store?.load(lobbyRecordKey(code))) ?? null;
      } catch {
        record = null;
      }
    }
    // Another call (a leave, a new host or join) came while the record was being read: that one wins.
    if (ticket !== this.#rejoinTicket || !this.#deps.room) return;
    const now = (this.#deps.now ?? Date.now)();
    if (record && code && recordFresh(record, now)) {
      this.#leftRooms.delete(leftRoomKey(server, record.roomId));
      const session = this.#newSession("host", name, server);
      this.#hostFallback = { session, name, code };
      this.#resumeHostOn(session, record, server, code);
      // The game in progress for this room: the screen resumes that save before the room even answers.
      if (record.liveGameKey) this.#deps.room.onResumeGame?.(record.liveGameKey);
      return;
    }
    if (record && code) void store?.clear(lobbyRecordKey(code)).catch(() => {});
    const session = this.#newSession("guest", name, server);
    if (name === "") session.failWith("no-name");
    else void session.startGuest(code ?? rawCode);
  }

  /** Host activity in the lobby (settings, chat) keeps the saved record fresh as the room's own idle stamp is, at most once a minute. */
  #touchLobby(): void {
    const session = this.#session;
    if (!session || session.role !== "host" || this.#live?.room === session) return;
    const at = (this.#deps.now ?? Date.now)();
    if (at - this.#lobbyStampAt < TOUCH_EVERY_MS) return;
    this.#lobbyStampAt = at;
    this.#saveLobbyRecord(session);
  }

  /** Remembers a hosted lobby room under its code so a reload can find its host token (see `lobbyRecordKey`). */
  #saveLobbyRecord(session: RoomSession, liveGameKey?: string): void {
    const store = this.#storeAt(session.server);
    const { roomId, hostToken, code } = session;
    if (!store || session.role !== "host" || session.ended || !roomId || !hostToken || !code) return;
    const at = (this.#deps.now ?? Date.now)();
    const record: LiveRoomRecord = {
      gameKey: lobbyRecordKey(code),
      roomId,
      hostToken,
      createdAt: at,
      lastActiveAt: at,
      code,
      name: session.name,
      ...(liveGameKey ? { liveGameKey } : {}),
    };
    void store.save(record).catch(() => {});
  }

  /** The state the room last reported (the engine-less tests read it). */
  get roomState(): RoomState {
    return this.#roomState;
  }

  /** Starts a session in place of any earlier one (a host leaving its room ends its game's stream first). */
  #newSession(role: "host" | "guest", name: string, server: string | null): RoomSession {
    this.#closeSession();
    this.#hostedCount = 0;
    this.#mirrorCountSent = null;
    const room = this.#deps.room;
    if (!room) throw new Error("rooms are not set up in this worker");
    const deviceSecret = room.deviceSecret;
    const session: RoomSession = new RoomSession(role, name, {
      syncUrl: server,
      linkBase: this.#deps.watchBase,
      build: room.build,
      ...(room.device ? { device: room.device } : {}),
      ...(room.lang ? { lang: room.lang } : {}),
      // Every server, sync identity or not: a key of this room alone, which a host's removal keeps out (#1598).
      ...(deviceSecret ? { deviceKey: (roomId: string) => deviceKeyFor(deviceSecret, roomId) } : {}),
      // The official server only: a room server someone else runs never sees anything derived from the player's sync identity.
      ...(server !== null && server === this.#official
        ? {
            seatKey: (roomId: string) => {
              // No sync identity: entering a room waits for nothing.
              if (!this.#seatMaster && !this.#seatMasterReady) return null;
              return Promise.resolve(this.#seatMasterReady).then(() =>
                this.#seatMaster ? seatKeyFor(this.#seatMaster, roomId) : null,
              );
            },
          }
        : {}),
      seatStore: new ServerScopedSeatStore(room.seatStore, server, this.#official),
      ...(room.epicStore ? { epicStore: new ServerScopedEpicStore(room.epicStore, server, this.#official) } : {}),
      ...(room.previousGameWon ? { previousGameWon: room.previousGameWon } : {}),
      onState: (state) => {
        if (this.#session !== session) return;
        const fallback = this.#hostFallback;
        if (
          fallback?.session === session &&
          state.connection === "ended" &&
          (state.problem === "gone" || state.problem === "not-found")
        ) {
          // The saved host token is no use (the room is gone, or no longer honours it): try the code as a guest.
          this.#hostFallback = null;
          void this.#storeAt(server)
            ?.clear(lobbyRecordKey(fallback.code))
            .catch(() => {});
          void this.#newSession("guest", fallback.name, server).startGuest(fallback.code);
          return;
        }
        if (role === "host" && state.code && state.connection === "ended" && HOST_ROOM_OVER.has(state.problem ?? "")) {
          void this.#storeAt(server)
            ?.clear(lobbyRecordKey(state.code))
            .catch(() => {});
        }
        const seen = this.#seenConnection;
        if (seen?.session !== session || seen.connection !== state.connection) {
          this.#seenConnection = { session, connection: state.connection };
          this.#vacancySerial++;
        }
        this.#postRoom(state, server);
        this.#postMirrorCount(session, state.succession);
        if (state.hostOffer) this.#answerOffer(session);
        const waiting = this.#resumeOnHosting;
        if (waiting?.session === session && session.hostedTable === waiting.slot) {
          this.#resumeOnHosting = null;
          waiting.resume();
        }
        this.#openWhenTableHosted(session);
        this.#attachRehomed(session);
      },
      // Host hand-over (#884): a room without `succession` never raises any of these.
      onHost: (event) => this.#onHost(session, event),
      onDemoted: () => {
        this.#postDemoted(session);
        this.#demote(session);
      },
      onRefused: (reason) => this.#onRefused(session, reason),
      onMirror: () => this.#answerOffer(session),
      onHandoff: () => this.#answerOffer(session),
      ...(room.onCampaign
        ? {
            onCampaign: (message: Parameters<NonNullable<RoomSessionDeps["onCampaign"]>>[0]) => {
              if (this.#session === session) room.onCampaign?.(message);
            },
          }
        : {}),
      ...(room.onSealed
        ? {
            onSealed: (sealed: { readonly registration: unknown; readonly resistance: unknown }, rev: number) => {
              if (this.#session === session) room.onSealed?.(sealed, rev);
            },
          }
        : {}),
      ...(this.#deps.now ? { now: this.#deps.now } : {}),
      ...(this.#deps.fetch ? { fetch: this.#deps.fetch } : {}),
      ...(room.createRoom ? { createRoom: room.createRoom } : {}),
      // A self-hosted server may ask for a password in every room: its health says so before the host opens one (#1454).
      // The official server never does, so it is not asked.
      roomPasswordRequired: (baseUrl) =>
        room.roomPasswordRequired
          ? room.roomPasswordRequired(baseUrl)
          : baseUrl === this.#official
            ? Promise.resolve(false)
            : readRoomPasswordRule(this.#deps.fetch ?? ((...args) => globalThis.fetch(...args)), baseUrl),
      ...(room.resolveRoomCode ? { resolveRoomCode: room.resolveRoomCode } : {}),
      ...(this.#deps.socket ? { socket: this.#deps.socket } : {}),
      ...(room.onSalvage ? { onSalvage: room.onSalvage } : {}),
    });
    this.#session = session;
    return session;
  }

  #closeSession(closeRoom = false, keepRoom = false): void {
    this.#rejoinTicket++;
    this.#hostFallback = null;
    this.#claim = null;
    this.#resumeOnHosting = null;
    this.#tableWait = null;
    this.#answered.clear();
    this.#preflighting.clear();
    this.#preflightCache.clear();
    this.#preflightWarmed.clear();
    this.#vacancySerial++;
    const session = this.#session;
    if (!session) return;
    const liveKey = this.#live?.room === session ? this.#live.gameKey : undefined;
    // The game streaming into the room is over with it: the room is told, then the socket closes.
    if (this.#live?.room === session) {
      if (keepRoom) {
        this.#end(this.#live, true);
        this.#saveLobbyRecord(session, liveKey);
      } else this.#leave();
    }
    this.#session = null;
    session.close({ closeRoom });
    // A host who leaves closes its room as far as this device goes: the saved host token, and the game record that names
    // the room, are no use any more. A save that is still loading from a rejoin then finds nothing to reattach to
    // (`#resumeEarly`, `#begin`). Written after the leave above, which saves the lobby record once more.
    // A player who only stopped trying to get in (`keepRoom`) keeps them for the next Rejoin, and such a save stays out of
    // the room until then. (Nor when the swap keeps this device's game streaming: the old organizer's table, a claimant's.)
    if (session.role === "host" && session.code && !this.#keepRecords) {
      if (session.roomId)
        this.#leftRooms.set(leftRoomKey(session.server, session.roomId), keepRoom ? "for-now" : "over");
      if (!keepRoom) void this.#forgetHostedRoom(session.code, session.server, liveKey);
    }
    this.#postRoom(NO_ROOM);
  }

  // -- host hand-over (#884, docs/host-migration.md 2.8, 2.10) -------------------------------------------------------

  /** What `assessTakeover` judges against, from the session's own room state; null when this device cannot judge. */
  #assessOf(session: RoomSession, offer: TakeoverOffer, slot: string): Takeover | null {
    const takeover = this.#deps.room?.takeover;
    const roomId = session.roomId;
    const view = session.takeoverView();
    if (!takeover || !roomId) return null;
    const state = session.state();
    const settings = state.settings;
    // The one table of a standard or Competitive room, or one table of an Epic room (the mirror this device holds is the
    // table it plays at). The organizer's slot is another piece's (P14).
    if (!this.#hostableSlot(session, slot)) return null;
    // The mirror must be of the offered game and epoch (`takeoverView` is what the session actually applied): a delayed
    // rewind or replacement log leaves an older mirror that can match the offer's count and checkpoint with another
    // tail. That is "not ready yet", not a decline: the session re-looks when the matching log is applied.
    const held = { gid: view.gid, epoch: view.epoch ?? 0 };
    if (!holdsOffered(held, offer)) return { kind: "wait", why: "catching-up" };
    const assess = takeover.assess ?? assessTakeover;
    return assess(view.mirror, offer, {
      held,
      build: this.#deps.room?.build,
      roomBuild: settings
        ? {
            appVersion: settings.appVersion,
            contentVersion: settings.contentVersion,
            ...(settings.rules === undefined ? {} : { rules: settings.rules }),
          }
        : undefined,
      lobbyMods: settings?.mods ?? [],
      roomId,
      // An Epic table's game carries its pod placement in its header's config; its room fields are a standard room's.
      roomFields: roomHostFieldsOf(state, state.mode === "competitive" ? "competitive" : "standard"),
      save: takeover.save(),
    });
  }

  /**
   * Whether this device could host `slot` from its own mirror: the one table of a standard or Competitive room, or in an
   * Epic room the table it plays at (its mirror is that table's log). The organizer's slot and every other table are not.
   */
  #hostableSlot(session: RoomSession, slot: string): boolean {
    if (slot === ORGANIZER_SLOT) return false;
    if (session.state().mode !== "epic") return slot === FIRST_TABLE;
    return session.takeoverView().table === slot;
  }

  /**
   * An offer aimed at this device (`RoomState.hostOffer`): claims when the mirror is whole, declines when it can never
   * host this game, waits otherwise (the next state or mirror change looks again, until the offer lapses).
   */
  #answerOffer(session: RoomSession): void {
    if (this.#session !== session || session.role !== "guest") return;
    const offer = session.state().hostOffer;
    if (!offer) return;
    // The organizer's slot is open to a table host too (its table comes along): it needs the coordinator's record, not a game.
    if (offer.slot === ORGANIZER_SLOT) {
      this.#answerOrganizerOffer(session, offer);
      return;
    }
    // A device that hosts a slot already (an Epic table host is a guest session the room promoted) is never a successor.
    if (session.hosting) return;
    // An offered claim is keyed by the offer message (`o`), a vacancy claim by the connection (`v`, `#claimVacant`): the two never
    // block each other, and the server judges both (a claim for a slot that is no longer open or at another generation is refused).
    const key = `${offer.slot}:${offer.gen}:o${this.#offerIdOf(offer)}`;
    if (this.#answered.has(key)) return;
    // The campaign check starts with the offer, not with the claim: it runs while the mirror catches up.
    if (!this.#preflightWarmed.has(key)) {
      this.#preflightWarmed.add(key);
      this.#preflightOf(session, key)?.catch(() => {});
    }
    this.#attempt(
      session,
      offer.slot,
      offer.gen,
      { gid: offer.gid, epoch: offer.epoch, count: offer.count, ...(offer.room ? { room: offer.room } : {}) },
      key,
      () => session.state().hostOffer === offer,
    );
  }

  /** Each `host-offer` message is a new object in the state: an offer that lapsed and is made again keeps its generation only. */
  #offerIdOf(offer: object): number {
    let id = this.#offerIds.get(offer);
    if (id === undefined) {
      id = ++this.#offerSerial;
      this.#offerIds.set(offer, id);
    }
    return id;
  }

  /** A vacant slot after the grace: the same judgement, from the mirror's own gid and epoch. */
  #claimVacant(session: RoomSession, slot: string, gen: number): void {
    if (this.#session !== session || !session.state().succession) return;
    if (!this.#hostableSlot(session, slot) || !this.#deps.room?.takeover || session.hosting) return;
    const view = session.takeoverView();
    const gid = view.gid;
    if (gid === undefined) return;
    const serial = this.#vacancySerial;
    this.#attempt(
      session,
      slot,
      gen,
      { gid, epoch: view.epoch ?? 0, count: view.mirror.count },
      `${slot}:${gen}:v${serial}`,
      () => this.#vacancySerial === serial && !!session.state().succession,
      false,
    );
  }

  /** The campaign preflight for the attempt `key`: the cached passing one, or a new one; null without the dep. */
  #preflightOf(session: RoomSession, key: string): Promise<HandoverCheck | null> | null {
    const preflight = this.#deps.room?.takeover?.campaignPreflight;
    if (!preflight) return null;
    const state = session.state();
    const judged = campaignKeyOf(state);
    const hit = this.#preflightCache.get(key);
    if (hit?.judged === judged) return hit.check;
    const check = preflight(state);
    const entry = { judged, check };
    this.#preflightCache.clear();
    this.#preflightCache.set(key, entry);
    const forget = (): void => {
      if (this.#preflightCache.get(key) === entry) this.#preflightCache.delete(key);
    };
    // A `no-copy` answer stays cached for the copy it judged (none): a state publish does not ask again until a copy arrives.
    check.then(
      (result) => (result === null || result.ok || result.reason === "no-copy" ? undefined : forget()),
      forget,
    );
    return check;
  }

  /**
   * Judges and, when the mirror is whole, claims. `current` says whether the offer (or vacancy) being answered is still the
   * open one: the campaign preflight is asynchronous, and a newer offer or a reconnect must not be answered by an older look.
   */
  #attempt(
    session: RoomSession,
    slot: string,
    gen: number,
    offer: TakeoverOffer,
    key: string,
    current: () => boolean,
    offered = true,
  ): void {
    if (this.#answered.has(key) || this.#preflighting.has(key)) return;
    // A table is built here (the standard room's, or the Epic table this device plays at); the organizer's slot is
    // declined so the room moves on to the next seat.
    const result: Takeover | null = this.#hostableSlot(session, slot) ? this.#assessOf(session, offer, slot) : null;
    if (result === null) {
      if (offered) {
        this.#answered.add(key);
        session.hostDecline(slot, gen, "unsupported");
      }
      return;
    }
    if (result.kind === "wait") return;
    if (result.kind === "decline") {
      if (offered) {
        this.#answered.add(key);
        session.hostDecline(slot, gen, result.why);
      }
      return;
    }
    const checking = this.#preflightOf(session, key);
    if (!checking) {
      this.#sendClaim(session, slot, gen, key, result);
      return;
    }
    // A room bound to a campaign run is judged against this device's own run before anything is claimed (2.14); the check
    // reads and writes nothing, so a refusal leaves the old host in place. Whatever happened meanwhile is looked at again.
    this.#preflighting.add(key);
    const judgedKey = campaignKeyOf(session.state());
    const onCheck = (check: HandoverCheck | null, rechecked: boolean): void => {
      this.#preflighting.delete(key);
      if (this.#session !== session || !current()) return;
      // The room's campaign copy moved on while this check ran: its answer is for a copy that is no longer the room's. It is
      // dropped (never claimed on) and the check runs again against the latest state.
      if (campaignKeyOf(session.state()) !== judgedKey) {
        this.#attempt(session, slot, gen, offer, key, current, offered);
        return;
      }
      // The room's copy has not arrived: nothing is claimed, declined, answered or remembered. The copy's arrival is a state
      // change that asks again (the cached answer was for no copy); a planned offer that lapses meanwhile simply lapses.
      if (check && !check.ok && check.reason === "no-copy") return;
      if (check && !check.ok) {
        // A planned offer is declined with the campaign's reason; a vacancy is left for the player to resolve and ask again.
        if (offered) {
          this.#answered.add(key);
          session.hostDecline(slot, gen, `campaign-${check.reason}`);
        }
        return;
      }
      // The cached pass judged this device's own campaign row as it was then; sync or another local write may have changed it
      // since (the cache is keyed by the room's copy, not by the local row). Right before the claim the check is asked once
      // more, and the claim goes out on that answer, so a stale pass never claims (the promotion after the token would find the
      // run changed and leave a campaign room with a host that cannot promote).
      const again = check?.ok === true && !rechecked ? this.#deps.room?.takeover?.campaignPreflight : undefined;
      if (again) {
        this.#preflighting.add(key);
        void again(session.state()).then((next) => {
          if (!next?.ok || !check || !sameJudgedRun(check, next)) {
            // What the first look judged is gone: the cache holds the newer answer (or none, when it refuses).
            this.#preflightCache.clear();
            if (next?.ok)
              this.#preflightCache.set(key, { judged: campaignKeyOf(session.state()), check: Promise.resolve(next) });
          }
          onCheck(next, true);
        }, onFail);
        return;
      }
      const fresh = this.#hostableSlot(session, slot) ? this.#assessOf(session, offer, slot) : null;
      if (fresh?.kind === "ready") this.#sendClaim(session, slot, gen, key, fresh);
      // Anything else (the mirror moved on): the next state or mirror change looks again.
      else this.#attempt(session, slot, gen, offer, key, current, offered);
    };
    const onFail = (): void => {
      this.#preflighting.delete(key);
      if (this.#session !== session || !current()) return;
      // A failure for a copy since replaced is no verdict on the room's current one: run again, as the success branch does.
      if (campaignKeyOf(session.state()) !== judgedKey) {
        this.#attempt(session, slot, gen, offer, key, current, offered);
        return;
      }
      if (!offered) return;
      this.#answered.add(key);
      session.hostDecline(slot, gen, "campaign-check");
    };
    void checking.then((check) => onCheck(check, false), onFail);
  }

  #sendClaim(
    session: RoomSession,
    slot: string,
    gen: number,
    key: string,
    result: Extract<Takeover, { kind: "ready" }>,
  ): void {
    // Marked first: sending publishes the state, which looks at the offer again. A socket that is down leaves it unanswered.
    this.#answered.add(key);
    this.#claim = { session, slot, gen, ready: result, key };
    this.#claimedCount = result.stamp.count;
    // The campaign copy the preflight judged (the caller checked the room's copy is still the judged one): the room refuses
    // the claim `campaign-changed` if the old host stored a newer copy before it commits.
    const state = session.state();
    const copy = state.campaignCopy;
    const claim = {
      stamp: result.stamp,
      ...(result.proof ? { proof: result.proof } : {}),
      mods: result.mods,
      ...(copy ? { campaign: { runId: copy.runId, rev: copy.rev } } : {}),
    };
    if (!session.hostClaim(slot, gen, claim)) {
      this.#answered.delete(key);
      this.#claim = null;
    }
  }

  /**
   * The room refused something while a claim is open. Refusals that a later try can beat (the room could not save, the
   * lobby moved) drop the claim and its key, so the next state publish or an explicit claim tries again within the offer.
   * `claimed` and `stale-log` (and the rest) stay answered: the slot moved on, or this mirror can never be right.
   */
  #onRefused(session: RoomSession, reason: string): void {
    const organizer = this.#organizerClaim;
    if (organizer?.session === session && this.#session === session && RETRYABLE_CLAIM_REFUSALS.has(reason)) {
      this.#answered.delete(organizer.key);
      this.#organizerClaim = null;
      return;
    }
    const claim = this.#claim;
    if (!claim || claim.session !== session || this.#session !== session) return;
    if (!RETRYABLE_CLAIM_REFUSALS.has(reason)) return;
    this.#answered.delete(claim.key);
    this.#claim = null;
  }

  /** A welcome demoted this host (no `host-changed` came): tells the screen the table has another host, token-free. */
  #postDemoted(session: RoomSession): void {
    if (this.#session !== session || session.role !== "host") return;
    const slotId = session.state().mode === "epic" ? ORGANIZER_SLOT : FIRST_TABLE;
    const slot = session.state().hostSlots[slotId];
    this.#deps.room?.onHostEvent?.({
      kind: "room-host-changed",
      slot: slotId,
      gen: slot?.gen ?? 0,
      host: "",
      ...(slot?.hostSeat === undefined ? {} : { hostSeat: slot.hostSeat }),
      mine: false,
      count: this.#countOf(session),
    });
  }

  /**
   * The commands this device's log holds for a host change, for room play: the successor's is its claim's stamp (the log
   * it takes over), a host's own is the count its game reached or the room's count from the welcome, a guest's its mirror.
   */
  #countOf(session: RoomSession, event?: LiveRoomHostOut): number {
    if (event?.kind === "room-host-token" || (event?.kind === "room-host-changed" && event.mine)) {
      const claimed = this.#claim?.ready.stamp.count ?? this.#claimedCount;
      if (claimed !== null && claimed !== undefined) return claimed;
    }
    const view = session.takeoverView();
    // A host session holds no mirror: the count it hosted, or (a reload, no command yet) the room's own count of the log.
    return session.role === "host" ? Math.max(this.#hostedCount, view.commands) : view.mirror.count;
  }

  /**
   * A demoted device keeps hearing the log grow (its mirror, the room's count) though it hosts no more: told to room play
   * when it changes, so the share it hosted is measured against the whole game. Only in a room with succession, and only
   * for a device that was demoted.
   */
  #postMirrorCount(session: RoomSession, succession: boolean): void {
    if (this.#mirrorCountSent === null || !succession || session.role !== "guest") return;
    const view = session.takeoverView();
    const count = Math.max(view.mirror.count, view.commands);
    if (count <= this.#mirrorCountSent) return;
    this.#mirrorCountSent = count;
    this.#deps.room?.onHostEvent?.({ kind: "room-log-count", count });
  }

  #onHost(session: RoomSession, event: LiveRoomHostOut): void {
    if (this.#session !== session) return;
    const count = this.#countOf(session, event);
    this.#deps.room?.onHostEvent?.(redactedHostEvent(count === undefined ? event : { ...event, count }));
    if (event.kind === "room-host-token" && event.slot === ORGANIZER_SLOT) {
      const claim = this.#organizerClaim;
      // No claim of ours, but the pod log kept from a hand-off whose successor never arrived: the room gives the role back.
      if (!claim && session.canTakeBack(event.gen)) {
        session.takeBackOrganizer();
        void this.#becomeOrganizer(session, event.token);
        return;
      }
      if (!claim || claim.session !== session || event.gen < claim.gen) return;
      this.#organizerClaim = null;
      void this.#becomeOrganizer(session, event.token);
      return;
    }
    if (event.kind === "room-host-token") {
      const claim = this.#claim;
      // Only the answer to the claim this session sent, at its generation or the one the commit made: anything else is stale.
      if (!claim || claim.session !== session || claim.slot !== event.slot || event.gen < claim.gen) return;
      this.#claim = null;
      void this.#becomeHost(session, claim.ready, event.token, claim.slot, event.gen);
      return;
    }
    // Another device is the Epic organizer now: this one (the old organizer) stands down, keeping its own table if it had one.
    if (!event.mine && event.slot === ORGANIZER_SLOT) {
      if (session.role === "host") this.#stepDownOrganizer(session, event.gen);
      return;
    }
    // Another device is the room's host now: a host session stands down. A guest session just shows it.
    // (An Epic room's host session is the organizer: a table changing hands is the table host's business, not its.)
    if (!event.mine && session.role === "host" && event.slot === FIRST_TABLE && session.state().mode !== "epic") {
      this.#demote(session);
    }
    // An Epic table's host is a guest session the room promoted: it stands down in place, when its own table changed hands.
    else if (!event.mine && session.role === "guest" && session.hosting && session.hostedTable === event.slot) {
      this.#standDown(session);
    }
  }

  /**
   * The room committed this guest as its host (2.8 points 3 and 4): the claimed game becomes a local save, the host
   * record is written with the new token, and the guest session is swapped for a host one that resumes it exactly as a
   * reloading host does (`#begin`: `requireAdmittedRoom`, `adoptGid` with the stamp's gid). The token goes only into that record.
   */
  async #becomeHost(
    session: RoomSession,
    ready: Extract<Takeover, { kind: "ready" }>,
    token: string,
    slot: string,
    gen: number,
  ): Promise<void> {
    const takeover = this.#deps.room?.takeover;
    const roomId = session.roomId;
    const code = session.code ?? session.state().code;
    const epic = session.state().mode === "epic";
    if (!takeover || !roomId || !code) {
      if (epic) this.#giveBackTable(session, slot, gen);
      return;
    }
    const server = session.server;
    const name = session.name;
    let gameKey: string | null | undefined;
    try {
      gameKey = await takeover.importGame(ready.save);
    } catch {
      gameKey = null;
    }
    // Left, replaced or swapped while the game was being written: this token is no use to anyone.
    if (this.#session !== session) return;
    if (!gameKey) {
      if (epic) this.#giveBackTable(session, slot, gen);
      return;
    }
    const at = (this.#deps.now ?? Date.now)();
    if (epic) {
      await this.#becomeTableHost(session, slot, gen, gameKey, ready, token, { roomId, code, name, server, at });
      return;
    }
    const record: LiveRoomRecord = {
      gameKey,
      roomId,
      hostToken: token,
      createdAt: at,
      lastActiveAt: at,
      code,
      name,
      gid: ready.stamp.gid,
    };
    const store = this.#storeAt(server);
    try {
      await store?.save(record);
      // The lobby's record under the code (`#saveLobbyRecord`), naming the game, so a reload finds both.
      await store?.save({
        gameKey: lobbyRecordKey(code),
        roomId,
        hostToken: token,
        createdAt: at,
        lastActiveAt: at,
        code,
        name,
        liveGameKey: gameKey,
      });
    } catch {
      // Without a durable record a reload could not host: stay a guest, the room will find the slot vacant again.
      return;
    }
    if (this.#session !== session) return;
    this.#leftRooms.delete(leftRoomKey(server, roomId));
    const host = this.#newSession("host", name, server);
    this.#resumeHostOn(host, record, server, code);
    // The game in progress for this room: the screen resumes that save, which finds the record above (`#begin`).
    this.#deps.room?.onResumeGame?.(gameKey);
  }

  /**
   * An Epic table's hand-over reaches this device (section 2.11): the room promoted its own participant in place (as it
   * does when the organizer assigns a table host), and sent its table token, which the session keeps for every later hello.
   * So no session swap: the claimed game is written as a save, its record names the room's table and admission id (so the
   * resumed publisher reconciles with the log the room holds, `#begin`), and the screen resumes it once the roster says
   * this device hosts the table. Its pod link is rebuilt from the log as for any reloaded table host.
   */
  async #becomeTableHost(
    session: RoomSession,
    slot: string,
    gen: number,
    gameKey: string,
    ready: Extract<Takeover, { kind: "ready" }>,
    token: string,
    at: {
      readonly roomId: string;
      readonly code: string;
      readonly name: string;
      readonly server: string | null;
      readonly at: number;
    },
  ): Promise<void> {
    // `table` marks it as a table host's record: a reload rejoins as a guest session, never as the room's host (`#begin`).
    const record: LiveRoomRecord = {
      gameKey,
      roomId: at.roomId,
      hostToken: token,
      createdAt: at.at,
      lastActiveAt: at.at,
      code: at.code,
      name: at.name,
      gid: ready.stamp.gid,
      table: slot,
    };
    try {
      await this.#storeAt(at.server)?.save(record);
    } catch {
      // Without a durable record a reload could not reconcile with the room's log: the table goes back at once.
      if (this.#session === session) this.#giveBackTable(session, slot, gen);
      return;
    }
    if (this.#session !== session) return;
    this.#leftRooms.delete(leftRoomKey(at.server, at.roomId));
    const resume = (): void => this.#deps.room?.onResumeGame?.(gameKey);
    if (session.hostedTable === slot) resume();
    else this.#resumeOnHosting = { session, slot, resume };
  }

  // -- the Epic organizer's planned hand-off (#884, docs/host-migration.md 2.11, owner answer 3A) ----------------------------

  /** The claim this guest session sent for `@organizer`, waiting for its `host-token`. */
  #organizerClaim: { readonly session: RoomSession; readonly gen: number; readonly key: string } | null = null;
  #organizerOffer: object | null = null;
  #organizerOfferSerial = 0;
  /** A swap that keeps this device's game streaming (the records are not forgotten with the old session). */
  #keepRecords = false;
  /** A game that was re-homed on a new session, waiting for the room to name that session its table's host. */
  #rehome: { readonly session: RoomSession; readonly live: Live; readonly table: string } | null = null;

  /**
   * A planned organizer hand-off was offered to this device. The coordinator's record travels to it ahead of the claim
   * (`RoomSession` saves it as it arrives); the claim goes out once the record is whole and saved. A device that cannot keep
   * the record (no store) declines, so the offer ends at once and the old organizer carries on. The role needs no game and no
   * mods (the coordinator is a pure reducer), so there is no stamp to judge: the room ignores the placeholder.
   */
  #answerOrganizerOffer(session: RoomSession, offer: object & { readonly gen: number }): void {
    const gen = offer.gen;
    // An offer that lapsed and is made again keeps its generation (only a commit moves it): each `host-offer` message is a
    // new object in the state, which is what tells the two apart.
    if (this.#organizerOffer !== offer) {
      this.#organizerOffer = offer;
      this.#organizerOfferSerial++;
    }
    const key = `${ORGANIZER_SLOT}:${gen}:${this.#organizerOfferSerial}`;
    if (this.#answered.has(key)) return;
    if (!this.#deps.room?.epicStore) {
      this.#answered.add(key);
      session.hostDecline(ORGANIZER_SLOT, gen, "unsupported");
      return;
    }
    if (!session.podHandoffReady(gen)) return;
    this.#answered.add(key);
    this.#organizerClaim = { session, gen, key };
    if (!session.hostClaim(ORGANIZER_SLOT, gen, { stamp: ORGANIZER_STAMP, mods: [] })) {
      this.#answered.delete(key);
      this.#organizerClaim = null;
    }
  }

  /**
   * The room made this device the organizer. Its host record (the new token, naming the game it streams if it hosted a
   * table) is written first; then the guest session is swapped for a host one that resumes as a reloading organizer does:
   * its coordinator restores from the record the hand-off saved, and its new epoch makes every table sync again. A table it
   * hosted comes along as the organizer's own table, its game kept streaming over the new session.
   */
  async #becomeOrganizer(session: RoomSession, token: string): Promise<void> {
    const roomId = session.roomId;
    const code = session.code ?? session.state().code;
    if (!roomId || !code) return;
    const server = session.server;
    const name = session.name;
    const store = this.#storeAt(server);
    const live = this.#live?.room === session ? this.#live : null;
    const table = live ? session.hostedTable : null;
    const at = (this.#deps.now ?? Date.now)();
    const gid = live ? await this.#gidOf(live) : undefined;
    const record: LiveRoomRecord = {
      gameKey: lobbyRecordKey(code),
      roomId,
      hostToken: token,
      createdAt: at,
      lastActiveAt: at,
      code,
      name,
      ...(live ? { liveGameKey: live.gameKey } : {}),
    };
    const gameRecord: LiveRoomRecord | null = live
      ? {
          gameKey: live.gameKey,
          roomId,
          hostToken: token,
          createdAt: at,
          lastActiveAt: at,
          code,
          name,
          ...(gid ? { gid } : {}),
        }
      : null;
    try {
      await store?.save(record);
      if (gameRecord) await store?.save(gameRecord);
    } catch {
      // Without a durable record a reload could not organize: stay a guest. The token is kept by nobody, so the pod waits.
      return;
    }
    if (this.#session !== session) return;
    if (table) session.forgetTableToken(table);
    if (live && gameRecord) {
      live.record = gameRecord;
      this.#detachGame(live);
    }
    this.#leftRooms.delete(leftRoomKey(server, roomId));
    const host = this.#newSession("host", name, server);
    this.#resumeHostOn(host, record, server, code);
    if (live && table) this.#rehome = { session: host, live, table };
  }

  /** The admission id a running game was streaming under: its record's, kept through a re-homing so the publisher reconciles. */
  async #gidOf(live: Live): Promise<string | undefined> {
    if (live.record?.gid) return live.record.gid;
    try {
      return (await this.#storeAt(live.server)?.load(live.gameKey))?.gid;
    } catch {
      return undefined;
    }
  }

  /** The game stops streaming over `live.room` without ending: another session takes it up (`#attachRehomed`). */
  #detachGame(live: Live): void {
    live.room = null;
    live.publisher.onDisconnected();
    live.pod?.onDisconnected();
  }

  /**
   * This organizer was replaced. Its coordinator goes with the session, and its saved pod log is kept until the room shows
   * the new generation `present` (the successor holds the record then); should the successor never arrive, the room gives
   * the role back and the log is what this device resumes from. A table it hosted stays with it, as a table host over a guest session presenting the table token the
   * room sent; with none it is a plain guest again.
   */
  #stepDownOrganizer(session: RoomSession, gen: number): void {
    if (this.#session !== session) return;
    const table = session.hostedTable;
    const token = table === null ? null : session.tableTokenOf(table);
    const roomId = session.roomId;
    const code = session.code ?? session.state().code;
    const live = this.#live?.room === session ? this.#live : null;
    if (table === null || token === null || !live || !roomId || !code) {
      this.#demote(session);
      this.#session?.clearPodLogWhenPresent(gen);
      return;
    }
    void this.#keepTable(session, table, token, live, roomId, code, gen);
  }

  async #keepTable(
    session: RoomSession,
    table: string,
    token: string,
    live: Live,
    roomId: string,
    code: string,
    gen: number,
  ): Promise<void> {
    const server = session.server;
    const name = session.name;
    const at = (this.#deps.now ?? Date.now)();
    const gid = await this.#gidOf(live);
    // The game's record becomes an Epic table host's (`table`): a reload rejoins as that table's host, never as the organizer.
    const record: LiveRoomRecord = {
      gameKey: live.gameKey,
      roomId,
      hostToken: token,
      createdAt: at,
      lastActiveAt: at,
      code,
      name,
      table,
      ...(gid ? { gid } : {}),
    };
    const store = this.#storeAt(server);
    try {
      await store?.save(record);
      // The room token the lobby record holds is revoked: it must not resume as the organizer.
      await store?.clear(lobbyRecordKey(code));
    } catch {
      if (this.#session === session) {
        this.#demote(session);
        this.#session?.clearPodLogWhenPresent(gen);
      }
      return;
    }
    if (this.#session !== session || this.#live !== live) return;
    live.record = record;
    this.#detachGame(live);
    this.#keepRecords = true;
    let guest: RoomSession;
    try {
      guest = this.#newSession("guest", name, server);
    } finally {
      this.#keepRecords = false;
    }
    guest.clearPodLogWhenPresent(gen);
    this.#mirrorCountSent = -1;
    this.#leftRooms.delete(leftRoomKey(server, roomId));
    this.#rehome = { session: guest, live, table };
    void guest.startGuest(code);
  }

  /** A re-homed game streams again once the room names its new session the host of that table. */
  #attachRehomed(session: RoomSession): void {
    const wait = this.#rehome;
    if (!wait || wait.session !== session || this.#session !== session) return;
    if (!session.hosting || session.hostedTable !== wait.table) return;
    this.#rehome = null;
    if (this.#live !== wait.live) return;
    // The room already holds this game's log: the publisher reconciles with it as for any resume.
    wait.live.publisher.requireAdmittedRoom();
    const gid = wait.live.record?.gid;
    if (gid) wait.live.publisher.adoptGid(gid);
    this.#attachRoom(wait.live, session, gid);
  }

  /**
   * An Epic table's claim this device could not carry out (its game would not import or save): the table token the room
   * sent is forgotten, so no hello presents it, and the room is told at once so the slot reopens (`host-decline` inside
   * the reattach window) instead of waiting the window out with a host that never hosts.
   */
  #giveBackTable(session: RoomSession, slot: string, gen: number): void {
    if (this.#session !== session) return;
    session.forgetTableToken(slot);
    session.hostDecline(slot, gen, "unsupported");
  }

  /** The claimed Epic table's resume waits for the roster to name this device its host (`#becomeTableHost`). */
  #resumeOnHosting: { readonly session: RoomSession; readonly slot: string; readonly resume: () => void } | null = null;

  /** An Epic table host whose table changed hands stands down in place: its game stops streaming, the session stays a guest. */
  #standDown(session: RoomSession): void {
    if (this.#session !== session) return;
    const live = this.#live?.room === session ? this.#live : null;
    if (live) {
      this.#handedOver.add(live.gameKey);
      this.#end(live);
    }
    this.#mirrorCountSent = -1;
  }

  /**
   * This host was replaced (`host-changed` for another device, or a welcome that no longer honours its token): stop
   * publishing, forget the host record so a reload does not try to host, and follow the room as a guest (2.8 point 8, 2.10).
   * The game stays on this device as the mirror the guest session holds; nothing is told to the room.
   */
  #demote(session: RoomSession): void {
    if (this.#session !== session || session.role !== "host") return;
    const roomId = session.roomId;
    const code = session.code ?? session.state().code;
    if (!roomId) return;
    const live = this.#live?.room === session ? this.#live : null;
    if (live) {
      this.#handedOver.add(live.gameKey);
      this.#end(live);
    }
    const server = session.server;
    const name = session.name;
    const guest = this.#newSession("guest", name, server);
    this.#mirrorCountSent = -1;
    this.#leftRooms.delete(leftRoomKey(server, roomId));
    void guest.startGuest(code ?? roomId);
  }

  /** Drops the lobby record of a room this device left as host, and the record of the game it named. */
  async #forgetHostedRoom(code: string, server: string | null, liveKey?: string): Promise<void> {
    const store = this.#storeAt(server);
    if (!store) return;
    try {
      const record = await store.load(lobbyRecordKey(code));
      for (const key of new Set([liveKey, record?.liveGameKey])) if (key) await store.clear(key);
      await store.clear(lobbyRecordKey(code));
    } catch {
      // A store that fails leaves the records to the idle limit.
    }
  }

  /** Whether a saved record, read from `server`'s keys, names a room this device already left as host there, for good or for now. */
  #left(record: LiveRoomRecord | null, server: string | null): "over" | "for-now" | undefined {
    return record === null ? undefined : this.#leftRooms.get(leftRoomKey(server, record.roomId));
  }

  #postRoom(state: RoomState, server: string | null | undefined = this.#session?.server): void {
    // The state says which server it is on, so the main thread stamps recent rooms with the one the session used.
    const stamped =
      state.roomId !== null || state.code !== null || state.locked || state.roomPasswordAsk
        ? { ...state, server: server ?? null }
        : state;
    this.#roomState = stamped;
    this.#deps.room?.onState(stamped);
    this.#branding.onRoom(stamped, server ?? null);
  }

  #openPending(gameKey: string): void {
    if (this.#live || this.#pending?.gameKey !== gameKey) return;
    this.#open(this.#pending);
    this.#pending = null;
  }

  /** A saved game whose record names a lobby room joins it before its first command. */
  async #resumeEarly(gameKey: string): Promise<void> {
    // The server the record is read from, kept for the clear below: a change in Settings meanwhile must not clear
    // another server's record for the same game (#1395).
    const inUse = this.#deps.syncUrl;
    let server = inUse;
    let record: LiveRoomRecord | null = null;
    try {
      if (this.#scopedStore) ({ server, record } = await this.#scopedStore.find(gameKey));
    } catch {
      return;
    }
    const left = this.#left(record, server);
    if (left === "for-now") return;
    if (left === "over") {
      void this.#storeAt(server)
        ?.clear(gameKey)
        .catch(() => {});
      return;
    }
    // A record from a server that is no longer the default opens nothing early; `#begin` decides on the new one.
    if (this.#deps.syncUrl !== inUse) return;
    if (!record?.code || !recordFresh(record, (this.#deps.now ?? Date.now)())) return;
    // An Epic table host's record (a hand-over made this device the host of a table): the game streams as that table once
    // the room says so, over a guest session that presents the table token. It is never a room host's record.
    if (record.table !== undefined) {
      this.#awaitTableHost(gameKey, record.table, record, server);
      return;
    }
    this.#openPending(gameKey);
  }

  /** A reloaded Epic table host's game, held until its guest session is the room's host of the table (`#resumeEarly`). */
  #tableWait: { readonly session: RoomSession; readonly table: string; readonly gameKey: string } | null = null;

  #awaitTableHost(gameKey: string, table: string, record: LiveRoomRecord, server: string | null): void {
    let session = this.#session;
    if (!session) {
      const name = (record.name?.trim() || this.#lastName || this.#deps.room?.onlineName?.trim()) ?? "";
      if (!name || !this.#deps.room || !record.code) {
        void this.#storeAt(server)
          ?.clear(gameKey)
          .catch(() => {});
        return;
      }
      session = this.#newSession("guest", name, server);
      void session.startGuest(record.code);
    } else if (session.role !== "guest" || session.server !== server) return;
    this.#tableWait = { session, table, gameKey };
    this.#openWhenTableHosted(session);
  }

  #openWhenTableHosted(session: RoomSession): void {
    const wait = this.#tableWait;
    if (!wait || wait.session !== session || this.#session !== session) return;
    if (!session.hosting || session.hostedTable !== wait.table) return;
    this.#tableWait = null;
    this.#openPending(wait.gameKey);
  }

  #open(game: GameMessage): void {
    // A game started in a room streams as the table its device hosts (the first, except in an Epic room).
    const session = this.#session;
    const takes = session !== null && this.#takesGame(session, game.room);
    const table = takes ? session.hostedTable : null;
    const gid = gidOfGame(game.gameKey, game.game.createdAt);
    let notAdmitted = false;
    // The session's server whenever it takes the game, even before an Epic room's model gives its host a table.
    const home = takes ? session.server : this.#deps.syncUrl;
    const live: Live = {
      gameKey: game.gameKey,
      server: home,
      home,
      roomId: game.room,
      pod: game.pod
        ? this.#podLink(
            game.gameKey,
            game.pod,
            (m) => (live.room ? live.room.podSend(m) : false),
            table,
            (stuck) => live.room?.setPodStuck(stuck),
          )
        : null,
      publisher: new LivePublisher({
        game: game.game,
        ...(table ? { table } : {}),
        gid,
        watchBase: this.#deps.watchBase,
        send: (m) => (live.room ? live.room.send(m) : (live.socket?.send(m) ?? false)),
        onStatus: (status) => {
          if (this.#live !== live) return;
          const watchUrl = status.watchUrl && shareableWatchLink(status.watchUrl, live.server, this.#official);
          this.#report({ ...status, watchUrl, locked: this.#status.locked });
        },
        onResync: () => this.#deps.onResync?.(),
        onAdmitted: (gid) => {
          const record = live.record;
          if (!record || record.gid === gid) return;
          // The gid is deterministic (`gidOfGame`), so this record is a convenience: a failed write is not marked as
          // persisted and the next callback (ack, welcome, repair) tries again.
          const next = { ...record, gid };
          const store = this.#storeAt(live.server);
          if (!store) {
            live.record = next;
            return;
          }
          void store.save(next).then(
            () => {
              if (live.record === record) live.record = next;
            },
            () => {},
          );
        },
        onLobbyChanged: (gid) => {
          this.#end(live);
          this.#deps.onStartRefused?.(gid);
        },
        onNotAdmitted: (ownGid) => {
          notAdmitted = true;
          this.#deps.onGameNotAdmitted?.(ownGid);
        },
        onGiveUp: () => {
          // Past what the room keeps: this game is no longer streamed. A resume that found the room not holding it keeps
          // its live record: join-only follows a fresh record, so a later resume of the same save (the Open after an
          // automatic rejoin, or after a superseded Open) must be join-only again, never a plain start that replaces
          // whatever table the room holds.
          this.#end(live, notAdmitted);
        },
      }),
      socket: null,
      room: null,
      rooms: 0,
      record: null,
      touchedAt: 0,
      createAttempts: 0,
      retry: null,
      stopWaiting: null,
      failed: false,
    };
    this.#live = live;
    void this.#begin(live);
  }

  /** This table's side of the pod channel: events out, inbound events to the engine worker (Epic Multiplayer). */
  #podLink(
    gameKey: string,
    pod: NonNullable<GameMessage["pod"]>,
    send: (message: ClientMessage) => boolean,
    table: string | null,
    onStuck: (stuck: boolean) => void,
  ): PodLink {
    const link = new PodLink({
      table: table ?? pod.groupId,
      send,
      apply: (sequence, event) => this.#deps.onPodInbound?.({ kind: "pod-inbound", gameKey, sequence, event }),
      onStuck,
      setTimer: (run, ms) => this.#timers.setTimer(run, ms),
      clearTimer: (handle) => this.#timers.clearTimer(handle),
    });
    link.game(pod);
    return link;
  }

  /** A resumed game goes back to the room it had (as host); otherwise, or when that room is no use, a new one. */
  async #begin(live: Live, lookups = 0): Promise<void> {
    const now = (this.#deps.now ?? Date.now)();
    let record: LiveRoomRecord | null = null;
    if (this.#scopedStore) {
      try {
        const current = this.#session;
        if (current && this.#takesGame(current, live.roomId)) {
          live.server = current.server;
          record = await this.#scopedStore.at(live.server).load(live.gameKey);
        } else {
          // No room has it: its record says where its room is, which need not be the server in use (#1456).
          const found = await this.#scopedStore.find(live.gameKey, live.home);
          if (this.#live !== live) return;
          live.server = found.server;
          record = found.record;
        }
      } catch {
        // A read error is not an absent record: a second room would orphan the shared watch link
        // (the first room lost its host). Retry with backoff, then fail closed.
        if (this.#live !== live) return;
        if (lookups + 1 >= MAX_LOOKUPS) {
          live.failed = true;
          return;
        }
        live.retry = this.#timers.setTimer(
          () => {
            live.retry = null;
            if (this.#live === live) void this.#begin(live, lookups + 1);
          },
          reconnectDelay(lookups, this.#timers.random),
        );
        return;
      }
    }
    if (this.#live !== live) return;
    const store = this.#storeAt(live.server);
    const session = this.#session;
    if (session && session.server === live.server && this.#takesGame(session, live.roomId)) {
      // The lobby's room may still be being made (the game was started at once): wait for it, never make a plain room.
      await session.ready;
      if (this.#live !== live) return;
      if (session.roomId && session.canHost && !session.ended) {
        // A resumed game whose room was rejoined after a reload (`room-rejoin`): the room already holds its log, so the
        // publisher reconciles with it as for any resume instead of starting a log of its own.
        const saved =
          record?.code &&
          record.gameKey === live.gameKey &&
          record.roomId === session.roomId &&
          recordFresh(record, now)
            ? record
            : null;
        if (saved) {
          live.publisher.requireAdmittedRoom();
          if (saved.gid) live.publisher.adoptGid(saved.gid);
        }
        this.#attachRoom(live, session, saved?.gid);
        return;
      }
    }
    const left = this.#left(record, live.server);
    if (left === "for-now") {
      // The player stopped trying to get into its room: the game doesn't take them there, and Rejoin still can.
      this.#end(live, true);
      return;
    }
    if (left === "over") {
      void store?.clear(live.gameKey).catch(() => {});
      record = null;
    }
    if (record?.table !== undefined) {
      // An Epic table host's record is never a room host's: with no hosting guest session to stream through, the game
      // stays unstreamed and the record is kept for the session that will host it (`#awaitTableHost`).
      this.#end(live, true);
      return;
    }
    if (record?.code) {
      const name = (record.name?.trim() || this.#lastName || this.#deps.room?.onlineName?.trim()) ?? "";
      if (name && record.gameKey === live.gameKey && recordFresh(record, now) && this.#deps.room) {
        // A lobby room's host after a reload: back into the same room, lobby and game.
        const resumed = this.#newSession("host", name, live.server);
        this.#resumeHostOn(resumed, record, live.server, record.code);
        live.publisher.requireAdmittedRoom();
        if (record.gid) live.publisher.adoptGid(record.gid);
        this.#attachRoom(live, resumed, record.gid);
        return;
      }
      // No name to say hello with (a lobby room refuses one without): the old room is no use, the game streams on its own.
      void store?.clear(live.gameKey).catch(() => {});
      live.server = live.home;
      await this.#create(live);
      return;
    }
    if (record && record.gameKey === live.gameKey && recordFresh(record, now)) {
      live.rooms++;
      live.record = record;
      live.touchedAt = now;
      this.#connect(live, record.roomId, record.hostToken);
      return;
    }
    if (record) void store?.clear(live.gameKey).catch(() => {});
    // A room that is no use any more: the new one is an ordinary room, never on the server the old one was joined on.
    live.server = live.home;
    await this.#create(live);
  }

  /**
   * A hosted lobby room takes a game only when the game was started in that very room (`SessionConfig.room`): the room
   * stays open after its game, and a later single-player game must not attach to it (issue #880).
   */
  #takesGame(session: RoomSession, room: string | undefined): boolean {
    // The room's host, or (Epic Multiplayer) a participant the organizer made a table's host: it streams that table.
    return session.hosting && !session.ended && room !== undefined && room === session.roomId;
  }

  /** The game streams into the lobby's room, over the lobby's own socket. */
  #attachRoom(live: Live, room: RoomSession, gid?: string): void {
    live.rooms++;
    live.room = room;
    if (room.roomId) live.publisher.roomOpened(room.roomId);
    if (room.roomId && room.hostToken && room.code && room.role === "host") {
      const at = (this.#deps.now ?? Date.now)();
      const record: LiveRoomRecord = {
        gameKey: live.gameKey,
        roomId: room.roomId,
        hostToken: room.hostToken,
        createdAt: at,
        lastActiveAt: at,
        code: room.code,
        name: room.name,
        ...(gid ? { gid } : {}),
      };
      // The lobby room's record follows the host's activity too (#touch), so a reload past 12 hours finds it fresh.
      live.record = record;
      live.touchedAt = at;
      void this.#storeAt(live.server)
        ?.save(record)
        .catch(() => {});
      this.#saveLobbyRecord(room, live.gameKey);
    }
    const hooks: GameHooks = {
      onWelcome: (table) => {
        live.publisher.onWelcome(table);
        live.pod?.onWelcome();
      },
      onDisconnected: () => {
        live.publisher.onDisconnected();
        live.pod?.onDisconnected();
      },
      onMessage: (message) => {
        live.publisher.onMessage(message);
        live.pod?.onMessage(message);
      },
      // Another tab took the host socket (`replaced`): that tab still depends on the saved records, so they stay. So they do
      // when the server never answered (`unavailable`) or keeps this player out for now: the room is gone back to once it does.
      onEnded: (problem) => this.#end(live, KEEPS_RECORDS.has(problem)),
      onProposal: (proposal) => this.#deps.onProposal?.({ kind: "proposal", gameKey: live.gameKey, ...proposal }),
    };
    room.attachGame(hooks);
    // An Epic table host the room promoted in place (a hand-over's claimant) is streaming now: its reattach window ends.
    if (room.role === "guest" && room.hostedTable !== null) room.hostReady(room.hostedTable);
  }

  async #create(live: Live): Promise<void> {
    const create = this.#deps.createRoom ?? defaultCreateRoom;
    const result = await create({
      baseUrl: live.server,
      fetch: this.#deps.fetch ?? ((...args) => globalThis.fetch(...args)),
      access: this.#access,
    });
    if (this.#live !== live) return;
    if (!result.ok) {
      if (result.failure === "password" && live.server) {
        // The player can enter it while the game goes on: the room is made then.
        this.#lock(live, true);
        live.stopWaiting = onceEntered(this.#access, live.server, result.refused, () => {
          live.stopWaiting = null;
          this.#lock(live, false);
          void this.#create(live);
        });
      } else if (result.failure === "unavailable" && live.server) {
        live.retry = this.#timers.setTimer(
          () => {
            live.retry = null;
            if (this.#live === live) void this.#create(live);
          },
          reconnectDelay(live.createAttempts++, this.#timers.random),
        );
      } else {
        live.failed = true;
      }
      return;
    }
    live.createAttempts = 0;
    live.rooms++;
    const at = (this.#deps.now ?? Date.now)();
    live.record = {
      gameKey: live.gameKey,
      roomId: result.room.roomId,
      hostToken: result.room.hostToken,
      createdAt: at,
      lastActiveAt: at,
    };
    live.touchedAt = at;
    void this.#persistThenConnect(live, live.record);
  }

  /**
   * The new room's record (its host token) is durable before anything is published or the link is shown: a lost token
   * with a shared link would orphan the spectators, and the next controller would make a different room. A failed save
   * is retried (the same record, never a second room) with backoff, then this game fails closed unpublished (the
   * room, never announced, idles out on its own).
   */
  async #persistThenConnect(live: Live, record: LiveRoomRecord, saves = 0): Promise<void> {
    const store = this.#storeAt(live.server);
    if (store) {
      try {
        await store.save(record);
      } catch {
        if (this.#live !== live || live.record !== record) return;
        if (saves + 1 >= MAX_SAVES) {
          live.record = null;
          live.failed = true;
          return;
        }
        live.retry = this.#timers.setTimer(
          () => {
            live.retry = null;
            if (this.#live === live && live.record === record) void this.#persistThenConnect(live, record, saves + 1);
          },
          reconnectDelay(saves, this.#timers.random),
        );
        return;
      }
    }
    if (this.#live !== live || live.record !== record) return;
    this.#connect(live, record.roomId, record.hostToken);
  }

  /** Host activity keeps the room alive on the server, so the saved record's stamp follows it (throttled). */
  #touch(live: Live): void {
    const store = this.#storeAt(live.server);
    const record = live.record;
    if (!store || !record) return;
    const at = (this.#deps.now ?? Date.now)();
    if (at - live.touchedAt < TOUCH_EVERY_MS) return;
    live.touchedAt = at;
    live.record = { ...record, lastActiveAt: at };
    void store.save(live.record).catch(() => {});
    if (live.room) this.#saveLobbyRecord(live.room, live.gameKey);
  }

  #connect(live: Live, roomId: string, hostToken: string): void {
    const baseUrl = live.server;
    if (!baseUrl) return;
    live.publisher.roomOpened(roomId);
    const socket: RoomSocket = new RoomSocket({
      baseUrl,
      roomId,
      token: hostToken,
      caps: ["watch"],
      ...(this.#deps.room?.device ? { device: this.#deps.room.device } : {}),
      ...(this.#deps.room?.lang ? { lang: this.#deps.room.lang } : {}),
      deps: this.#timers,
      onConnection: (connected) => {
        if (!connected && live.socket === socket) live.publisher.onDisconnected();
      },
      onMessage: (message) => {
        if (live.socket !== socket) return;
        if (message.ch === "room" && message.kind === "welcome") {
          if (message.you.role !== "host") {
            // A token the room no longer honours silently joins as a watcher: this room is not ours to stream into.
            this.#replaceRoom(live);
            return;
          }
          const info = message.tables.find((t) => t.id === "t1");
          live.publisher.onWelcome(
            info
              ? {
                  commands: info.commands,
                  ended: info.ended,
                  hasHeader: info.hasHeader,
                  ...(info.gid !== undefined ? { gid: info.gid } : {}),
                  ...(info.checkpoint !== undefined ? { checkpoint: info.checkpoint } : {}),
                  ...(info.dirty ? { dirty: true } : {}),
                  ...(info.adjusted ? { adjusted: true } : {}),
                }
              : undefined,
          );
        }
        live.publisher.onMessage(message);
      },
      onReplaced: () => {
        // Another device took over as this table's host: stop streaming from here.
        this.#end(live);
      },
      onClosed: () => {
        // The room is over (ended or idle): nothing more to send, and the link no longer opens a live game.
        this.#end(live);
      },
      onGone: () => this.#replaceRoom(live),
      onBlocked: () => this.#end(live, true),
      onLocked: (locked) => this.#lock(live, locked),
    });
    live.socket = socket;
    socket.connect();
  }

  /** The room is no use (gone, or not ours): one fresh room takes over the same log, then no more. */
  #replaceRoom(live: Live): void {
    live.socket?.close();
    live.socket = null;
    live.publisher.onDisconnected();
    if (this.#live !== live) return;
    live.record = null;
    void this.#storeAt(live.server)
      ?.clear(live.gameKey)
      .catch(() => {});
    if (live.rooms < MAX_ROOMS_PER_GAME) void this.#create(live);
    else live.failed = true;
  }

  /** This game's stream is over (the room closed, was taken over, or refused the log): the next game starts clean. */
  #end(live: Live, keepRecords = false): void {
    if (!keepRecords)
      void this.#storeAt(live.server)
        ?.clear(live.gameKey)
        .catch(() => {});
    if (live.retry !== null) this.#timers.clearTimer(live.retry);
    live.stopWaiting?.();
    live.socket?.close();
    live.socket = null;
    live.pod?.dispose();
    if (live.room) {
      live.room.setPodStuck(false);
      live.room.detachGame();
      // The room is back to its lobby: no game in progress for a reload to resume.
      this.#saveLobbyRecord(live.room);
      live.room = null;
    }
    if (this.#live !== live) return;
    this.#live = null;
    this.#pending = null;
    this.#report(NO_LIVE_STATUS);
  }

  /** Leaves the current game's room (a new game, the stream switched off), telling it the table is over. */
  #leave(): void {
    const live = this.#live;
    live?.publisher.abandon();
    if (live) this.#end(live);
    this.#pending = null;
    this.#tableWait = null;
    this.#report(NO_LIVE_STATUS);
  }

  #lock(live: Live, locked: boolean): void {
    if (this.#live === live) this.#report({ ...this.#status, locked: locked ? live.server : null });
  }

  #report(status: LiveStatus): void {
    const last = this.#status;
    if (
      last.watchUrl === status.watchUrl &&
      last.watchers === status.watchers &&
      last.connected === status.connected &&
      last.locked === status.locked
    ) {
      return;
    }
    this.#status = status;
    this.#deps.onStatus(status);
  }
}

/** A room this device left as host, by server and room id: the same id on another server is another room (#1395). */
const leftRoomKey = (server: string | null, roomId: string): string => `${server ?? ""}|${roomId}`;
