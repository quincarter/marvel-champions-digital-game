/**
 * A campaign room changes hands (docs/host-migration.md 2.14, piece P12): which run the successor hosts, and what the
 * room was doing when it did. Pure, with the storage injected, so it is tested with no room; `platform/campaign-room.ts`
 * supplies the real effects and calls it once the room's host token has arrived and this device is the host (the token
 * is never used before then, and a copy is promoted only once a room is bound, `docs/online-campaigns.md` 6.2).
 *
 * The successor's run is the newest of its own stored copy and the room's relayed copy (`newestHolder`, the shared "who
 * holds the newest log" check). A line the successor holds that is not on the room's line (diverged) is never
 * replaced or promoted here: the hand-over is refused and the Resume panel's conflict prompt owns it. A copy this build
 * cannot read (a pack missing or at another version) is refused as `mods`, the same road as the lobby's mods check.
 */
import type { CampaignBetweenStep } from "./campaign-between-types.js";
import { newestHolder, stampOf, type CampaignStamp, type OnlineCopyMark } from "../campaign/campaign-stamp.js";
import type { CampaignRecord, PromoteOutcome, StoreCopyOutcome } from "../engine/campaign-storage.js";
import { isCloudRunCopy, MAX_ONLINE_COPIES, stampOfRecord } from "../engine/campaign-storage.js";

/** The room's relayed copy (`RoomState.campaignCopy`): the record as JSON. */
export interface RoomCopy {
  readonly runId: string;
  readonly rev: number;
  readonly record: string;
}

/** The room's stored between-scenarios state, as far as a hand-over reads it (`RoomState.campaignBetween`). */
export interface RoomBetweenRow {
  readonly runId: string;
  readonly rev: number;
  readonly step: CampaignBetweenStep;
  readonly seq?: number;
}

/** What the room was doing when the host changed. */
export type HandoverPhase = "lobby" | "scenario" | "between";

/** Why a hand-over cannot take a run (the screen words each; none is a rules question). */
export type HandoverRefusal =
  /** Neither this device nor the room holds a copy of the run. */
  | "no-run"
  /** The best copy needs a pack this device lacks (or has at another version): the `mods-mismatch` road. */
  | "mods"
  /** The device's own stored line is not on the room's line: the conflict prompt decides, nothing is replaced. */
  | "diverged"
  /** The device holds the run itself and the room's line is newer: it is offered "Take the room's version", never swapped silently. */
  | "own-run-behind"
  /** The copy is of a run that is not active (won or lost), so it is not promoted. */
  | "not-active"
  /** Sync kept the copy against the player's own run in the cloud: it is not promoted from here. */
  | "cloud-run"
  /** The device already keeps 20 copies. */
  | "cap"
  /** The storage said the row moved on meanwhile (a write or a newer copy): try again. */
  | "changed"
  /** The room's copy could not be read. */
  | "unreadable";

export interface HandoverDeps {
  /** The run as this device stores it now (copy or run), or null. */
  readonly load: (runId: string) => Promise<CampaignRecord | null>;
  /** `CampaignService.storeCopy`: hydrates and stores the room's copy over an equal or older stored copy. */
  readonly store: (record: CampaignRecord, mark: OnlineCopyMark) => Promise<StoreCopyOutcome>;
  /** `CampaignService.promoteCopy`. */
  readonly promote: (runId: string, expected: CampaignStamp) => Promise<PromoteOutcome>;
  /** The record with this device's installed packs swapped in (`hydrateCampaignRecord`). */
  readonly hydrate: (record: CampaignRecord) => CampaignRecord;
  /** Whether this build can host the (hydrated) run now: active and readable (`campaignRecordCanHost`). */
  readonly hostable: (record: CampaignRecord) => boolean;
  readonly now: () => number;
}

export interface HandoverInput {
  readonly runId: string;
  /** The room's relayed copy, if one is known (the newest this device saw before the swap, or after it). */
  readonly roomCopy: RoomCopy | null;
  /** The room's display name for the host, kept on a copy stored from the room. */
  readonly hostName?: string;
  /** The seat this device held as a guest, remembered on the copy. */
  readonly seatNumber?: number;
}

export type HandoverRun =
  | {
      readonly ok: true;
      /** The run this device hosts from now, as stored. */
      readonly record: CampaignRecord;
      /** `own`: this device's copy was the newest; `room`: the room's copy was. */
      readonly source: "own" | "room";
      /** The copy was promoted (a run this device already held is hosted as it is). */
      readonly promoted: boolean;
      readonly stamp: CampaignStamp;
    }
  | { readonly ok: false; readonly reason: HandoverRefusal };

