/**
 * The shapes the device-sync engine passes between its parts (issue #276, step 2). Local IndexedDB and `localStorage`
 * stay the source of truth; sync maps them to small logical records, pushes the ones that changed and applies the ones
 * another device changed.
 *
 *  - `sync-local.ts` reads this device's save data as logical records and writes records back (`LocalSaveData`), and
 *    keeps what was last synced (`SyncStateStore`).
 *  - `sync-engine.ts` pulls, merges and pushes through `sync-api.ts`, and raises a `GameConflict` it can't settle.
 *
 * Logical keys (never sent: the server sees only an HMAC of them, `sync-records.ts`):
 *   game:<id>:meta           SaveMeta, plus `logHash` of the whole command log
 *   game:<id>:baseline       BaselineRow
 *   game:<id>:log:<n>        commands with seq in [n × LOG_CHUNK, (n + 1) × LOG_CHUNK)
 *   db:<database>:<store>:<key>   one record of any other store in SAVED_DATABASES (decks, campaigns, and stores
 *                            added later); a compound key is its parts joined with "/", a number
 *                            part written `#123` and a string part with `%`, `/` and a leading `#` escaped
 *                            (`sync-local.ts`), so the key reads back losslessly
 *   ls:<key>                 one `mc-*` localStorage entry
 */

import type { CampaignStamp } from "../campaign/campaign-stamp.js";

/** Commands per log chunk: a turn's worth, so a turn usually rewrites one chunk. */
export const LOG_CHUNK = 64;

export interface LogicalRecord {
  readonly key: string;
  /** What gets sealed and uploaded. */
  readonly value: unknown;
  /** A stable hash of `value` (SHA-256 of canonical JSON, base64url), to tell whether it changed since last sync. */
  readonly hash: string;
  /**
   * When it last changed, for last-write-wins: the record's own `updatedAt` where it has one, otherwise the time this
   * device first saw its current hash (kept in `SyncStateStore`).
   */
  readonly stamp: number;
}

/** What a record looked like at the last successful sync. */
export interface SyncedEntry {
  readonly key: string;
  readonly recordKey: string;
  /** The server version this device last saw for it; 0 if never uploaded. */
  readonly version: number;
  readonly hash: string;
  readonly stamp: number;
  readonly deleted: boolean;
  /**
   * An own run this device kept its online copy against (`ApplyResult.kept`, docs/online-campaigns.md 6.2): recorded as a
   * delete at the remote's version (`hash: ""`) so the key reads as never held, and marked so the engine can tell it from a
   * real remote delete and pull the run again once the copy is gone (`LocalSaveData.keptKeys`).
   */
  readonly kept?: true;
  /**
   * A campaign run this device held back from the cloud's run of the same id because neither is proven ahead of the other
   * (diverged or unproven stamps, docs/online-campaigns.md 6.2): the cloud run's stamp at the version this entry records. The
   * entry's `hash` is the local row's, so the key reads as unchanged until this device writes it again, and the next
   * remote record or local write is compared once more. Nothing is pushed or applied meanwhile.
   */
  readonly against?: CampaignStamp;
}

export interface SyncMeta {
  /** The server cursor this device has pulled up to. */
  readonly cursor: number;
  readonly lastSyncedAt: number | null;
  /** The space id the entries belong to; a different one means start over. */
  readonly spaceId: string | null;
  /** The space's `createdAt` as the server reported it; a different one means the space was wiped or recreated. */
  readonly epoch: number | null;
}

/**
 * The service's view of this device's saves: the engine's, plus the compare-and-delete a join's "replace" deletes with
 * (`SyncService`, issue #1159).
 */
