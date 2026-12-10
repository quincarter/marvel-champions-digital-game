/**
 * The portable "which copy of a campaign run is newest" (docs/online-campaigns.md 6.2).
 *
 * `revision` and `writeId` on a record are a device-local write token, so comparing two devices' copies needs an
 * identity that survives a change of host: a stamp. Pure logic with no imports (types only, none needed), so the
 * storage, the copy keeper, the lobby and host migration (#884) all reuse it as it is.
 */

/** Most ancestry entries a stamp carries; older ones are dropped (a cut line compares as diverged). */
export const MAX_STAMP_ANCESTRY = 32;

/** A line of writes the stamp grew out of: `branch`, as it stood at `atRev`. */
export interface StampAncestor {
  branch: string;
  atRev: number;
}

/** A line of writes by one host: `rev` counts on that line, `writeId` names the write at that revision. */
export interface CampaignStamp {
  branch: string;
  rev: number;
  writeId: string;
  /** Newest first, at most {@link MAX_STAMP_ANCESTRY}. */
  ancestry: StampAncestor[];
}

/** A read-only copy of a run, stored on a seat holder's device. */
export interface OnlineCopyMark {
  role: "copy";
  stamp: CampaignStamp;
  /** The run's id (= the record id). */
  runId: string;
  hostName?: string;
  seatNumber?: number;
  receivedAt: number;
}

/** A run that was promoted from a copy and is now written by this device. */
export interface OnlineRunMark {
  role: "run";
  /** The new line this device writes. */
  branch: string;
  /** The copy's stamp at promotion. */
  parent: CampaignStamp;
  /** The device's local `revision` right after the promotion write. */
  startLocal: number;
  seatNumber?: number;
}

/** The optional `online` field on a `CampaignRecord`. A record without it is an ordinary run. */
export type OnlineMark = OnlineCopyMark | OnlineRunMark;

/** The part of a `CampaignRecord` the stamp reads. */
export interface StampSource {
  id: string;
  revision: number;
  writeId: string;
  online?: OnlineMark;
}

export type StampOrder = "equal" | "ahead" | "behind" | "diverged";

export function capAncestry(ancestry: readonly StampAncestor[]): StampAncestor[] {
  return ancestry.slice(0, MAX_STAMP_ANCESTRY).map((a) => ({ branch: a.branch, atRev: a.atRev }));
}

/** The stamp of a record: derived from the local token and the mark, so no write path changes. */
export function stampOf(record: StampSource): CampaignStamp {
  const mark = record.online;
  if (!mark) return { branch: record.id, rev: record.revision, writeId: record.writeId, ancestry: [] };
  if (mark.role === "copy") return { ...mark.stamp, ancestry: capAncestry(mark.stamp.ancestry) };
  const writes = record.revision - mark.startLocal;
  // No real write since the promotion: the run still sits on the parent's line, so a promotion that came to nothing
  // leaves no new line.
  if (writes <= 0) return { ...mark.parent, ancestry: capAncestry(mark.parent.ancestry) };
  return {
    branch: mark.branch,
    rev: mark.parent.rev + writes,
    writeId: record.writeId,
    ancestry: capAncestry([{ branch: mark.parent.branch, atRev: mark.parent.rev }, ...mark.parent.ancestry]),
  };
}

/** Whether `a` lies on a line that grew out of `b` at or after `b`'s revision. */
function descendsFrom(a: CampaignStamp, b: CampaignStamp): boolean {
  return a.ancestry.some((x) => x.branch === b.branch && x.atRev >= b.rev);
}

/**
 * How `a` stands against `b`. Same branch: by `rev`, and the same `rev` with another `writeId` is diverged. Another
 * branch: ahead when `b` is in `a`'s ancestry, behind the other way, else diverged (which includes a line whose
 * ancestry was cut before it reached the other).
 */
export function compareStamps(a: CampaignStamp, b: CampaignStamp): StampOrder {
  if (a.branch === b.branch) {
    if (a.rev === b.rev) return a.writeId === b.writeId ? "equal" : "diverged";
    return a.rev > b.rev ? "ahead" : "behind";
  }
  const aOverB = descendsFrom(a, b);
  const bOverA = descendsFrom(b, a);
  if (aOverB && !bOverA) return "ahead";
  if (bOverA && !aOverB) return "behind";
  return "diverged";
}

export interface StampHolder {
  id: string;
  /** `null`: this holder has no copy of the run. */
  stamp: CampaignStamp | null;
}

export interface NewestHolders {
  /** The newest line's stamp, or `null` when nobody holds a copy. */
  newest: CampaignStamp | null;
  /** Holders of exactly the newest line, in input order. */
  newestIds: string[];
  /** Holders whose copy is an ancestor of the newest line. */
  behind: string[];
  /** Holders on a line that neither contains nor descends from the newest line. */
  diverged: string[];
  /** Holders with no copy. */
  none: string[];
}

/**
 * Who holds the newest line. The newest is a line no other holder is ahead of; with several such lines (a fork) the
 * highest `rev` wins, then input order, and the others are reported as `diverged`.
 */
export function newestHolder(holders: readonly StampHolder[]): NewestHolders {
  const withStamp = holders.filter((h): h is { id: string; stamp: CampaignStamp } => h.stamp !== null);
  const none = holders.filter((h) => h.stamp === null).map((h) => h.id);
  let newest: CampaignStamp | null = null;
  for (const h of withStamp) {
    const beaten = withStamp.some((o) => compareStamps(o.stamp, h.stamp) === "ahead");
    if (beaten) continue;
    if (!newest || h.stamp.rev > newest.rev) newest = h.stamp;
  }
  const out: NewestHolders = { newest, newestIds: [], behind: [], diverged: [], none };
  if (!newest) return out;
  for (const h of withStamp) {
    const order = compareStamps(h.stamp, newest);
    if (order === "equal") out.newestIds.push(h.id);
    else if (order === "behind") out.behind.push(h.id);
    else out.diverged.push(h.id);
  }
  return out;
}

function newBranchId(): string {
  return globalThis.crypto.randomUUID();
}

/**
 * The mark a copy takes when its device hosts a resume (called when the room is bound, not before). `localRevision` is
 * the record's local revision after the promotion write. `branch` is injectable for tests.
 */
export function promotionOf(copy: StampSource, localRevision: number, branch: string = newBranchId()): OnlineRunMark {
  const mark: OnlineRunMark = { role: "run", branch, parent: stampOf(copy), startLocal: localRevision };
  const seat = copy.online?.seatNumber;
  if (seat !== undefined) mark.seatNumber = seat;
  return mark;
}
