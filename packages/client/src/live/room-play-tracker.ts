/**
 * Gathers how this device played a room game (`RoomPlayRecord`, #909, docs/multiplayer-achievements-plan.md) from the
 * `RoomState`s it already receives and from its own chat sends. A pure reducer: `platform/room.ts` keeps the tracker
 * and calls these on every published state; nothing here reads a socket, the engine or a clock.
 *
 * A game is tracked from the first state with `started` and not `gameOver` once the room has sent its lobby, and its
 * record is made at the state with `gameOver`. A game that stops being tracked any other way (the room returns to its
 * lobby, this device leaves) is dropped: it was not played to its end here.
 */
import type { PlayerId } from "@mc/engine";
import type { CampaignRecord } from "../engine/campaign-storage.js";
import type { RoomPlayRecord, RoomTakeover } from "../engine/room-play.js";
import { currentNodeIdOf } from "../view/campaign-issue-pick.js";
import type { LiveRoomHostOut, LiveRoomLogCountOut } from "./live-room-protocol.js";
import { seatsOfMyTable, type RoomSeat, type RoomState } from "./room-state.js";

/** What was seen of a seat at the previous state: who held it and whether the game was waiting on it. */
interface SeatSeen {
  readonly holder: string | null;
  readonly name: string | null;
  readonly gone: boolean;
}

export interface RoomPlayTracker {
  readonly role: "host" | "guest";
  readonly roomId: string;
  readonly gameKey: string;
  /** True once `gameKey` rests on the room's admission id; a provisional key may be promoted, a confirmed one never moves. */
  readonly confirmed: boolean;
  /** The room admission id once told (it never moves for a tracked game); null while the key is provisional. */
  readonly gid: string | null;
  /** The table the game runs at (`main` outside Epic Multiplayer); a change of it is another game. */
  readonly table: string;
  readonly mode: RoomPlayRecord["mode"];
  /** Players this device acts for now (holds, or as host has taken over), from the latest state. */
  readonly held: readonly string[];
  /** Players this device took over mid-game, in the order it did. */
  readonly taken: readonly string[];
  readonly friends: readonly string[];
  readonly tookOver: readonly RoomTakeover[];
  readonly chatSent: number;
  readonly strict: boolean;
  readonly cheats: boolean;
  readonly epic?: { readonly groupId: string; readonly tables: number };
  readonly competitive?: { readonly team: string; readonly side: string };
  /** The campaign run the room was bound to when the game began (a guest's finished copy writes it). */
  readonly campaign?: NonNullable<RoomPlayRecord["campaign"]>;
  readonly seen: Readonly<Record<string, SeatSeen>>;
  /** Host hand-over bookkeeping (docs/host-migration.md 2.13); untouched, and not written to the record, in a game that never changed hands. */
  readonly handover?: {
    /** The `[from, to)` log stretches this device hosted; `to` is null on the open one (this device is the host now). */
    readonly stretches: readonly (readonly [number, number | null])[];
    /** The newest log count seen. */
    readonly logCount: number;
    readonly handedOver?: { readonly from: string; readonly atCount: number };
    /** This device was the host and the game moved on to a successor. */
    readonly handedOverTo?: { readonly atCount: number };
  };
}

export interface TrackStep {
  /** Null when no game is tracked now. */
  readonly tracker: RoomPlayTracker | null;
  /** The record so far, for a device that runs the game (it writes it to its save as the game goes, not only at the end). */
  readonly progress: RoomPlayRecord | null;
  /** The finished game's record, when this state ended one that this device took part in (never for a watcher). */
  readonly finished: RoomPlayRecord | null;
}

const NOTHING: TrackStep = { tracker: null, progress: null, finished: null };

const isGone = (seat: RoomSeat): boolean => seat.holder !== null && (seat.away || !seat.holderConnected);

function seenOf(seats: readonly RoomSeat[]): Record<string, SeatSeen> {
  const seen: Record<string, SeatSeen> = {};
  for (const seat of seats) {
    if (seat.player !== null) seen[seat.player] = { holder: seat.holder, name: seat.holderName, gone: isGone(seat) };
  }
  return seen;
}

/**
 * Does this device run the game in its own session? The room host of a standard or competitive game, and in Epic
 * Multiplayer each table host (a guest of the room, but it runs its table's game, #909); an organizer with no table of
 * its own runs none.
 */
const runsGame = (state: RoomState): boolean =>
  state.role !== "none" && (state.epic ? state.epic.hostsTable !== null : state.role === "host");

