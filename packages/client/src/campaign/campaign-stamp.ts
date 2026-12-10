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
  /**
   * Only on a mark written before the portable line existed: the device's local `revision` after the promotion write,
   * read when the row has no `line`. New promotions leave it out.
   */
  startLocal?: number;
  seatNumber?: number;
}

/** The optional `online` field on a `CampaignRecord`. A record without it is an ordinary run. */
export type OnlineMark = OnlineCopyMark | OnlineRunMark;

/**
 * The portable line counter (docs/online-campaigns.md 6.2): `rev` counts the writes on a run's line and `writeId` names
 * the write at that revision. Unlike `revision` / `writeId` it is not a local token: the storage's own write paths
 * advance it (`advancedWrite`), and a sync apply or an import carries it verbatim, so two devices holding the same
 * synced row read the same stamp whatever their local revisions are.
 */
export interface PortableLine {
  rev: number;
  writeId: string;
  /**
   * Set only by the legacy seed write (`legacyLineSeed`, docs/online-campaigns.md 6.2): the line was written to sit above
   * copies stamped on another device, and no real write has happened since. Any later write drops it, which is what
   * lets the host seed again upward while the line is still only a seed.
   */
  seeded?: true;
}

/** The part of a `CampaignRecord` the stamp reads. */
export interface StampSource {
  id: string;
  revision: number;
  writeId: string;
  line?: PortableLine;
  online?: OnlineMark;
}

/** The write id of a stamp for a run stored before write tokens existed (the Worker needs a non-empty one). */
export const LEGACY_WRITE_ID = "legacy";

/**
 * Whether a record is an online copy (`online.role === "copy"`, docs/online-campaigns.md 6.2). Read structurally, so a
 * row without the field (every offline run) is never one. The one definition: storage, sync and results share it.
 */
export const isOnlineCopy = (record: object | null | undefined): boolean =>
  (record as { readonly online?: { readonly role?: string } } | null | undefined)?.online?.role === "copy";

export type StampOrder = "equal" | "ahead" | "behind" | "diverged";

export function capAncestry(ancestry: readonly StampAncestor[]): StampAncestor[] {
  return ancestry.slice(0, MAX_STAMP_ANCESTRY).map((a) => ({ branch: a.branch, atRev: a.atRev }));
}

/**
 * The stamp of a record, from fields a sync carries verbatim (never the local `revision` / `writeId` token, which each
 * device re-stamps on every apply):
 *  - a copy: the stamp in its mark;
 *  - a run with no mark: its own line, `{ branch: id, rev: line.rev, writeId: line.writeId }`. A row with no `line` yet
 *    (written before it existed) falls back to the local token until its next write adds one, with a fixed
 *    `"legacy"` write id when it never had a token;
 *  - a promoted run: the promotion write sets `line` to the parent's `{ rev, writeId }` and each later write advances it,
 *    so `line` equal to the parent's means no write since (still the parent's stamp), and otherwise the stamp is
 *    `{ branch: mark.branch, rev: line.rev, writeId: line.writeId }` over the parent's ancestry.
 */
export function stampOf(record: StampSource): CampaignStamp {
  const mark = record.online;
  const line = record.line;
  if (!mark) {
    if (line) return { branch: record.id, rev: line.rev, writeId: line.writeId, ancestry: [] };
    return { branch: record.id, rev: record.revision, writeId: record.writeId || LEGACY_WRITE_ID, ancestry: [] };
  }
  if (mark.role === "copy") return { ...mark.stamp, ancestry: capAncestry(mark.stamp.ancestry) };
  const parent = { ...mark.parent, ancestry: capAncestry(mark.parent.ancestry) };
  let rev: number;
  let writeId: string;
  if (line) {
    ({ rev, writeId } = line);
  } else if (mark.startLocal !== undefined && record.revision > mark.startLocal) {
    // A mark from before the portable line: count local writes since the promotion.
    rev = mark.parent.rev + (record.revision - mark.startLocal);
    writeId = record.writeId;
  } else {
    return parent;
  }
  // No real write since the promotion: the run still sits on the parent's line, so a promotion that came to nothing
  // leaves no new line.
  if (rev === mark.parent.rev && writeId === mark.parent.writeId) return parent;
  return {
    branch: mark.branch,
    rev,
    writeId,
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

/**
 * The line a plain run with no `line` starts on when it is hosted (docs/online-campaigns.md 6.2, "a run with no line").
 * Its stamp is the device's local `revision`, which means nothing on another device: a run that moved between a player's
 * devices (by sync) can sit at revision 3 here while the room's copies were stamped at the other device's revision 50, so
 * they would read as newer than the table. When a known stamp on the run's own branch is ahead of the run's, or at its
 * revision with another write id, answers the highest such `rev`: the caller writes `line: { rev: seed, writeId }` so the
 * next write lands at `seed + 1`, above every copy the room knows. `null`: nothing to seed (it has a line or a mark, or no
 * known stamp disagrees). `copyRev` is the revision of the room's kept copy, when it has one for this run. A line that is
 * still only a seed (`line.seeded`: no real write since) is seeded again upward when a known stamp is ahead of it.
 */
export function legacyLineSeed(record: StampSource, known: readonly CampaignStamp[], copyRev?: number): number | null {
  if ((record.line && !record.line.seeded) || record.online) return null;
  const own = stampOf(record);
  let seed: number | null = null;
  const consider = (rev: number): void => {
    seed = Math.max(seed ?? 0, rev);
  };
  for (const stamp of known) {
    if (stamp.branch !== own.branch) continue;
    if (stamp.rev > own.rev || (stamp.rev === own.rev && stamp.writeId !== own.writeId)) consider(stamp.rev);
  }
  if (copyRev !== undefined && copyRev > own.rev) consider(copyRev);
  return seed;
}

function newBranchId(): string {
  return globalThis.crypto.randomUUID();
}

/**
 * The mark a copy takes when its device hosts a resume (called when the room is bound, not before). `branch` is
 * injectable for tests. The promotion write also sets the row's `line` to the parent's (`promotedRowOf`).
 */
export function promotionOf(copy: StampSource, branch: string = newBranchId()): OnlineRunMark {
  const mark: OnlineRunMark = { role: "run", branch, parent: stampOf(copy) };
  const seat = copy.online?.seatNumber;
  if (seat !== undefined) mark.seatNumber = seat;
  return mark;
}
