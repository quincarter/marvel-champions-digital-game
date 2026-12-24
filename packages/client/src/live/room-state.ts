/**
 * What the UI knows of a live room (issue #880, docs/live-game-rooms.md section 8), as plain data. The room worker owns
 * the connection and builds this; `platform/room.ts` hands it to the screens (`onRoomState`). Nothing here is a socket,
 * a token or a secret: seat tokens and the host token stay in the worker and its IndexedDB.
 *
 * The UI words everything itself: `connection`, `problem` and `refusal` are codes, never sentences.
 */
import type { AllowedMods } from "@mc/sync-worker/room-content-protocol";
import type { ReachableCard, SharedPodState } from "@mc/engine";
import type {
  ChatLine,
  LobbyMode,
  LobbyPod,
  HostActivityStep,
  HostSlotState,
  DeckRefusalCode,
  LobbySeatSpec,
  LobbySettings,
  LobbySettingsPatch,
  LobbyTableSpec,
  RefusalReason,
  RoomBuild,
  RoomDeck,
  RoomDeckSummary,
  RoomDevice,
  TeamId,
  VillainCursorState,
  VillainPacing,
  TablePlan,
  ReadyCheckState,
  ReadyCheckAnswer,
  ReadyCheckEnd,
  ReadyCheckPerson,
  ReadyCheckStatus,
} from "@mc/sync-worker/room-protocol";
import type { CampaignBetweenState } from "./campaign-between-types.js";
import type { CampaignHave } from "./campaign-resume.js";

export type {
  HostSlotState,
  TeamId,
  TablePlan,
  ReadyCheckState,
  ReadyCheckAnswer,
  ReadyCheckEnd,
  ReadyCheckPerson,
  ReadyCheckStatus,
  ChatLine,
  HostActivityStep,
  DeckRefusalCode,
  LobbyMode,
  LobbyPod,
  LobbySeatSpec,
  LobbySettings,
  LobbySettingsPatch,
  LobbyTableSpec,
  RefusalReason,
  RoomBuild,
  RoomDeck,
  RoomDeckSummary,
  RoomDevice,
  VillainCursorState,
  VillainPacing,
};

/** `none`: not in a room. `host`: made it, runs the game. `guest`: joined someone else's. */
export type RoomRole = "none" | "host" | "guest";

/**
 * `idle`: no room. `connecting`: making the room, looking up the code, or opening the socket for the first time.
 * `connected`: welcomed. `reconnecting`: the socket dropped after being up (it retries by itself; seats are kept).
 * `ended`: no more traffic, `problem` says why.
 */
export type RoomConnection = "idle" | "connecting" | "connected" | "reconnecting" | "ended";

/**
 * Why the room is `ended` or never came up:
 * - `no-name`: no online name set yet (ask for it, then call again);
 * - `no-service`: this build has no sync service; `unavailable`: it did not answer; `rate-limited`, `disabled`: the
 *   service said so (rooms are off, or too many made or looked up from this address); `room-busy`: a room with a password kept
 *   answering its door that everyone's tries together are spent (#1454);
 * - `not-found`: the code or link names no open room (wrong, expired or closed); `full`: the room has no space;
 *   `room-password`: the room has a password (#1454) and the player backed out of typing it; `cancelled`: a host backed out of
 *   choosing the password a server asks for in every room (no error: the lobby just closes);
 * - `gone`: the room vanished or no longer honours the host token; `replaced`: another device took over as host;
 * - `closed-ended` / `closed-idle` / `closed-disabled`: the room closed itself (all games over, idle for 12 hours,
 *   switched off); `closed-host`: the host closed it; `closed-admin`: whoever runs the (self-hosted) server did;
 * - `removed`: that person took this player out of the room; `blocked` / `blocked-room`: and blocked them, from the whole
 *   server or from this room;
 * - `local-network`: the server doesn't answer, and it is on the player's own network, which they did not let the app use.
 */
export type RoomProblem =
  | "no-name"
  | "no-service"
  | "unavailable"
  | "local-network"
  | "rate-limited"
  | "room-busy"
  | "disabled"
  | "not-found"
  | "full"
  | "room-password"
  | "cancelled"
  | "gone"
  | "replaced"
  | "closed-ended"
  | "closed-idle"
  | "closed-disabled"
  | "closed-host"
  | "closed-admin"
  | "removed"
  | "blocked"
  | "blocked-room";

const SHUT_OUT: ReadonlySet<RoomProblem | null> = new Set(["removed", "blocked", "blocked-room"]);

/** The server's admin took this player out of a room that goes on without them. */
export const isShutOut = (problem: RoomProblem | null): boolean => SHUT_OUT.has(problem);

