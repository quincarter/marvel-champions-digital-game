/**
 * The messages of the live-room worker (`workers/live-room.worker.ts`), plain data only. The worker owns the room's
 * socket and the publisher (`live-publisher.ts`); the main thread posts events and reads status, and the engine worker
 * streams the game over a port, as it does for Discord presence.
 */
import type { LobbyRules } from "./lobby-rules-patch.js";
import type { PageFetchAbort, PageFetchAnswer, PageFetchRequest } from "./page-fetch.js";
import type { HandoverCheck } from "./campaign-handover.js";
import type { Command, GameOutcome, PodInboundEvent, PodOutbound, SharedPodState } from "@mc/engine";
import type {
  CampaignBetweenStep,
  CampaignStamp,
  CampaignEditKind,
  CampaignMark,
  CampaignResultRefusal,
  DeckRefusalCode,
  LobbyMod,
  ProposalRefusal,
  HostActivityStep,
  VillainCursorState,
  TablePlan,
  ReadyCheckAnswer,
  RoomBuild,
  RoomDeck,
  RoomDevice,
  ServerMessage,
  TeamId,
} from "@mc/sync-worker/room-protocol";
import type { PackRuntime } from "../packs/pack-runtime.js";
import type { RoomBrandingOut } from "./room-branding-feed.js";
import type { LiveGame, LiveStatus } from "./live-publisher.js";
import type {
  LobbyPod,
  LobbySeatSpec,
  LobbySettingsPatch,
  LobbyTableSpec,
  RoomState,
  SeatDeckEntry,
} from "./room-state.js";

