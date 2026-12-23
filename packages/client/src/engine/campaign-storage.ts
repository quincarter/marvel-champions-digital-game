/**
 * Where a campaign is kept between visits.
 *
 * A **third IndexedDB database, `mc-campaigns`**, separate from `mc-saves` and `mc-decks` for the reason
 * `deck-storage.ts` already documents: a campaign write must never be able to break a game resume, and the
 * cheapest guarantee is never opening the same database (docs/campaign-mode-design.md §10.1).
 *
 * Unlike `mc-saves` (whose baseline is ~68 KB and split across three object stores so a listing read touches only
 * the summary row), a `CampaignLog` is small — a handful of log fields and a short history, not a full replayable
 * game log — so one object store holding the whole record is enough. `create`/`put` write it whole, in one atomic
 * transaction: there is no append-log equivalent here, because `resolveBetweenGames`/`applyCampaignResult` already
 * hand back a complete `CampaignLog` for every step (design §7.3).
 *
 * **`CampaignRecord`, not a bare `CampaignLog`.** The design's own sketch (§10.1) types `create`/`put`/`load` over
 * `CampaignLog` alone, but the campaign browser needs a box's display name and code (design §10.2's
 * `campaign-list-model.ts`: "box name") and `CampaignLog` never carries them — `@mc/engine` holds no box names,
 * by the same discipline that keeps it from naming a card. `@mc/content`'s `Campaign` record has both
 * (`Campaign.name`, `Campaign.boxCode`), so the caller folds them in once, at creation, alongside the two
 * timestamps `SaveMeta` already carries for a game. That is the one place this module's shape differs from the
 * design sketch; documented here and in docs/campaign-mode-design.md §10.1.
 *
 * Two implementations share one contract test, the same shape as `game-storage.test.ts` and
 * `deck-storage.test.ts`: `MemoryCampaignStorage` here, for Vitest and the in-app default; `IdbCampaignStorage`
 * for the browser.
 */

import { sameToken, stampedWrite, tokenOf, type CampaignToken } from "./campaign-token.js";
import type { CampaignId, PlayModes } from "@mc/content";
import type { CampaignLog, CampaignPosition, CampaignStatus, DeckLiftSettings, TableRules } from "@mc/engine";
import type { SeatDeckSource } from "../campaign/seat-deck-source.js";
import type { PackRuntime } from "../packs/pack-runtime.js";
import {
  compareStamps,
  isOnlineCopy,
  promotionOf,
  type PortableLine,
  nextRecent,
  shortWriteId,
  type StampWrite,
  stampOf,
  type CampaignStamp,
  type OnlineCopyMark,
  type OnlineMark,
} from "../campaign/campaign-stamp.js";

/** Bumped when the stored record shape changes, so an old campaign is recognized instead of misread. */
export const CAMPAIGN_STORAGE_SCHEMA = 1;

/**
 * `recordSchema` of a stored online copy row (docs/online-campaigns.md 6.5): one above a run's, so a build that checks the
 * schema skips a row it must not edit as a run. (No build checks it yet; the read-only guard here is what protects a copy.)
 */
export const ONLINE_COPY_RECORD_SCHEMA = CAMPAIGN_STORAGE_SCHEMA + 1;

/** Most online copies one device keeps (docs/online-campaigns.md 6.2); the next one is not stored. */
export const MAX_ONLINE_COPIES = 20;

/**
 * The whole-log write and read shape: `CampaignLog` (docs/campaign-mode-design.md §5) plus the listing metadata
 * design §10.1 names that `CampaignLog` itself doesn't carry.
 */