/**
 * How a build that is not the host's differs, from the one holding it: `hostNewer` it is behind and should update,
 * `hostOlder` it is ahead (the host should update), `rules` the version is the same but the rules code is not (a preview
 * against a release), `other` the versions differ but cannot be ordered (a dev build).
 */
export type BuildGap = "hostNewer" | "hostOlder" | "rules" | "other";

export interface RoomParticipant {
  /** Stable while connected; a reconnect is a new id (seats follow the seat token). */
  readonly id: string;
  readonly name: string;
  readonly role: "host" | "watcher";
  readonly me: boolean;
  /** Runs the same build as the host (both versions); false means it cannot take a seat. Always true for the host. */
  readonly buildMatches: boolean;
  /** How their build differs from the host's; absent while `buildMatches`. */
  readonly buildGap?: BuildGap;
  /** Where they play: platform and form (absent when their client sent none). Show it as an icon or a short label. */
  readonly device?: RoomDevice;
  /** Ids of the seats this participant holds. */
  readonly seats: readonly string[];
  /**
   * Their round trip to the room server in milliseconds, as they last reported it (#1419); for me, this device's own
   * latest measurement. Absent until known (an older client, or a room server without `ping`).
   */
  readonly ping?: number;
  /** Epic rooms: this host is the room's organizer (`Participant.organizer`); absent otherwise. */
  readonly organizer?: true;
  /** A watcher let in from a watch link: it only watches and is never asked a ready check (#1490). */
  readonly watchOnly?: true;
  /** Their build can answer a ready check (`Participant.readyCheck`, #1490). */
  readonly readyCheck?: true;
}

/**
 * One line of the room's connection log (#1419), for the issue report: this device's connection coming up, dropping,
 * or its ping changing quality. `at` is wall-clock milliseconds; `ping` the measurement that moved it, when there was one.
 */
export interface RoomConnectionNote {
  readonly at: number;
  readonly kind: "connected" | "dropped" | "ping";
  readonly ping?: number;
}

/** At most this many connection notes are kept (`RoomState.connectionLog`). */
export const MAX_CONNECTION_NOTES = 20;

export interface RoomSeatRequest {
  readonly participant: string;
  readonly name: string;
}

/**
 * Why the host's engine refused the deck I put in a seat at Start (`deck-refused`). Only the seat's holder ever has one.
 * `code` is for the UI to word or pick an action from; `reason` is the engine's own sentence (English), shown as the
 * detail. It goes away when I change the seat's deck, give the seat up or lose it.
 */
export interface RoomDeckProblem {
  readonly code: DeckRefusalCode;
  readonly reason: string;
}

/** One seat's full deck, as the room gives it to the host alone (`seat-decks`). Never part of `RoomState`. */
export interface SeatDeckEntry {
  readonly seat: string;
  /** The holder's participant id (a deck preset on a free seat has none). */
  readonly holder?: string;
  /** The host chose it, and the holder has not replaced it. */
  readonly preset: boolean;
  readonly deck: RoomDeck;
  /**
   * The holder won their previous game (Git Gud, wave 7 Q48), from their own device's history: the host's own seats
   * read at Start, a guest's as they answered the host's last ask. Absent: they did not say, which reads as "did not win".
   */
  readonly wonPreviousGame?: boolean;
  /** The host's ask (`seat-facts-request`) that `wonPreviousGame` answered; absent until the holder answers one. */
  readonly factReq?: number;
}

export interface RoomSeat {
  readonly id: string;
  /** An optional label the host set for the seat; empty for the usual open seat (the hero is the deck's). */
  readonly label: string;
  /**
   * The seat's deck as everyone sees it: hero, aspects, deck name, card count and mod refs (never the card list), or
   * null while no deck has been chosen. `deck.preset` is true when the host chose it (the holder may replace it).
   */
  readonly deck: RoomDeckSummary | null;
  /** Why my deck in this seat was refused at Start; null for everyone else's seat and while nothing is wrong. */
  readonly deckProblem: RoomDeckProblem | null;
  /** The holder's participant id, or null when free. May name a participant no longer connected (`holderConnected`). */
  readonly holder: string | null;
  readonly holderName: string | null;
  /** False when the holder is not in the room now: the seat is theirs until released or taken back by the host. */
  readonly holderConnected: boolean;
  /** The holder runs another build than the host's: shown, but they cannot play. */
  readonly mismatch: boolean;
  /** I hold it. */
  readonly mine: boolean;
  /**
   * The engine player this seat's hero is (`p1`..`p4`), set by the host at Start; null before that. Each Epic table has
   * its own `p1`, so read it with `seatOfPlayer` (or among `seatsOfMyTable`) rather than matching it by hand.
   */
  readonly player: string | null;
  /** The host acts for this seat (its holder was away), until it gives it back. Nobody else may act for it. */
  readonly takenOver: boolean;
  /** The holder chose to show this hand to the table (`LobbySeat.showsHand`); absent reads as hidden. */
  readonly showsHand?: boolean;
  /**
   * Held, but the holder is not connected or has left the seat (handover off): the game waits on it unless the host
   * takes it over. A seat nobody holds (`holder` null, `player` set, game started) is vacant: its player left and the
   * host may take it over or hand it on (`settings.handover` off forbids both).
   */
  readonly away: boolean;
  /** The holder left it during a game (handover off) and has not taken it up again; absent reads as not left. */
  readonly left?: boolean;
  /** Who asked for it and awaits the host (what the host's approve and deny buttons act on). */
  readonly requests: readonly RoomSeatRequest[];
  readonly requestedByMe: boolean;
  /** Competitive rooms: the seat's team; null in any other room, and before the host puts the seat on a team. */
  readonly team?: TeamId | null;
}