/** The player's own seat: shown here, or still under the id of this device's last connection after a reconnect (#886). */
const isOwn = (state: RoomState, seat: RoomSeat): boolean => seat.mine || state.seatMove.kept.includes(seat.id);

/** Does this device act for the seat's player (it holds it, or it runs the game and has taken it over)? */
const isMine = (state: RoomState, seat: RoomSeat): boolean =>
  seat.player !== null && (isOwn(state, seat) || (runsGame(state) && seat.takenOver));

/** Is this device seated at the game it follows, by a seat it holds or one it plays for somebody away? If not, it watches. */
export const seatedAtGame = (state: RoomState): boolean =>
  seatsOfMyTable(state).some((seat) => seat.mine || (runsGame(state) && seat.takenOver));

/**
 * The game's identity: room, table and the table's persisted admission id (`gid`), which a lobby change (a seat
 * handover) or a late join does not move and a rematch does. Until the room has told the gid, the lobby revision stands
 * in (`current`, a key already made, is kept so it does not drift with the revision).
 */
export function gameKeyOf(state: RoomState, current: string | null): string {
  if (state.gid !== null) return `${state.roomId}:${state.tableId ?? "main"}:${state.gid}`;
  return current ?? `${state.roomId}:${state.rev}`;
}

/**
 * Folds what an earlier run of this same game persisted (`base`, same `gameKey`) into a record made after a reload:
 * takeovers (and the seats they gave), friends, chat and the strict and cheats flags are kept, never dropped. Seats
 * held at the end stay what this run saw; a base of another game (a rematch) is ignored.
 */
export function mergeRoomPlay(base: RoomPlayRecord | null | undefined, record: RoomPlayRecord): RoomPlayRecord {
  if (!base || base.gameKey !== record.gameKey || base.roomId !== record.roomId) return record;
  // The earlier run saw the seat being taken over; this one may only have found it so, and guessed why.
  const tookOver = [...base.tookOver];
  for (const t of record.tookOver) if (!tookOver.some((x) => x.player === t.player)) tookOver.push(t);
  const mySeats = [...new Set([...record.mySeats, ...base.tookOver.map((t) => t.player)])].sort();
  return {
    ...record,
    mySeats,
    friends: [...new Set([...base.friends, ...record.friends])],
    tookOver,
    chatSent: Math.max(base.chatSent, record.chatSent),
    strict: base.strict || record.strict,
    cheats: base.cheats || record.cheats,
    ...((record.handedOver ?? base.handedOver) ? { handedOver: (record.handedOver ?? base.handedOver)! } : {}),
    ...((record.hosted ?? base.hosted) ? { hosted: (record.hosted ?? base.hosted)! } : {}),
    // A device that hosts again (the game was handed back to it) is not a stale copy: an earlier run's hand-away is dropped.
    ...(record.role !== "host" && (record.handedOverTo ?? base.handedOverTo)
      ? { handedOverTo: (record.handedOverTo ?? base.handedOverTo)! }
      : {}),
  };
}

/** The issue a run's copy is on; null when it names none, or can't be read (the run id still attributes the game). */
function nodeIdOf(copy: NonNullable<RoomState["campaignCopy"]>): string | null {
  try {
    const node: unknown = currentNodeIdOf(JSON.parse(copy.record) as CampaignRecord);
    return typeof node === "string" ? node : null;
  } catch {
    return null;
  }
}

/**
 * The run a room game belongs to: the room's bound campaign, and the issue its copy is on (null while the copy is
 * missing). Read at the game's start, and again only while the issue is unknown.
 */
function campaignOf(state: RoomState): RoomPlayRecord["campaign"] | undefined {
  const runId = state.settings?.campaign?.runId;
  if (runId === undefined) return undefined;
  const copy = state.campaignCopy;
  return { runId, nodeId: copy?.runId === runId ? nodeIdOf(copy) : null };
}

/**
 * The hand-over bookkeeping a reload resumes from: the stretches the persisted record (same game) kept. A stretch left
 * open while this device is no longer the host closes at the record's total; a host with none open opens one there.
 */