export interface CampaignRecord extends CampaignLog {
  /** Bumped like `SAVE_SCHEMA` — a stored *record's* shape, independent of `CampaignLog.schema` (§5's own stamp). */
  readonly recordSchema: number;
  /** `@mc/content` `Campaign.name`, e.g. "The Rise of Red Skull", folded in once at creation. */
  readonly name: string;
  /** `@mc/content` `Campaign.boxCode`, e.g. "MC10". */
  readonly box: string;
  readonly createdAt: number;
  readonly updatedAt: number;
  /**
   * The record's revision: a counter the STORAGE advances by one on every write (a put, a conditional put, a status change,
   * an archive), never the caller. It is what a conditional write compares, because `updatedAt` is a clock (it can repeat, and
   * a status change leaves it alone). A record stored before revisions existed has none, and reads as revision 0.
   */
  readonly revision?: number;
  /** A fresh random id stamped on every write beside `revision` (`campaign-token.ts`): the pair is the write's identity, unique across devices. */
  readonly writeId?: string;
  /**
   * Seat numbers who have opted into MC27 p. 6's optional Expert Campaign deck freeze (`campaign-service.ts`'s
   * `isDeckFreezeOptedIn`/`optIntoDeckFreeze`) — not a `CampaignLog` field, since no scenario setup or victory
   * instruction ever reads it and the printed log sheet has no box for it (`deck-freeze-choice.ts`'s doc comment).
   * It lives on the storage record instead of `localStorage` so it survives a reinstall/new device with the rest
   * of the run. Optional and defaulted to `[]` by every reader: a record written before this field existed has
   * none until `campaign-service.ts`'s `migrateLegacyDeckFreezeOptIn` folds in that seat's old localStorage key.
   */
  readonly deckFreezeOptIns?: readonly number[];
  /**
   * The deck builder lifts an online guest's seat was accepted with (issue #1443 §1), by seat number: each is that
   * player's own pack setting, judged and cut by the host (`campaignDeckJudgeOf`). `launchConfig` plays a seat with its
   * entry, and a seat the local player does not hold with none, so the host's setting never lands on a guest's seat.
   * Absent on every record made before it and on offline runs, whose seats read the player's live setting at launch.
   */
  readonly seatLifts?: Readonly<Record<string, DeckLiftSettings>>;
  /**
   * The deck each seat plays, by seat number (issue #1655): the id and name of the saved deck or precon its copy was
   * taken from, which `launchConfig` puts on the game's seat so its games count for that deck. Kept through a between-game
   * edit, replaced when another deck is loaded. Absent for a deck built for the run, and on every record made before it.
   */
  readonly seatDecks?: Readonly<Record<string, SeatDeckSource>>;
  /**
   * Sticky: an adjusted game (Manual adjust, or an Undo past a reveal acknowledged; `SaveMeta.adjusted`, issue #791)
   * was folded into this run. The run carries on, but it earns no unlocks, achievements or Extras (`isAdjustedSave`'s
   * campaign twin, `isAdjustedCampaign`).
   */
  readonly adjusted?: true;
  /**
   * The table's own rules this run was signed with (`TableRules`; "a hero and an ally with the same name can't both be in
   * play"), applied to every issue of the run (`launchConfig`). Stored with the run rather than read from Settings each
   * time, so changing the setting later never changes a run in progress. Optional: a record written before the option
   * existed has none, and its games are created exactly as they always were.
   */
  readonly tableRules?: TableRules;
  /**
   * The node whose composed issue has Apocalypse's easier start switched on (`view/campaign-easier-start-model.ts`;
   * the Briefing's toggle, off by default). Per attempt: kept while that issue is composed or being re-composed, dropped
   * when its game is folded (so a retry starts with it off). Optional: absent is off, and so is every older record.
   */
  readonly easierStartNodeId?: string;
  /**
   * The pack scenario setup variant (`Scenario.setupVariants`, e.g. Doom Mode, #1194) switched on for the composed issue, with
   * the node it was set on (`view/campaign-setup-variant-model.ts`; the Briefing's toggle, off by default). Per attempt, like
   * `easierStartNodeId`: kept while that issue is composed or composed again, dropped when its game is folded.
   */
  readonly setupVariant?: { readonly nodeId: string; readonly id: string };
  /**
   * The modes the next issue is played under, beside the campaign's own (`view/campaign-modes-model.ts`; the Briefing's
   * choice, RRG 1.8 p. 29). Kept while that issue is composed or composed again, dropped when its game is folded.
   * Optional: absent is standard mode, and so is every older record.
   */
  readonly issueModes?: IssueModes;
  /**
   * For a run of a pack's campaign (docs/custom-content-packs.md §11.10): the pack content the run needs, copied in once
   * at creation, the way `SessionConfig.packs` carries a game's. `CampaignService` reads the definition, the node
   * launches, the card pool and the story from it, never from an installed pack, so updating or removing the pack
   * never changes or breaks a run in progress. Absent for a base-game box and for every record written before pack
   * campaigns existed.
   */
  readonly pack?: PackCampaignRef;
  /**
   * The custom packs the run's seats draw on (#978): a Mod Store hero's pack, a pack precon's, or the pack of any custom
   * card in a signed deck, with every pack those require, copied in once when the roster is signed
   * (`campaign/run-packs.ts`). Every issue's game carries them (`CampaignService.launchConfig`) and the screens read
   * their cards, so updating or removing the pack never changes or breaks the run: it goes on from its own copy. Absent
   * for a roster of base cards only, and for every record written before custom heroes could join a campaign. A pack
   * that is also the campaign's own (`pack`) is listed there, not here.
   */
  readonly heroPacks?: readonly PackRuntime[];
  /**
   * The house rules this run was signed with (the owner, 2026-12-02), as pack ids: locked for the whole campaign, so
   * every issue's game is created with them (`SessionConfig.houseRules`, `CampaignService.launchConfig`). Chosen at the
   * roster, seeded from the "House rules on by default" setting, and never changed afterwards. Absent for a run with
   * none, and for every record written before house rules reached campaigns: those read as "no house rules" and load
   * as they always did.
   */
  readonly houseRules?: readonly string[];
  /**
   * Each rule's pack as it was when the run was signed (the rule and whatever it requires), copied in once like
   * `heroPacks`, so removing or updating the pack never changes the run: its games carry this copy. Absent with
   * `houseRules`.
   */
  readonly houseRulePacks?: readonly PackRuntime[];
  /**
   * Online play (docs/online-campaigns.md 6.2): absent for an ordinary run, which reads, writes and syncs as it always did.
   * `role: "copy"` is a read-only copy of a run held by a seat holder (stored only through `storeCopy`, never written offline);
   * `role: "run"` is a copy this device promoted to host a resume. The portable stamp is derived from it (`stampOf`).
   */
  readonly online?: OnlineMark;
  /**
   * The portable line counter the stamp reads (docs/online-campaigns.md 6.2): advanced by this storage's own writes
   * (`advancedWrite`), carried verbatim by sync and import. Absent on a run written before it existed; read by older
   * builds as an unknown field they keep.
   */
  readonly line?: PortableLine;
}

