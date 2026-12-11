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
import { stampOfRecord } from "../engine/campaign-storage.js";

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
  readonly promote: (runId: string) => Promise<PromoteOutcome>;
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

/**
 * The run the successor hosts, promoted. Never writes before it has decided: a refusal leaves the storage as it was, except
 * that the room's copy may already have been stored as this device's copy (an ordinary seat holder's copy, harmless).
 */
export async function promoteSuccessorRun(deps: HandoverDeps, input: HandoverInput): Promise<HandoverRun> {
  const { runId } = input;
  const own = await deps.load(runId);
  const ownStamp = own ? stampOfRecord(own) : null;
  const roomRecord = input.roomCopy ? parseCopy(input.roomCopy, runId) : null;
  if (input.roomCopy && !roomRecord) {
    // A copy that does not read is no copy: the device's own can still host when it exists.
    if (!own) return { ok: false, reason: "unreadable" };
  }
  const roomStamp = roomRecord ? stampOfCopy(roomRecord) : null;
  const ranked = newestHolder([
    { id: "own", stamp: ownStamp },
    { id: "room", stamp: roomStamp },
  ]);
  if (ranked.newest === null) return { ok: false, reason: "no-run" };
  // A line that is neither the newest nor an ancestor of it: nothing silently wins. (Both present and unrelated.)
  if (ranked.diverged.length > 0) return { ok: false, reason: "diverged" };

  if (ranked.newestIds.includes("own") && own && ownStamp) {
    // The device's own line is the newest (equal to the room's, or ahead of a copy that lagged).
    if (own.online?.role !== "copy") {
      // A run this device already writes: hosted as it is, and the rev counter continues from its own line.
      return deps.hostable(own)
        ? { ok: true, record: own, source: "own", promoted: false, stamp: ownStamp }
        : { ok: false, reason: "mods" };
    }
    if (!deps.hostable(own)) return { ok: false, reason: "mods" };
    return promotedResult(deps, runId, "own");
  }

  // The room's copy is the newest. A run this device holds is never replaced by a copy.
  if (!roomRecord || !roomStamp) return { ok: false, reason: "no-run" };
  if (own && own.online?.role !== "copy") return { ok: false, reason: "own-run-behind" };
  if (!deps.hostable(deps.hydrate(roomRecord))) return { ok: false, reason: "mods" };
  const mark: OnlineCopyMark = {
    role: "copy",
    stamp: roomStamp,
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
  return promotedResult(deps, runId, "room");
}

async function promotedResult(deps: HandoverDeps, runId: string, source: "own" | "room"): Promise<HandoverRun> {
  const promoted = await deps.promote(runId);
  if (promoted.status === "cloud-run") return { ok: false, reason: "cloud-run" };
  if (promoted.status === "not-a-copy") {
    return { ok: false, reason: promoted.current && promoted.current.status !== "active" ? "not-active" : "changed" };
  }
  return { ok: true, record: promoted.record, source, promoted: true, stamp: stampOfRecord(promoted.record) };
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