function seedHandover(
  persisted: RoomPlayRecord | null | undefined,
  key: string,
  roomId: string,
  host: boolean,
): RoomPlayTracker["handover"] | undefined {
  if (!persisted || persisted.gameKey !== key || persisted.roomId !== roomId) return undefined;
  if (!persisted.hosted?.stretches && !persisted.handedOver && !persisted.handedOverTo) return undefined;
  const total = persisted.hosted?.total ?? persisted.handedOverTo?.atCount ?? persisted.handedOver?.atCount ?? 0;
  const stretches = (persisted.hosted?.stretches ?? []).map(([from, to]) => [from, to] as [number, number | null]);
  const open = stretches.findIndex(([, to]) => to === null);
  if (!host && open >= 0) stretches[open] = [stretches[open]![0], total];
  if (host && open < 0) stretches.push([total, null]);
  return {
    stretches,
    logCount: total,
    ...(persisted.handedOver ? { handedOver: persisted.handedOver } : {}),
    // A device that reloads as the host again holds the game: its earlier hand-away no longer makes its save stale.
    ...(!host && persisted.handedOverTo ? { handedOverTo: persisted.handedOverTo } : {}),
  };
}

/** The running tracker with the hand-over its save kept, for a save read only after tracking had begun. */
export function resumeHandover(tracker: RoomPlayTracker, persisted: RoomPlayRecord): RoomPlayTracker {
  if (tracker.handover) return tracker;
  const handover = seedHandover(persisted, tracker.gameKey, tracker.roomId, tracker.role === "host");
  return handover ? { ...tracker, handover } : tracker;
}

function begin(state: RoomState, persisted?: RoomPlayRecord | null): RoomPlayTracker | null {
  if (state.role !== "host" && state.role !== "guest") return null;
  if (state.roomId === null) return null;
  const campaign = runsGame(state) ? undefined : campaignOf(state);
  const tracker: RoomPlayTracker = {
    role: runsGame(state) ? "host" : "guest",
    roomId: state.roomId,
    gameKey: gameKeyOf(state, null),
    confirmed: state.gid !== null,
    gid: state.gid,
    table: state.tableId ?? "main",
    mode: state.mode,
    held: [],
    taken: [],
    friends: [],
    tookOver: [],
    chatSent: 0,
    strict: false,
    cheats: false,
    ...(campaign ? { campaign } : {}),
    seen: {},
  };
  const handover = seedHandover(persisted, tracker.gameKey, state.roomId, runsGame(state));
  if (handover) return refresh({ ...tracker, handover }, state, true);
  // The seats held at the start are mine from the start, not takeovers.
  return refresh(tracker, state, true);
}

function refresh(tracker: RoomPlayTracker, state: RoomState, first = false): RoomPlayTracker {
  const seats = seatsOfMyTable(state);
  const meId = state.me?.id ?? null;
  const held: string[] = [];
  let taken = [...tracker.taken];
  const tookOver = [...tracker.tookOver];
  let friends = [...tracker.friends];
  // The player's own seats on their other device (#886): moving one takes nobody over, and whoever holds it is them.
  const { arrived, moved, elsewhere } = state.seatMove;
  const away = [...(moved?.seats ?? []), ...(elsewhere?.seats ?? [])];

  for (const seat of seats) {
    const player = seat.player;
    if (player === null) continue;
    const mine = isMine(state, seat);
    if (mine) held.push(player);
    const before = tracker.seen[player];
    const own = arrived.includes(seat.id);
    if (own && !tracker.held.includes(player) && before?.name) {
      const name = before.name;
      if (!seats.some((s) => s !== seat && s.holder !== meId && s.holderName === name))
        friends = friends.filter((friend) => friend !== name);
    }
    if (!mine && away.includes(seat.id)) taken = taken.filter((each) => each !== player);
    // A seat that was not mine (held by someone away, or vacant) and now is: this device took it over.
    if (mine && !own && !first && before && !tracker.held.includes(player) && !taken.includes(player)) {
      const reason: RoomTakeover["reason"] | null = before.holder === null ? "left" : before.gone ? "away" : null;
      if (reason) {
        taken.push(player);
        tookOver.push({ player: player as PlayerId, reason });
      }
    }
    // A host that finds a seat already taken over when tracking begins (a reload) took it from a holder who was away, or
    // who had left it if nobody holds it.
    if (mine && first && seat.takenOver && runsGame(state) && !taken.includes(player)) {
      taken.push(player);
      tookOver.push({ player: player as PlayerId, reason: seat.holder === null ? "left" : "away" });
    }
    const theirs = seat.holder !== null && seat.holder !== meId && !isOwn(state, seat) && !away.includes(seat.id);
    if (theirs && seat.holderName && !friends.includes(seat.holderName)) {
      friends.push(seat.holderName);
    }
  }

  const epicTables = state.epic?.tables ?? [];
  const myTable = epicTables.find((t) => t.id === state.epic?.myTable);
  const pod = myTable ? state.epic?.pods.find((p) => p.id === myTable.pod) : undefined;
  const team = state.competitive?.myTeam ?? null;
  return {
    ...tracker,
    // A host demoted as it reloaded began before the lobby came (`trackDemotedWithoutGame`), which says the mode and, in
    // Epic, its table.
    mode: state.mode,
    table: tracker.confirmed ? tracker.table : (state.tableId ?? "main"),
    gameKey: gameKeyOf(state, tracker.gameKey),
    confirmed: tracker.confirmed || state.gid !== null,
    gid: tracker.gid ?? state.gid,
    held,
    taken,
    friends,
    tookOver,
    strict: tracker.strict || state.settings?.playMode === "strict",
    cheats: tracker.cheats || state.settings?.cheats === true,
    ...(myTable ? { epic: { groupId: myTable.id, tables: pod?.tables.length ?? epicTables.length } } : {}),
    ...(team !== null ? { competitive: { team, side: team } } : {}),
    // After a reload the run's copy, which names the issue, comes after the lobby.
    ...(tracker.campaign?.nodeId === null ? { campaign: campaignOf(state) ?? tracker.campaign } : {}),
    seen: seenOf(seats),
  };
}