/**
 * Which pack a run's campaign came from (`id`, `version` and the store `name`), and every pack runtime the run needs as
 * of the day it was signed: the owning pack, the packs owning its nodes' scenarios and sets, and what those require.
 */
export interface PackCampaignRef {
  readonly id: string;
  readonly version: string;
  readonly name: string;
  readonly packs: readonly PackRuntime[];
}

/** What a stored run lists of its pack (`CampaignSummary.pack`): enough for the shelf, never the content itself. */
export interface PackCampaignSummary {
  readonly id: string;
  readonly version: string;
  readonly name: string;
  readonly nodeCount: number;
  /** The campaign's node ids in order, so the shelf can draw the run's progress without the pack. */
  readonly nodeIds: readonly string[];
}

/** The modes one issue is played under, beside the campaign's own. Absent is standard mode. */
export type IssueModes = Pick<PlayModes, "expert" | "heroic" | "skirmish">;

/** The lightweight row `list()` returns — everything `campaign-list-model.ts` renders, nothing a deck or a seat's full field set. */
export interface CampaignSummary {
  readonly id: string;
  readonly campaignId: CampaignId;
  readonly recordSchema: number;
  readonly schema: number;
  readonly definitionVersion: string;
  readonly name: string;
  readonly box: string;
  readonly status: CampaignStatus;
  readonly modes: PlayModes;
  readonly position: CampaignPosition;
  /**
   * Each seat's hero. `identityName` is set for a custom hero, from the pack copy the run carries (#978), so the shelf
   * names it without the pack installed or the run open; absent for a base hero, which the pool names.
   */
  readonly seats: readonly {
    readonly seatNumber: number;
    readonly identityCardId: string;
    readonly identityName?: string;
  }[];
  readonly createdAt: number;
  readonly updatedAt: number;
  /** For a pack campaign's run: which pack and how many issues, so the shelf lists it without the pack. */
  readonly pack?: PackCampaignSummary;
  /** An adjusted game was folded into this run (`CampaignRecord.adjusted`): it earns no rewards. */
  readonly adjusted?: true;
  /** Set only for a record with an online mark: a copy (read-only) or a promoted run. */
  readonly online?: OnlineMark;
}

function packSummaryOf(pack: PackCampaignRef, campaignId: string): PackCampaignSummary {
  const nodes =
    pack.packs.flatMap((runtime) => runtime.campaigns ?? []).find((campaign) => campaign.id === campaignId)?.definition
      .graph.nodes ?? [];
  return {
    id: pack.id,
    version: pack.version,
    name: pack.name,
    nodeCount: nodes.length,
    nodeIds: nodes.map((node) => node.id as string),
  };
}

/** A custom hero's name from the packs the run carries (`heroPacks`, then the campaign's own), or undefined. */
function customIdentityNameOf(record: CampaignRecord, identityId: string): string | undefined {
  if (!identityId.startsWith("x.")) return undefined;
  for (const pack of [...(record.heroPacks ?? []), ...(record.pack?.packs ?? [])]) {
    const card = pack.cards.find((candidate) => (candidate.id as string) === identityId);
    if (card) return card.name;
  }
  return undefined;
}

