/**
 * Ties one device to the copy of a campaign run its room plays (docs/online-campaigns.md 6.2 to 6.5): a seat holder keeps
 * the room's copy through the copy keeper, and the host and every seat holder say which copy they hold (`campaign-have`).
 * Driven by room state snapshots (`observe`), with the room, the storage, the clock and the timers injected, so the wiring is
 * tested with no room. `platform/campaign-room.ts` supplies the real ones; nothing here imports the room or the storage.
 *
 * Per (room, run) there is one session. It ends when the device leaves the room, the room closes or the lobby names another
 * run: the keeper stores the waiting copy first (`leave`).
 */
import {
  compareStamps,
  stampOf,
  type CampaignStamp,
  type OnlineCopyMark,
  type OnlineMark,
} from "../campaign/campaign-stamp.js";
import type { CampaignRecord, StoreCopyOutcome } from "../engine/campaign-storage.js";
import type { ReplaceCopyResult } from "../campaign/campaign-service.js";
import { clipHostName, createCopyKeeper, type CopyKeeper, type KeepReport } from "./campaign-copy-keeper.js";
import { seatHintOf, seatToRequest } from "./campaign-resume.js";
import { campaignSeatId } from "./campaign-room.js";
import { lastSeatOf, type CampaignSeat } from "./campaign-seat-memory.js";
import { hostIdOf } from "./campaign-resume-room.js";
import type { RoomState } from "./room-state.js";

/** A device sends `campaign-have` at most this often once its burst is used (the room allows a burst of 4, then 1 per 2 s). */
export const HAVE_GAP_MS = 2000;
/** A storage read that failed is tried again after this, doubling to {@link HAVE_RETRY_MAX_MS}. */
export const HAVE_RETRY_MS = 1000;
export const HAVE_RETRY_MAX_MS = 30_000;
/** How much longer a sync that is late may take to name the player's hero before this device goes by its own copy. */
export const LATE_SEATS_MS = 8000;

/** The part of the room's state the wiring reads. */
export type WiringRoom = Pick<
  RoomState,
  | "role"
  | "connection"
  | "lobbyStale"
  | "roomId"
  | "me"
  | "participants"
  | "seats"
  | "mySeats"
  | "settings"
  | "campaignCopy"
  | "seatMove"
  | "buildMatches"
>;

/** What this device has stored for a run: its stamp and its online mark, or null when it holds nothing. */
export interface StoredRun {
  readonly stamp: CampaignStamp | null;
  readonly online?: OnlineMark;
}

/**
 * What `takeRoomVersion` asks the storage for (`CampaignService.replaceRun`): the run this device holds is replaced by the room's
 * newer version in ONE transaction, only while its stamp still equals `expected` and the room's line is ahead of it.
 * `unsupported`: this build's storage has no such operation yet (nothing is changed).
 */
export type RunReplacement =
  | { readonly status: "replaced"; readonly record: CampaignRecord }
  | { readonly status: "kept"; readonly reason: "missing" | "not-a-run" | "changed" | "not-newer" }
  | { readonly status: "refused"; readonly reason: "invalid" | "too-big" | "unsupported" };

/**
 * After a campaign room changed hands, the original host's own run can be behind the room's line (docs/host-migration.md 2.14,
 * owner's answer 5A). `newer`: the room's version descends from this device's run, so the screen may offer "Take the room's
 * version" and, only after the player's explicit confirm, call `takeRoomVersion`. `diverged`: the two lines forked; it is never
 * offered as a swap (the screen shows the conflict, nothing is replaced). `mine` is the stamp of the run the player would discard:
 * pass it back so a run that changed meanwhile is not replaced.
 */
export interface RoomVersion {
  readonly kind: "newer" | "diverged";
  readonly runId: string;
  readonly mine: CampaignStamp;
  readonly room: CampaignStamp;
}

export type TakeRoomVersionResult =
  | { readonly ok: true }
  | {
      readonly ok: false;
      /** `no-offer`: nothing newer is on offer; `no-seat`: only a seat holder takes it; `diverged`: forked lines are never swapped; `changed`: the run moved since the offer; `not-newer`: the room's line is not ahead of it; `refused`: the room's copy cannot be hosted here; `failed`: the storage failed (the run is as it was). */
      readonly reason: "no-offer" | "no-seat" | "diverged" | "changed" | "not-newer" | "refused" | "failed";
    };