/** The stamp the record carries (the room's copy is a projection, so it is read through the same derivation as a stored one). */
function stampOfCopy(record: CampaignRecord): CampaignStamp {
  return stampOf({
    id: String(record.id),
    revision: record.revision ?? 0,
    writeId: record.writeId ?? "",
    ...(record.line ? { line: record.line } : {}),
    ...(record.online ? { online: record.online } : {}),
  });
}

function parseCopy(copy: RoomCopy, runId: string): CampaignRecord | null {
  if (copy.runId !== runId) return null;
  try {
    const record = JSON.parse(copy.record) as CampaignRecord;
    return String(record.id) === runId ? record : null;
  } catch {
    return null;
  }
}

type Plan =
  | {
      readonly ok: true;
      readonly kind: "own-run" | "own-copy" | "room";
      readonly own: CampaignRecord | null;
      readonly roomRecord: CampaignRecord | null;
      readonly stamp: CampaignStamp;
    }
  | { readonly ok: false; readonly reason: HandoverRefusal };

/** Read-only: which run would be hosted and from where, judging a run the device already owns by the same lineage rules as a copy. */
async function planSuccessorRun(
  deps: Pick<HandoverDeps, "load" | "hydrate" | "hostable">,
  input: HandoverInput,
): Promise<Plan> {
  const { runId } = input;
  const own = await deps.load(runId);
  const ownStamp = own ? stampOfRecord(own) : null;
  const roomRecord = input.roomCopy ? parseCopy(input.roomCopy, runId) : null;
  // A copy the room supplied that does not read (or is of another run) is never ignored: the lineage cannot be judged without
  // it, so nothing is hosted until a valid one arrives (the trigger asks again when the copy's key changes).
  if (input.roomCopy && !roomRecord) return { ok: false, reason: "unreadable" };
  const roomStamp = roomRecord ? stampOfCopy(roomRecord) : null;
  const ranked = newestHolder([
    { id: "own", stamp: ownStamp },
    { id: "room", stamp: roomStamp },
  ]);
  if (ranked.newest === null) return { ok: false, reason: "no-run" };
  // A line that is neither the newest nor an ancestor of it: nothing silently wins. (Both present and unrelated.)
  // This holds for a run the device owns as much as for a copy (docs/host-migration.md 2.14).
  if (ranked.diverged.length > 0) return { ok: false, reason: "diverged" };

  if (ranked.newestIds.includes("own") && own && ownStamp) {
    // The device's own line is the newest (equal to the room's, or ahead of a copy that lagged).
    if (!deps.hostable(own)) return { ok: false, reason: "mods" };
    return { ok: true, kind: own.online?.role === "copy" ? "own-copy" : "own-run", own, roomRecord, stamp: ownStamp };
  }

  // The room's copy is the newest. A run this device holds is never replaced by a copy.
  if (!roomRecord || !roomStamp) return { ok: false, reason: "no-run" };
  if (own && own.online?.role !== "copy") return { ok: false, reason: "own-run-behind" };
  if (!deps.hostable(deps.hydrate(roomRecord))) return { ok: false, reason: "mods" };
  return { ok: true, kind: "room", own, roomRecord, stamp: roomStamp };
}

/** What `checkSuccessorRun` found: hostable (with the stamp it judged) or the refusal. */
export type HandoverCheck =
  | { readonly ok: true; readonly source: "own" | "room"; readonly stamp: CampaignStamp }
  /**
   * `no-copy`: the room's copy is not known yet, so the device's own run cannot be judged against it. Not a refusal to show: the
   * claim waits for the copy and asks again.
   */
  | { readonly ok: false; readonly reason: HandoverRefusal | "no-copy" };

/**
 * Read-only preflight, safe to call BEFORE the room's old host is revoked (docs/host-migration.md 2.14): whether this device can
 * host the run against the room's relayed copy. Writes nothing. It covers a run the device already owns: one behind the room
 * (`own-run-behind`) or on another line (`diverged`) is refused. A run that is equal to or ahead of the room's is fine, which is
 * also what an ordinary host reloading sees.
 */