type Handover = NonNullable<RoomPlayTracker["handover"]>;

const hostedCommandsOf = (h: Handover): number =>
  h.stretches.reduce((sum, [from, to]) => sum + Math.max(0, (to ?? h.logCount) - from), 0);

/** The record of a tracked game, or null for a guest who held no seat (a watcher). A host with no seat still has one. */
export function recordOf(tracker: RoomPlayTracker): RoomPlayRecord | null {
  const mySeats = [...new Set([...tracker.held, ...tracker.taken])].sort() as PlayerId[];
  if (mySeats.length === 0 && tracker.role !== "host") return null;
  return {
    role: tracker.role,
    roomId: tracker.roomId,
    gameKey: tracker.gameKey,
    ...(tracker.gid !== null ? { gid: tracker.gid } : {}),
    mode: tracker.mode,
    mySeats,
    friends: tracker.friends,
    tookOver: tracker.tookOver,
    chatSent: tracker.chatSent,
    strict: tracker.strict,
    cheats: tracker.cheats,
    ...(tracker.epic ? { epic: tracker.epic } : {}),
    ...(tracker.competitive ? { competitive: tracker.competitive } : {}),
    ...(tracker.role === "guest" && tracker.campaign ? { campaign: tracker.campaign } : {}),
    ...(tracker.handover
      ? {
          ...(tracker.handover.handedOver ? { handedOver: tracker.handover.handedOver } : {}),
          ...(tracker.handover.handedOverTo ? { handedOverTo: tracker.handover.handedOverTo } : {}),
          hosted: {
            commands: hostedCommandsOf(tracker.handover),
            total: tracker.handover.logCount,
            stretches: tracker.handover.stretches,
          },
        }
      : {}),
  };
}

/** The newest log length seen (the room's command count); only matters once the game has changed hands. */
export function trackLogCount(tracker: RoomPlayTracker | null, count: number): RoomPlayTracker | null {
  if (!tracker?.handover) return tracker;
  return { ...tracker, handover: { ...tracker.handover, logCount: Math.max(tracker.handover.logCount, count) } };
}

/**
 * This device's hosting changed at `atCount` commands: it became the host (`from` names the old one) or was demoted to a
 * guest. The game is one game: `gameKey` stays, only the role and the hosted stretch move. A device that began the game
 * as host has hosted since command 0.
 */
export function trackHostChange(
  tracker: RoomPlayTracker | null,
  change: { readonly to: "host" | "guest"; readonly atCount: number; readonly from?: string },
): RoomPlayTracker | null {
  if (!tracker || tracker.role === change.to) return tracker;
  const before: Handover = tracker.handover ?? {
    stretches: tracker.role === "host" ? [[0, null]] : [],
    logCount: change.atCount,
  };
  const logCount = Math.max(before.logCount, change.atCount);
  if (change.to === "host") {
    // Hosting again after handing the game away: this device holds it now, so its save is no stale copy.
    const { handedOverTo: _away, ...kept } = before;
    return {
      ...tracker,
      role: "host",
      handover: {
        ...kept,
        logCount,
        stretches: [...before.stretches, [change.atCount, null]],
        handedOver: { from: change.from ?? "", atCount: change.atCount },
      },
    };
  }
  return {
    ...tracker,
    role: "guest",
    handover: {
      ...before,
      logCount,
      stretches: before.stretches.map(([from, to]) => [from, to ?? change.atCount] as const),
      handedOverTo: { atCount: change.atCount },
    },
  };
}