/**
 * A seat's holder asked the host for something (Host control rooms only; a Strict room refuses requests). The host
 * answers with `answerRequest(id, accepted)`. Kept in memory by the room worker: it does not survive a reload.
 */
export interface RoomRequest {
  /** Pass this to `answerRequest`. Stable until answered. */
  readonly id: string;
  /** The asker's participant id and name. */
  readonly from: string;
  readonly name: string;
  /** `undo`: take back the active hero's last move. `adjust`: a Manual adjust for the table. */
  readonly what: "undo" | "adjust";
  /** What the asker wrote, cleaned and at most 140 characters; "" when none. */
  readonly note: string;
  /** The asker's id for the ask, echoed in the answer so it lands on that ask (absent from an older client). */
  readonly rid?: number;
  /**
   * A bound Undo (`LobbyUndo` `own`): the command count the asker saw and the count its Undo goes back to. The host's
   * device does it by itself only while its table still matches; an Undo without them is the host's to answer.
   */
  readonly base?: number;
  readonly target?: number;
  /** A fingerprint of every move up to `base` (`view/undo-binding.ts`): the host's table must hold the same history. */
  readonly moves?: string;
  /** The log epoch the room admitted it in. */
  readonly epoch?: number;
}

/**
 * A seated guest's own request to the host (Host control rooms), and what became of it: `waiting` until the host
 * answers, then `accepted` or `declined`. `seq` rises with each ask, so asking twice still shows. In memory only.
 */
export interface RoomAsk {
  readonly what: "undo" | "adjust";
  readonly status: "waiting" | "accepted" | "declined";
  readonly seq: number;
}

export interface RoomHostActivity {
  readonly step: Exclude<HostActivityStep, "idle">;
  /** The scenario the host has picked, once it has. */
  readonly scenario?: string;
}

/**
 * Where the host's villain phase screen is, for a guest's screen to follow (`LobbySettings.villainPacing` `host`).
 * Presentation only; memory only. `key` names the phase (its round), `at` is how many beats the host has shown.
 */
export interface RoomVillainCursor {
  readonly key: string;
  readonly at: number;
  readonly state: VillainCursorState;
}

export interface RoomChatLine extends ChatLine {
  readonly mine: boolean;
  /**
   * This session's own monotonic number for the line, given when it arrives (the protocol carries no id): a line keeps it as
   * older ones are evicted from the kept window, so a list can key on it and a screen reader hears only the new line.
   */
  readonly seq: number;
  /** What `RoomState.chatLive` was once it arrived; absent for history (the backlog). An admin can take any line out. */
  readonly live?: number;
  /** The server's own words, not a person's: its owner's welcome message (#1454). `from` is then "". */
  readonly server?: true;
}

/** The last thing the room turned down, for the UI to word. `seq` rises with each, so the same reason twice still shows. */
export interface RoomRefusal {
  readonly reason: RefusalReason;
  /** The seat the refused request named, when it named one. */
  readonly seat?: string;
  /** A refused between-scenarios request: its own `ref`. Absent for every other refusal. */
  readonly ref?: number;
  /** The admission id of the game start the refusal is about, when it is about one. */
  readonly gid?: string;
  readonly seq: number;
}

/**
 * Where an Epic table stands, in words the UI shows beside its name (Epic Multiplayer, issue #882):
 * - `lobby`: its game has not started; `setup`, `player`, `villain`: the phase its group is in;
 * - `halted`: the group stopped play after the shared scheme's completion (MC55 p. 21) and waits for the others;
 * - `waiting`: its host is not connected (the table waits for them to come back; the organizer may `dropTable`);
 * - `dropped`: the organizer gave the table up and the game goes on without it (plan Q-C);
 * - `over`: its game ended.
 * `dropped` beats `over`, `over` beats `waiting`, `waiting` beats `halted`, which beats the phase.
 */