/** Main thread to the live-room worker. */
export type LiveRoomIn =
  | {
      readonly kind: "init";
      readonly enabled: boolean;
      /** `roomServiceUrl()`: the chosen room server (#1395), else `syncServiceUrl()`; read on main. */
      readonly syncUrl: string | null;
      /** The web version's address a watch link hangs off (the page's own, or the web version in the apps). */
      readonly watchBase: string;
      /** The engine worker's end of the channel; the game arrives on it. Absent where there is no engine worker. */
      readonly gamePort?: MessagePort;
      /** This build, as rooms compare it (`hello.build`): `CLIENT_VERSION` and `POOL_VERSION`, read on main. */
      readonly build?: RoomBuild;
      /** This device's platform and form (`platform/room-device.ts`), read on main; shown in the room's roster. */
      readonly device?: RoomDevice;
      /** The game's language (`languageNow()`), read on main (#1598). */
      readonly lang?: string;
      /** This device's room secret (`platform/device-room-secret.ts`), read on main; every room key comes from it in the worker (#1598). */
      readonly deviceSecret?: string;
      /** The saved "Online name", the host's name for a lobby room resumed after a reload (`room-host` and `room-join` update it). */
      readonly onlineName?: string;
      /** This device is on a sync identity: main posts `seat-master` right after this, and a room entered meanwhile waits for it. */
      readonly seatMasterComing?: boolean;
      /** The presence worker's end, to post status to (Discord's "Watch live" button, a later task). */
      readonly presencePort?: MessagePort;
    }
  | { readonly kind: "enabled"; readonly on: boolean }
  /** The player chose another room server in Settings (#1395): rooms made from now on use it. */
  | { readonly kind: "server"; readonly syncUrl: string | null }
  // Rooms and the lobby (issue #880). Each is one call of `platform/room.ts`; the answer is a `room` state.
  // Each of the three below carries the `syncUrl` the main thread used when it posted (`roomServiceUrl()`), so the worker
  // and the main thread agree per operation whatever the worker's default is; absent: the worker's default.
  | { readonly kind: "room-host"; readonly name: string; readonly syncUrl?: string | null }
  /** `target` is a room code or a room id. */
  | {
      readonly kind: "room-join";
      readonly target: string;
      readonly name: string;
      readonly syncUrl?: string | null;
      /** Continue here (#886): take the player's seats over from their other device. `target` may carry a claim code instead. */
      readonly continueSeat?: boolean;
      /** This device's installed mods, for either way of taking a seat over. */
      readonly mods?: readonly LobbyMod[];
    }
  /** The sync identity's seat master (#886, `live/seat-key.ts`), or null without one; sent before the room is entered. */
  | { readonly kind: "seat-master"; readonly master: Uint8Array | null }
  /** A seat holder asks for the code that moves its seats to another device. */
  | { readonly kind: "room-seat-code" }
  /** Takes the player's seats over from their other device, by `code` or by the sync identity both share. */
  | { readonly kind: "room-seat-claim"; readonly code?: string; readonly mods: readonly LobbyMod[] }
  | { readonly kind: "room-seat-move-dismiss" }
  /**
   * Back into the room named by the address's `?room=<CODE>` after a reload: as the host when this device holds that
   * room's host token (`live-room-store.ts`), otherwise as a guest with its stored seat tokens.
   */
  | {
      readonly kind: "room-rejoin";
      readonly code: string;
      readonly name: string;
      readonly syncUrl?: string | null;
    }
  /**
   * `closeRoom`: a host who confirmed closing the lobby for everyone asks the room to shut down first. `keepRoom`: the
   * player stops trying to get in for now; a host stays the host of its room and game, for a later Rejoin.
   */
  | { readonly kind: "room-leave"; readonly closeRoom?: boolean; readonly keepRoom?: boolean }
  /** The answer to a locked room's question (#1454): what the player typed, or null when they backed out. Kept in memory only. */
  | { readonly kind: "room-password"; readonly password: string | null }
  /** Host only: the room's own name and password (#1454); a string sets, null takes away, a field left out stays. */
  | { readonly kind: "room-set"; readonly name?: string | null; readonly password?: string | null }
  | {
      readonly kind: "room-lobby";
      readonly settings?: LobbySettingsPatch;
      /** The table rules `settings.tableRules` was worked out from (`lobby-rules-patch.ts`). */
      readonly rulesSeen?: LobbyRules;
      readonly seats?: readonly LobbySeatSpec[];
      /** Compare and swap: the lobby revision the change was worked out against; the room refuses it if it moved on. */
      readonly ifRev?: number;
      /** Rooms with `list-pass`: the account's pass that goes with a change turning `settings.listed` on (#1598). */
      readonly listPass?: string;
    }
  | {
      readonly kind: "room-seat";
      readonly op: "request" | "release" | "assign" | "deny" | "take-over" | "give-back";
      readonly seat: string;
      readonly participant?: string;
    }
  /** Show or hide a seat's hand to the table (`seat-show-hand`); the room checks who may. */
  | { readonly kind: "room-show-hand"; readonly seat: string; readonly on: boolean }
  /** `cid`: this device's id for the line, echoed by the room (The Merc with the Mouth, Q50). */
  | { readonly kind: "room-say"; readonly text: string; readonly cid?: string }
  // Epic Multiplayer (issue #882). Each is one call of `platform/room.ts`.
  /** Organizer: Epic mode with these tables, pods and seats (a `lobby-set`). */
  | {
      readonly kind: "room-epic";
      readonly tables: readonly LobbyTableSpec[];
      readonly pods: readonly LobbyPod[];
      readonly seats: readonly LobbySeatSpec[];
    }
  /** Organizer: makes `participant` (or nobody, `null`) the host of `table`. */
  | { readonly kind: "room-table-host"; readonly table: string; readonly participant: string | null }
  /** The tables whose logs this device receives. */
  | { readonly kind: "room-follow-tables"; readonly tables: "all" | readonly string[] }
  /** Organizer: starts the game (the signal every table host starts its own group on). */
  | { readonly kind: "room-epic-start" }
  /** Organizer: gives up a table whose host left (the game goes on without it). */
  | { readonly kind: "room-epic-drop"; readonly table: string }
  /** Table host: ends a wait for the pod coordinator that has stuck (`RoomState.epic.podStuck`). */
  | { readonly kind: "room-pod-release" }
  // Civil War Competitive (issue #883). Each is one call of `platform/room.ts`.
  /** Put a seat on a team (the host's, or the seat's holder's). */
  | { readonly kind: "room-team"; readonly seat: string; readonly team: TeamId }
  /** Seal `scenario` (what `team` built for the other team) in the room. Never echoed back into any state. */
  | { readonly kind: "room-scenario"; readonly team: TeamId; readonly scenario: unknown }
  | { readonly kind: "room-team-ready"; readonly team: TeamId; readonly ready: boolean }
  /** Host: the tie-break option. */
  | { readonly kind: "room-tiebreaks"; readonly on: boolean }
  /** Host: Competitive mode with these seats (each naming its team). */
  | { readonly kind: "room-competitive"; readonly seats: readonly LobbySeatSpec[]; readonly tieBreaks?: boolean }
  /** Host: asks the room for both teams' sealed scenarios (answered by `LiveRoomOut` `sealed`). */
  | { readonly kind: "room-reveal" }
  // Host hand-over (#884, docs/host-migration.md 2.2). Each is one call of `platform/room.ts`; the room refuses them unless it
  // advertised `succession` (`RoomState.succession`), and the session drops them silently without it.
  /** Host only: the successors of `slot` (a table id or `@organizer`), seat ids, at most `MAX_SUCCESSORS`. A co-host is an order of one. */
  | { readonly kind: "room-host-order"; readonly slot: string; readonly order: readonly string[] }
  /** Host only: starts a planned hand-over of `slot` to the holder of seat `to`. */
  | { readonly kind: "room-host-handoff"; readonly slot: string; readonly to: string }
  /**
   * This seat holder takes over a vacant `slot` at generation `gen` (`RoomState.hostSlots[slot].gen`). The worker judges
   * the claim from its own mirror (`assessTakeover`) and sends it; an offer is answered by the worker on its own, so this
   * is only for a slot nobody was offered.
   */
  | { readonly kind: "room-host-claim"; readonly slot: string; readonly gen: number }
  /** The offered seat will not host `slot`; `why` is a short lowercase code (`HOST_WHY_PATTERN`), e.g. the `TakeoverDecline`. */
  | { readonly kind: "room-host-decline"; readonly slot: string; readonly gen: number; readonly why?: string }
  /** Host only (issue #881): the answer to a seat holder's request (`RoomState.requests`), once the host has done what it asks. */
  | { readonly kind: "room-answer"; readonly id: string; readonly accepted: boolean }
  /** Guest only (issue #881): asks the host to undo or change something; the answer arrives as `RoomState.myRequest`. */
  | {
      readonly kind: "room-ask";
      readonly what: "undo" | "adjust";
      readonly note: string;
      /** A bound Undo's table (`RoomRequest.base` / `target`, and the log epoch the asker is on). */
      readonly bind?: UndoBinding;
    }
  /** Guest only: dismisses the answer to the last request. */
  | { readonly kind: "room-ask-clear" }
  /** Host only: the setup step the host is in (`idle` clears it), shown to everyone as a status line. */
  | { readonly kind: "room-activity"; readonly step: HostActivityStep; readonly scenario?: string }
  /** Host only: where my villain phase screen is, for guests' screens to follow (relayed, memory only). */
  | {
      readonly kind: "room-villain-cursor";
      readonly key: string;
      readonly at: number;
      readonly state: VillainCursorState;
    }
  /** Host only: the table the host picked, as ids (`null` clears it), shown to everyone in the lobby. */
  | { readonly kind: "room-table-plan"; readonly plan: TablePlan | null }
  /** Host only (the organizer in an Epic room), rooms with `ready-check` (#1490): asks everyone seated if they are ready. */
  | { readonly kind: "room-ready-check-start" }
  /** Host only, rooms with `remove`: puts a participant (a roster id) out of the room; `block` keeps them out. */
  | { readonly kind: "room-participant-remove"; readonly participant: string; readonly block: boolean }
  /** Host only, rooms with `remove`: lets everyone the room kept out come back. */
  | { readonly kind: "room-participants-unblock" }
  /** A seat holder's answer to the running ready check `id`, for every seat they hold. */
  | { readonly kind: "room-ready-check-answer"; readonly id: number; readonly answer: ReadyCheckAnswer }
  /** Host only: ends the running ready check `id`. */
  | { readonly kind: "room-ready-check-cancel"; readonly id: number }
  /** Host only: the campaign run as JSON at revision `rev`, for the room to keep and relay to everyone. */
  | { readonly kind: "room-campaign-copy"; readonly runId: string; readonly rev: number; readonly record: string }
  /**
   * Host or a seat holder: which copy of the bound run this device holds (`campaign-have`; `stamp: null` means none). The
   * room stamps the sender, keeps the latest per participant in memory and relays it to everyone.
   */
  | {
      readonly kind: "room-campaign-have";
      readonly runId: string;
      readonly stamp: CampaignStamp | null;
      readonly seatHint?: string;
    }
  /** Host only: the between-scenarios state (`campaign-between`); the room keeps the latest and relays it to everyone. */
  | {
      readonly kind: "room-campaign-between";
      readonly runId: string;
      readonly rev: number;
      /** The host's publish number; the room echoes it once the state is stored. */
      readonly seq?: number;
      readonly step: CampaignBetweenStep;
      readonly prompts: readonly unknown[];
      readonly proposals: readonly unknown[];
      readonly locked: readonly unknown[];
      readonly seats: readonly unknown[];
    }
  /** Guest only: an answer to a pending choice `key`; `ref` is echoed in the host's `campaign-result`. */
  | {
      readonly kind: "room-campaign-answer";
      readonly runId: string;
      readonly rev: number;
      readonly ref: number;
      readonly seat?: string;
      readonly key: string;
      readonly picked: unknown;
    }
  /** Guest only: a deck, reward, switch or freeze request for the sender's own seat. */
  | {
      readonly kind: "room-campaign-edit";
      readonly runId: string;
      readonly rev: number;
      readonly ref: number;
      readonly seat?: string;
      readonly edit: CampaignEditKind;
      readonly payload?: unknown;
    }
  /** Guest only: the seat's advisory mark on a group proposal. */
  | {
      readonly kind: "room-campaign-mark";
      readonly runId: string;
      readonly rev: number;
      readonly ref: number;
      readonly seat?: string;
      readonly proposalKey: string;
      readonly mark: CampaignMark;
    }
  /** Host only: the answer to the request `ref` of `seat` (`refused` absent means accepted). */
  | {
      readonly kind: "room-campaign-result";
      readonly runId: string;
      readonly rev: number;
      readonly ref: number;
      readonly seat: string;
      /** The participant that asked (the request's `from`): the room delivers the result to them alone. */
      readonly to: string;
      readonly refused?: CampaignResultRefusal;
      readonly reason?: string;
    }
  /** My deck for a seat I hold, or (host only) a preset for any seat. */
  | { readonly kind: "room-deck"; readonly seat: string; readonly deck: RoomDeck }
  /** Host only: the full deck of every seat (answered with a `room-decks` carrying the same `id`). */
  | { readonly kind: "room-decks-request"; readonly id: number }
  /** Host only: tells a seat's holder why their deck was refused at Start. */
  | {
      readonly kind: "room-deck-refuse";
      readonly seat: string;
      readonly code: DeckRefusalCode;
      readonly reason: string;
    }
  /** A guest's watcher (the replay worker) takes the room's game over this port: `RoomFeedOut` in, `RoomFeedIn` back. */
  | { readonly kind: "room-follow"; readonly port: MessagePort; readonly feedId?: number }
  /** `feedId` names the feed to close: a closed old watch never closes the one that replaced it. */
  | { readonly kind: "room-unfollow"; readonly feedId?: number }
  /** Dev builds only: damage to the shared villain from this table's group, as if its engine had emitted it. */
  | { readonly kind: "room-dev-shared-damage"; readonly amount: number }
  /** Epic: watch `table` in place of the one watched now (the watch view then opens its feed again). */
  | { readonly kind: "room-watch-table"; readonly table: string }
  /** Brings the chat back from its pop-out window (`live/chat-popout-protocol.ts`): the window is told to close. */
  | { readonly kind: "chat-popout-recall" }
  /** This tab is opening a pop-out window with `token`: its relay listens on that token's channel only. */
  | { readonly kind: "chat-popout-arm"; readonly token: string; readonly draft?: string }
  /**
   * The lobby is open and the player has "Server branding" on, or is not (closed, or off): whether the worker may read the
   * server's (#1454). `forget`: the player turned it off, so what was read is dropped and the next `on` reads again.
   */
  | { readonly kind: "room-branding"; readonly on: boolean; readonly forget?: true }
  /** Host hand-over (#884): the installed packs a takeover of this room may need; sent only while the room has `succession`. */
  | { readonly kind: "room-packs"; readonly packs: readonly PackRuntime[] }
  /** Host hand-over (#884): main's answer to a `room-campaign-preflight`: the check, or null (not a campaign room). */
  | { readonly kind: "room-campaign-preflight-result"; readonly id: number; readonly check: HandoverCheck | null }
  | PageFetchAnswer;

