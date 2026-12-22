/**
 * The lobby as the UI sees it (issue #880): folds a room's messages (`welcome`, `roster`, `lobby`, `table`, `said`,
 * `backlog`, `refused`, `closed`) into one plain `RoomState`. No socket, no timers: the room session feeds it and posts
 * `state()` to the main thread whenever a call says something changed.
 */
import type { Participant, RoomBuild, RoomClosedReason, ServerMessage, TableInfo } from "@mc/sync-worker/room-protocol";
import { FIRST_TABLE, HOST_COLLECT_MS, HOST_OFFER_MS, isHostOrder, pingQuality } from "@mc/sync-worker/room-protocol";
import { compareVersions, isBetaVersion } from "../engine/app-version.js";
import {
  MAX_CHAT_KEPT,
  NO_ROOM,
  playerIdOfSeat,
  type RoomAsk,
  type BuildGap,
  type RoomChatLine,
  type HostOfferView,
  type HostSlotView,
  type RoomHostActivity,
  type RoomVillainCursor,
  type TablePlan,
  type ReadyCheckState,
  type RoomDeckProblem,
  type RoomConnection,
  type RoomConnectionNote,
  MAX_CONNECTION_NOTES,
  type RoomParticipant,
  type RoomProblem,
  type RoomRefusal,
  type RoomRequest,
  type RoomRole,
  type RoomSeat,
  type RoomState,
  type CompetitiveState,
  type TeamId,
} from "./room-state.js";
import type { LobbyState } from "@mc/sync-worker/room-protocol";
import type { CampaignBetweenState } from "./campaign-between-types.js";
import type { CampaignHave } from "./campaign-resume.js";
import { epicStateOf, hostedTableOf } from "./epic-view.js";
import { readPodState, type PodStateWire } from "./pod-wire.js";

/** What each reason a room closes for is to this player. */
const CLOSED_PROBLEMS: Readonly<Record<RoomClosedReason, RoomProblem>> = {
  ended: "closed-ended",
  idle: "closed-idle",
  disabled: "closed-disabled",
  host: "closed-host",
  admin: "closed-admin",
  removed: "removed",
};

/** Refusals that name the seat the player just asked for. */
const SEAT_REFUSALS = new Set(["build-mismatch", "multi-seat", "seat-taken", "no-such-seat", "no-such-participant"]);

/**
 * The same build: equal versions, and equal rules fingerprints when both sides have one (an older client sends none,
 * then only the versions count). Mirrors the room's `sameBuild`, which is the authority.
 */
export const sameBuild = (a: RoomBuild | undefined, b: RoomBuild | undefined): boolean =>
  a !== undefined &&
  b !== undefined &&
  a.appVersion === b.appVersion &&
  a.contentVersion === b.contentVersion &&
  (!a.rules || !b.rules || a.rules === b.rules);

/** How `mine` differs from the host's build, for the words that say who should update; null when they match. */
export function buildGapOf(mine: RoomBuild | undefined, host: RoomBuild | undefined): BuildGap | null {
  if (!mine || !host || sameBuild(mine, host)) return null;
  // A build read off an older room's settings may lack a version: it cannot be ordered. Nor can the beta site's
  // `1.0.0-<commit>` (`view/app-version.ts`, `channelVersionOf`): semver puts it before 1.0.0, but it is main, ahead
  // of that release.
  const order =
    typeof mine.appVersion === "string" &&
    typeof host.appVersion === "string" &&
    !isBetaVersion(mine.appVersion) &&
    !isBetaVersion(host.appVersion)
      ? compareVersions(mine.appVersion, host.appVersion)
      : null;
  if (order === -1) return "hostNewer";
  if (order === 1) return "hostOlder";
  // Versions that cannot be ordered (a dev build) but differ are just different; "same version" needs them equal.
  return mine.appVersion === host.appVersion ? "rules" : "other";
}

export interface RoomModelOptions {
  readonly role: Exclude<RoomRole, "none">;
  readonly name: string;
  readonly build: RoomBuild;
  /** The web version's address the join link hangs off. */
  readonly linkBase: string;
  readonly roomId?: string;
  readonly code?: string;
  /** Wall-clock time for the connection log; `Date.now` when absent. */
  readonly now?: () => number;
}

/** A ping move smaller than this is not worth a new state of its own (#1419). */
const PING_SHOWN_STEP_MS = 10;

const pingOf = (ping: number | undefined): { ping?: number } => (ping === undefined ? {} : { ping });

const TEAM_IDS: readonly TeamId[] = ["registration", "resistance"];

/** A Competitive room's teams, readiness and tie-break option from the lobby; null in any other mode. */
function competitiveStateOf(lobby: LobbyState | null, seats: readonly RoomSeat[]): CompetitiveState | null {
  if (lobby?.settings.mode !== "competitive") return null;
  const status = lobby.competitive?.teams;
  const team = (id: TeamId) => ({
    team: id,
    seats: seats.filter((s) => s.team === id).map((s) => s.id),
    submitted: status?.[id].submitted ?? false,
    ready: status?.[id].ready ?? false,
  });
  const teams = { registration: team("registration"), resistance: team("resistance") };
  const size = teams.registration.seats.length;
  const sized = (size === 1 || size === 2) && teams.resistance.seats.length === size && seats.length === size * 2;
  const mine = seats.find((s) => s.mine && s.team !== null);
  return {
    myTeam: mine?.team ?? null,
    teams,
    tieBreaks: lobby.settings.tieBreaks !== false,
    sized,
    canStart: sized && TEAM_IDS.every((id) => teams[id].submitted && teams[id].ready),
    rev: lobby.competitive?.rev ?? 0,
  };
}

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null;