export type EpicTableStatus = "lobby" | "setup" | "player" | "villain" | "halted" | "waiting" | "dropped" | "over";

/** What I am at an Epic table: I run its game (`host`), I hold a seat there (`player`), or I may only watch it. */
export type EpicTableRole = "host" | "player" | "watcher";

export interface EpicTable {
  readonly id: string;
  readonly name: string;
  /** The id of the pod it is in (`EpicPod.id`). */
  readonly pod: string;
  /** The table's difficulty as the organizer set it (opaque JSON; the UI reads what it put there). */
  readonly difficulty: unknown;
  /** The participant who runs the table's game, or null while it has none. */
  readonly host: string | null;
  readonly hostName: string | null;
  readonly hostConnected: boolean;
  /** Ids of the seats at this table (`RoomState.seats`), in order. */
  readonly seats: readonly string[];
  readonly myRole: EpicTableRole;
  readonly status: EpicTableStatus;
  /** Its group's round, 0 before setup ends. */
  readonly round: number;
  /** The table has a game (its host started it). */
  readonly started: boolean;
  /** Commands in its log, as the room last counted. */
  readonly commands: number;
  /** Watchers (not seat holders) following it. */
  readonly watching: number;
  /** I receive this table's log (`followTables`); a table I hold a seat at is always followed. */
  readonly followed: boolean;
}

export interface EpicPod {
  readonly id: string;
  readonly name: string;
  /** Ids of its tables, in the order the organizer listed them (the order "your pod" lists groups in). */
  readonly tables: readonly string[];
}

/**
 * The organizer's "start the game" signal, in `LobbySettings.tableRules.epic.start`. When it appears, every table host
 * starts its own group's game (`startEpicTable`); `seed` is the one the tables' own seeds are made from.
 */
export interface EpicStart {
  readonly id: string;
  readonly seed: number;
  /** The organizer's clock (ms since the epoch) when it started the game; the time-limit clock counts from it. */
  readonly at?: number;
}

/** A card of another table in my pod that I may attack or thwart as if it were in my game area (M6; 55041, 55046). */
export interface RemoteTarget {
  readonly table: string;
  readonly tableName: string;
  /** The card, as its owning group last reported it (`ReachableCard.by` says attack or thwart). */
  readonly card: ReachableCard;
}

/** The shared record and the game's outcome, as the organizer last broadcast them (`pod:state`). */
export interface EpicShared {
  readonly shared: SharedPodState;
  /** The game's outcome: every group wins or loses together (MC55 p. 21). */
  readonly outcome: "playing" | "won" | "lost";
}

/** An Epic room's part of `RoomState`; `RoomState.epic` is null in a standard room. */
export interface EpicState {
  /** I am the organizer (the room's host: owns the lobby and the pod coordinator). */
  readonly organizer: boolean;
  /** The table I run (organizer or table host), or null. */
  readonly hostsTable: string | null;
  /** The table I hold a seat at or run, or null. */
  readonly myTable: string | null;
  readonly tables: readonly EpicTable[];
  readonly pods: readonly EpicPod[];
  /** Null until the organizer starts the game. A table host starts its table when this appears (`startEpicTable`). */
  readonly start: EpicStart | null;
  /** The optional time limit in minutes (display only, plan Q-D); null when none is set. */
  readonly timeLimitMinutes: number | null;
  /** Null until the first `pod:state` arrives (the organizer broadcasts after each change and on return). */
  readonly pod: EpicShared | null;
  /** What I may attack or thwart in other tables of my pod: from the pod state, empty before it or with no table. */
  readonly remoteTargets: readonly RemoteTarget[];
  /** The tables whose logs I receive: `"all"` or their ids (a table I hold a seat at is always included). */
  readonly following: "all" | readonly string[];
  /**
   * Table host only: this table has waited too long for the pod coordinator (an unconfirmed event, a `sharedAck` that
   * never comes). Offer the host `releasePod()`: the group plays on, and its unanswered event is re-sent when a
   * coordinator returns. False otherwise.
   */
  readonly podStuck: boolean;
}

/** One team of a Competitive room (issue #883, docs/live-game-rooms.md section 11). */
export interface CompetitiveTeam {
  readonly team: TeamId;
  /** Ids of the seats on the team, in seat order (the first is the team's first player's seat). */
  readonly seats: readonly string[];
  /** A scenario for the other team is sealed in the room (its contents are never in the state, on any device but the host's reveal). */
  readonly submitted: boolean;
  readonly ready: boolean;
}