export interface ResumeWiringDeps {
  /** `CampaignService.replaceRun`: swaps this device's own, behind run for the room's version, atomically with the expected-stamp guard. */
  readonly replaceRun: (
    runId: string,
    expected: CampaignStamp,
    record: CampaignRecord,
    mark: OnlineCopyMark,
  ) => Promise<RunReplacement>;
  /** `CampaignService.storeCopy`. */
  readonly store: (record: CampaignRecord, mark: OnlineCopyMark) => Promise<StoreCopyOutcome>;
  /** `CampaignService.replaceCopy`: swaps the stored copy with the expected stamp for the table's, atomically. */
  readonly replaceCopy: (
    runId: string,
    expected: CampaignStamp,
    record: CampaignRecord,
    mark: OnlineCopyMark,
  ) => Promise<ReplaceCopyResult>;
  /** What this device holds of the run now (`CampaignService.load`, with its stamp). */
  readonly stored: (runId: string) => Promise<StoredRun>;
  /** Sends `campaign-have`. */
  readonly sendHave: (runId: string, stamp: CampaignStamp | null, seatHint?: string) => void;
  /** Asks the room for a lobby seat. */
  readonly requestSeat: (seatId: string) => void;
  /** This device lacks a mod the room's games need: it cannot play a hero here, as the lobby's Take button says. */
  readonly missesMods: (settings: WiringRoom["settings"]) => boolean;
  /** The seat a device of this player last held in the run, as sync carries it (#1481); null without sync. */
  readonly syncedSeat: (runId: string) => CampaignSeat | null;
  /** This device holds that seat of the run: said to the player's other devices. What was kept, or null for nothing (sync off). */
  readonly rememberSeat: (runId: string, seatNumber: number) => CampaignSeat | null;
  /**
   * Resolves once sync has had its chance to bring in what the player's other devices wrote (`ready`; `off`, at once, without
   * sync),
   * could not (`failed`), or has not managed to yet (`late`). After the last two `caughtUp` follows once it does.
   */
  readonly freshSeats: () => Promise<SeatLook>;
  readonly now: () => number;
  readonly after: (ms: number, run: () => void) => () => void;
  /** Overrides {@link HAVE_GAP_MS} (tests). */
  readonly haveGapMs?: number;
  /** Overrides the keeper's quiet time (tests). */
  readonly quietMs?: number;
}

export interface ResumeWiring {
  /** Feed every room state (and call once at start). */
  observe(room: WiringRoom): void;
  /** Sync brought in another device's saves: a player still without a seat, and not yet asked for one, is looked up again. */
  syncApplied(): void;
  /** A sync that was late or had failed has finished, whether or not it brought anything. */
  caughtUp(): void;
  /**
   * The host wrote the bound run: says its new stamp (throttled to the room's limit). The stamp is also what the Start gate
   * compares guests' copies against (`hostStamp`).
   */
  hostHave(runId: string, stamp: CampaignStamp | null): void;
  /** The host's own newest stamp for the bound run, or `undefined` before it has said one. */
  hostStamp(runId: string): CampaignStamp | null | undefined;
  /** What came of the latest store for the bound run, or null before one. `stored` clears an earlier refusal. */
  keepReport(): KeepReport | null;
  /** The latest store for the bound run that did not store a copy (the lobby's "no copy is kept" line), or null. */
  notKept(): KeepReport | null;
  /** Calls `listener` whenever `keepReport` changes; returns the unsubscribe. */
  onKeep(listener: (report: KeepReport | null) => void): () => void;
  /**
   * The conflict prompt's Replace: swaps this device's diverged copy of the run for the table's in ONE storage transaction
   * (`replaceCopy`), so there is never a moment with no copy. `expected` is the stamp of the copy the player agreed to
   * discard (the stamp stored now when omitted); a row that changed since is not replaced. True only after the table's copy
   * is committed. False, with the old copy untouched: no table copy waiting, no seat held (checked again after the storage
   * is read), the row is gone, the device's own run (never replaced) or changed, the table's copy is refused (wrong run, not
   * hostable, too big) or the storage failed (the lobby's "no copy is kept" line says `failed`).
   */
  replaceWithTable(runId: string, expected?: CampaignStamp): Promise<boolean>;
  /** The room's version of the bound run when it is ahead of (or forked from) the run this device holds itself, or null. */
  roomVersion(): RoomVersion | null;
  /** Calls `listener` whenever `roomVersion` changes; returns the unsubscribe. */
  onRoomVersion(listener: (version: RoomVersion | null) => void): () => void;
  /**
   * "Take the room's version", after the player's explicit confirm (the screen owns the confirm): replaces this device's own run
   * with the room's version in one storage transaction. `expected` is the stamp of the run the player agreed to discard (the
   * offer's `mine` when omitted); a run that changed since, or that the room's line is not ahead of, is left exactly as it was.
   * A diverged run is never taken.
   */
  takeRoomVersion(runId: string, expected?: CampaignStamp): Promise<TakeRoomVersionResult>;
  /** Ends the session and stores what is waiting (the module is going away). */
  stop(): Promise<void>;
}