/** The live-room worker to main (and, as `LiveStatusMessage`, to the presence worker). */
export type LiveRoomOut =
  | LiveRoomHostOut
  | LiveRoomLogCountOut
  | { readonly kind: "status"; readonly status: LiveStatus }
  | { readonly kind: "room"; readonly state: RoomState }
  /** The answer to a `room-decks-request`: the lists, or null when the room did not answer or this is not the host. */
  | { readonly kind: "room-decks"; readonly id: number; readonly decks: readonly SeatDeckEntry[] | null }
  /**
   * Competitive host only: the room's answer to `room-reveal`, both sealed scenarios. Goes to the host's main thread
   * once, to build the game from; it is never part of a `RoomState`.
   */
  | { readonly kind: "sealed"; readonly registration: unknown; readonly resistance: unknown; readonly rev: number }
  /**
   * A host's reload found its room with a game in progress: `gameId` is the local save to resume (it reattaches to the
   * same room, `live-room-store.ts`). Sent before the room answers, so the screen can go straight to the board.
   */
  | { readonly kind: "room-resume-game"; readonly gameId: string }
  /**
   * The room refused the host's game start as its lobby had changed (`lobby-changed`); the room dropped that game. `gid`
   * is the admission id of the refused game: the main thread retires a save only if it is the open game's own.
   */
  | { readonly kind: "room-start-refused"; readonly gid: string }
  /** A resumed game's publisher found the room does not hold it, so it can never be admitted: its admission id. */
  | { readonly kind: "room-game-not-admitted"; readonly gid: string }
  /** A guest's room was closed mid-game: the game it held, sent just ahead of the room's ended state. */
  | {
      readonly kind: "room-salvage";
      readonly header: unknown;
      readonly commands: readonly unknown[];
      readonly adjusted?: true;
    }
  /**
   * A between-scenarios message the room relayed to this device: a guest's request (to the host, `seat` stamped by the
   * room) or the host's `campaign-result` (to the asking guest). Events, never part of a `RoomState`.
   */
  | {
      readonly kind: "room-campaign";
      readonly message: Extract<
        ServerMessage,
        { kind: "campaign-answer" | "campaign-edit" | "campaign-mark" | "campaign-result" }
      >;
    }
  /** The chat's pop-out window opened or went away (closed, brought back, or its heartbeat stopped). */
  | { readonly kind: "chat-popout"; readonly open: boolean }
  /** What is typed and not sent in the pop-out window, so it comes back with the chat. */
  | { readonly kind: "chat-popout-draft"; readonly text: string }
  /** A line was sent from the chat's pop-out window: main keys it by the player phase it was sent in (Q50). */
  | { readonly kind: "chat-sent"; readonly cid: string }
  /** Host hand-over (#884): the worker asks main to run the read-only campaign preflight before it claims (2.14). */
  | { readonly kind: "room-campaign-preflight"; readonly id: number; readonly state: RoomState }
  /** A request only the page can make: to a server on the player's own network, from an https page (#956). */
  | PageFetchRequest
  | PageFetchAbort
  /** The room server's logo, name and background, read once per room (#1454); `server` null: the room changed, drop them. */
  | RoomBrandingOut;