/** Shared so both storages project a `CampaignRecord` down to a `CampaignSummary` identically. */
export function summaryOf(record: CampaignRecord): CampaignSummary {
  return {
    id: record.id,
    campaignId: record.campaignId,
    recordSchema: record.recordSchema,
    schema: record.schema,
    definitionVersion: record.definitionVersion,
    name: record.name,
    box: record.box,
    status: record.status,
    modes: record.modes,
    position: record.position,
    seats: record.seats.map((seat) => {
      const name = customIdentityNameOf(record, seat.identityCardId as string);
      return {
        seatNumber: seat.seatNumber,
        identityCardId: seat.identityCardId,
        ...(name ? { identityName: name } : {}),
      };
    }),
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
    ...(record.adjusted === true ? { adjusted: true as const } : {}),
    ...(record.online ? { online: record.online } : {}),
    ...(record.pack ? { pack: packSummaryOf(record.pack, record.campaignId as string) } : {}),
  };
}

/** The revision a record carries; a record stored before revisions existed is revision 0. */
export const revisionOf = (record: Pick<CampaignRecord, "revision"> | null | undefined): number =>
  record?.revision ?? 0;

/**
 * What a conditional write came to: `ok` with the record as stored (its revision advanced), or `conflict` with the record the store
 * holds now (null when the run is gone), the store left exactly as it was.
 */
export type PutOutcome =
  | { readonly status: "ok"; readonly record: CampaignRecord }
  | { readonly status: "conflict"; readonly current: CampaignRecord | null };

/** A write was refused because the run is an online copy: read-only; only `storeCopy` / `promoteCopy` / `deleteCopy` touch it. */
export class ReadOnlyCopyError extends Error {
  readonly code = "read-only-copy";
  constructor(id: string) {
    super(`campaign ${id} is a read-only online copy (read-only-copy)`);
    this.name = "ReadOnlyCopyError";
  }
}

export { isOnlineCopy };

/** The guard every write path runs: neither the stored row nor the incoming record may be a copy. */
export function assertWritableRow(
  current: Pick<CampaignRecord, "online"> | null | undefined,
  incoming: Pick<CampaignRecord, "id" | "online">,
): void {
  if (isOnlineCopy(current) || isOnlineCopy(incoming)) throw new ReadOnlyCopyError(incoming.id);
}

/** The stamp of a stored record (derived from its mark and its local token; a run without `online` is its own line). */
export const stampOfRecord = (record: CampaignRecord): CampaignStamp =>
  stampOf({
    id: record.id,
    revision: record.revision ?? 0,
    writeId: record.writeId ?? "",
    ...(record.line ? { line: record.line } : {}),
    ...(record.online ? { online: record.online } : {}),
  });

/** What `storeCopy` came to. `kept`: the row was left as it was (`own-run`: the device holds the run itself; `equal`: the stored copy already is this one; `newer` / `diverged`: the stored copy is not behind). `cap`: 20 copies held already. */
export type StoreCopyOutcome =
  | { readonly status: "stored"; readonly record: CampaignRecord }
  | { readonly status: "kept"; readonly reason: "own-run" | "equal" | "newer" | "diverged" }
  | { readonly status: "cap" };

/** What `promoteCopy` came to: `not-a-copy` when the row is gone, is not (any longer) a copy, or is not active (a won or lost copy is never promoted). */
export type PromoteOutcome =
  | { readonly status: "ok"; readonly record: CampaignRecord }
  | { readonly status: "not-a-copy"; readonly current: CampaignRecord | null }
  /** Sync kept this copy against the player's own run of it in the cloud (`OnlineCopyMark.cloudRun`): promoting it would overwrite that run. */
  | { readonly status: "cloud-run" }
  /** `expected` was given and the stored copy is no longer at that stamp: nothing was written. */
  | { readonly status: "changed"; readonly current: CampaignRecord };

/** Whether the stored copy has moved off the stamp the caller judged (`promoteCopy`'s `expected`). */
export const promoteStampMoved = (current: CampaignRecord, expected: CampaignStamp | undefined): boolean =>
  expected !== undefined && compareStamps(stampOfRecord(current), expected) !== "equal";

/** Whether sync kept `row` (a copy) against an own run of it in the cloud: it cannot be promoted. */
export const isCloudRunCopy = (row: CampaignRecord | null | undefined): boolean =>
  row?.online?.role === "copy" && row.online.cloudRun !== undefined;

/**
 * `mark` for a row that replaces `existing` (a replacement or a newer copy): it carries the cloud-run flag on as `recheck`, since
 * the cloud's run is still there and the next sync has to look at the new copy against it. A promotion is refused meanwhile.
 */
