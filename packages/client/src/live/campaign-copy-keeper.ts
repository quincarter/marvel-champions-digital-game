/**
 * Decides when a seat holder stores the room's copy of the run on their own device (docs/online-campaigns.md 6.2, 6.5).
 *
 * The room publishes a copy after every host write, and a fold plus the steps after it publish many revisions in a row,
 * so an offered copy waits `QUIET_MS` for the next one and is stored once. It is also stored when the guest leaves or the
 * room closes (`leave`), if one is waiting. Only a seat holder keeps one (`setSeat`): a watcher or an empty seat stores
 * nothing, and offers made without a seat are dropped.
 *
 * The keeper never decides what replaces what on disk: `store` is `CampaignService.storeCopy`, which replaces only an
 * equal or descendant copy. The keeper reports what came of each store (`onReport`), so the platform layer can send
 * `campaign-have` after a store and the lobby can say why no copy is kept (cap, diverged, newer, own run, too big).
 * Pure: the clock, the timers and the storage are injected, with no platform imports.
 */
import { MAX_LOG_BYTES } from "@mc/sync-worker/room-protocol";
import { compareStamps, stampOf, type CampaignStamp, type OnlineCopyMark } from "../campaign/campaign-stamp.js";
import type { CampaignRecord, StoreCopyOutcome } from "../engine/campaign-storage.js";

/** The room is quiet this long before the offered copy is stored (the sender publishes in bursts). */
export const KEEPER_QUIET_MS = 3000;
/** `online.hostName` is the room's display name, at most this many characters. */
export const MAX_HOST_NAME = 80;

/** What came of one store: the storage's verdicts, plus the two refusals made before the storage is asked. */
export type KeepOutcome =
  | "stored"
  /** The device holds the run as its own record: it only compares. */
  | "own-run"
  /** The stored copy already is the offered one (same stamp, same labels): nothing was written. */
  | "equal"
  /** The stored copy is ahead of the offered one. */
  | "newer"
  /** The stored copy is on another line; never replaced on its own. */
  | "diverged"
  /** The device holds 20 online copies already. */
  | "cap"
  /** The record is over `MAX_LOG_BYTES`; never stored. */
  | "too-big"
  /** The offered record has no run id. */
  | "invalid"
  /** The storage threw (full, refused). */
  | "failed";

export interface KeepReport {
  readonly runId: string;
  /** The stamp of the copy that was offered (and, when `stored`, the one now on the device). */
  readonly stamp: CampaignStamp;
  readonly outcome: KeepOutcome;
  /** What `CopyKeeperDeps.queueTag` answered when the store was queued (absent without it). */
  readonly tag?: number;
}

export interface CopyKeeperDeps {
  /** `CampaignService.storeCopy`. */
  readonly store: (record: CampaignRecord, mark: OnlineCopyMark) => Promise<StoreCopyOutcome>;
  readonly now: () => number;
  /** Runs `run` after `ms`; returns the cancel. */
  readonly after: (ms: number, run: () => void) => () => void;
  readonly onReport: (report: KeepReport) => void;
  /** Read when a store is queued (not when it starts) and handed back in its report, so the caller can tell what had changed since. */
  readonly queueTag?: () => number;
  /** Overrides {@link KEEPER_QUIET_MS} (tests). */
  readonly quietMs?: number;
  /** Overrides `MAX_LOG_BYTES` (tests). */
  readonly maxBytes?: number;
}

export interface CopyOffer {
  /** The room's copy, parsed (`campaign-copy`'s `record`). */
  readonly record: CampaignRecord;
  /** The room's display name (clipped to {@link MAX_HOST_NAME}). */
  readonly hostName?: string;
}

export interface CopyKeeper {
  /** This device's seat in the bound room: a number while it holds one, `null` for a watcher or no seat. */
  setSeat(seatNumber: number | null): void;
  /** The room's newest copy arrived. Kept until the room is quiet, then stored. Ignored without a seat. */
  offer(offer: CopyOffer): void;
  /** The guest leaves or the room closes: stores the waiting copy now and resolves once the storage answered. */
  leave(): Promise<void>;
  /** Stores the waiting copy now (without leaving). */
  flush(): Promise<void>;
  /** Drops what is waiting and stops the timer (the room is gone and nothing should be stored). */
  cancel(): void;
  /** Whether a copy is waiting for the quiet time. */
  readonly pending: boolean;
}