/**
 * Host hand-over events (#884). The room session raises them to the controller (`RoomSessionDeps.onHost`), which acts
 * on them and posts them to main as part of `LiveRoomOut`. The host token is a secret that never leaves the worker: the
 * copy main gets has `token` empty (`redactedHostEvent`).
 */
export type LiveRoomHostOut =
  /**
   * The room minted this device the host token of `slot` (`host-token`, private, never part of a
   * `RoomState`). The main thread imports the claimed game and swaps the session (P9); the worker keeps no copy.
   */
  | {
      readonly kind: "room-host-token";
      readonly slot: string;
      readonly gen: number;
      readonly token: string;
      /** The commands this device's log held when the claim was made (`count` of the claim's stamp), for room play. */
      readonly count?: number;
    }
  /** Host hand-over (#884): `slot` changed hands (`host-changed`). `mine`: this device is the new host. */
  | {
      readonly kind: "room-host-changed";
      readonly slot: string;
      readonly gen: number;
      readonly host: string;
      readonly hostSeat?: string;
      readonly mine: boolean;
      /**
       * The commands this device's log held when it changed hands (the successor's claim stamp, the demoted host's
       * committed count, a welcome's room count): where the hosted stretches of room play (`room-play-tracker.ts`) split.
       */
      readonly count?: number;
    };