/** A Competitive room's part of `RoomState`; `RoomState.competitive` is null in any other room. */
export interface CompetitiveState {
  /** The team of the seats I hold; null when I hold none (a host who only runs the table, a watcher). */
  readonly myTeam: TeamId | null;
  readonly teams: Readonly<Record<TeamId, CompetitiveTeam>>;
  /** The tie-break option (plan Q9 C): on unless the host turned it off. */
  readonly tieBreaks: boolean;
  /** Every seat is on a team and the teams are a 1v1 or a 2v2 (what the room checks at the reveal). */
  readonly sized: boolean;
  /** Both teams are sized, have a scenario sealed and are ready: the host's `startCompetitive` will be answered. */
  readonly canStart: boolean;
  /** The room's revision of the teams, readiness and scenarios (`LobbyState.competitive.rev`); 0 from an older room. */
  readonly rev: number;
}

/**
 * One host slot as the room last said it (`host-state`, #884): who hosts a table (or the Epic organizer role) and whether it is
 * changing hands. Only rooms that advertise the `succession` capability ever fill it.
 */
export interface HostSlotView {
  readonly state: HostSlotState;
  /** The slot's generation: every host change bumps it, and a claim names the one it was made against. */
  readonly gen: number;
  readonly hostSeat?: string;
  /** Seats that refused or declined this vacancy, and why (a short code). */
  readonly tried: readonly { readonly seat: string; readonly why: string }[];
  /** The open offer's deadline, in the room's clock (ms), while one is open. */
  readonly offerUntil?: number;
  /**
   * This device's clock (ms) when claims open on a vacant slot (the receive time plus the room's `claimsIn`, so skew
   * between the clocks does not matter); absent when the slot is not vacant.
   */
  readonly claimsFrom?: number;
  /** An eligible successor in the order is still to be offered the slot, so an ordinary seat may not claim it yet. */
  readonly successorsPending?: boolean;
  /** The seat the slot is offered to, or the next to be offered (names the team in a Competitive banner). */
  readonly nextSeat?: string;
  /** The successor order the room holds for the slot (seat ids, absent seats included); empty when none. */
  readonly order: readonly string[];
}

/**
 * A `host-offer` aimed at this device: catch up to `count` commands of `gid` at `epoch`, then claim (`assessTakeover` says
 * when). `until` is this device's own clock (ms) when it lapses; the room's `host-state` clears it earlier when the slot
 * moves on.
 */
export interface HostOfferView {
  readonly slot: string;
  readonly gen: number;
  readonly count: number;
  readonly epoch: number;
  readonly gid: string;
  /** Collect mode: every eligible seat was offered, and the newest log wins. */
  readonly collect: boolean;
  /** Collect mode: the room's verified point (see `TakeoverOffer.room`). */
  readonly room?: { readonly count: number; readonly checkpoint: number };
  readonly until: number;
}

/** Why a seat did not move, or no claim code came: the room's refusal, or what this device found itself. */
export interface SeatMoveProblem {
  readonly what: "claim" | "code";
  /** `mods`: the room uses mods this device lacks. `none`: no other device holds a seat. `unsupported`: an older room server.
   * `no-key`: this device could show the room no sync identity, so it cannot say. `no-answer`: the room never replied.
   * `not-kept`: this device could not save the seat's secret, so it did not ask for the seat. */
  readonly reason: RefusalReason | "mods" | "none" | "unsupported" | "no-key" | "no-answer" | "not-kept";
  /** Rises with each problem, so the same one twice is told twice. */
  readonly seq: number;
}

/** Moving the player's seats between their devices (#886, docs/seat-moves.md). */
export interface SeatMoveState {
  /** The room can do it (`seat-move` capability). */
  readonly available: boolean;
  /** The room knows this device by its player's sync identity, so their other devices can claim what it holds. */
  readonly byKey: boolean;
  /** The same player's seats on another device, which this one can take over; null when there are none. */
  readonly elsewhere: { readonly seats: readonly string[]; readonly device?: RoomDevice } | null;
  /** The claim code this device shows, with this device's own clock for when it runs out, and the link that carries it. */
  readonly code: { readonly code: string; readonly until: number; readonly link: string } | null;
  /** This device's seats moved to another one; null again once it holds a seat. */
  readonly moved: { readonly seats: readonly string[]; readonly device?: RoomDevice } | null;
  /**
   * Seats this device had that somebody else holds, found out from a lobby alone: it was off the air when they went (by a
   * claim code, or the host's word), and nobody told it. Null again once it holds a seat.
   */
  readonly lost: readonly string[] | null;
  /**
   * The seats this device had, while the room still has them under its last connection: `mySeats` is empty, but they are
   * the player's all the same. Empty again with the lobby that shows them here, with somebody else or free.
   */
  readonly kept: readonly string[];
  /**
   * The `kept` seats this device can go on acting for, since it is about to be back in them. Empty when the room has said
   * it could not put it back: they stay `kept`, and nothing can be played from them until the next connection.
   */
  readonly settling: readonly string[];
  /** Seats this device holds because the player moved them here: their own, not ones taken over from someone else. */
  readonly arrived: readonly string[];
  /** A claim the player asked for has not been answered yet. */
  readonly claiming: boolean;
  readonly problem: SeatMoveProblem | null;
}