interface Session {
  readonly key: string;
  readonly runId: string;
  keeper: CopyKeeper;
  /** The room's copy last handed to the keeper (by identity), so a repeated state does not offer it twice. */
  lastCopy: object | null;
  /** The newest copy of this room, kept so Replace can store it again. */
  tableCopy: { record: CampaignRecord; hostName: string } | null;
  /** `me.id|holds`: what the last `campaign-have` was sent for (reset when the storage read behind it failed). */
  haveKey: string | null;
  /** Bumped when the device loses its last seat, so a lookup or retry begun before it cannot send a have afterwards. */
  haveEpoch: number;
  /** Failed storage reads since the last one that answered, and the timer of the next try. */
  haveFailures: number;
  cancelHaveRetry: (() => void) | null;
  /** The remembered seat was looked up for this session. */
  lookedUp: boolean;
  /** Nothing more is looked up: the remembered seat is known, or the player has held a seat here (and may have left it). */
  seatSettled: boolean;
  /** The look answered while nothing could be asked (`canAsk`): ask once it can. */
  askOwed: boolean;
  /** The timer of a look that sync is late for. */
  cancelLate: (() => void) | null;
  /** What `rememberSeat` last kept. */
  remembered: CampaignSeat | null;
  /** This device does not know what the player's other devices wrote: no look has succeeded yet. */
  unsure: boolean;
  /** The last look found this device on no sync identity. */
  syncOff: boolean;
  /** The hero asked for, until the room shows it: a request the connection swallowed is sent again. `dropped` since then. */
  sent: { readonly seat: number; dropped: boolean } | null;
  /**
   * Heroes this device holds, or asked for, that the player did not choose for this run as far as it knows: asked for while
   * unsure, or held from the start (a reload, or a run switch). Not remembered until sync agrees or they are taken by hand.
   * True once the hero was held or the request seen: gone after that means given up or refused.
   */
  readonly unconfirmed: Map<number, boolean>;
  /** The seat number this device holds (the keeper's mark), or null. */
  seatNumber: number | null;
  wasConnected: boolean;
}

/** What a look at sync came to (`ResumeWiringDeps.freshSeats`). */
export type SeatLook = "off" | "ready" | "failed" | "late";

/** The seats shown are the room's as it is now, not from before a drop. */
const seatsAreCurrent = (room: WiringRoom): boolean => room.connection === "connected" && !room.lobbyStale;

/** The player's seats are with another of their devices, on the way here, or this device's own from before a drop. */
const seatedElsewhere = ({ seatMove }: WiringRoom): boolean =>
  seatMove.elsewhere !== null || seatMove.claiming || seatMove.kept.length > 0;

const heldNumbers = (room: WiringRoom): number[] =>
  room.mySeats.map(seatNumberOfId).filter((number) => number !== null);

/** Whether a remembered seat may be asked for here: a connected guest with no seat who did not come only to watch. */
const mayBeGivenSeat = (room: WiringRoom): boolean =>
  room.role === "guest" &&
  seatsAreCurrent(room) &&
  room.mySeats.length === 0 &&
  !seatedElsewhere(room) &&
  !room.participants.some((p) => p.id === room.me?.id && p.watchOnly);