/** The committed command count of the game this device hosts grew to `count` (room play bookkeeping, #884 2.13). */
export interface LiveRoomLogCountOut {
  readonly kind: "room-log-count";
  readonly count: number;
}

/** The copy of a hand-over event that goes to main: a `room-host-token` keeps its slot and generation and loses the secret. */
export function redactedHostEvent(event: LiveRoomHostOut): LiveRoomHostOut {
  return event.kind === "room-host-token" ? { ...event, token: "" } : event;
}

/** The room worker to a guest's watcher, over the follow port: what a room socket would have delivered. */
export type RoomFeedOut =
  | { readonly kind: "server"; readonly message: ServerMessage }
  | { readonly kind: "connection"; readonly connected: boolean }
  /** The room session is over (left, replaced, gone): the watcher stops following. A closed room arrives as a `closed` message. */
  | { readonly kind: "gone" };

/** A guest's watcher to the room worker: the log had a gap, send the game again. */
export type RoomFeedIn = { readonly kind: "resync" };

/** The status as the presence worker receives it over its port. */
export interface LiveStatusMessage {
  readonly kind: "live";
  readonly status: LiveStatus;
}

/** Engine worker to the live-room worker, over the game port. Posted only while the setting is on. */
export type LiveGameMessage =
  /** A game began, resumed, or the setting was switched on mid-game. A different `gameKey` is a new room. */
  | {
      readonly kind: "game";
      readonly gameKey: string;
      readonly game: LiveGame;
      readonly room?: string;
      /** A command was applied since the game was started or resumed here (`EngineSessionCore.liveGame`). */
      readonly played?: true;
      /** Epic Multiplayer: a group of a pod with a remote coordinator (`EngineSessionCore.livePodGame`). */
      readonly pod?: LivePodGame;
    }
  /** Command number `count` was applied. `checksum` is `replayChecksum` of the state after it, when one is due. */
  | {
      readonly kind: "command";
      readonly gameKey: string;
      readonly command: Command;
      readonly count: number;
      readonly checksum?: string;
      readonly outcome?: GameOutcome;
      /** Epic Multiplayer: what this command told the pod, and the inbound events the group has applied by now. */
      readonly pod?: {
        readonly outbound: readonly PodOutbound[];
        readonly inboundSeq: number;
        readonly awaiting?: boolean;
      };
    }
  /** `adjusted`: the cut was an acknowledged Undo past a reveal, so the game counts for nothing (#909). */
  | { readonly kind: "rewind"; readonly gameKey: string; readonly to: number; readonly adjusted?: true }
  /** A seat holder's proposal was turned down (issue #881): the room sends it to `to` (a participant id) alone. */
  | {
      readonly kind: "refuse";
      readonly gameKey: string;
      readonly to: string;
      readonly reason: ProposalRefusal;
      readonly base: number;
      readonly pid?: number;
    }
  /** A seat holder's proposal was applied (issue #881): the room tells `to` alone, ahead of the command's own echo. */
  | {
      readonly kind: "accept";
      readonly gameKey: string;
      readonly to: string;
      readonly base: number;
      readonly pid?: number;
    }
  /** The game now on the table is not watchable (or there is none): leave the previous game's room. */
  | { readonly kind: "none" };