export function markCarryingCloudRun(
  mark: OnlineCopyMark,
  existing: CampaignRecord | null | undefined,
): OnlineCopyMark {
  const { cloudRun: _dropped, ...plain } = mark;
  return isCloudRunCopy(existing) ? { ...plain, cloudRun: "recheck" } : plain;
}

/**
 * `row` with a cloud-run flag turned into `recheck` (an import forgets sync's memory, so the next sync looks at the copy again;
 * the flag keeps refusing a promotion until it has, and sync clears it when no cloud run is held against the copy).
 */
export function recheckCloudRun<T extends object>(row: T): T {
  const online = (row as { online?: OnlineCopyMark }).online;
  if (online?.role !== "copy" || online.cloudRun === undefined || online.cloudRun === "recheck") return row;
  return { ...row, online: { ...online, cloudRun: "recheck" } };
}

/** `row` without the cloud-run flag (a copy that came in from a file: its flag was another device's state). */
export function withoutCloudRun<T extends object>(row: T): T {
  const online = (row as { online?: OnlineCopyMark }).online;
  if (online?.role !== "copy" || online.cloudRun === undefined) return row;
  const { cloudRun: _dropped, ...rest } = online;
  return { ...row, online: rest };
}

/**
 * What `replaceCopy` came to. `kept`: the row was left exactly as it was (`missing`: no row; `own-run`: the row is a run this
 * device holds, never replaced; `changed`: the stored copy is no longer the one the caller agreed to discard).
 */
export type ReplaceCopyOutcome =
  | { readonly status: "replaced"; readonly record: CampaignRecord }
  | { readonly status: "kept"; readonly reason: "missing" | "own-run" | "changed" };

/**
 * The decision of `replaceCopy`, pure so both storages share it: only a stored copy whose stamp still equals `expected`
 * is replaced. The incoming record is not compared with it: the player chose to discard `expected`, whatever line it was.
 */
export function decideReplaceCopy(
  existing: CampaignRecord | null | undefined,
  expected: CampaignStamp,
): "replace" | "missing" | "own-run" | "changed" {
  if (!existing) return "missing";
  if (existing.online?.role !== "copy") return "own-run";
  return compareStamps(stampOfRecord(existing), expected) === "equal" ? "replace" : "changed";
}

/**
 * What `replaceRun` came to. `kept`: the row was left exactly as it was (`missing`: no row; `not-a-run`: the row is a copy,
 * never replaced here; `changed`: its stamp is no longer the one the caller agreed to discard; `not-newer`: the room's stamp
 * is not ahead of it).
 */
export type ReplaceRunOutcome =
  | { readonly status: "replaced"; readonly record: CampaignRecord }
  | { readonly status: "kept"; readonly reason: "missing" | "not-a-run" | "changed" | "not-newer" };

/**
 * The decision of `replaceRun`, pure so both storages share it: only a stored run (not a copy) whose stamp still equals
 * `expected`, and that the room's stamp is ahead of, is replaced.
 */
export function decideReplaceRun(
  existing: CampaignRecord | null | undefined,
  expected: CampaignStamp,
  room: CampaignStamp,
): "replace" | "missing" | "not-a-run" | "changed" | "not-newer" {
  if (!existing) return "missing";
  if (existing.online?.role === "copy") return "not-a-run";
  const mine = stampOfRecord(existing);
  if (compareStamps(mine, expected) !== "equal") return "changed";
  return compareStamps(room, mine) === "ahead" ? "replace" : "not-newer";
}

/**
 * The row `replaceRun` writes: the room's record as an ordinary run whose line is the room's stamp (`promotedRowOf` over
 * `copyRowOf`), so its stamp equals the room's and the next write of its own continues the rev counter.
 */
export const replacementRunRowOf = (record: CampaignRecord, mark: OnlineCopyMark): CampaignRecord =>
  promotedRowOf(copyRowOf(record, mark));

/**
 * The decision of `storeCopy`, pure so both storages share it: a copy replaces only an equal or descendant copy, never an
 * own run and never a diverged or newer line, and a new run id is refused at the cap.
 */
export function decideStoreCopy(
  existing: CampaignRecord | null | undefined,
  incoming: OnlineCopyMark,
  copyCount: number,
  cap: number,
): "store" | "equal" | "own-run" | "newer" | "diverged" | "cap" {
  if (existing) {
    if (existing.online?.role !== "copy") return "own-run";
    const order = compareStamps(incoming.stamp, stampOfRecord(existing));
    if (order === "behind") return "newer";
    if (order === "diverged") return "diverged";
    // An equal stamp changes nothing but the room's labels, so it is not worth a write (and a sync push).
    const held = existing.online;
    if (order === "equal" && held.hostName === incoming.hostName && held.seatNumber === incoming.seatNumber)
      return "equal";
    return "store";
  }
  return copyCount >= cap ? "cap" : "store";
}