export async function checkSuccessorRun(
  deps: Pick<HandoverDeps, "load" | "hydrate" | "hostable"> & {
    /** How many online copies this device keeps now (the cap applies to a room copy that would be a new row). */
    readonly copyCount?: () => Promise<number>;
  },
  input: HandoverInput,
): Promise<HandoverCheck> {
  // The preflight is only asked for a room bound to a campaign run, where the room's line is what a successor is judged against:
  // with no copy known, a stale or diverged own run would pass on its own. (The post-claim promotion keeps judging an ordinary
  // host or reload by its own run.)
  if (!input.roomCopy) return { ok: false, reason: "no-copy" };
  const plan = await planSuccessorRun(deps, input);
  if (!plan.ok) return plan;
  // The promotion's own prerequisites, so the claim is not made for a run that then cannot be promoted. They are checked again
  // at the commit (`promoteSuccessorRun`), where the storage has the last word.
  if (plan.kind !== "own-run") {
    const target = plan.kind === "own-copy" ? plan.own : (plan.own ?? plan.roomRecord);
    if (target && target.status !== "active") return { ok: false, reason: "not-active" };
    if (plan.own && isCloudRunCopy(plan.own)) return { ok: false, reason: "cloud-run" };
    if (plan.kind === "room" && !plan.own && deps.copyCount && (await deps.copyCount()) >= MAX_ONLINE_COPIES) {
      return { ok: false, reason: "cap" };
    }
  }
  return { ok: true, source: plan.kind === "room" ? "room" : "own", stamp: plan.stamp };
}

const sameStamp = (a: CampaignStamp, b: CampaignStamp): boolean =>
  a.branch === b.branch && a.rev === b.rev && a.writeId === b.writeId;

/**
 * The run the successor hosts, promoted. Never writes before it has decided: a refusal leaves the storage as it was, except
 * that the room's copy may already have been stored as this device's copy (an ordinary seat holder's copy, harmless). The
 * chosen stamp is checked again when the promotion or the binding commits; a row that moved on meanwhile is `changed`.
 */
export async function promoteSuccessorRun(deps: HandoverDeps, input: HandoverInput): Promise<HandoverRun> {
  const { runId } = input;
  const plan = await planSuccessorRun(deps, input);
  if (!plan.ok) return plan;

  if (plan.kind === "own-run" && plan.own) {
    // A run this device already writes (and passed the lineage check): hosted as it is, rev counter continues from its own line.
    const again = await deps.load(runId);
    if (!again || !sameStamp(stampOfRecord(again), plan.stamp)) return { ok: false, reason: "changed" };
    return { ok: true, record: again, source: "own", promoted: false, stamp: plan.stamp };
  }
  if (plan.kind === "own-copy") return promotedResult(deps, runId, "own", plan.stamp);

  const { roomRecord } = plan;
  if (!roomRecord) return { ok: false, reason: "no-run" };
  const mark: OnlineCopyMark = {
    role: "copy",
    stamp: plan.stamp,
    runId,
    receivedAt: deps.now(),
    ...(input.seatNumber === undefined ? {} : { seatNumber: input.seatNumber }),
    ...(input.hostName ? { hostName: input.hostName } : {}),
  };
  const stored = await deps.store(roomRecord, mark);
  if (stored.status === "cap") return { ok: false, reason: "cap" };
  // `equal`: this very copy is stored already. Anything else kept the stored row (a newer or diverged copy arrived meanwhile).
  if (stored.status === "kept" && stored.reason !== "equal") {
    return { ok: false, reason: stored.reason === "diverged" ? "diverged" : "changed" };
  }
  return promotedResult(deps, runId, "room", plan.stamp);
}

async function promotedResult(
  deps: HandoverDeps,
  runId: string,
  source: "own" | "room",
  chosen: CampaignStamp,
): Promise<HandoverRun> {
  const promoted = await deps.promote(runId, chosen);
  if (promoted.status === "cloud-run") return { ok: false, reason: "cloud-run" };
  // The copy moved off the judged stamp between the decision and the commit: nothing was written, so it is not hosted.
  if (promoted.status === "changed") return { ok: false, reason: "changed" };
  if (promoted.status === "not-a-copy") {
    return { ok: false, reason: promoted.current && promoted.current.status !== "active" ? "not-active" : "changed" };
  }
  // The stamp judged is the stamp bound: a row that moved on between the decision and the commit is not hosted silently.
  const stamp = stampOfRecord(promoted.record);
  if (!sameStamp(stamp, chosen)) return { ok: false, reason: "changed" };
  return { ok: true, record: promoted.record, source, promoted: true, stamp };
}

/** Where the between-scenarios steps stand for a hand-over: the room's stored row against the run the successor holds. */
export interface BetweenResume {
  readonly step: CampaignBetweenStep;
  readonly rev: number;
  /** The row's publish number: the successor's driver numbers its publishes above it (`BetweenHostDeps.kept`). */
  readonly seq: number | null;
  /** The successor's run is at the row's `rev` (what the guests were shown); false means the row is newer than the run, and the screen waits for the guests' next state. */
  readonly matches: boolean;
}