export interface ReplaceableLocalSaveData extends LocalSaveData {
  /**
   * Deletes each record in `expected` only if it still holds that value (compared as canonical JSON in the same step
   * as the delete: one transaction per database, one synchronous step for `localStorage`), and answers the keys it left
   * because they hold something else now. A key already gone is neither deleted nor answered. A game goes whole: its
   * records are deleted together when its meta (the `game:<id>:meta` in `expected`) is unchanged, and are all answered
   * otherwise; a game part without its meta in `expected` is always answered. Throws like `apply`.
   */
  deleteUnchanged(expected: readonly { key: string; value: unknown }[]): Promise<readonly string[]>;
  /**
   * The online copies held under any of `keys` (campaign rows; no snapshot holds them). A replace puts the file's own
   * run over one (`SyncService.replaceSyncedSaves`), which `apply` would refuse. Absent: this device keeps no copies.
   */
  copiesAt?(keys: readonly string[]): Promise<readonly { key: string; value: unknown }[]>;
  removeCopies?(keys: readonly string[]): Promise<void>;
  /** Writes each copy back where nothing is held under its key now. */
  restoreCopies?(rows: readonly { key: string; value: unknown }[]): Promise<void>;
}

export interface SyncStateStore {
  meta(): Promise<SyncMeta>;
  setMeta(meta: SyncMeta): Promise<void>;
  entries(): Promise<ReadonlyMap<string, SyncedEntry>>;
  putEntries(entries: readonly SyncedEntry[]): Promise<void>;
  /** Forget everything (unlink, or a different space). */
  clear(): Promise<void>;
}

/**
 * What `apply` reports back. `kept` names written keys that this device deliberately did not write (an online copy it keeps
 * over an incoming row, docs/online-campaigns.md 6.2). The engine records those as seen but not held, so a key this device
 * never took is never read as one it later deleted, and is looked at again only when the remote record changes.
 */
export interface ApplyResult {
  readonly kept?: readonly string[];
  /**
   * Written keys that were incoming online copies, which this device never takes (copies stay where they were received).
   * Recorded as seen and not held, like `kept`, but not marked: nothing waits on a copy row, so nothing is pulled again.
   */
  readonly ignored?: readonly string[];
}

export interface LocalSaveData {
  /** Every logical record on this device now. */
  snapshot(): Promise<readonly LogicalRecord[]>;
  /**
   * Writes records that came from another device, and deletes the ones named in `deleted`, each game's records in
   * one transaction. The engine never passes records of the game open on this device right now (`openGameId`).
   *
   * Atomic per database, not across them: a record that can't be written aborts that database's whole share and
   * the call throws, but databases written before it (and localStorage, written last) keep their changes. The engine
   * must not advance its sync state after a throw, and the next sync, which re-applies the same records, converges.
   */
  apply(
    write: readonly { key: string; value: unknown }[],
    deleted: readonly string[],
  ): Promise<ApplyResult | undefined | void>;
  /**
   * The logical keys of the rows this device holds as online copies kept against an own run in the cloud, as of now. The engine
   * pulls an own run again when its key had been kept and is no longer here (the copy was deleted, or imported over), so the run
   * the player owns reaches this device instead of waiting for the other device to write. Absent: this device keeps no copies.
   */
  keptKeys?(): Promise<ReadonlySet<string>>;
  /**
   * Clears the cloud-run flag (`OnlineCopyMark.cloudRun`) from every copy row whose logical key is not in `keep`, in one
   * transaction (no `keep`: from every copy). The engine calls it at the end of a successful sync, with the keys it holds a
   * `kept` entry for, and when syncing stops, so a flag never outlives the cloud run it was set against.
   */
  settleCloudRuns?(keep?: ReadonlySet<string>): Promise<void>;
  /** The game being played on this device right now, whose records sync must not overwrite; null when none. */
  openGameId(): string | null;
  /** Copies a game (all its records) under a new id, for "keep both". Returns the new id. */
  copyGame(records: readonly { key: string; value: unknown }[], id?: string): Promise<string>;
}

/** Both devices changed one game since they last synced, and neither log extends the other. */
export interface GameConflict {
  readonly gameId: string;
  /** For the prompt: the game's name or heroes and villain, and each side's round and last play time. */
  readonly local: { readonly round: number; readonly updatedAt: number };
  readonly remote: { readonly round: number; readonly updatedAt: number };
  readonly label: string;
  /** A campaign game cannot be copied, so "keep both" is not offered (answering it is a programming error). */
  readonly campaign: boolean;
}

/**
 * "later" leaves the game as it is on both sides: nothing is written, nothing is remembered, and the next sync asks
 * again (the player is busy on the table, or the game was opened while they decided).
 */
export type ConflictChoice = "keep-local" | "keep-remote" | "keep-both" | "later";