/** The row a copy is stored as: the (hydrated) record with its mark and the copy schema; the write replaces the caller's token. */
export function copyRowOf(record: CampaignRecord, mark: OnlineCopyMark): CampaignRecord {
  if (mark.runId !== record.id) throw new Error(`copy mark names run ${mark.runId}, not ${record.id}`);
  return { ...record, recordSchema: ONLINE_COPY_RECORD_SCHEMA, online: mark };
}

/**
 * A write by this storage's own paths (create, put, putIfRevision, setStatus): `stampedWrite`'s local token plus the next
 * portable `line`, counted from the row it replaces. A sync apply or an import uses `stampedWrite` alone, so `line`
 * arrives as the other device wrote it. The line's `recent` list gains this write at its head (bounded, oldest dropped);
 * a run with no line yet (written before lines existed) starts its line on this write, counting on from its local
 * `revision`, with this write as the only recent one: nothing proves the history before it (docs/online-campaigns.md 6.2).
 * Compensation writes (`putIfRevision(before)` in `CampaignService.restoreIfUnchanged`) are writes like any other here:
 * they advance the line, they never rewind it.
 */
export function advancedWrite<T extends CampaignRecord>(
  row: T,
  previous: CampaignRecord | null | undefined,
): T & Required<Pick<CampaignRecord, "revision" | "writeId" | "line">> {
  const stamped = stampedWrite(row, previous);
  // A create starts the line fresh at 1, whatever line a spread source carried.
  if (!previous) {
    return { ...stamped, line: { rev: 1, writeId: stamped.writeId, recent: nextRecent(1, stamped.writeId, []) } };
  }
  const before = previous.line?.rev ?? previous.revision ?? 0;
  const rev = before + 1;
  // A plain run with no line yet published a legacy stamp `{ rev: revision, writeId }` (guests may hold it): seed the new line
  // with that write, the host's own previous one, so those copies read as behind and not diverged. A marked row (a promotion
  // from before lines) or one that never had a write id has no such stamp.
  const seed: StampWrite[] =
    !previous.line && !previous.online && previous.writeId ? [{ rev: before, id: shortWriteId(previous.writeId) }] : [];
  return {
    ...stamped,
    line: { rev, writeId: stamped.writeId, recent: nextRecent(rev, stamped.writeId, previous.line?.recent ?? seed) },
  };
}

/**
 * The ordinary run a copy row becomes when promoted: the mark `promotionOf` gives, the run schema again, and a `line` at the
 * parent's own revision (no write since, so the stamp is still the parent's).
 */
export function promotedRowOf(row: CampaignRecord, branch?: string): CampaignRecord {
  if (row.online?.role !== "copy") throw new Error(`campaign ${row.id} is not an online copy`);
  const online = promotionOf(
    { id: row.id, revision: row.revision ?? 0, writeId: row.writeId ?? "", online: row.online },
    branch,
  );
  // No writes of its own yet: the parent's writes are named by the mark's ancestry, not by this line.
  const line = { rev: online.parent.rev, writeId: online.parent.writeId, recent: [] };
  return { ...row, recordSchema: CAMPAIGN_STORAGE_SCHEMA, online, line };
}