/** The room's `campaign-between` row for `runId` as a hand-over resumes from it, or null (no row, another run, or the steps are over). */
export function betweenResumeOf(row: RoomBetweenRow | null, runId: string, runRev: number): BetweenResume | null {
  if (!row || row.runId !== runId || row.step === "done") return null;
  return { step: row.step, rev: row.rev, seq: row.seq ?? null, matches: row.rev === runRev };
}

/** What the room was doing: a game on the table, the between steps, or neither. */
export function handoverPhaseOf(
  room: { readonly started: boolean; readonly gameOver: boolean },
  between: BetweenResume | null,
): HandoverPhase {
  if (room.started && !room.gameOver) return "scenario";
  return between ? "between" : "lobby";
}

/** The handover as the screens read it. */
export type CampaignHandover =
  | { readonly status: "idle" }
  | { readonly status: "promoting"; readonly runId: string }
  | {
      readonly status: "ready";
      readonly runId: string;
      readonly phase: HandoverPhase;
      readonly source: "own" | "room";
      readonly promoted: boolean;
      readonly stamp: CampaignStamp;
      /** Set in the `between` phase: where the room's stored row stands. */
      readonly between: BetweenResume | null;
    }
  | { readonly status: "refused"; readonly runId: string; readonly reason: HandoverRefusal };

// ---- When the promotion runs (state-based, not event-based) -----------------------------------------------------------

/** What the trigger reads of the room: whether this session is the connected host of a room bound to a run, and which room. */
export interface HandoverRoomView {
  readonly role: string;
  readonly connection: string;
  readonly roomId: string | null;
  /** The run the room's settings bind, or null. */
  readonly runId: string | null;
  /** The generation of the table slot this device hosts (null when it does not): a change starts the promotion afresh. */
  readonly hostGen?: number | null;
}

export interface HandoverTriggerDeps<S extends HandoverRoomView> {
  /** The stored row for the run: a copy, a run this device writes, or none. */
  readonly stored: (runId: string) => Promise<"copy" | "run" | "missing">;
  /**
   * Runs the promotion. `last` is false on a first try that may be repeated (a refusal `changed` is not shown then). Returns
   * the refusal, or null when the run is promoted.
   */
  readonly handOver: (state: S, last: boolean) => Promise<HandoverRefusal | null>;
  /**
   * Judges a run this device already owns (stored row `run`) against the room's copy, read-only. A refusal only sets the hand-over
   * status shown on the screens (the trigger does not stop hosting); null leaves it as it is (an ordinary host, a reload, or a successor whose own run is the newest).
   */
  readonly checkOwnRun?: (state: S) => Promise<HandoverRefusal | null>;
  /**
   * Which room copy `checkOwnRun` would judge against now (for example `runId@rev`), or null when none is known yet. A check made
   * with no copy is not final: it runs again when a copy arrives or moves on.
   */
  readonly roomCopyKey?: (state: S) => string | null;
  /**
   * The promotion ended in a refusal that waiting will not cure (the run's line, its state or a missing pack, or a `changed`
   * / `cap` that used its tries). The caller hands the table to another seat, since a host that cannot promote its run leaves
   * a campaign room stranded, and keeps its own once-per-generation latch (this may be called again for the same refusal on a
   * newer room copy). Not called for `unreadable` or `no-run`: the room's copy may still arrive.
   */
  readonly onFinalRefusal?: (state: S, reason: HandoverRefusal) => void;
  /** True while this device is itself binding a run to the room (`hostCampaignRun`), which promotes its own copy. */
  readonly hosting: () => boolean;
  readonly now: () => number;
  /** How long a room's token stays armed (the swap that follows it is quick). Default 30 s. */
  readonly armMs?: number;
}

export interface HandoverTrigger<S extends HandoverRoomView> {
  /** The room's host token arrived for this device (`roomId` is the room it names, null when unknown). Only a hint; the state decides. */
  arm(roomId: string | null): void;
  /** Call with every room state. Starts at most one promotion at a time. */
  observe(state: S): void;
  /** Resolves when no promotion is running (for tests). */
  idle(): Promise<void>;
}

/**
 * Runs the successor's promotion from the room's STATE: this session is the connected host, the room is bound to a run, and the
 * stored row is a copy or missing. A reload between the token and the promotion, a `changed` answer or a module that loaded
 * after the event all leave that state standing, so the promotion still happens. One runs at a time, `changed` is tried once
 * more, and the answer for a (room, run) is not asked for again. The token is only a hint, tied to its room and dropped on the
 * room ending or changing, so it never carries over to another room this device then hosts; a device binding a run itself
 * (`hosting`) promotes its own copy and is left alone.
 */