export const NO_SEAT_MOVE: SeatMoveState = {
  available: false,
  byKey: false,
  elsewhere: null,
  code: null,
  moved: null,
  lost: null,
  kept: [],
  settling: [],
  arrived: [],
  claiming: false,
  problem: null,
};

export interface RoomState {
  /**
   * The room server the session is on (#1395), set by the live-room worker on every state of a room it has: the main
   * thread stamps recent rooms with it rather than re-reading the setting. Absent: no room, or a preview.
   */
  readonly server?: string | null;
  readonly role: RoomRole;
  readonly connection: RoomConnection;
  /**
   * The SERVER (`server`) wants its password, or has a new one: a wait of the device, not of the room (not to be confused with
   * `roomHasPassword`, the room's own, or `roomPasswordAsk`, the room's own password being asked for). Nothing of the room is lost: it goes on connecting by
   * itself once the player has entered it (`scenes/room-password.ts` asks).
   */
  readonly locked: boolean;
  /**
   * The room's own password (#1454) is being asked for: of a guest who has not given it or gave a wrong one (`wrong`), or of
   * a host choosing the one its server asks for in every room (`create`). `platform/room-password.ts` queues the question,
   * `scenes/room-text.ts` asks it, and the room goes on once it is answered. Absent when nothing is asked, which is every
   * room on the official server and on a LAN.
   */
  readonly roomPasswordAsk?: "ask" | "wrong" | "create";
  /** The room's door said everyone's tries at its password together are spent (`room-busy`, #1454): the door is asked again by itself. */
  readonly roomBusy?: true;
  /** The name an admin of a self-hosted server gave the room (#1454), from the lobby; absent when it has none. */
  readonly roomName?: string;
  /** The room asks for a password of whoever joins or watches it (#1454), from the lobby. */
  readonly roomHasPassword?: true;
  /** The server asks for a password in every room (#1454), as the host's create or the lobby (`passwordRequired`) found out: the lobby does not offer to remove it. */
  readonly roomPasswordRequired?: true;
  readonly problem: RoomProblem | null;
  /** The connection dropped and the room has not said the lobby again yet: `seats` and `settings` are from before the drop. */
  readonly lobbyStale?: true;
  readonly roomId: string | null;
  /** The 6-character code to share, once the room is known (a guest who joined by a bare id has none until `lobby`). */
  readonly code: string | null;
  /** `https://marvel.champions-digital-game.com/#join=<code>` (the web version's address, also from the apps). */
  readonly link: string | null;
  /** This device's name and participant id in the room, null until welcomed. */
  readonly me: { readonly id: string; readonly name: string } | null;
  /** Everyone in the room now (the host first), including me. */
  readonly participants: readonly RoomParticipant[];
  /**
   * This device's round trip to the room server in milliseconds (#1419): the latest keepalive measurement, kept while
   * reconnecting so the line can say what it was. Null before the first one (or with a room server without `ping`).
   */
  readonly myPing: number | null;
  /** This device's connection history in this room, oldest first (#1419). */
  readonly connectionLog: readonly RoomConnectionNote[];
  /** Null until the room's first `lobby` message. */
  readonly settings: LobbySettings | null;
  /** The lobby's revision (`LobbyState.rev`): changes whenever a seat's holder or deck, or the settings, change. */
  readonly rev: number;
  readonly seats: readonly RoomSeat[];
  /** The table this device follows as its game (`"main"` outside Epic Multiplayer). */
  readonly tableId: string | null;
  /** The table's persisted admission id (`TableInfo.gid`): stable across lobby changes, new for a rematch; null until known. */
  readonly gid: string | null;
  /** Ids of the seats I hold, in seat order. */
  readonly mySeats: readonly string[];
  /** The newest chat lines (at most `MAX_CHAT_KEPT`), oldest first. */
  readonly chat: readonly RoomChatLine[];
  /** How many lines arrived live since I joined (the backlog is history and does not count): notices read the rise. */
  readonly chatLive: number;
  /** The host's setup step, shown as a status line; null while the host is in the lobby or the game has started. */
  readonly hostActivity: RoomHostActivity | null;
  /** The host's villain phase cursor (the first table's), or null before the host has shown one. */
  readonly villainCursor: RoomVillainCursor | null;
  /** What the host picked for the table (ids), or null until it has. */
  readonly tablePlan: TablePlan | null;
  /** The room advertised the `ready-check` capability (#1490): the host may ask the table if it is ready. */
  readonly readyCheckOffered: boolean;
  /** The room advertised the `remove` capability: the host may put a participant out, and keep them out. */
  readonly canRemove: boolean;
  /** How many people the room keeps out after the host removed them (told to the host only; 0 for everyone else). */
  readonly blockedCount: number;
  /** How many times the host chose "Remove and keep out" and nothing identified the person (they could come back); the notice reads the rise. */
  readonly keepOutUnmatched: number;
  /**
   * The newest ready check the room sent (running or just ended), with the device clock (`Date.now`) when it arrived;
   * count `check.leftMs` down from `receivedAt`. Null when there is none (or the room cleared it). Read it through
   * `readyCheckView` (`view/ready-check-model.ts`).
   */
  readonly readyCheck: { readonly check: ReadyCheckState; readonly receivedAt: number } | null;
  /**
   * The host's newest campaign run copy (`record` is the run as JSON), or null until it has sent one or once the room's
   * campaign is cleared. Kept across a dropped socket: the room sends the stored copy again after `welcome`.
   */
  readonly campaignCopy: { readonly runId: string; readonly rev: number; readonly record: string } | null;
  /**
   * The host's newest between-scenarios state for the bound run (`campaign-between`), or null until it has sent one or once
   * the room's campaign is cleared. Kept across a dropped socket (the room sends it again after `welcome`). Held by the host
   * too, as the room's echo.
   */
  readonly campaignBetween: CampaignBetweenState | null;
  /**
   * Which copy of the bound run each connected participant holds (the room's `campaign-have`, one per participant, newest
   * wins; memory only in the room). Empty without a bound run. Feeds `resumeStatus` (`live/campaign-resume.ts`).
   */
  readonly campaignHaves: readonly CampaignHave[];
  readonly refusal: RoomRefusal | null;
  /** Host only: what seat holders asked for and the host has not answered, oldest first. Empty for a guest. */
  readonly requests: readonly RoomRequest[];
  /** Guest only: my last request to the host and its answer; null before the first, or once dismissed. */
  readonly myRequest: RoomAsk | null;
  /** My own build equals the host's (both versions), so I may take a seat. True while the host's build is unknown. */
  readonly buildMatches: boolean;
  /** How my build differs from the host's; absent while `buildMatches`. */
  readonly buildGap?: BuildGap;
  /** The game has started: the host has streamed it (host side), or the room holds its log (guest: `watchRoomGame()` opens it). */
  readonly started: boolean;
  /** The game's outcome is in or the host ended it. */
  readonly gameOver: boolean;
  /** `standard` (one table) or `epic` (several, issue #882): `LobbySettings.mode`, `standard` until the lobby says. */
  readonly mode: LobbyMode;
  /** Epic rooms only; null in a standard room. */
  readonly epic: EpicState | null;
  /** Competitive rooms only (`mode` `competitive`); null in any other. */
  readonly competitive: CompetitiveState | null;
  /** The room advertised the `succession` capability: host hand-over exists here. False means the two fields below never fill. */
  readonly succession: boolean;
  /** Whoever runs this server can read the chat (the `admin-reads-chat` capability): the chat says so. */
  readonly adminReadsChat: boolean;
  /** This server does not list rooms in Live now (the `no-live-list` capability, a self-hosted server, #1454): the host's listing switch is off. */
  readonly liveListOff: boolean;
  /** The only mods this server's owner lets rooms use (#1454), by id; null: any, as on the official server and a LAN. */
  readonly modsAllowed: AllowedMods;
  /** Listing the room in Live now needs the host's account pass (the `list-pass` capability, #1598). */
  readonly listPass: boolean;
  /** The server has room passwords (the `room-password` capability, #1454, a self-hosted server): the host's lobby offers a name and a password. */
  readonly roomPasswords: boolean;
  /** Per slot (a table id, `@organizer`), as the room last said; empty without `succession`. */
  readonly hostSlots: Readonly<Record<string, HostSlotView>>;
  /** An offer to host that is aimed at this device and still open, or null. */
  readonly hostOffer: HostOfferView | null;
  readonly seatMove: SeatMoveState;
}