/**
 * A host session demoted with no tracker yet (a host that reloaded, and the room's welcome says another device hosts now):
 * the game is tracked from here as one this device hosted for `[0, count)` and then handed on, even though no started
 * state was seen. Null when the state names no room.
 */
export function trackDemotedWithoutGame(state: RoomState, count: number): RoomPlayTracker | null {
  const begun = begin({ ...state, role: "host" }, null);
  if (!begun) return null;
  return trackHostChange({ ...begun, role: "host" }, { to: "guest", atCount: count });
}

/**
 * Whether the lobby here describes the game the room is playing. A device that reloads or reconnects hears of that game
 * first (`welcome`), with no lobby or the one from before the drop; only the new lobby says whether the room is Epic,
 * whose table this is, the seats, the settings and the campaign (#1670).
 */
const lobbyKnown = (state: RoomState): boolean => state.settings !== null && !state.lobbyStale;

/** Feeds the tracker a room state (each one `platform/room.ts` publishes). */
export function trackRoomState(
  tracker: RoomPlayTracker | null,
  state: RoomState,
  /** The record this game's save already holds (same `gameKey`), so a reload resumes the hand-over bookkeeping. */
  persisted?: RoomPlayRecord | null,
): TrackStep {
  if (!tracker) {
    const playing = state.started && !state.gameOver && (state.role === "host" || state.role === "guest");
    if (!playing || !lobbyKnown(state)) return NOTHING;
    const begun = begin(state, persisted);
    return { tracker: begun, progress: begun ? progressOf(begun) : null, finished: null };
  }
  // A game that changed hands keeps its tracker across the session swap's blip (role "none" or not started for a moment,
  // in this room): the hand-over must survive it. Leaving for good is the caller's `null`. The new session's own welcome
  // is waited out too: it may already say the game is over, with no lobby yet to say who sat where (#1670).
  if (
    tracker.handover &&
    (state.role === "none" || !state.started || state.settings === null) &&
    (state.roomId === null || state.roomId === tracker.roomId)
  ) {
    return { tracker, progress: null, finished: null };
  }
  // The room left, or went back to its lobby without an outcome: this game was not played to its end here.
  if (state.role === "none" || state.roomId !== tracker.roomId || !state.started) return NOTHING;
  // Another game in the same room (a missed end or lobby broadcast, a reconnect, another followed table): nothing of the
  // old one carries over. Only a provisional key may be promoted to the same game's confirmed one.
  const table = state.tableId ?? "main";
  const another =
    tracker.confirmed &&
    (table !== tracker.table || (state.gid !== null && gameKeyOf(state, null) !== tracker.gameKey));
  if (another) {
    // (Begun on the next state that has its lobby.)
    if (state.gameOver || !lobbyKnown(state)) return NOTHING;
    const begun = begin(state, persisted);
    return { tracker: begun, progress: begun ? progressOf(begun) : null, finished: null };
  }
  const next = refresh(tracker, state);
  if (state.gameOver) return { tracker: null, progress: null, finished: recordOf(next) };
  return { tracker: next, progress: progressOf(next), finished: null };
}

/**
 * The record so far, only for a device that runs the game: a guest's finished row is written once, at the end. A demoted
 * host (its game changed hands) keeps writing, so its save carries `handedOverTo` and its stretches.
 */
export function progressOf(tracker: RoomPlayTracker): RoomPlayRecord | null {
  return tracker.role === "host" || tracker.handover ? recordOf(tracker) : null;
}

/** This device sent a chat line: counted while a game is being tracked. */
export function trackChatSent(tracker: RoomPlayTracker | null): RoomPlayTracker | null {
  return tracker ? { ...tracker, chatSent: tracker.chatSent + 1 } : tracker;
}

/**
 * The always-on tap on host hand-over events (#884, docs/host-migration.md 2.13). `platform/live-watch.ts` emits every
 * event the room worker posts; `platform/room.ts` taps it at load for its room play bookkeeping. It lives here, not in
 * the lazy screen-facing `onRoomHostEvent`, so a hand-over is never missed while no lobby is open, and a test that
 * mocks `live-watch.ts` needs nothing new from it.
 */
const hostEventTaps = new Set<(event: LiveRoomHostOut | LiveRoomLogCountOut) => void>();

export function tapRoomHostEvents(listener: (event: LiveRoomHostOut | LiveRoomLogCountOut) => void): () => void {
  hostEventTaps.add(listener);
  return () => hostEventTaps.delete(listener);
}

export function emitRoomHostEvent(event: LiveRoomHostOut | LiveRoomLogCountOut): void {
  for (const each of [...hostEventTaps]) each(event);
}