export function createHandoverTrigger<S extends HandoverRoomView>(deps: HandoverTriggerDeps<S>): HandoverTrigger<S> {
  const armMs = deps.armMs ?? 30_000;
  let arm: { at: number; roomId: string | null } | null = null;
  let room: string | null = null;
  let running: Promise<void> | null = null;
  let done: string | null = null;
  /** The host generation the last state carried: a new one (handed the table again, or demoted) starts the promotion afresh. */
  let hostGen: number | null | undefined;
  /** An own run's check, tied to the room copy it judged against (never set when no copy was known). */
  let ownDone: string | null = null;
  /** The last refusal of a promotion, tied to the room copy it was made against; retried when that changes, and a bounded number of times when it does not. */
  let refused: { key: string; tries: number; final: boolean } | null = null;
  const keyOf = (state: S): string => `${state.roomId}|${state.runId}|${deps.roomCopyKey?.(state) ?? ""}`;

  async function run(state: S, runId: string): Promise<void> {
    try {
      if (deps.hosting()) return;
      const row = await deps.stored(runId);
      if (row === "run") {
        if (!deps.checkOwnRun) {
          done = `${state.roomId}|${runId}`;
          return;
        }
        const key = deps.roomCopyKey?.(state) ?? null;
        await deps.checkOwnRun(state);
        if (key !== null || !deps.roomCopyKey) ownDone = `${state.roomId}|${runId}|${key ?? ""}`;
        return;
      }
      if (deps.hosting()) return;
      const key = keyOf(state);
      let refusal = await deps.handOver(state, false);
      if (refusal === "changed") refusal = await deps.handOver(state, true);
      // Only a promotion that happened is remembered for the room. A refusal waits for a different room copy (or, for a storage
      // race or a full store that may have cleared, a few more tries on the same one) rather than blocking the session.
      if (refusal === null) {
        done = `${state.roomId}|${runId}`;
        refused = null;
      } else {
        refused = {
          key,
          tries: refused?.key === key ? refused.tries + 1 : 1,
          final: refusal !== "cap" && refusal !== "changed",
        };
        const spent = refused.final || refused.tries >= 3;
        if (spent && refusal !== "unreadable" && refusal !== "no-run") deps.onFinalRefusal?.(state, refusal);
      }
    } catch {
      // A storage error is retried on the next state.
    }
  }

  return {
    arm(roomId) {
      arm = { at: deps.now(), roomId };
    },
    observe(state) {
      const ended = state.role === "none" || state.connection === "ended";
      if (ended || state.roomId !== room) {
        arm = null;
        done = null;
        ownDone = null;
        refused = null;
        hostGen = undefined;
        room = ended ? null : state.roomId;
      }
      // A device handed the table again at a new generation tries its own run again: what was decided at the last one is void.
      if (state.hostGen !== undefined && state.hostGen !== hostGen) {
        if (hostGen !== undefined) {
          done = null;
          ownDone = null;
          refused = null;
        }
        hostGen = state.hostGen;
      }
      if (arm && (deps.now() - arm.at > armMs || (arm.roomId !== null && arm.roomId !== state.roomId))) arm = null;
      if (ended || state.role !== "host" || state.connection !== "connected" || !state.runId) return;
      if (running || done === `${state.roomId}|${state.runId}`) return;
      if (refused && refused.key === keyOf(state) && (refused.final || refused.tries >= 3)) return;
      if (ownDone !== null && ownDone === `${state.roomId}|${state.runId}|${deps.roomCopyKey?.(state) ?? ""}`) return;
      const runId = state.runId;
      const current = run(state, runId).finally(() => {
        if (running === current) running = null;
      });
      running = current;
    },
    idle: async () => {
      while (running) await running;
    },
  };
}

/**
 * The ready hand-over corrected by the room's latest `campaign-between` row: a row that arrives after the promotion (or moves
 * on) changes `between`, `phase` and `matches`. Returns the same object when nothing changed.
 */
export function refreshedHandover(
  current: CampaignHandover,
  room: { readonly started: boolean; readonly gameOver: boolean; readonly campaignBetween: RoomBetweenRow | null },
  runRev: number,
): CampaignHandover {
  if (current.status !== "ready") return current;
  const between = betweenResumeOf(room.campaignBetween, current.runId, runRev);
  const phase = handoverPhaseOf(room, between);
  const same =
    phase === current.phase &&
    (between === null
      ? current.between === null
      : current.between !== null &&
        between.step === current.between.step &&
        between.rev === current.between.rev &&
        between.seq === current.between.seq &&
        between.matches === current.between.matches);
  return same ? current : { ...current, phase, between };
}