export const NO_ROOM: RoomState = {
  role: "none",
  connection: "idle",
  locked: false,
  problem: null,
  roomId: null,
  code: null,
  link: null,
  me: null,
  participants: [],
  myPing: null,
  connectionLog: [],
  settings: null,
  rev: 0,
  seats: [],
  tableId: null,
  gid: null,
  mySeats: [],
  chat: [],
  chatLive: 0,
  hostActivity: null,
  villainCursor: null,
  tablePlan: null,
  readyCheckOffered: false,
  canRemove: false,
  blockedCount: 0,
  keepOutUnmatched: 0,
  readyCheck: null,
  campaignCopy: null,
  campaignBetween: null,
  campaignHaves: [],
  refusal: null,
  requests: [],
  myRequest: null,
  buildMatches: true,
  started: false,
  gameOver: false,
  mode: "standard",
  epic: null,
  competitive: null,
  succession: false,
  adminReadsChat: false,
  liveListOff: false,
  modsAllowed: null,
  listPass: false,
  roomPasswords: false,
  hostSlots: {},
  hostOffer: null,
  seatMove: NO_SEAT_MOVE,
};

/** At most this many chat lines are kept in `RoomState.chat`. */
export const MAX_CHAT_KEPT = 200;

/** An engine player id for a seat's `player` field: an id as given, or a seat index (0-based) as `p<index + 1>`. */
export const playerIdOfSeat = (player: string | number): string =>
  typeof player === "number" ? `p${player + 1}` : player;