export interface CampaignStorage {
  /**
   * Records a new campaign (revision 1, a fresh `writeId`). Rejects if `record.id` already exists — a campaign, unlike a game, is never replaced by
   * starting another. Answers the record as stored.
   */
  create(record: CampaignRecord): Promise<CampaignRecord>;
  /**
   * Whole-record write. A campaign step is small and must be atomic; there is no append-log equivalent here. The storage reads the
   * stored revision and writes `revision + 1` in one transaction, and answers the record as stored (the revision a later
   * `putIfRevision` compares). Unconditional: a caller that must not overwrite a newer write uses `putIfRevision`.
   */
  put(record: CampaignRecord): Promise<CampaignRecord>;
  /**
   * The conditional write: in ONE transaction (one IndexedDB `readwrite` transaction; the memory storage does the same in one
   * synchronous step) it reads the stored run, compares its revision with `expectedRevision`, and only if they are equal writes
   * `record` with revision `expected.revision + 1` and a fresh `writeId`. "Equal" is the whole token (`sameToken`: revision AND
   * `writeId`), so a different record at the same revision (another device's) is a conflict. A run that changed (any write, a
   * status change and a sync or import replacement included) or is gone is a `conflict` and nothing is written. This is the compare-and-set every compensation and every write derived from an earlier
   * read must use.
   */
  putIfRevision(record: CampaignRecord, expected: CampaignToken): Promise<PutOutcome>;
  load(id: string): Promise<CampaignRecord | null>;
  /** Every recorded campaign, most recently played first, projected down to `CampaignSummary`. */
  list(): Promise<readonly CampaignSummary[]>;
  setStatus(id: string, status: CampaignStatus): Promise<void>;
  /**
   * Stores the room's copy of a run (the record already hydrated, `mark.runId` its id) in ONE transaction: it replaces a stored copy
   * only when `mark.stamp` is equal to or ahead of it, never a run this device holds, never a diverged or newer copy, and a new run
   * id is refused once `cap` copies are held. The one write path that may write a copy row.
   */
  storeCopy(record: CampaignRecord, mark: OnlineCopyMark, cap?: number): Promise<StoreCopyOutcome>;
  /**
   * Swaps the stored copy of `runId` for `record` (already validated and hydrated by the caller, `mark.runId` its id) in ONE
   * transaction, only if the row still is the copy whose stamp is `expected` (the one the player agreed to discard). It never
   * replaces a run this device holds and never changes the row otherwise. Answers `replaced` only after the write is committed;
   * if the write fails the storage throws and the old row is untouched (the write and its read are one transaction, so there
   * is no moment with no copy). The cap does not apply: a row is replaced, never added.
   */
  replaceCopy(
    runId: string,
    expected: CampaignStamp,
    record: CampaignRecord,
    mark: OnlineCopyMark,
  ): Promise<ReplaceCopyOutcome>;
  /**
   * Replaces this device's own run `runId` with the room's newer version (`record` already validated and hydrated, `mark` the
   * room's stamp and `runId` its id) in ONE transaction ("Take the room's version", docs/host-migration.md 2.14), only when the
   * stored row is a run (not a copy), its stamp still equals `expected` and `mark.stamp` is ahead of it. The row written is
   * `promotedRowOf(copyRowOf(record, mark))`: its stamp is the room's and its own next write continues the rev counter. Any
   * refusal leaves the row exactly as it was; a throwing storage leaves it untouched too.
   */
  replaceRun(
    runId: string,
    expected: CampaignStamp,
    record: CampaignRecord,
    mark: OnlineCopyMark,
  ): Promise<ReplaceRunOutcome>;
  /**
   * Turns a stored copy into an ordinary run this device writes (docs/online-campaigns.md 6.2: at bind, not before): the mark
   * becomes `promotionOf(copy, the revision after this write)`. The only write that changes a copy row besides `storeCopy`.
   */
  promoteCopy(id: string, branch?: string, expected?: CampaignStamp): Promise<PromoteOutcome>;
  /** Removes a copy row (how a player frees one of the 20). Never removes a run; answers whether a row went. */
  deleteCopy(id: string): Promise<boolean>;
}

/**
 * The in-memory storage. Values are copied in and out with `structuredClone`, exactly as IndexedDB copies them,
 * so a test using this can't pass by accident on shared references the real storage would never have.
 */
export class MemoryCampaignStorage implements CampaignStorage {
  readonly #campaigns = new Map<string, CampaignRecord>();