/** `text` cut to `max` characters without splitting a surrogate pair. */
export function clipHostName(text: string, max: number = MAX_HOST_NAME): string {
  const chars = Array.from(text);
  return chars.length <= max ? text : chars.slice(0, max).join("");
}

function recordBytes(record: CampaignRecord): number {
  return new TextEncoder().encode(JSON.stringify(record)).length;
}

export function createCopyKeeper(deps: CopyKeeperDeps): CopyKeeper {
  const quietMs = deps.quietMs ?? KEEPER_QUIET_MS;
  const maxBytes = deps.maxBytes ?? MAX_LOG_BYTES;
  let seat: number | null = null;
  let waiting: { offer: CopyOffer; stamp: CampaignStamp } | null = null;
  /** The newest stamp already tried per run, so the same copy is not written twice and a refusal is not retried. */
  const tried = new Map<string, CampaignStamp>();
  let cancelTimer: (() => void) | null = null;
  let running: Promise<void> = Promise.resolve();
  /** Bumped when the seat is given up: a store begun under an earlier seat must not record what it tried afterwards. */
  let generation = 0;

  const stopTimer = (): void => {
    cancelTimer?.();
    cancelTimer = null;
  };

  const report = (runId: string, stamp: CampaignStamp, outcome: KeepOutcome, tag: number | undefined): void =>
    deps.onReport({ runId, stamp, outcome, ...(tag === undefined ? {} : { tag }) });

  async function storeOne(
    offer: CopyOffer,
    stamp: CampaignStamp,
    seatNumber: number | null,
    seatGeneration: number,
    tag: number | undefined,
  ): Promise<void> {
    const runId = offer.record.id === undefined ? "" : String(offer.record.id);
    if (!runId) return report("", stamp, "invalid", tag);
    if (recordBytes(offer.record) > maxBytes) return report(runId, stamp, "too-big", tag);
    const mark: OnlineCopyMark = { role: "copy", stamp, runId, receivedAt: deps.now() };
    if (offer.hostName) mark.hostName = clipHostName(offer.hostName);
    if (seatNumber !== null) mark.seatNumber = seatNumber;
    try {
      const result = await deps.store(offer.record, mark);
      if (seatGeneration === generation) tried.set(runId, stamp);
      report(
        runId,
        stamp,
        result.status === "stored" ? "stored" : result.status === "cap" ? "cap" : result.reason,
        tag,
      );
    } catch {
      report(runId, stamp, "failed", tag);
    }
  }

  function takeWaiting(): Promise<void> {
    stopTimer();
    const job = waiting;
    waiting = null;
    // Stores run one after another, so a late write never lands before an earlier one.
    if (job) {
      const seatNow = seat;
      const seatGeneration = generation;
      const tag = deps.queueTag?.();
      running = running.then(() => storeOne(job.offer, job.stamp, seatNow, seatGeneration, tag));
    }
    return running;
  }

  return {
    get pending() {
      return waiting !== null;
    },
    setSeat(seatNumber) {
      seat = seatNumber;
      if (seatNumber === null) {
        waiting = null;
        stopTimer();
        // Retaking a seat tries the table's copy afresh: what was stored or refused under the old seat may be gone from the
        // disk by then (the storage still writes nothing for an equal copy).
        tried.clear();
        generation += 1;
      }
    },
    offer(offer) {
      if (seat === null || offer.record.id === undefined) return;
      const stamp = stampOf({
        id: String(offer.record.id),
        revision: offer.record.revision ?? 0,
        writeId: offer.record.writeId ?? "",
        // The same derivation as the storage's `stampOfRecord`: without the portable `line` a guest's stamp would
        // disagree with the host's (a local-revision stamp for a plain run, the parent's for a promoted one).
        ...(offer.record.line ? { line: offer.record.line } : {}),
        ...(offer.record.online ? { online: offer.record.online } : {}),
      });
      const last = tried.get(String(offer.record.id));
      if (last && compareStamps(stamp, last) === "equal") return;
      // An older copy arriving after a newer one (a relayed echo out of order) must not displace it.
      if (waiting && compareStamps(stamp, waiting.stamp) === "behind") return;
      waiting = { offer, stamp };
      stopTimer();
      cancelTimer = deps.after(quietMs, () => {
        cancelTimer = null;
        void takeWaiting();
      });
    },
    leave: takeWaiting,
    flush: takeWaiting,
    cancel() {
      waiting = null;
      stopTimer();
    },
  };
}