/** A group of an Epic pod, as its engine announces it to the pod link when the game begins or resumes. */
export interface LivePodGame {
  readonly groupId: string;
  readonly inboundSeq: number;
  readonly shared: SharedPodState | null;
  readonly players: number;
  /** Every outbound event the saved log produced (a replay), so a reloaded host re-sends what the coordinator lacks. */
  readonly outbox?: readonly PodOutbound[];
  /** The engine waits for the coordinator's `sharedAck`. */
  readonly awaiting?: boolean;
}

/**
 * The live-room worker to the engine worker, over the same port: `enabled` says the worker is up (the engine then
 * posts the current game if it is watchable), `resync` asks for the whole game again after a gap in its log.
 */
export type LiveControlMessage =
  | { readonly kind: "enabled"; readonly on: boolean }
  | { readonly kind: "resync" }
  /**
   * The pod coordinator's inbound event `sequence` for this table's group (Epic Multiplayer): the engine worker applies it
   * as a `Command externalEvent` at its next boundary, in order, once each.
   */
  | { readonly kind: "pod-release"; readonly gameKey: string }
  | {
      readonly kind: "pod-inbound";
      readonly gameKey: string;
      readonly sequence: number;
      readonly event: PodInboundEvent;
    }
  /**
   * A seat holder's proposal for the engine worker to judge (issue #881). `players` are the engine players behind the
   * seats the room says the proposer may act for; `command` is untrusted and `base` the log length it was built on.
   */
  | {
      readonly kind: "proposal";
      readonly gameKey: string;
      readonly from: string;
      readonly players: readonly string[];
      readonly command: unknown;
      readonly base: number;
      /** The proposer's id for the proposal, echoed in a refusal of it. */
      readonly pid?: number;
      /** The proposer's state identity at `base` (`replayChecksum`); absent means the proposal cannot be judged current. */
      readonly stamp?: string;
    };

/** The table a guest's own Undo was asked on (`LobbyUndo` `own`, #1019 review). */
export interface UndoBinding {
  readonly base: number;
  readonly target: number;
  /** `view/undo-binding.ts`'s fingerprint of every move up to `base` (the whole history the guest saw). */
  readonly moves: string;
  readonly epoch?: number;
}