const SEAT_ID = /^h(\d+)$/;

export function seatNumberOfId(seatId: string): number | null {
  const match = SEAT_ID.exec(seatId);
  return match ? Number(match[1]) : null;
}

export function createResumeWiring(deps: ResumeWiringDeps): ResumeWiring {
  const gap = deps.haveGapMs ?? HAVE_GAP_MS;
  let session: Session | null = null;
  let report: KeepReport | null = null;
  const listeners = new Set<(report: KeepReport | null) => void>();
  let hostStamps: { runId: string; stamp: CampaignStamp | null } | null = null;
  let version: RoomVersion | null = null;
  const versionListeners = new Set<(version: RoomVersion | null) => void>();
  const setVersion = (next: RoomVersion | null): void => {
    if (JSON.stringify(next) === JSON.stringify(version)) return;
    version = next;
    for (const listener of [...versionListeners]) listener(next);
  };
  /** The newest room state seen, so an async lookup acts on the seats as they are when it answers, not when it began. */
  let latestRoom: WiringRoom | null = null;

  const setReport = (next: KeepReport | null): void => {
    report = next;
    for (const listener of [...listeners]) listener(next);
  };

  // ---- campaign-have, throttled -------------------------------------------------------------------------------------
  let lastSentAt = Number.NEGATIVE_INFINITY;
  let cancelHave: (() => void) | null = null;
  let nextHave: { runId: string; stamp: CampaignStamp | null; hint?: string } | null = null;
  const flushHave = (): void => {
    cancelHave = null;
    const have = nextHave;
    nextHave = null;
    if (!have) return;
    lastSentAt = deps.now();
    deps.sendHave(have.runId, have.stamp, have.hint);
  };
  const pushHave = (runId: string, stamp: CampaignStamp | null, hint?: string): void => {
    nextHave = { runId, stamp, ...(hint === undefined ? {} : { hint }) };
    if (cancelHave) return;
    const wait = Math.max(0, lastSentAt + gap - deps.now());
    if (wait === 0) flushHave();
    else cancelHave = deps.after(wait, flushHave);
  };
  const dropHave = (): void => {
    cancelHave?.();
    cancelHave = null;
    nextHave = null;
  };

  const hintOf = (current: Session): string | undefined =>
    current.seatNumber === null ? undefined : campaignSeatId(current.seatNumber);

  function sayOwnHave(current: Session, key: string): void {
    const epoch = current.haveEpoch;
    deps.stored(current.runId).then(
      (held) => {
        if (session !== current || current.haveEpoch !== epoch) return;
        current.haveFailures = 0;
        // The host's own newest stamp (a write since the lookup began) beats what the storage said.
        const stamp = hostStamps?.runId === current.runId ? hostStamps.stamp : held.stamp;
        pushHave(current.runId, stamp, hintOf(current) ?? seatHintOf(held.online, campaignSeatId));
      },
      () => {
        // Never say "no copy" for a read that failed: that could let Start go ahead past a newer copy. Forget that the have
        // was sent and try again, slower each time.
        if (session !== current || current.haveEpoch !== epoch) return;
        if (current.haveKey === key) current.haveKey = null;
        const wait = Math.min(HAVE_RETRY_MS * 2 ** current.haveFailures, HAVE_RETRY_MAX_MS);
        current.haveFailures += 1;
        current.cancelHaveRetry?.();
        current.cancelHaveRetry = deps.after(wait, () => {
          current.cancelHaveRetry = null;
          if (session === current && latestRoom !== null) wiring.observe(latestRoom);
        });
      },
    );
  }

  /** Looks the remembered seat up once sync has had its chance; a look that is late gets a little longer before it is done without. */
  function lookForSeat(current: Session): void {
    current.lookedUp = true;
    const ask = (): void => askForRememberedSeat(current);
    deps.freshSeats().then((look) => {
      if (session !== current) return;
      // Before the seat is looked at: `syncApplied` may have asked already, not knowing the look would succeed.
      if (look === "ready") return wiring.caughtUp();
      current.syncOff = look === "off";
      if (current.seatSettled) return;
      if (look !== "late") return ask();
      // This device's own copy may name an older hero than the one on its way: `syncApplied` decides, or this timer.
      current.cancelLate?.();
      current.cancelLate = deps.after(LATE_SEATS_MS, ask);
    }, ask);
  }

  /** The room would seat this device: its seats are known, the builds match and no mod is missing. */
  const canAsk = (room: WiringRoom): boolean =>
    seatsAreCurrent(room) && room.buildMatches && !deps.missesMods(room.settings);

  /** Asks the room for the hero the player last held, by what this device knows now. */
  function askForRememberedSeat(current: Session): void {
    current.cancelLate?.();
    current.cancelLate = null;
    current.askOwed = false;
    deps
      .stored(current.runId)
      // A copy that cannot be read names no hero; the synced one does not need it.
      .catch((): StoredRun => ({ stamp: null }))
      .then((held) => {
        if (session !== current || current.seatSettled) return;
        // The room moved on while the storage was read: ask against its seats now. A seat taken since (by this device or
        // anyone) means no request, so no refusal banner for a click the player never made and no claim cooldown spent. A
        // seat the player asked the host for themselves stands, and so does a hand-over that made this device the host.
        const room = latestRoom;
        current.askOwed = room !== null && !canAsk(room);
        if (room === null || current.askOwed || !mayBeGivenSeat(room) || room.seats.some((seat) => seat.requestedByMe))
          return;
        const last = lastSeatOf(held.online, deps.syncedSeat(current.runId));
        if (last === undefined) return;
        // Known now, free or not: a seat that opens later is not taken behind the player's back.
        current.seatSettled = true;
        current.sent = null;
        const seats = room.seats.map((seat) => ({ id: seat.id, holder: seat.holder }));
        const wanted = seatToRequest(last, seats, campaignSeatId);
        if (wanted === null) return;
        if (current.unsure) current.unconfirmed.set(last, false);
        current.sent = { seat: last, dropped: false };
        deps.requestSeat(wanted);
      })
      .catch(() => undefined);
  }

  /** A hero held from the start is the player's own once a look at sync has nothing against it. */
  async function confirmHeld(current: Session): Promise<void> {
    const look = await deps.freshSeats().catch(() => "failed" as const);
    if (session !== current) return;
    current.syncOff = look === "off";
    if (look === "ready") wiring.caughtUp();
  }

  /** A request that was lost with the connection is owed again; one the room shows, or answered by a seat, is done. */
  function checkSent(current: Session, room: WiringRoom): void {
    if (current.sent === null) return;
    if (!seatsAreCurrent(room)) {
      current.sent.dropped = true;
      return;
    }
    const seat = room.seats.find((one) => one.id === campaignSeatId(current.sent!.seat));
    if (
      room.mySeats.length > 0 ||
      seatedElsewhere(room) ||
      seat === undefined ||
      seat.holder !== null ||
      seat.requestedByMe
    )
      current.sent = null;
    else if (current.sent.dropped) {
      current.sent = null;
      current.seatSettled = false;
      current.askOwed = true;
    }
  }

  /** An unconfirmed hero that was given up, refused or went to someone else: taking it by hand later is the player's choice. */
  function forgetGivenUp(current: Session, room: WiringRoom): void {
    if (!seatsAreCurrent(room) || room.seatMove.kept.length > 0) return;
    const held = heldNumbers(room);
    for (const [number, seen] of current.unconfirmed) {
      const seat = room.seats.find((one) => one.id === campaignSeatId(number));
      if (held.includes(number) || seat?.requestedByMe) current.unconfirmed.set(number, true);
      else if (seen || seat === undefined || seat.holder !== null) current.unconfirmed.delete(number);
    }
  }

  /**
   * Says the held seat to the player's other devices once; tried again while nothing could be written (sync still off). An
   * unconfirmed hero is not said: dated now, it would replace the one the player chose. Nor is a second hero, covered for
   * someone, while the player's own is held.
   */
  function rememberHeldSeat(current: Session, room: WiringRoom, own = deps.syncedSeat(current.runId)?.seat): void {
    if (!seatsAreCurrent(room)) return;
    const held = heldNumbers(room).filter((number) => !current.unconfirmed.has(number));
    if (held.length === 0 || (current.remembered !== null && held.includes(current.remembered.seat))) return;
    current.remembered = deps.rememberSeat(current.runId, own !== undefined && held.includes(own) ? own : held[0]!);
  }

  const makeKeeper = (owner: () => Session | null): CopyKeeper =>
    createCopyKeeper({
      store: (record, mark) => deps.store(record, mark),
      // Read when the keeper queues the store, like its own seat generation: a copy queued under a seat since given up sends no have,
      // however late the store runs.
      queueTag: () => owner()?.haveEpoch ?? 0,
      now: deps.now,
      after: deps.after,
      ...(deps.quietMs === undefined ? {} : { quietMs: deps.quietMs }),
      onReport: (next) => {
        const made = owner();
        if (made === null || session !== made) return;
        setReport(next);
        // The stored copy is this device's new stamp: tell the room.
        if (next.outcome === "stored" && next.tag === made.haveEpoch) pushHave(next.runId, next.stamp, hintOf(made));
      },
    });

  /** The mark and stamp of a table copy, read like a stored one. */
  const tableStampOf = (record: CampaignRecord): CampaignStamp =>
    stampOf({
      id: String(record.id),
      revision: record.revision ?? 0,
      writeId: record.writeId ?? "",
      ...(record.line ? { line: record.line } : {}),
      ...(record.online ? { online: record.online } : {}),
    });

  /**
   * Whether the table's copy is ahead of the run this device holds itself (the original host after a hand-over). A copy this
   * device stores is the keeper's business, and a device with no run has nothing to take over: both read as no version.
   */
  function refreshVersion(current: Session, record: CampaignRecord): void {
    const room = tableStampOf(record);
    deps.stored(current.runId).then(
      (held) => {
        if (session !== current || current.tableCopy?.record !== record) return;
        if (held.stamp === null || held.online?.role === "copy") return setVersion(null);
        const order = compareStamps(room, held.stamp);
        if (order === "ahead") return setVersion({ kind: "newer", runId: current.runId, mine: held.stamp, room });
        if (order === "diverged") return setVersion({ kind: "diverged", runId: current.runId, mine: held.stamp, room });
        setVersion(null);
      },
      () => {
        // A failed read offers nothing and hides nothing: the next copy looks again.
      },
    );
  }

  function begin(room: WiringRoom, key: string, runId: string): Session {
    let made: Session | null = null;
    made = {
      key,
      runId,
      keeper: makeKeeper(() => made),
      lastCopy: null,
      tableCopy: null,
      haveKey: null,
      haveEpoch: 0,
      haveFailures: 0,
      cancelHaveRetry: null,
      lookedUp: false,
      seatSettled: false,
      askOwed: false,
      cancelLate: null,
      remembered: null,
      unsure: true,
      syncOff: false,
      sent: null,
      unconfirmed: new Map(),
      seatNumber: null,
      wasConnected: room.connection === "connected",
    };
    return made;
  }

  async function end(): Promise<void> {
    const old = session;
    session = null;
    hostStamps = null;
    setVersion(null);
    dropHave();
    old?.cancelHaveRetry?.();
    old?.cancelLate?.();
    if (!old) return;
    // Late reports of this session still say what the leave stored; they are for a run this device left, so the lobby
    // line is cleared first and the stored copy is not reported again.
    setReport(null);
    await old.keeper.leave();
  }

  const wiring: ResumeWiring = {
    observe(room) {
      latestRoom = room;
      const runId = room.settings?.campaign?.runId ?? null;
      const live = room.role !== "none" && room.connection !== "idle" && room.connection !== "ended";
      const key = live && runId !== null && room.me !== null ? `${room.roomId ?? ""}|${runId}` : null;
      if (session && session.key !== key) void end();
      if (key === null || runId === null || room.me === null) return;
      if (!session) {
        session = begin(room, key, runId);
        // Held from the start is no choice made now: the room keeps its people in their seat ids when the host switches the
        // run, and a reload may come back to a hero this device had only guessed. Sync says whose hero it is.
        const kept = heldNumbers(room);
        for (const seat of kept) session.unconfirmed.set(seat, true);
        if (kept.length > 0) void confirmHeld(session);
      }
      const current = session;
      const connected = room.connection === "connected";
      const reconnected = connected && !current.wasConnected;
      current.wasConnected = connected;
      const isHost = room.role === "host";
      if (isHost) setVersion(null);
      const held = room.mySeats[0];
      const before = current.seatNumber;
      const holding = held === undefined ? null : seatNumberOfId(held);
      current.seatNumber = isHost ? null : holding;
      checkSent(current, room);
      // A hero asked for by hand is the player's choice too, also once the host has said no; so is one on their other device.
      if (holding !== null || seatedElsewhere(room) || room.seats.some((seat) => seat.requestedByMe)) {
        current.seatSettled = true;
      }
      forgetGivenUp(current, room);
      // The host's hero too: it may come back as a guest of the table someone else resumes.
      rememberHeldSeat(current, room);
      // A copy that arrived before the device held a seat was not kept: offer it again once it does.
      if (before === null && current.seatNumber !== null) current.lastCopy = null;
      if (!isHost) {
        current.keeper.setSeat(current.seatNumber);
        const copy = room.campaignCopy;
        if (copy && copy.runId === runId && copy !== current.lastCopy) {
          current.lastCopy = copy;
          try {
            const record = JSON.parse(copy.record) as CampaignRecord;
            const hostName = room.participants.find((p) => p.id === hostIdOf(room))?.name ?? "";
            current.tableCopy = { record, hostName };
            refreshVersion(current, record);
            current.keeper.offer({ record, ...(hostName ? { hostName } : {}) });
          } catch {
            // An unreadable copy is not kept; the next one replaces it.
          }
        }
        if (!current.lookedUp && room.seats.length > 0 && mayBeGivenSeat(room)) lookForSeat(current);
        else if (current.askOwed && !current.seatSettled && canAsk(room)) askForRememberedSeat(current);
      }
      // Say which copy this device holds: the host always, a guest once it holds a seat (the room refuses a watcher).
      const holds = isHost || held !== undefined;
      const haveKey = `${room.me.id}|${holds}`;
      if (!holds) {
        // The room dropped this device's have with its last seat: forget that it was sent (so a seat taken again says it afresh,
        // with no new campaign write needed), and fence any lookup, retry or queued send begun for the seat that is gone.
        current.haveKey = null;
        current.haveEpoch += 1;
        current.haveFailures = 0;
        current.cancelHaveRetry?.();
        current.cancelHaveRetry = null;
        dropHave();
      }
      if (connected && holds && (current.haveKey !== haveKey || reconnected)) {
        current.haveKey = haveKey;
        sayOwnHave(current, haveKey);
      }
    },
    syncApplied() {
      const current = session;
      if (!current || latestRoom === null) return;
      const synced = deps.syncedSeat(current.runId);
      if (synced !== null) current.unconfirmed.delete(synced.seat);
      // The sync that just ran may have written over a seat taken meanwhile, or the player moved to other synced saves. A later
      // entry is another device's and stands.
      if (current.syncOff) {
        // Sync was turned on since the look, which nothing follows up: ask it now what it has against the heroes held.
        current.syncOff = false;
        void confirmHeld(current);
      }
      const kept = current.remembered;
      if (kept !== null && (synced === null || synced.at < kept.at)) current.remembered = null;
      // Sync may also have been turned on with the seat already held.
      rememberHeldSeat(current, latestRoom, kept?.seat);
      if (current.lookedUp && !current.seatSettled) askForRememberedSeat(current);
    },
    caughtUp() {
      if (!session) return;
      session.unsure = false;
      // Everything the player's devices wrote is here, and none of them knows this run: the heroes held are theirs.
      if (deps.syncedSeat(session.runId) === null) session.unconfirmed.clear();
      wiring.syncApplied();
    },
    hostHave(runId, stamp) {
      hostStamps = { runId, stamp };
      if (session?.runId === runId) pushHave(runId, stamp);
    },
    hostStamp: (runId) => (hostStamps?.runId === runId ? hostStamps.stamp : undefined),
    keepReport: () => report,
    notKept: () => (report && report.outcome !== "stored" ? report : null),
    onKeep(listener) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    async replaceWithTable(runId, expected) {
      const current = session;
      if (!current || current.runId !== runId || !current.tableCopy) return false;
      const table = current.tableCopy;
      if (current.seatNumber === null) return false;
      let discard: CampaignStamp;
      try {
        const held = await deps.stored(runId);
        // The room moved on while the storage was read: the seat may be gone or the session over.
        if (session !== current || current.seatNumber === null) return false;
        // Only a stored copy is replaced; a run this device holds is never touched (the storage refuses it too).
        if (held.online?.role !== "copy" || held.stamp === null) return false;
        discard = expected ?? held.stamp;
      } catch {
        return false;
      }
      const stamp = stampOf({
        id: String(table.record.id),
        revision: table.record.revision ?? 0,
        writeId: table.record.writeId ?? "",
        ...(table.record.line ? { line: table.record.line } : {}),
        ...(table.record.online ? { online: table.record.online } : {}),
      });
      const mark: OnlineCopyMark = {
        role: "copy",
        stamp,
        runId,
        receivedAt: deps.now(),
        seatNumber: current.seatNumber,
      };
      if (table.hostName) mark.hostName = clipHostName(table.hostName);
      // Fenced like `sayOwnHave`: a seat given up while the replace was in flight sends no have afterwards.
      const epoch = current.haveEpoch;
      let outcome: ReplaceCopyResult;
      try {
        outcome = await deps.replaceCopy(runId, discard, table.record, mark);
      } catch {
        // A full or refusing storage: the transaction was not committed, the old copy is still there.
        if (session === current) setReport({ runId, stamp, outcome: "failed" });
        return false;
      }
      if (outcome.status !== "replaced") return false;
      // Committed. The device now holds the table's copy whatever became of the room meanwhile; only the report and the
      // have are for the live session.
      if (session === current) {
        setReport({ runId, stamp, outcome: "stored" });
        if (current.haveEpoch === epoch) pushHave(runId, stamp, hintOf(current));
      }
      return true;
    },
    roomVersion: () => version,
    onRoomVersion(listener) {
      versionListeners.add(listener);
      return () => void versionListeners.delete(listener);
    },
    async takeRoomVersion(runId, expected) {
      const current = session;
      const offer = version;
      if (!current || current.runId !== runId || !current.tableCopy || !offer || offer.runId !== runId) {
        return { ok: false, reason: "no-offer" };
      }
      // Forked lines are never swapped, whatever `expected` says.
      if (offer.kind === "diverged") return { ok: false, reason: "diverged" };
      const seatNumber = current.seatNumber;
      if (seatNumber === null) return { ok: false, reason: "no-seat" };
      const table = current.tableCopy;
      const discard = expected ?? offer.mine;
      try {
        const held = await deps.stored(runId);
        // The room moved on while the storage was read.
        if (session !== current || current.tableCopy !== table) return { ok: false, reason: "changed" };
        if (held.online?.role === "copy" || held.stamp === null || compareStamps(held.stamp, discard) !== "equal") {
          return { ok: false, reason: "changed" };
        }
      } catch {
        return { ok: false, reason: "failed" };
      }
      const stamp = tableStampOf(table.record);
      const mark: OnlineCopyMark = { role: "copy", stamp, runId, receivedAt: deps.now(), seatNumber };
      if (table.hostName) mark.hostName = clipHostName(table.hostName);
      let outcome: RunReplacement;
      try {
        outcome = await deps.replaceRun(runId, discard, table.record, mark);
      } catch {
        return { ok: false, reason: "failed" };
      }
      if (outcome.status === "refused") return { ok: false, reason: "refused" };
      if (outcome.status === "kept") {
        if (outcome.reason === "not-newer") return { ok: false, reason: "not-newer" };
        return { ok: false, reason: "changed" };
      }
      // Committed: the device holds the room's version whatever became of the room meanwhile.
      if (session === current) {
        setVersion(null);
        pushHave(runId, stamp, hintOf(current));
      }
      return { ok: true };
    },
    stop: end,
  };
  return wiring;
}