  async create(record: CampaignRecord): Promise<CampaignRecord> {
    assertWritableRow(null, record);
    if (this.#campaigns.has(record.id)) throw new Error(`campaign ${record.id} already exists`);
    const stored = advancedWrite(record, null);
    this.#campaigns.set(record.id, structuredClone(stored));
    return structuredClone(stored);
  }

  async put(record: CampaignRecord): Promise<CampaignRecord> {
    assertWritableRow(this.#campaigns.get(record.id), record);
    const stored = advancedWrite(record, this.#campaigns.get(record.id));
    this.#campaigns.set(record.id, structuredClone(stored));
    return structuredClone(stored);
  }

  async putIfRevision(record: CampaignRecord, expected: CampaignToken): Promise<PutOutcome> {
    // One synchronous step: nothing can run between the comparison and the write.
    const current = this.#campaigns.get(record.id);
    assertWritableRow(current, record);
    if (!current || !sameToken(tokenOf(current), expected)) {
      return { status: "conflict", current: current ? structuredClone(current) : null };
    }
    const stored = advancedWrite(record, current);
    this.#campaigns.set(record.id, structuredClone(stored));
    return { status: "ok", record: structuredClone(stored) };
  }

  async load(id: string): Promise<CampaignRecord | null> {
    const found = this.#campaigns.get(id);
    return found ? structuredClone(found) : null;
  }

  async list(): Promise<readonly CampaignSummary[]> {
    return [...this.#campaigns.values()]
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .map((record) => structuredClone(summaryOf(record)));
  }

  async setStatus(id: string, status: CampaignStatus): Promise<void> {
    // `updatedAt` is not touched here, exactly as `GameStorage.setStatus` doesn't touch it: this storage never
    // reads a clock (`game-storage.ts`'s own discipline) — a caller that wants a fresh timestamp writes one via
    // `put`, the same way `applyCampaignResult`'s caller already has `CampaignResultMeta.at` in hand. The revision does advance:
    // a status change is a write like any other to a conditional write that compares revisions.
    const record = this.#campaigns.get(id);
    if (record) assertWritableRow(record, record);
    if (record) this.#campaigns.set(id, advancedWrite({ ...record, status }, record));
  }

  async storeCopy(record: CampaignRecord, mark: OnlineCopyMark, cap = MAX_ONLINE_COPIES): Promise<StoreCopyOutcome> {
    copyRowOf(record, mark); // a mark for another run is a bug, whatever the verdict
    const copies = [...this.#campaigns.values()].filter(isOnlineCopy).length;
    const existing = this.#campaigns.get(record.id);
    const verdict = decideStoreCopy(existing, mark, copies, cap);
    if (verdict === "cap") return { status: "cap" };
    if (verdict !== "store") return { status: "kept", reason: verdict };
    const row = copyRowOf(record, markCarryingCloudRun(mark, existing));
    const stored = stampedWrite(row, existing);
    this.#campaigns.set(record.id, structuredClone(stored));
    return { status: "stored", record: structuredClone(stored) };
  }

  async replaceCopy(
    runId: string,
    expected: CampaignStamp,
    record: CampaignRecord,
    mark: OnlineCopyMark,
  ): Promise<ReplaceCopyOutcome> {
    if (record.id !== runId) throw new Error(`replacement is run ${record.id}, not ${runId}`);
    copyRowOf(record, mark); // a mark for another run is a bug, whatever the verdict
    const existing = this.#campaigns.get(runId);
    const verdict = decideReplaceCopy(existing, expected);
    if (verdict !== "replace") return { status: "kept", reason: verdict };
    const row = copyRowOf(record, markCarryingCloudRun(mark, existing));
    const stored = stampedWrite(row, existing);
    this.#campaigns.set(runId, structuredClone(stored));
    return { status: "replaced", record: structuredClone(stored) };
  }

  async replaceRun(
    runId: string,
    expected: CampaignStamp,
    record: CampaignRecord,
    mark: OnlineCopyMark,
  ): Promise<ReplaceRunOutcome> {
    if (record.id !== runId) throw new Error(`replacement is run ${record.id}, not ${runId}`);
    const row = replacementRunRowOf(record, mark); // a mark for another run is a bug, whatever the verdict
    const existing = this.#campaigns.get(runId);
    const verdict = decideReplaceRun(existing, expected, mark.stamp);
    if (verdict !== "replace") return { status: "kept", reason: verdict };
    const stored = stampedWrite(row, existing);
    this.#campaigns.set(runId, structuredClone(stored));
    return { status: "replaced", record: structuredClone(stored) };
  }

  async promoteCopy(id: string, branch?: string, expected?: CampaignStamp): Promise<PromoteOutcome> {
    const current = this.#campaigns.get(id);
    if (current?.online?.role !== "copy" || current.status !== "active")
      return { status: "not-a-copy", current: current ? structuredClone(current) : null };
    if (isCloudRunCopy(current)) return { status: "cloud-run" };
    if (promoteStampMoved(current, expected)) return { status: "changed", current: structuredClone(current) };
    const stored = stampedWrite(promotedRowOf(current, branch), current);
    this.#campaigns.set(id, structuredClone(stored));
    return { status: "ok", record: structuredClone(stored) };
  }

  async deleteCopy(id: string): Promise<boolean> {
    if (!isOnlineCopy(this.#campaigns.get(id))) return false;
    return this.#campaigns.delete(id);
  }

  /**
   * Flags a held copy as sync does (`OnlineCopyMark.cloudRun`). This storage has no sync, so a test that needs a flagged copy sets
   * it here, the way `IdbLocalSaveData.apply` does on the real storage.
   */
  flagCloudRun(id: string, cloudRun: "held" | "recheck" = "held"): void {
    const row = this.#campaigns.get(id);
    if (row?.online?.role === "copy") this.#campaigns.set(id, { ...row, online: { ...row.online, cloudRun } });
  }
}

/** A run an adjusted game was folded into (`CampaignRecord.adjusted`): its completion counts for nothing. */
export const isAdjustedCampaign = (run: object): boolean => (run as { readonly adjusted?: unknown }).adjusted === true;
