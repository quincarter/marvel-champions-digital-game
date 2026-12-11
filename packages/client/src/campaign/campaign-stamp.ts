/**
 * The portable "which copy of a campaign run is newest" (docs/online-campaigns.md 6.2).
 *
 * `revision` and `writeId` on a record are a device-local write token, so comparing two devices' copies needs an
 * identity that survives a change of host: a stamp. Pure logic with no imports (types only, none needed), so the
 * storage, the copy keeper, the lobby and host migration (#884) all reuse it as it is.
 */

/** Most ancestry entries a stamp carries; older ones are dropped (a cut line compares as diverged). */
export const MAX_STAMP_ANCESTRY = 32;
/**
 * Most recent writes a line keeps (and a stamp carries). A stamp is sent in `campaign-have` and kept in a socket
 * attachment with a 1,536-byte budget: 24 entries of `{"rev":123,"id":"abcd1234"}` are about 700 bytes, which leaves the
 * attachment room for a few ancestry entries. When the Worker must trim a stamp it trims the ancestry first and the recent
 * list only after that (`GameRoom.attachableHave`), so the newest writes are the last thing a stamp loses.
 */
export const MAX_STAMP_RECENT = 24;
/**
 * Most recent writes the first ancestry entry carries: about 28 bytes each, so 8 add about 230 bytes to a stamp (the have
 * stays well inside its 4 KB, and the attachment trim drops them before any ancestry entry).
 */
export const MAX_ANCESTOR_RECENT = 8;
/** A write id is named in a stamp by its first characters only (bytes: see {@link MAX_STAMP_RECENT}). */
export const STAMP_ID_CHARS = 8;

/** The short name of a write in a stamp. */
export const shortWriteId = (writeId: string): string => writeId.slice(0, STAMP_ID_CHARS);

/** One write on a line: the revision it made and the short id of its `writeId`. */
export interface StampWrite {
  rev: number;
  id: string;
}

/** A line of writes the stamp grew out of: `branch`, as it stood at `atRev` (the write with short id `id`). */
export interface StampAncestor {
  branch: string;
  atRev: number;
  /** The short write id at `atRev`. Without it the entry proves nothing (a stamp from before lineage existed). */
  id?: string;
  /**
   * Only on the first (newest) entry: the ancestor line's latest writes at `atRev`, newest first (at most
   * {@link MAX_ANCESTOR_RECENT}). It proves the first hop for a copy that is an earlier write of that line, not only its
   * tip (a catch-up across a promotion). Absent proves nothing beyond the tip.
   */
  recent?: readonly StampWrite[];
}