/** The seat that plays an engine player, and who is behind it, for the whose-turn line. */
export interface SeatOfPlayer {
  readonly seat: RoomSeat;
  /** The holder's name (null for a seat nobody holds). */
  readonly holderName: string | null;
  /** This device acts for the seat: I hold it, or I run the game (`runsGame`) and the seat is taken over. */
  readonly mine: boolean;
  readonly away: boolean;
  readonly takenOver: boolean;
}

/**
 * Whether this device holds the seat: the lobby shows it here, or a reconnect has not shown yet what became of it (else the
 * player's hand, moves and open decision would all go and come back with every short drop). For whose seat it is, rather than
 * what can be played from it, read `seatMove.kept`.
 */
export const holdsSeat = (state: Pick<RoomState, "seatMove">, seat: Pick<RoomSeat, "id" | "mine">): boolean =>
  seat.mine || state.seatMove.settling.includes(seat.id);

/** The Epic table of the game on this device: the one it plays at, else the one it follows. Undefined outside Epic. */
export const tableHere = ({ epic, tableId }: Pick<RoomState, "epic" | "tableId">): EpicTable | undefined =>
  epic?.tables.find((t) => t.id === (epic.myTable ?? tableId));

/**
 * The seats of the game on this device: every seat outside Epic Multiplayer; in Epic, those of the table it plays at,
 * or, with no seat of its own (a watcher, or a player whose seat went to their other device), of the table it follows.
 * Look an engine player up here, never in `RoomState.seats`: every Epic table numbers its own heroes from `p1`.
 */
export function seatsOfMyTable(state: RoomState): readonly RoomSeat[] {
  if (!state.epic) return state.seats;
  const table = tableHere(state);
  return state.seats.filter((s) => table?.seats.includes(s.id));
}

/**
 * Whether this device runs the game on it: the room's host, and in Epic the host of any table (whose `role` is `guest`
 * unless it is the organizer's, while an organizer with no table of its own runs none). Ask this for what the game's host
 * does (acting for an absent player, answering a request), and `role` for what only the organizer may (seats, settings).
 */
export const runsGame = (state: Pick<RoomState, "role" | "epic">): boolean =>
  state.role !== "none" && (state.epic ? state.epic.hostsTable !== null : state.role === "host");

/** `null` when this device's game has no seat for `playerId` (a solo game, a watcher before Start, no room). */
export function seatOfPlayerIn(state: RoomState, playerId: string): SeatOfPlayer | null {
  const seat = seatsOfMyTable(state).find((s) => s.player === playerId);
  if (!seat) return null;
  const host = runsGame(state);
  // (Away because its holder is this device's last connection.)
  const away = seat.away && !state.seatMove.settling.includes(seat.id);
  return {
    seat,
    holderName: seat.holderName,
    // A seat I hold but that is away (I left it) is not one I act for until I take it up again.
    // A guest's seat the host took over, or one on another build, is not theirs to act for.
    mine:
      (holdsSeat(state, seat) && !away && (host || (!seat.takenOver && !seat.mismatch))) || (host && seat.takenOver),
    away,
    takenOver: seat.takenOver,
  };
}