/**
 * A cheap check of the between state the room relays as opaque JSON: lists of objects with the keys a page reads. A state that
 * fails it (a build mismatch, a bad host) is dropped rather than handed to a page that would throw on it.
 */
function isBetweenShape(message: {
  readonly prompts: readonly unknown[];
  readonly proposals: readonly unknown[];
  readonly locked: readonly unknown[];
  readonly seats: readonly unknown[];
}): boolean {
  return (
    message.prompts.every((item) => isObject(item) && typeof item.key === "string" && Array.isArray(item.options)) &&
    message.proposals.every((item) => isObject(item) && typeof item.key === "string" && Array.isArray(item.options)) &&
    message.locked.every((item) => typeof item === "string") &&
    message.seats.every(
      (item) => isObject(item) && typeof item.seatNumber === "number" && typeof item.seat === "string",
    )
  );
}

export class RoomModel {
  readonly #role: Exclude<RoomRole, "none">;
  readonly #name: string;
  readonly #build: RoomBuild;
  readonly #linkBase: string;
  #roomId: string | null;
  #code: string | null;
  #connection: RoomConnection = "connecting";
  #locked = false;
  /** The room's own password is being asked for (#1454); null: it is not. */
  #passwordAsk: "ask" | "wrong" | "create" | null = null;
  #busy = false;
  #problem: RoomProblem | null = null;
  #me: { id: string; name: string } | null = null;
  #participants: readonly Participant[] = [];
  #lobby: LobbyState | null = null;
  /** `#lobby` is from before a drop (`RoomState.lobbyStale`). */
  #lobbyStale = false;
  #chat: RoomChatLine[] = [];
  #chatLive = 0;
  /** What the server's owner welcomes everyone with (#1454): kept beside the chat, whose history is the room's. */
  #serverWelcome: RoomChatLine | null = null;
  /** The next line's `seq`: only rises, whatever is evicted or replaced. */
  #chatSeq = 0;
  #hostActivity: RoomHostActivity | null = null;
  #villainCursor: RoomVillainCursor | null = null;
  #tablePlan: TablePlan | null = null;
  #readyCheck: { check: ReadyCheckState; receivedAt: number } | null = null;
  #readyCheckOffered = false;
  #canRemove = false;
  #blockedCount = 0;
  #keepOutUnmatched = 0;
  #campaignCopy: { runId: string; rev: number; record: string } | null = null;
  #campaignBetween: CampaignBetweenState | null = null;
  /** The newest `campaign-have` per participant id (the room stamps `from`). */
  readonly #campaignHaves = new Map<string, CampaignHave & { runId: string }>();
  #refusal: RoomRefusal | null = null;
  #refusalSeq = 0;
  #lastSeat: string | undefined;
  /** The table this device follows as its game (its own in an Epic room, else the first): `#table` is its info. */
  #view = FIRST_TABLE;
  #table: TableInfo | null = null;
  /** Every table the room reported, for an Epic room's tables list. */
  readonly #tableInfos = new Map<string, TableInfo>();
  /** Epic rooms: watchers per table (`roster.watching`), the organizer's last `pod:state`, and what this device follows. */
  #watching: Readonly<Record<string, number>> = {};
  #podState: PodStateWire | null = null;
  #follow: "all" | readonly string[] = "all";
  /** The table host's wait for the pod coordinator is not clearing (`EpicState.podStuck`). */
  #podStuck = false;
  /** The host's own game is streaming (set by the session): `started` before the room's `table` message says so. */
  #hostStarted = false;
  #welcomed = false;
  /** The room advertised `succession` in its welcome; without it every `host-*` message is ignored (#884). */
  #succession = false;
  #adminReadsChat = false;
  /** The room advertised `no-live-list`: this server does not list rooms in Live now (#1454). */
  #liveListOff = false;
  #listPass = false;
  #roomPasswords = false;
  /** This device's host was asked for a password because the server wants one in every room (#1454). */
  #passwordRequired = false;
  readonly #hostSlots = new Map<string, HostSlotView>();
  #hostOffer: HostOfferView | null = null;
  /** Seats asked for and not yet answered: the room keeps requests in memory only, so they are sent again after a wake. */
  readonly #wanted = new Set<string>();
  /** Host: requests from seat holders awaiting its answer (memory only, as the room's own are). */
  #requests: RoomRequest[] = [];
  #requestSeq = 0;
  /** Guest: my last request to the host and its answer. */
  #ask: RoomAsk | null = null;
  #askSeq = 0;
  /**
   * The host's engine refused my deck in a seat at Start. Kept with what the seat looked like then (its deck and the
   * lobby's mods), so it disappears once either changes: the verdict may be different now.
   */
  readonly #deckProblems = new Map<string, RoomDeckProblem & { readonly key: string }>();