/** A line of writes by one host: `rev` counts on that line, `writeId` names the write at that revision. */
export interface CampaignStamp {
  branch: string;
  rev: number;
  writeId: string;
  /**
   * The line's latest writes, newest first (the head is this write), at most {@link MAX_STAMP_RECENT}. "Ahead" on one
   * branch is proven only by the other stamp's write being in this list; absent (an old stamp) proves nothing.
   */
  recent?: StampWrite[];
  /** Newest first, at most {@link MAX_STAMP_ANCESTRY}. */
  ancestry: StampAncestor[];
  /**
   * Derived from a run with no portable line (written before lines existed). A legacy stamp is equal only to the same
   * branch, rev and write id, and diverged from everything else: nothing proves how it relates to another device's copy.
   */
  legacy?: true;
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
  /**
   * Set by sync, never by a room: the player's own run of this id is in the cloud (another device of theirs) and sync kept this
   * copy against it because the run is behind or diverged (docs/online-campaigns.md 6.2). A UI hint and a first line of defence,
   * not the guarantee: such a copy cannot be promoted from here, but a promoted row that got past it (or never saw the run) is
   * still held back by the sync engine's stamp check (`#guardRun`), which pushes over the run only when proven ahead. `held`:
   * sync looked at it; `recheck`: the copy was replaced or imported since, so the next sync looks again (the flag still refuses a
   * promotion meanwhile). Cleared at the end of any sync that holds no kept run for the copy, when syncing stops, with the row,
   * or when sync replaces it.
   */
  cloudRun?: "held" | "recheck";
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
   * The line's recent writes, newest first, the head being `{ rev, id: short(writeId) }` (at most {@link MAX_STAMP_RECENT}).
   * A line's first write starts it with that write only; a promotion's line starts empty (the parent's writes are the
   * parent's, named by the ancestry).
   */
  recent?: StampWrite[];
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

/**
 * A stamp for tests and fixtures: `branch` at `rev`, written the way the storage writes a line (every write named `w<rev>`
 * unless `writeId` says otherwise for the tip, a full recent list down to rev 1 or the window), so an earlier rev of the
 * same branch is proven behind it. `ancestry` and `legacy` are passed through. Not used by the engine of the game itself.
 */
export function lineStamp(
  branch: string,
  rev: number,
  over: { writeId?: string; ancestry?: StampAncestor[]; legacy?: true } = {},
): CampaignStamp {
  const writeId = over.writeId ?? `w${rev}`;
  const recent: StampWrite[] = [];
  for (let r = rev; r >= 1 && recent.length < MAX_STAMP_RECENT; r--) {
    recent.push({ rev: r, id: shortWriteId(r === rev ? writeId : `w${r}`) });
  }
  return {
    branch,
    rev,
    writeId,
    recent,
    ancestry: over.ancestry ?? [],
    ...(over.legacy ? { legacy: true as const } : {}),
  };
}

export type StampOrder = "equal" | "ahead" | "behind" | "diverged";

/** Every list capped; only the first entry keeps its `recent` (a later hop's proof is its tip alone, which bounds the stamp). */
export function capAncestry(ancestry: readonly StampAncestor[]): StampAncestor[] {
  return ancestry.slice(0, MAX_STAMP_ANCESTRY).map((a, i) => ({
    branch: a.branch,
    atRev: a.atRev,
    ...(a.id === undefined ? {} : { id: a.id }),
    ...(i === 0 && a.recent && a.recent.length > 0
      ? { recent: a.recent.slice(0, MAX_ANCESTOR_RECENT).map((w) => ({ rev: w.rev, id: w.id })) }
      : {}),
  }));
}

export function capRecent(recent: readonly StampWrite[] | undefined): StampWrite[] {
  return (recent ?? []).slice(0, MAX_STAMP_RECENT).map((w) => ({ rev: w.rev, id: w.id }));
}

/** The recent list after one more write on a line: the new write first, then what the previous write knew. */
export function nextRecent(rev: number, writeId: string, before: readonly StampWrite[] | undefined): StampWrite[] {
  return capRecent([{ rev, id: shortWriteId(writeId) }, ...(before ?? [])]);
}

/** A stamp as stored or sent: every list capped, and no field the stamp does not define. */
export function capStamp(stamp: CampaignStamp): CampaignStamp {
  return {
    branch: stamp.branch,
    rev: stamp.rev,
    writeId: stamp.writeId,
    ...(stamp.recent ? { recent: capRecent(stamp.recent) } : {}),
    ancestry: capAncestry(stamp.ancestry),
    ...(stamp.legacy ? { legacy: true as const } : {}),
  };
}

/**
 * The stamp of a record, from fields a sync carries verbatim (never the local `revision` / `writeId` token, which each
 * device re-stamps on every apply):
 *  - a copy: the stamp in its mark;
 *  - a run with no mark: its own line, `{ branch: id, rev: line.rev, writeId: line.writeId, recent: line.recent }`. A row
 *    with no `line` (written before it existed) is a legacy stamp: the local token, a fixed `"legacy"` write id when it
 *    never had one, and `legacy: true` (docs/online-campaigns.md 6.2). Its first write gives it a line;
 *  - a promoted run: the promotion write sets `line` to the parent's `{ rev, writeId }` with no recent writes and each later
 *    write advances it, so `line` equal to the parent's means no write since (still the parent's stamp), and otherwise the
 *    stamp is `{ branch: mark.branch, rev, writeId, recent }` over the parent's ancestry.
 */
export function stampOf(record: StampSource): CampaignStamp {
  const mark = record.online;
  const line = record.line;
  if (!mark) {
    if (line) {
      return { branch: record.id, rev: line.rev, writeId: line.writeId, recent: capRecent(line.recent), ancestry: [] };
    }
    return {
      branch: record.id,
      rev: record.revision,
      writeId: record.writeId || LEGACY_WRITE_ID,
      recent: [],
      ancestry: [],
      legacy: true,
    };
  }
  if (mark.role === "copy") return capStamp(mark.stamp);
  const parent = capStamp(mark.parent);
  let rev: number;
  let writeId: string;
  let recent: StampWrite[];
  let legacy = false;
  if (line) {
    ({ rev, writeId } = line);
    recent = capRecent(line.recent);
  } else if (mark.startLocal !== undefined && record.revision > mark.startLocal) {
    // A mark from before the portable line: count local writes since the promotion. Nothing proves that history.
    rev = mark.parent.rev + (record.revision - mark.startLocal);
    writeId = record.writeId;
    recent = [];
    legacy = true;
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
    recent,
    ancestry: capAncestry([
      {
        branch: mark.parent.branch,
        atRev: mark.parent.rev,
        id: shortWriteId(mark.parent.writeId),
        ...(mark.parent.recent && mark.parent.recent.length > 0 ? { recent: mark.parent.recent } : {}),
      },
      ...mark.parent.ancestry,
    ]),
    ...(legacy ? { legacy: true as const } : {}),
  };
}

/**
 * Whether `a` was written through `b`'s write: an ancestry entry names exactly `b`'s branch, revision and write, or (the
 * first entry, which carries the ancestor's recent writes) names a later tip of `b`'s line whose recent list holds `b`'s write.
 */
function descendsFrom(a: CampaignStamp, b: CampaignStamp): boolean {
  const id = shortWriteId(b.writeId);
  return a.ancestry.some(
    (x) =>
      x.branch === b.branch &&
      ((x.atRev === b.rev && x.id === id) ||
        (x.atRev > b.rev && (x.recent ?? []).some((w) => w.rev === b.rev && w.id === id))),
  );
}

/** Whether `stamp`'s own recent list holds the write at `rev` with this `writeId`. */
function recentHolds(stamp: CampaignStamp, rev: number, writeId: string): boolean {
  const id = shortWriteId(writeId);
  return (stamp.recent ?? []).some((w) => w.rev === rev && w.id === id);
}

/**
 * How `a` stands against `b`. Order is only ever claimed when it is proven by a write both lines contain; anything
 * unproven is `diverged`, never ahead or behind (a fork of one synced run, a line cut past the recent window, a stamp
 * without lineage):
 *  - the same branch, rev and write id: `equal`;
 *  - a legacy stamp (no portable line behind it) is `equal` only as above and `diverged` from another branch or another
 *    legacy stamp; on the same branch as a line stamp it is ordered only by that line's recent list (a legacy write the
 *    line holds is its own earlier write: `advancedWrite` seeds a line's first write with the legacy one it replaced);
 *  - the same branch: `ahead` when `b`'s write (its rev and write id) is in `a`'s recent list, `behind` the other way
 *    round, else `diverged` (the same rev with another write id included);
 *  - another branch: `ahead` when `a`'s ancestry holds `b`'s branch at exactly `b`'s rev with `b`'s write id, `behind` the
 *    other way round, else `diverged` (an entry at a later rev than `b`'s names the ancestor's tip, not `b`'s write).
 */
export function compareStamps(a: CampaignStamp, b: CampaignStamp): StampOrder {
  if (a.branch === b.branch && a.rev === b.rev && a.writeId === b.writeId) return "equal";
  if (a.legacy && b.legacy) return "diverged";
  if ((a.legacy || b.legacy) && a.branch !== b.branch) return "diverged";
  if (a.branch === b.branch) {
    if (a.rev > b.rev && recentHolds(a, b.rev, b.writeId)) return "ahead";
    if (b.rev > a.rev && recentHolds(b, a.rev, a.writeId)) return "behind";
    return "diverged";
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
 * The mark a copy takes when its device hosts a resume (called when the room is bound, not before). `branch` is
 * injectable for tests. The promotion write also sets the row's `line` to the parent's (`promotedRowOf`).
 */
export function promotionOf(copy: StampSource, branch: string = newBranchId()): OnlineRunMark {
  const mark: OnlineRunMark = { role: "run", branch, parent: stampOf(copy) };
  const seat = copy.online?.seatNumber;
  if (seat !== undefined) mark.seatNumber = seat;
  return mark;
}