  #now: () => number;
  #myPing: number | null = null;
  #connectionLog: RoomConnectionNote[] = [];

  constructor(options: RoomModelOptions) {
    this.#now = options.now ?? (() => Date.now());
    this.#role = options.role;
    this.#name = options.name;
    this.#build = options.build;
    this.#linkBase = options.linkBase;
    this.#roomId = options.roomId ?? null;
    this.#code = options.code ?? null;
  }

  get meId(): string | null {
    return this.#me?.id ?? null;
  }

  get roomId(): string | null {
    return this.#roomId;
  }

  get code(): string | null {
    return this.#code;
  }

  /** The room's lobby seats, for the session's token upkeep. */
  get lobby(): LobbyState | null {
    return this.#lobby;
  }

  /** The table I run (the organizer's own, or a table host's), or null; in a standard room the host's is the first. */
  get hostedTable(): string | null {
    return hostedTableOf(this.#participants.find((p) => p.id === this.meId));
  }

  /** I am a host of some table: the room has made me one. */
  get isHost(): boolean {
    return this.#participants.find((p) => p.id === this.meId)?.role === "host";
  }

  /** The table whose game this device follows as a player or watcher. */
  get view(): string {
    return this.#view;
  }

  /** Follows `table` as this device's game (its own table in an Epic room). */
  setView(table: string): void {
    if (table !== this.#view) this.#villainCursor = null;
    this.#view = table;
    this.#table = this.#tableInfos.get(table) ?? null;
  }

  /** The room's info for any table (the hosted table's, for a host's publisher). */
  tableInfo(table: string): TableInfo | null {
    return this.#tableInfos.get(table) ?? null;
  }

  /** Epic rooms: what this device asked to follow (`follow`); the state shows it. */
  setFollow(follow: "all" | readonly string[]): void {
    this.#follow = follow;
  }

  setPodStuck(stuck: boolean): void {
    this.#podStuck = stuck;
  }

  get follow(): "all" | readonly string[] {
    return this.#follow;
  }

  /** Epic rooms: the organizer's shared state, as broadcast (or as its own coordinator made it). */
  setPodState(state: PodStateWire): void {
    this.#podState = state;
  }

  /** The engine players behind these seat ids (a seat without one yet is left out). */
  playersOfSeats(seatIds: readonly string[]): string[] {
    const out: string[] = [];
    for (const id of seatIds) {
      const player = this.#lobby?.seats.find((s) => s.id === id)?.player;
      if (player !== undefined) out.push(playerIdOfSeat(player));
    }
    return out;
  }

  /** Guest: a request to the host went out; its answer fills the status in. */
  noteAsk(what: "undo" | "adjust"): number {
    const seq = ++this.#askSeq;
    this.#ask = { what, status: "waiting", seq };
    return seq;
  }

  /** Guest: forgets the last request's answer (the player has read it). */
  clearAsk(): void {
    this.#ask = null;
  }

  /** Removes and returns a pending request (the host answered it), or undefined when it is gone. */
  takeRequest(id: string): RoomRequest | undefined {
    const found = this.#requests.find((r) => r.id === id);
    if (found) this.#requests = this.#requests.filter((r) => r !== found);
    return found;
  }

  /** The room can hand its host role over (`succession` capability). */
  get succession(): boolean {
    return this.#succession;
  }

  /** The slot's last `host-state` (generation, state), or null before the room has said. */
  hostSlot(slot: string): HostSlotView | null {
    return this.#hostSlots.get(slot) ?? null;
  }

  /** The open offer aimed at this device, if any (and not yet lapsed on this device's clock). */
  get hostOffer(): HostOfferView | null {
    const offer = this.#hostOffer;
    return offer && offer.until > this.#now() ? offer : null;
  }

  /** This device answered or gave up the offer for `slot` (a decline): it is no longer open here. */
  clearHostOffer(slot: string): boolean {
    if (this.#hostOffer?.slot !== slot) return false;
    this.#hostOffer = null;
    return true;
  }

  /** A `welcome` for a watcher that attaches late (the guest's feed): who is here and what the table holds. */
  welcomeFor(): ServerMessage | null {
    const me = this.#participants.find((p) => p.id === this.meId);
    if (!me) return null;
    return {
      v: 1,
      ch: "room",
      kind: "welcome",
      you: me,
      caps: ["watch"],
      participants: this.#participants,
      tables: this.#table ? [this.#table] : [],
    };
  }

  /** Every table the room knows has ended its game (an Epic game is over: the lobby can start another). */
  get allTablesEnded(): boolean {
    return this.#tableInfos.size > 0 && [...this.#tableInfos.values()].every((t) => t.ended);
  }

  /** What the room reported of the first table, for a publisher that attaches after the welcome. */
  get table(): TableInfo | null {
    return this.#table;
  }

  setRoom(roomId: string, code?: string): void {
    this.#roomId = roomId;
    if (code) this.#code = code;
  }

  /** The seat of the request just sent, so a refusal can name it. */
  noteRequest(seat: string): void {
    this.#lastSeat = seat;
  }

  /** A request was sent (`want`) or given up (`!want`). */
  want(seat: string, want: boolean): void {
    if (want) this.#wanted.add(seat);
    else this.#wanted.delete(seat);
  }

  /**
   * Seats I asked for that the lobby no longer lists as requested or held by me (the room woke and forgot): their
   * requests go out again. Seats I hold or that someone else holds are dropped from the wanted set.
   */
  lostRequests(): string[] {
    const me = this.meId;
    const lost: string[] = [];
    for (const seat of [...this.#wanted]) {
      const s = this.#lobby?.seats.find((x) => x.id === seat);
      if (!s || (me && s.holder !== undefined)) this.#wanted.delete(seat);
      else if (!me || !(s.requested ?? []).includes(me)) lost.push(seat);
    }
    return lost;
  }

  /** I chose a deck again (or gave the seat up): whatever the host said about the old one no longer applies. */
  clearDeckProblem(seat: string): void {
    this.#deckProblems.delete(seat);
  }

  /** What a seat's deck problem is keyed by: its summary and the lobby's allowed mods. */
  #deckKey(seat: string): string {
    const found = this.#lobby?.seats.find((s) => s.id === seat);
    return JSON.stringify([found?.deck ?? null, this.#lobby?.settings.mods ?? []]);
  }

  setHostStarted(started: boolean): void {
    this.#hostStarted = started;
  }

  connected(): void {
    this.#connection = "connected";
    this.#problem = null;
  }

  #note(kind: RoomConnectionNote["kind"], ping?: number): void {
    const note: RoomConnectionNote = { at: this.#now(), kind, ...(ping !== undefined ? { ping } : {}) };
    this.#connectionLog = [...this.#connectionLog, note].slice(-MAX_CONNECTION_NOTES);
  }

  /**
   * A keepalive measurement (#1419). True when it is worth publishing: the first one, a change of quality, or a move of
   * at least `PING_SHOWN_STEP_MS` (a wobble of a few milliseconds waits for the next publish). Logs a change of quality.
   */
  latency(ms: number): boolean {
    const before = this.#myPing;
    if (before === ms) return false;
    this.#myPing = ms;
    const newBand = before === null || pingQuality(before) !== pingQuality(ms);
    if (newBand) this.#note("ping", ms);
    return newBand || Math.abs(ms - (this.#shownPing ?? ms)) >= PING_SHOWN_STEP_MS;
  }

  /** The ping the last published state carried, so small moves are not published one by one. */
  #shownPing: number | null = null;

  /** The socket dropped (it retries by itself). */
  dropped(): void {
    if (this.#connection === "connected") this.#note("dropped");
    // The room resends the host's step to a rejoining socket; an old one must not outlive the connection.
    this.#hostActivity = null;
    // The room resends the host's cursor to a rejoining guest; an old one must not outlive the connection.
    this.#villainCursor = null;
    // The room forgets the plan too when it is evicted: the host sends it again once it is back.
    this.#tablePlan = null;
    // The room resends a running check to a rejoining socket; an old one must not tick on past the connection.
    this.#readyCheck = null;
    if (this.#connection === "ended") return;
    this.#lobbyStale = this.#lobby !== null;
    this.#connection = this.#welcomed ? "reconnecting" : "connecting";
  }

  /** The server waits for its password, or the player has entered it. */
  setLocked(locked: boolean): void {
    this.#locked = locked;
  }

  /** The server asks for a password in every room, as the host's create found (#1454): the lobby does not offer to remove it. */
  setPasswordRequired(on: boolean): void {
    this.#passwordRequired = on;
  }

  /** The room's own password tries are spent by everyone's guesses (`room-busy`): the join waits and asks the door again, a few times. */
  setBusy(busy: boolean): void {
    this.#busy = busy;
  }

  /** The room wants its password (`wrong`: the one sent was refused), or (null) the player has typed one. */
  setPasswordAsk(ask: "ask" | "wrong" | "create" | null): void {
    this.#passwordAsk = ask;
  }

  /** Nothing more will come: `problem` says why. */
  ended(problem: RoomProblem): void {
    this.#locked = false;
    this.#passwordAsk = null;
    this.#busy = false;
    this.#connection = "ended";
    this.#problem = problem;
  }

  /** Applies a room message; false when it changed nothing the UI shows. */
  onMessage(message: ServerMessage): boolean {
    if (message.ch === "chat") {
      if (message.kind === "backlog") {
        // A reconnect re-sends history: a line already held (same sender, time and words) keeps its `seq`, so only the
        // truly new lines are new to the screen (and to a screen reader's log). Each held line is matched once.
        const held = new Map<string, RoomChatLine[]>();
        for (const line of this.#chat) {
          const key = `${line.from}|${line.at}|${line.text}`;
          held.set(key, [...(held.get(key) ?? []), line]);
        }
        this.#chat = message.lines.slice(-MAX_CHAT_KEPT).map((line) => {
          const { seq = this.#chatSeq++, live } = held.get(`${line.from}|${line.at}|${line.text}`)?.shift() ?? {};
          return { ...line, mine: line.from === this.meId, seq, ...(live === undefined ? {} : { live }) };
        });
        return true;
      }
      if (message.kind === "server-welcome") {
        // Sent again at every reconnect: the same words are already there.
        if (this.#serverWelcome?.text === message.text) return false;
        const { text, at } = message;
        // It counts as arriving now, so a lobby whose chat is closed or behind a tab shows there is something to read.
        this.#chatLive += 1;
        const seq = this.#chatSeq++;
        this.#serverWelcome = { from: "", text, at, server: true, mine: false, seq, live: this.#chatLive };
        return true;
      }
      const { v: _v, ch: _ch, kind: _kind, ...line } = message;
      this.#chatLive += 1;
      this.#chat = [
        ...this.#chat,
        { ...line, mine: line.from === this.meId, seq: this.#chatSeq++, live: this.#chatLive },
      ].slice(-MAX_CHAT_KEPT);
      return true;
    }
    if (message.ch === "game") {
      if (
        message.kind === "request" &&
        (this.#role === "host" || this.isHost) &&
        message.table === (this.hostedTable ?? FIRST_TABLE)
      ) {
        // One pending request of a kind per asker: asking again replaces the note rather than piling up.
        const kept = this.#requests.filter((r) => !(r.from === message.from && r.what === message.what));
        const name = this.#participants.find((p) => p.id === message.from)?.name ?? "";
        this.#requests = [
          ...kept,
          {
            id: `r${++this.#requestSeq}`,
            from: message.from,
            name,
            what: message.what,
            note: message.note,
            ...(message.rid === undefined ? {} : { rid: message.rid }),
            ...(message.base === undefined ? {} : { base: message.base }),
            ...(message.target === undefined ? {} : { target: message.target }),
            ...(message.moves === undefined ? {} : { moves: message.moves }),
            ...(message.epoch === undefined ? {} : { epoch: message.epoch }),
          },
        ];
        return true;
      }
      if (message.kind === "request-answer" && message.table === this.#view) {
        if (this.#ask?.status !== "waiting") return false;
        // An answer to an earlier ask (I have asked again since) is not an answer to this one.
        if (message.rid !== undefined && message.rid !== this.#ask.seq) return false;
        this.#ask = { ...this.#ask, status: message.accepted ? "accepted" : "declined" };
        return true;
      }
      if (message.kind === "end") {
        const info = this.#tableInfos.get(message.table);
        if (!info) return false;
        this.#tableInfos.set(message.table, { ...info, ended: true });
        if (message.table === this.#view) this.#table = this.#tableInfos.get(message.table) ?? null;
        return true;
      }
      return false;
    }
    if (message.ch === "pod") {
      if (message.kind !== "state") return false;
      const state = readPodState(message.state);
      if (!state) return false;
      this.#podState = state;
      return true;
    }
    switch (message.kind) {
      case "welcome":
        this.#requests = [];
        this.#welcomed = true;
        this.#busy = false;
        // A ping belongs to its connection (#1419): the reconnecting line keeps the last one as "Last ping", but a new
        // connection measures afresh, and one to a server without the ping capability never shows a stale one as current.
        this.#myPing = null;
        this.#me = { id: message.you.id, name: message.you.name ?? this.#name };
        this.#participants = message.participants;
        // Hosting state belongs to the connection: the room says it again after `welcome` (`host-state`).
        this.#succession = message.caps.includes("succession");
        this.#adminReadsChat = message.caps.includes("admin-reads-chat");
        this.#liveListOff = message.caps.includes("no-live-list");
        this.#listPass = message.caps.includes("list-pass");
        this.#roomPasswords = message.caps.includes("room-password");
        this.#readyCheckOffered = message.caps.includes("ready-check");
        this.#canRemove = message.caps.includes("remove");
        // The room tells a host the count again right after `welcome`; a guest is never told.
        this.#blockedCount = 0;
        this.#hostSlots.clear();
        this.#hostOffer = null;
        this.#tableInfos.clear();
        for (const info of message.tables) this.#tableInfos.set(info.id, info);
        this.#table = this.#tableInfos.get(this.#view) ?? null;
        this.#connection = "connected";
        this.#problem = null;
        this.#note("connected");
        return true;
      case "roster":
        this.#participants = message.participants;
        this.#watching = message.watching ?? {};
        // An asker who left cannot be answered (the room refuses a `to` that is not connected).
        this.#requests = this.#requests.filter((r) => message.participants.some((p) => p.id === r.from));
        return true;
      case "table":
        this.#tableInfos.set(message.table.id, message.table);
        if (message.table.id !== this.#view) return this.#lobby?.settings.mode === "epic";
        this.#table = message.table;
        return true;
      case "deck-refused":
        this.#deckProblems.set(message.seat, {
          code: message.code,
          reason: message.reason,
          key: this.#deckKey(message.seat),
        });
        return true;
      case "seat-denied":
        // The host turned the request down: stop asking (a reconnect would send it again).
        this.#wanted.delete(message.seat);
        return false;
      case "host-state": {
        if (!this.#succession) return false;
        const kept = this.#hostSlots.get(message.slot);
        // A generation older than the one held is a late message about a slot that has moved on.
        if (kept && message.gen < kept.gen) return false;
        this.#hostSlots.set(message.slot, {
          state: message.state,
          gen: message.gen,
          ...(message.hostSeat === undefined ? {} : { hostSeat: message.hostSeat }),
          tried: message.tried ?? [],
          order: isHostOrder(message.order) ? [...message.order] : [],
          ...(message.offerUntil === undefined ? {} : { offerUntil: message.offerUntil }),
          ...(message.claimsIn === undefined ? {} : { claimsFrom: this.#now() + message.claimsIn }),
          ...(message.successorsPending === undefined ? {} : { successorsPending: message.successorsPending }),
          ...(message.nextSeat === undefined ? {} : { nextSeat: message.nextSeat }),
        });
        const offer = this.#hostOffer;
        if (
          offer?.slot === message.slot &&
          (message.gen > offer.gen || message.state === "present" || message.state === "vacant")
        ) {
          this.#hostOffer = null;
        }
        return true;
      }
      case "host-offer":
        if (!this.#succession) return false;
        // A late offer for a generation the slot has moved past, or older than the one held, is dropped.
        const heldSlot = this.#hostSlots.get(message.slot);
        if (heldSlot && message.gen < heldSlot.gen) return false;
        if (this.#hostOffer?.slot === message.slot && message.gen < this.#hostOffer.gen) return false;
        this.#hostOffer = {
          slot: message.slot,
          gen: message.gen,
          count: message.count,
          epoch: message.epoch,
          gid: message.gid,
          collect: message.collect === true,
          ...(message.room ? { room: { count: message.room.count, checkpoint: message.room.checkpoint } } : {}),
          until: this.#now() + (message.collect === true ? HOST_COLLECT_MS : HOST_OFFER_MS),
        };
        return true;
      case "host-changed": {
        if (!this.#succession) return false;
        const kept = this.#hostSlots.get(message.slot);
        if (kept && message.gen < kept.gen) return false;
        this.#hostSlots.set(message.slot, {
          state: "present",
          gen: message.gen,
          ...(message.hostSeat === undefined ? {} : { hostSeat: message.hostSeat }),
          tried: [],
          order: [],
        });
        if (this.#hostOffer?.slot === message.slot) this.#hostOffer = null;
        return true;
      }
      case "host-activity":
        this.#hostActivity =
          message.step === "idle"
            ? null
            : { step: message.step, ...(message.scenario ? { scenario: message.scenario } : {}) };
        return true;
      case "villain-cursor":
        // The host of a table leads that table: a guest follows the cursor of the table it is viewing (an Epic room's
        // other tables keep their own cursors).
        if (message.table !== this.#view) return false;
        this.#villainCursor =
          message.state === "none" ? null : { key: message.key, at: message.at, state: message.state };
        return true;
      case "table-plan":
        this.#tablePlan = message.plan;
        return true;
      case "blocked":
        this.#blockedCount = message.count;
        if (message.unmatched === true) this.#keepOutUnmatched += 1;
        return true;
      case "ready-check":
        this.#readyCheck = message.check ? { check: message.check, receivedAt: this.#now() } : null;
        return true;
      case "campaign-copy":
        // The newest revision wins; the room already ignores a lower one, and a rejoin repeats the stored copy.
        // Another run's copy replaces this one whatever its rev.
        if (this.#campaignCopy && this.#campaignCopy.runId === message.runId && message.rev < this.#campaignCopy.rev) {
          return false;
        }
        this.#campaignCopy = { runId: message.runId, rev: message.rev, record: message.record };
        return true;
      case "campaign-have":
        // `gone`: the room dropped this participant's have (they left or released their last seat).
        if (message.gone === true) return this.#campaignHaves.delete(message.from);
        // One per participant, the newest wins (the room relays each change; a joiner gets the kept ones after welcome).
        this.#campaignHaves.set(message.from, {
          runId: message.runId,
          from: message.from,
          stamp:
            message.stamp === null
              ? null
              : {
                  branch: message.stamp.branch,
                  rev: message.stamp.rev,
                  writeId: message.stamp.writeId,
                  ...(message.stamp.legacy ? { legacy: true as const } : {}),
                  ...(message.stamp.recent ? { recent: message.stamp.recent.map((w) => ({ ...w })) } : {}),
                  ancestry: message.stamp.ancestry.map((x) => ({ ...x })),
                },
          ...(message.seatHint === undefined ? {} : { seatHint: message.seatHint }),
        });
        return true;
      case "campaign-between": {
        // The room keeps the latest per run; for one run a lower `rev` is older (an equal or higher one replaces it).
        if (!isBetweenShape(message)) return false;
        const kept = this.#campaignBetween;
        if (kept && kept.runId === message.runId && message.rev < kept.rev) return false;
        // The room sends `prompts`, `proposals`, `locked` and `seats` as opaque JSON; this host wrote them in this shape.
        this.#campaignBetween = {
          runId: message.runId,
          rev: message.rev,
          ...(message.seq === undefined ? {} : { seq: message.seq }),
          step: message.step,
          prompts: message.prompts as CampaignBetweenState["prompts"],
          proposals: message.proposals as CampaignBetweenState["proposals"],
          locked: message.locked as CampaignBetweenState["locked"],
          seats: message.seats as CampaignBetweenState["seats"],
        };
        return true;
      }
      case "lobby":
        this.#lobbyStale = false;
        this.#lobby = {
          code: message.code,
          rev: message.rev,
          settings: message.settings,
          seats: message.seats,
          ...(message.tables ? { tables: message.tables } : {}),
          ...(message.pods ? { pods: message.pods } : {}),
          ...(message.competitive ? { competitive: message.competitive } : {}),
          ...(message.name ? { name: message.name } : {}),
          ...(message.locked ? { locked: true as const } : {}),
          ...(message.passwordRequired ? { passwordRequired: true as const } : {}),
          ...(message.modsAllowed ? { modsAllowed: message.modsAllowed } : {}),
        };
        this.#code = message.code;
        // The room drops the copy with the campaign, so a lobby without one holds no copy.
        if (this.#campaignCopy && this.#campaignCopy.runId !== message.settings.campaign?.runId) {
          this.#campaignCopy = null;
        }
        if (this.#campaignBetween && this.#campaignBetween.runId !== message.settings.campaign?.runId) {
          this.#campaignBetween = null;
        }
        // Haves are the room's per bound run: another run, or none, forgets them.
        for (const [from, have] of this.#campaignHaves) {
          if (have.runId !== message.settings.campaign?.runId) this.#campaignHaves.delete(from);
        }
        return true;
      case "refused": {
        const seat = SEAT_REFUSALS.has(message.reason) ? this.#lastSeat : undefined;
        if (seat) this.#wanted.delete(seat);
        // A turned-down request (a Strict room, no seat) is no longer waiting: the refusal says why.
        const mine = message.rid === undefined || message.rid === this.#ask?.seq;
        if (
          mine &&
          this.#ask?.status === "waiting" &&
          (message.reason === "strict" || message.reason === "not-seated")
        ) {
          this.#ask = null;
        }
        this.#refusal = {
          reason: message.reason,
          ...(seat ? { seat } : {}),
          ...(message.ref === undefined ? {} : { ref: message.ref }),
          ...(typeof message.gid === "string" ? { gid: message.gid } : {}),
          seq: ++this.#refusalSeq,
        };
        return true;
      }
      case "closed":
        this.ended(CLOSED_PROBLEMS[message.reason] ?? "closed-disabled");
        return true;
      default:
        return false;
    }
  }

  /** The chat with the server's welcome where it came in: after the history, before what was said since. */
  #chatShown(): RoomChatLine[] {
    const welcome = this.#serverWelcome;
    if (!welcome) return this.#chat;
    const after = this.#chat.findIndex((line) => line.at > welcome.at);
    return after < 0 ? [...this.#chat, welcome] : [...this.#chat.slice(0, after), welcome, ...this.#chat.slice(after)];
  }

  #deckProblemOf(seat: string, mine: boolean): RoomDeckProblem | null {
    const problem = this.#deckProblems.get(seat);
    if (!mine || !problem || problem.key !== this.#deckKey(seat)) return null;
    return { code: problem.code, reason: problem.reason };
  }

  /** `kept`: the seats the mover says this device still has after a reconnect, while none is shown here (`SeatMoveState`). */
  state(kept: readonly string[] = []): RoomState {
    const lobby = this.#lobby;
    const host = this.#participants.find((p) => p.role === "host");
    const hostBuild: RoomBuild | undefined = lobby
      ? {
          appVersion: lobby.settings.appVersion,
          contentVersion: lobby.settings.contentVersion,
          ...(lobby.settings.rules ? { rules: lobby.settings.rules } : {}),
        }
      : host?.build;
    const buildMatches = (p: Participant): boolean => p.role === "host" || !hostBuild || sameBuild(p.build, hostBuild);
    const gapOf = (build: RoomBuild | undefined, matches: boolean): { buildGap?: BuildGap } => {
      const gap = matches ? null : buildGapOf(build, hostBuild);
      return gap ? { buildGap: gap } : {};
    };
    const meId = this.meId;
    const nameOf = (id: string): string => this.#participants.find((p) => p.id === id)?.name ?? "";
    const seats: RoomSeat[] = (lobby?.seats ?? []).map((seat) => ({
      id: seat.id,
      label: seat.label ?? "",
      deck: seat.deck ?? null,
      deckProblem: this.#deckProblemOf(seat.id, meId !== null && seat.holder === meId),
      holder: seat.holder ?? null,
      holderName: seat.holder ? nameOf(seat.holder) || seat.holderName || null : null,
      mismatch: seat.mismatch === true,
      holderConnected: seat.holder !== undefined && this.#participants.some((p) => p.id === seat.holder),
      mine: meId !== null && seat.holder === meId,
      player: seat.player === undefined ? null : playerIdOfSeat(seat.player),
      takenOver: seat.takenOver === true,
      ...(seat.showsHand === true ? { showsHand: true } : {}),
      // Away: the holder is not connected, or (handover off) left the seat mid-game and has not taken it up again.
      away: seat.holder !== undefined && (seat.left === true || !this.#participants.some((p) => p.id === seat.holder)),
      ...(seat.left === true ? { left: true } : {}),
      requests: (seat.requested ?? []).map((id) => ({ participant: id, name: nameOf(id) })),
      requestedByMe: meId !== null && (seat.requested ?? []).includes(meId),
      team: seat.team ?? null,
    }));
    const participants: RoomParticipant[] = [...this.#participants]
      .sort((a, b) => Number(b.role === "host") - Number(a.role === "host"))
      .map((p) => ({
        id: p.id,
        name: p.name ?? "",
        role: p.role === "host" ? "host" : "watcher",
        me: p.id === meId,
        buildMatches: buildMatches(p),
        ...gapOf(p.build, p.role === "host" || buildMatches(p)),
        ...(p.device ? { device: p.device } : {}),
        ...(p.organizer ? { organizer: true as const } : {}),
        ...(p.watchOnly ? { watchOnly: true as const } : {}),
        ...(p.readyCheck ? { readyCheck: true as const } : {}),
        seats: seats.filter((s) => s.holder === p.id).map((s) => s.id),
        // My own row shows this device's latest measurement, fresher than what it last told the room.
        ...pingOf(p.id === meId && this.#myPing !== null ? this.#myPing : p.ping),
      }));
    const me = this.#participants.find((p) => p.id === meId);
    const mySeats = seats.filter((s) => s.mine).map((s) => s.id);
    const code = this.#code;
    const joinTarget = code ?? this.#roomId;
    return {
      ...NO_ROOM,
      role: this.#role,
      connection: this.#connection,
      ...(this.#lobbyStale ? { lobbyStale: true as const } : {}),
      locked: this.#locked,
      ...(this.#passwordAsk ? { roomPasswordAsk: this.#passwordAsk } : {}),
      ...(this.#busy ? { roomBusy: true as const } : {}),
      ...(lobby?.name ? { roomName: lobby.name } : {}),
      ...(lobby?.locked ? { roomHasPassword: true as const } : {}),
      // Once the room's lobby has arrived its word wins: the owner may have turned the rule off since the create.
      ...((lobby ? !!lobby.passwordRequired : this.#passwordRequired) ? { roomPasswordRequired: true as const } : {}),
      problem: this.#problem,
      roomId: this.#roomId,
      code,
      link: joinTarget ? `${this.#linkBase}#join=${joinTarget}` : null,
      me: this.#me,
      participants,
      myPing: (this.#shownPing = this.#myPing),
      connectionLog: this.#connectionLog,
      settings: lobby?.settings ?? null,
      rev: lobby?.rev ?? 0,
      seats,
      tableId: this.#view,
      gid: this.#table?.gid ?? null,
      mySeats,
      chat: this.#chatShown(),
      chatLive: this.#chatLive,
      hostActivity: this.#hostActivity,
      villainCursor: this.#villainCursor,
      tablePlan: this.#tablePlan,
      readyCheckOffered: this.#readyCheckOffered,
      canRemove: this.#canRemove,
      blockedCount: this.#blockedCount,
      keepOutUnmatched: this.#keepOutUnmatched,
      readyCheck: this.#readyCheck,
      campaignCopy: this.#campaignCopy,
      campaignBetween: this.#campaignBetween,
      // Only participants still in the room: the room forgets a leaver's have without telling anyone.
      campaignHaves: [...this.#campaignHaves.values()]
        .filter((have) => this.#participants.some((p) => p.id === have.from))
        // Only a have for the bound run counts: another run's is a stale answer.
        .filter((have) => have.runId === lobby?.settings.campaign?.runId)
        .map(({ runId: _runId, ...have }) => have),
      refusal: this.#refusal,
      requests: this.#role === "host" || this.isHost ? this.#requests : [],
      myRequest: this.#role === "guest" && !this.isHost ? this.#ask : null,
      buildMatches: me ? buildMatches(me) : sameBuild(this.#build, hostBuild) || !hostBuild,
      ...(me ? gapOf(me.build, me.role === "host" || buildMatches(me)) : gapOf(this.#build, false)),
      started: this.#hostStarted || (this.#table?.hasHeader ?? false),
      gameOver: this.#table?.ended ?? false,
      mode: lobby?.settings.mode ?? "standard",
      competitive: competitiveStateOf(lobby, seats),
      succession: this.#succession,
      adminReadsChat: this.#adminReadsChat,
      liveListOff: this.#liveListOff,
      modsAllowed: lobby?.modsAllowed ?? null,
      listPass: this.#listPass,
      roomPasswords: this.#roomPasswords,
      hostSlots: Object.fromEntries(this.#hostSlots),
      hostOffer: this.hostOffer,
      epic: epicStateOf({
        lobby,
        participants: this.#participants,
        meId,
        tableInfos: this.#tableInfos,
        watching: this.#watching,
        podState: this.#podState,
        follow: this.#follow,
        podStuck: this.#podStuck,
        mySeats: mySeats.length > 0 ? mySeats : kept,
      }),
    };
  }
}
