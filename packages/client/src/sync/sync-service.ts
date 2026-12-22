/**
 * The app's device-sync service (issue #276, step 2): the one object every screen talks to. It owns the saved recovery
 * code and what is derived from it, the engine, the scheduler and the status store, and answers the player's actions
 * (set up, join, link another device, sync now, unlink, delete the cloud copy) with plain results, so a scene never
 * touches the API, the crypto or the engine.
 *
 * Plain TypeScript with everything outside it injected (`SyncServiceDeps`); `sync-wiring.ts` builds the one real
 * instance. A scene calls `setUp()`, `join(code)` and `isOn()` and needs nothing else to turn sync on.
 *
 * Conflicts: when both devices changed a game and neither log extends the other, the engine awaits the player. The
 * service queues each as a `PendingConflict` and hands it to the listener (the conflict overlay); with no listener it
 * waits in the queue. Unlinking, deleting the cloud copy or joining another space answers whatever is still queued with
 * "later": nothing is written on either side, and the game is asked about again at the next sync.
 *
 * Link changes (a join's commit, setting up, unlinking, deleting the cloud copy) run one at a time (`#linkLock`), and
 * each one that links or unlinks a space bumps `#linkGeneration`, so a join whose question was answered after another
 * change touched the link knows its preview is stale and changes nothing (`JoinChoice`).
 *
 * Across the app's tabs (Codex P1, PR #1403): the code in `localStorage` and the join's staging in IndexedDB are shared
 * by every tab, so each link change, and the startup recovery, also runs under one exclusive Web Lock
 * (`LINK_LOCK`, `LinkLocks`), held for the whole change, a replace's first sync and its commit included. A tab that
 * starts while another tab's replace runs waits for it before recovering anything, so it never settles a journal a live
 * tab still owns; a tab closed or killed mid-replace releases the lock, and the next link change or start in any tab
 * then recovers its journal. Before each link change a tab first settles a journal left that way and takes up the link
 * another tab left in storage (`#catchUp`), so a join answered meanwhile sees the change (`link-changed`) and a setup
 * never makes a second space. Where no lock can be requested, nothing destructive runs unlocked (fail closed): a link
 * change answers `unavailable`, past games' removal throws `SyncLockRefused` with nothing removed, the startup recovery
 * keeps sync off for the session (its journal stays for the next start) and an ordinary run is skipped. That covers a
 * browser's request failing and a browser without `navigator.locks` at all (`refusingLinkLocks`): every current
 * browser and every webview the app ships in has Web Locks, and a lease in `localStorage` cannot fence a tab that was
 * suspended past its expiry and then resumes, so there is no fallback lock (Codex P1, PR #1403). Play, on or offline,
 * never takes the lock and is unaffected. A link change dismisses this tab's open conflict questions ("later") before
 * it queues for the lock, refused or not, and questions asked while one is queued are answered "later" at once: the
 * run that asks holds the lock, so a link change waiting on its question would wait for ever.
 *
 * Ordinary sync runs take the same lock (`#runGuarded`) and, once they hold it, check the link in storage is the one
 * their engine was built for (`#fenced`): a tab whose link another tab changed stops its engine, takes up the stored
 * link (`#catchUp`) and syncs that, never the old space. A run started by a timer or a change does not wait: if another
 * tab holds the lock (a link change, or another tab's run) it is skipped and retried later; the Sync now button waits
 * (without blocking anything else). A tab's own link change aborts its waiting runs, and runs asked for while it is
 * queued or held are skipped and rerun once it ends, so a run never waits on a lock its own link change holds. The
 * replace's own first sync is the one run that already holds the lock (`#lockHeldByReplace`). Past games' removal
 * (`whileSyncPaused`) takes the lock as a link change does, so no other tab's run falls between its writes (Codex
 * P1, PR #1403).
 *
 * An account link (`sync/account/`) is a link like a code's: signing in (`linkAccount`) and out (`unlinkAccount`) are
 * link changes under the same lock, and the fence compares the whole stored link (`storedLinkKey`: the code, else the
 * account session's token and space), so a tab whose link another tab switched to or from an account stops syncing the
 * old space and takes up the stored link (PR #1423 review). A sign-in on a device that has saves asks what a join asks
 * (`accountJoinPreview`, issue #1159): "add" links as above, "replace" (`replaceWithAccount`) is a join's replace with an
 * account as the new link, staged and undone the same way.
 *
 * "Import a save file: replace the account's data" (`replaceSyncedSaves`) keeps the link and the sync state: a sync
 * completes first, this device's records are then overwritten, staged in the same journal (`OVERWRITE_PREFIX`), and the
 * next run pushes the difference, changed records and deletions, as any change. Until the local write is committed, a
 * failure or a closed app puts the device's records and sync state back (`#recoverOverwrite`).
 *
 * Every undo treats a saved game as one unit (`#undoReplace`): a game changed since the staging is left whole, and the
 * one it replaced comes back whole under a new id, so no log is ever made of two games' records.
 */
import { parseRecoveryCode } from "@mc/sync-worker/sync-protocol";
import { MAX_RECORD_BYTES, RECORD_ROW_OVERHEAD_BYTES, type SpaceInfo } from "@mc/sync-worker/sync-protocol";
import type { TransferFailure } from "../save-data/transfer-client.js";
import {
  clearAccountSession,
  loadAccountSession,
  reconcileAccountTransition,
  saveAccountSession,
  type StoredAccountSession,
} from "./account/account-session.js";
import {
  countDeviceSaves,
  hasDeviceSaves,
  isSyncedKey,
  joinPreviewOf,
  keysToReplace,
  savesFingerprint,
  type JoinPreview,
} from "./join-preview.js";
import { holdsItem, type MoveDevice, type MoveGuard } from "../account-move/move-guard.js";
import { modsNotedHere } from "../save-data/synced-mods.js";
import { SAVED_DATABASES } from "../save-data/databases.js";
import { dropSettingsOf } from "../save-data/synced-settings.js";
import { CLIENT_VERSION } from "../version.js";
import { onSaveDataChanged, type SaveDataChangeReason } from "./save-data-changed.js";
import * as syncApi from "./sync-api.js";
import type { SyncFailure, SyncResult } from "./sync-api.js";
import { forgetSpace, lastSpaceOf, rememberSpace } from "./last-space.js";
import { openRecord, sealRecord } from "./sync-records.js";
import {
  clearSyncCode,
  deriveCredentials,
  loadSyncCode,
  newRecoveryCode,
  saveSyncCode,
  type CodeStorage,
  type SyncCredentials,
} from "./sync-credentials.js";
import { defaultSyncApi, SyncEngine, type SyncEngineApi, type SyncRunResult } from "./sync-engine.js";
import { hashValue } from "./sync-local.js";
import {
  DELETED_HASH,
  MemoryReplaceStaging,
  type ReplaceStagingStore,
  type StagedRecord,
  type StagedReplace,
  type StagedWrite,
} from "./sync-replace-staging.js";
import {
  formatLinkCode,
  parseLinkCode,
  receiveSyncLink,
  receiveSyncLinkCode,
  sendSyncLink,
  type ReceiveLinkResult,
  type SendLinkResult,
  type SyncLinkAddress,
  type SyncLinkCode,
} from "./sync-link.js";
import {
  SyncScheduler,
  type EventSource,
  type ResumeSync,
  type SchedulerEngine,
  type Timers,
} from "./sync-scheduler.js";
import { OFF_STATUS, SyncStatusStore } from "./sync-status.js";
import type {
  ConflictChoice,
  GameConflict,
  LocalSaveData,
  LogicalRecord,
  ReplaceableLocalSaveData,
  SyncedEntry,
  SyncMeta,
  SyncStateStore,
} from "./sync-types.js";

/** What the service's own calls to the space need (the engine has its own, `SyncEngineApi`). */
export interface SyncServiceApi {
  readonly createSpace: (
    creds: SyncCredentials,
  ) => Promise<SyncResult<{ readonly info: SpaceInfo; readonly created: boolean }>>;
  readonly spaceInfo: (creds: SyncCredentials) => Promise<SyncResult<{ readonly info: SpaceInfo }>>;
  readonly deleteSpace: (creds: SyncCredentials) => Promise<SyncResult<object>>;
}

export const defaultServiceApi: SyncServiceApi = {
  createSpace: (creds) => syncApi.createSpace(creds),
  spaceInfo: (creds) => syncApi.spaceInfo(creds),
  deleteSpace: (creds) => syncApi.deleteSpace(creds),
};

/** The Web Locks API's `request`, as far as the service uses it (`navigator.locks`); injectable for tests. */
export interface LinkLocks {
  /**
   * Runs `callback` holding the lock `name`. `ifAvailable`: never waits, `callback(false)` runs at once when another
   * holder has it. `signal`: aborts a request still waiting (the promise rejects). Rejects without running `callback`
   * when the lock cannot be requested at all.
   */
  request<T>(
    name: string,
    options: { readonly ifAvailable?: boolean; readonly signal?: AbortSignal },
    callback: (granted: boolean) => Promise<T>,
  ): Promise<T>;
}

/** The lock every tab's link changes and startup recovery hold (`SyncService`). */
export const LINK_LOCK = "mc-sync-link";

/**
 * Where there are no Web Locks: every request rejects without running its callback, so whatever needs the tabs' lock
 * is refused rather than run unlocked (fail closed, `SyncService`).
 */
export const refusingLinkLocks: LinkLocks = {
  request: () => Promise.reject(new Error("Web Locks are not available")),
};

/** The browser's Web Locks, or null where it has none (the service then refuses what needs them). */
export function browserLinkLocks(): LinkLocks | null {
  const locks = (globalThis as { navigator?: { locks?: LockManager } }).navigator?.locks;
  if (!locks || typeof locks.request !== "function") return null;
  return {
    request: (name, options, callback) => locks.request(name, { ...options }, (lock) => callback(lock !== null)),
  };
}

export interface SyncServiceDeps {
  /** `localStorage`, where the recovery code is kept. */
  readonly storage: CodeStorage;
  readonly local: ReplaceableLocalSaveData;
  readonly state: SyncStateStore;
  /** A move to another account in progress (`account-move/`); absent: none ever is. */
  readonly move?: MoveGuard;
  /**
   * Where a join's "replace" sets aside what it deletes until the new space's first sync has pulled
   * (`sync-replace-staging.ts`). Defaults to memory, which survives a failed first sync but not a closed tab.
   */
  readonly replaceStaging?: ReplaceStagingStore;
  /**
   * The lock shared by the app's tabs (`LINK_LOCK`). Missing: the browser's (`browserLinkLocks`); null, or a browser
   * without Web Locks: every request is refused (`refusingLinkLocks`), so link changes and runs fail closed.
   */
  readonly locks?: LinkLocks | null;
  readonly describeGame?: (meta: unknown) => string | null;
  /** The card-pool fingerprint (`POOL_VERSION`) sealed into every record this build writes. */
  readonly contentVersion?: string;
  readonly api?: SyncServiceApi;
  readonly engineApi?: SyncEngineApi;
  readonly sendLink?: (recoveryCode: string) => Promise<SendLinkResult>;
  readonly receiveLink?: (link: SyncLinkAddress) => Promise<ReceiveLinkResult>;
  readonly receiveLinkCode?: (typed: SyncLinkCode) => Promise<ReceiveLinkResult>;
  /**
   * Whether a game is on the table. A conflict about another game is not put to the player mid-game: it is answered
   * "later" at once, the run goes on, and `hasHeldConflicts()` says one is waiting for them to leave the table.
   */
  readonly onTable?: () => boolean;
  /** The stored account link's credentials (`sync/account/`), read at boot: no Clerk, no network. */
  readonly accountCredentials?: () => Promise<SyncCredentials | null>;
  /**
   * Signs this device out of the account (the account service's `signOut(true)`: the stored session is cleared, the
   * Worker told best-effort, saves kept). Unlinking or joining another space while account-linked goes through it, so
   * the next start does not link the account again. Optional: without it the stored session is still cleared here.
   * `token` is the session's, read before this service cleared it: an account service built after the clear (the
   * Account page never opened in this tab) has no session of its own left to revoke.
   */
  readonly signOutAccount?: (token: string) => Promise<void>;
  /**
   * Asks the Worker whether the stored account session still stands (`GET /auth/devices`; a 401 signs this device out
   * quietly: session cleared, saves kept, sync off). Called after an account-linked run answers "no such space", which
   * is how a revoked session reads on the sync routes. Never imports Clerk.
   */
  readonly checkAccountSession?: () => Promise<void>;
  readonly newCode?: () => string;
  readonly derive?: (code: string) => Promise<SyncCredentials>;
  readonly onSaveDataChanged?: (listener: (reason: SaveDataChangeReason) => void) => () => void;
  readonly document?: EventSource & { readonly visibilityState: string };
  readonly window?: EventSource;
  /** The native app's resume and pause (`platform/app-state.ts`), for the scheduler. */
  readonly appState?: (listener: (active: boolean) => void) => () => void;
  readonly timers?: Timers;
  readonly now?: () => number;
}

/**
 * What `linkAccount` answers: linked, the tabs' lock refused (nothing changed), the browser has no Web Locks at all (so
 * it can never link one safely), or another link stored meanwhile.
 */
export type AccountLinkResult = "linked" | "unavailable" | "no-locks" | "superseded" | "recovery-pending";

/** What signing in to an account would mix (`accountJoinPreview`): null when there is nothing to ask about. */
export type AccountPreviewResult = ServiceResult<{ readonly question: AccountJoinQuestion | null }>;

/** What the question showed: an answer to it stands only while both sides are still as they were. */
export interface AccountJoinQuestion {
  readonly preview: JoinPreview;
  /** Null: the account's space is not made yet. */
  readonly space: SpaceInfo | null;
  /**
   * The account holds no game, campaign, deck or kept progress (no space yet, or one with settings or deletions only),
   * so "replace" leaves this device with no saves. Proven, never guessed from the space's size: absent when it holds
   * some, or could not be told.
   */
  readonly accountEmpty?: true;
  /** A move to another account is under way (`MoveGuard`): there is nothing to ask, only "replace" applies. */
  readonly mustReplace?: true;
  /** This device's saves then (`savesFingerprint`). */
  readonly saves: string;
}

/** Why a service call failed, in the words a screen has wording for (`view/sync-model.ts`). */
export type SyncServiceFailure =
  | SyncFailure
  /** The typed code isn't 25 letters and digits. */
  | { readonly kind: "invalid-code" }
  /** A well-formed code that no synced saves belong to. */
  | { readonly kind: "wrong-code" }
  /** The link's room failed: expired, used, unreachable, damaged. */
  | { readonly kind: "link"; readonly failure: TransferFailure }
  /** This browser can't keep the code (storage refused) or can't encrypt. */
  | { readonly kind: "storage" }
  | { readonly kind: "not-on" }
  /** This browser has no Web Locks, so an account can't be linked here (`replaceWithAccount` only). */
  | { readonly kind: "no-locks" }
  /**
   * This device's saves are not all back after a replace that failed (`#recoveryPending`): no account is linked until
   * the next start restores them (`accountJoinPreview`, `replaceWithAccount`).
   */
  | { readonly kind: "recovery-pending" }
  /** The player chose not to join when asked what to do with this device's saves (`JoinOptions.onExisting`). */
  | { readonly kind: "cancelled" }
  /**
   * A move to another account is under way (issue #1159) and this device holds saves not proven to be in the account
   * last used, has a game open or syncs by recovery code: nothing is replaced and nothing is uploaded.
   */
  | { readonly kind: "move-unproven" }
  /**
   * The player answered the join question, but the link changed while they were choosing (another join, a setup, an
   * unlink, the cloud copy deleted): the answer was about a device and a space no longer at stake, so nothing changed.
   */
  | { readonly kind: "link-changed" }
  /**
   * A replace found a save edited (another tab, this one) between its snapshot and its delete: it left that save, undid
   * the rest and linked the old space again, as if it had never run.
   */
  | { readonly kind: "saves-changed" }
  /**
   * A replace's first sync could not read some of the space's records (they would not decrypt): the replace was undone
   * and this device's saves kept, rather than trading them for an incomplete copy.
   */
  | { readonly kind: "replace-incomplete" }
  /**
   * A replace's first sync found records of the space that another device's newer build wrote (a newer database
   * version, a store this build lacks): this build cannot use them, so the replace was undone and this device's saves
   * kept. Updating the game, then joining again, brings them in.
   */
  | { readonly kind: "replace-needs-update" }
  | { readonly kind: "error"; readonly message: string };

/**
 * What to do with this device's saves when the space being joined already holds saves too (issue #1159):
 *  - "merge" keeps both: the first sync pulls the space's records and pushes this device's.
 *  - "replace" deletes this device's synced records first (never the game open on it, nor its campaign's runs and
 *    its seats' decks: `keysToReplace`), so the space's arrive alone.
 *  - "cancel" joins nothing and changes nothing.
 *
 * After the choice, the join waits for any other link change in progress, then, if the link changed for any reason
 * since the join began (another join, a setup, an unlink, the cloud copy deleted), answers `link-changed` and changes
 * nothing: the question described a device and a space that are no longer the ones at stake. (Another join that
 * linked this very space answers ok: there is nothing left to do.) Otherwise a merge or a replace runs in this order,
 * each step
 * only once the one before it succeeded:
 *  1. Storage check: the new code is written to storage and the old one (or none) put back at once. A browser that
 *     refuses either write answers `storage` with nothing changed: no record deleted, the old link kept and still
 *     syncing (if the old code could not be put back, storage is cleared rather than left naming the new space).
 *  2. The old space's runs stop (a run in progress is waited out) and its sync state is read, for a rollback. Nothing
 *     is cleared yet. A sync state that can't be read stops the join here (`storage`), with the old space linked again
 *     and nothing changed: a rollback without it would relink the old space with no history, and its next sync would
 *     merge as a fresh device and could overwrite edits not yet pushed (Codex review, PR #1403).
 *  3. What the join will change is staged durably (`ReplaceStagingStore`), before any of it changes: the old code and
 * the sync state read at step 2 and, for a replace, one snapshot of the records it will delete, of the ones it keeps
 *     that the first sync may still overwrite (`protected`: the open game's campaign runs and seats' decks), and of
 *     every key the device holds (each staged record with its hash). A replace runs steps 3 and 4 with no sync run and
 * no past game's removal in progress (`#replace`). A merge onto a device with no old link has nothing to lose and
 * stages nothing (it deletes no
 *     record, so only the old link is ever at stake). A staging write that fails stops the join here with the old
 *     space linked again and nothing changed.
 *  4. The old space is left: its code and sync state are cleared. Nothing is pushed to it, so it keeps every record.
 *     Replace only: the records staged at step 3 are deleted (`keysToReplace`: never the game open on this device, its
 *     campaign's runs or its seats' decks), each only if it still holds its staged value (`deleteUnchanged`); one
 *     edited since the snapshot is left and the replace undone (`saves-changed`). The new space's first sync then only
 *     pulls: a record gone here has no state entry, so no deletion is pushed.
 *  5. The new code is saved and the first sync started. A merge answers ok here (the status shows the sync) and drops
 *     its staging. A replace waits for that first sync (a conflict it raises is the player's to answer first) and
 *     answers ok only once it succeeded and was checked, then marks the staging committed and drops it. That sync
 *     only pulls (`pullOnly`): it sends the space nothing, so a replace that fails or is cut off leaves the space as
 *     it was, since a rollback could not undo a write another device may already have pulled (Codex review, PR
 *     #1403). What the replace kept (the open game, its campaign runs and seats' decks) goes up with the next
 *     ordinary run after the commit. That sync must find the space the question showed: it creates none, and a space
 *     gone or recreated since (seen by a page of changes or the lookup) fails it (`not-found`), as does a record of
 *     the space it could not read or a game the space holds only part of (an upload cut off mid-way), both
 *     `replace-incomplete`, or a record that a newer build wrote and this one cannot use (`replace-needs-update`).
 * If step 4 or 5 fails (for a replace, also a first sync that fails: offline, the service down, a rate limit), the
 * records step 4 deleted are written back from the snapshot, each only where its key is gone or still holds exactly
 * what the first sync wrote there (as recorded): a value the player changed meanwhile (another tab) is newer than the
 * snapshot and stays (Codex review, PR #1403). Any record the failed first sync wrote that the device
 * did not hold before is deleted again (so none of the new space's records is pushed to the old one), the old space's
 * sync state read at step 2 is put back, the old space (if any) is linked again and the staging dropped; the join
 * answers the failure (`error`, `storage`, or the first sync's, a `retry-later` read as `unavailable`). With its state
 * back, the old space's next sync pushes this device's edits it had not pushed yet, rather than letting the space's
 * older copies overwrite them. What the first sync wrote is known exactly: each write is recorded in the staging, with
 * the hash of the value written, before it is applied (`#recordingLocal`), and the undo deletes only those records that
 * still hold that value. A record the player made meanwhile (another tab, or after a restart), or one the sync wrote
 * that they changed since, stays (Codex review, PR #1403). If the write-back, the sync state's restore or relinking the
 * old space (saving its code, deriving its keys) fails, the staging stays (it holds the only copy of those records and
 * of the old state), the device stays unlinked with its sync
 * state clear, this session links nothing more, and the next start retries the undo. Records a replace kept (the open
 * game's campaign and decks) are put back the same way where the failed first sync wrote or deleted them (deletes are
 * recorded too), and only while they still hold what it left there.
 *
 * A join the app never finished (closed or killed after step 3) is settled at the next `start()` from the staging, by
 * how far it got: the old code still saved means nothing was left yet (or a rollback finished), and the staging is
 * only dropped; a replace marked committed, or the new code saved by a merge, was done (only dropped); otherwise (no
 * code saved, or a replace never committed, even with a finished first sync) it is undone as above:
 * the staged records written back where their keys are gone or hold what the new space's sync wrote there (the device
 * is going back to the old space, and those copies belong to the new one), never over a value changed since, the other
 * records the first sync wrote (as recorded) deleted, the old code and sync state put back, and the staging dropped. If
 * the write-back, the restore or saving the old code fails, or the staging can't even be read, sync stays off for that
 * session, the staging stays, and link changes are
 * refused (`storage`), so the next start tries again.
 */
export type JoinChoice = "merge" | "replace" | "cancel";

export interface JoinOptions {
  /**
   * Asked only when both this device has synced saves and the space is not empty, after the space is found and before
   * anything changes (a current sync is still running). Without it a join merges, as before.
   */
  readonly onExisting?: (preview: JoinPreview) => Promise<JoinChoice>;
}

export type ServiceResult<T = object> =
  | ({ readonly ok: true } & T)
  | { readonly ok: false; readonly failure: SyncServiceFailure };

/** A game the player must decide about, and the one way to answer it. */
export interface PendingConflict {
  readonly conflict: GameConflict;
  /** Answers once; later calls are ignored. "keep-both" on a campaign game is refused (`conflict.campaign`). */
  readonly answer: (choice: ConflictChoice) => void;
}

/** The link as `holdingLink` hands it to its work. */
export interface HeldLink {
  /** The linked account's space; null when this device is not linked to an account. */
  readonly spaceId: string | null;
  /** One sync run; null when not linked. */
  sync(): Promise<SyncRunResult | null>;
  /** What the sync state knows to be in the space. */
  entries(): Promise<ReadonlyMap<string, SyncedEntry>>;
  /** The space read back from the service: each live record's hash by logical key. One that won't open is left out. */
  spaceHashes(): Promise<SyncResult<{ readonly hashes: ReadonlyMap<string, string> }>>;
}

export type HoldingLinkResult<T> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly reason: "busy" | "no-locks" | "storage" };

/**
 * Why `replaceSyncedSaves` or `previewSyncedReplace` did not go through. Nothing was changed, except with
 * `recovery-pending`: a failed write could not be undone at once, and the next start of the app restores the saves.
 */
export type ReplaceSavesFailure =
  | "offline"
  | "busy"
  | "game-open"
  /** Nothing can tell whether another page of the game is open. */
  | "unknown-pages"
  /** The saves are no longer those the player was shown, or changed while the replace was writing. */
  | "saves-changed"
  /** The result would not fit the account's space. */
  | "too-large"
  | "storage"
  | "recovery-pending"
  | "failed";

/** What a replace writes; the service owns the order, the journal and the sync. */
export interface ReplaceSavesWork<T> {
  /**
   * Whether another page of the game is open: it holds saves in memory and would write them back. Null where nothing
   * can tell.
   */
  readonly otherPagesOpen: () => Promise<boolean | null>;
  /**
   * The records to write and delete, given this device's records as they are after a completed sync. Campaign rows
   * carry no local token, and a game's meta its `logHash`, as a snapshot reads them.
   */
  readonly plan: (current: readonly LogicalRecord[]) => Promise<ReplaceChanges>;
  /** Writes what sync does not carry (online copies), once the rest is committed. Must not throw. */
  readonly finish: () => Promise<T>;
}

export interface ReplaceChanges {
  readonly write: readonly { readonly key: string; readonly value: unknown }[];
  readonly deleted: readonly string[];
}

/** What a replace would start from, for the question the player answers. */
export type ReplacePreview =
  | {
      readonly ok: true;
      /** This device's records after a completed sync: what the account holds, online copies aside. */
      readonly records: readonly LogicalRecord[];
      /** Campaign runs of the account held here only as an online copy (`SyncedEntry.kept`): a replace deletes them. */
      readonly heldRuns: number;
      /** What the player is being shown, for `replaceSyncedSaves` to check it against. */
      readonly shown: string;
    }
  | { readonly ok: false; readonly reason: ReplaceSavesFailure };

export type ReplaceSavesResult<T> =
  | {
      readonly ok: true;
      readonly value: T;
      /** The account has it all too. False: this device is done, and a later sync sends the rest. */
      readonly uploaded: boolean;
    }
  | { readonly ok: false; readonly reason: ReplaceSavesFailure };

/** What a replace found once it was sure of the account (`#readyToReplace`). */
interface ReplaceReady {
  readonly ok: true;
  readonly link: string;
  readonly current: readonly LogicalRecord[];
  readonly changes: ReplaceChanges;
  readonly heldRuns: number;
  readonly shown: string;
}

/** A journal record holding an online copy a replace puts the file's own run over (`ReplaceableLocalSaveData`). */
const COPY_PREFIX = "copy:";

const GAME_RECORD = /^game:(.+):(?:meta|baseline|log:\d+)$/;
const gameOfKey = (key: string): string | null => GAME_RECORD.exec(key)?.[1] ?? null;

/** A replaced game brought back beside the one that changed since: a game of its own, in no campaign. */
function standalone(records: readonly { readonly key: string; readonly value: unknown }[]) {
  return records.map(({ key, value }) =>
    key.endsWith(":meta")
      ? { key, value: { ...(value as object), campaignId: null, campaignNodeId: null } }
      : { key, value },
  );
}

/**
 * Marks a journal of `replaceSyncedSaves` (`StagedReplace.next`, before the link it was made under): the link does not
 * change, so none of a join's recovery rules apply to it.
 */
const OVERWRITE_PREFIX = "overwrite:";

/** A hash no value has: the entry reads as changed here, so this device's record (or its absence) is pushed. */
const REPLACED_HASH = "replaced";

type Unsubscribe = () => void;

export class SyncService {
  readonly status: SyncStatusStore;
  readonly #d: SyncServiceDeps;
  readonly #api: SyncServiceApi;
  readonly #staging: ReplaceStagingStore;
  readonly #locks: LinkLocks;
  /** The browser has no Web Locks (`refusingLinkLocks`): every link change is refused, for good. */
  readonly #noLocks: boolean;
  readonly #scheduler: SyncScheduler;
  #code: string | null;
  /** An account link (`sync/account/`): a device session instead of a recovery code. */
  #account: SyncCredentials | null = null;
  #engine: SchedulerEngine | null = null;
  #inFlight: Promise<unknown> | null = null;
  readonly #conflictListeners = new Set<(pending: PendingConflict) => void>();
  readonly #queue: PendingConflict[] = [];
  readonly #appliedListeners = new Set<() => void>();
  readonly #changeListeners = new Set<() => void>();
  readonly #resumeListeners = new Set<(checking: boolean) => void>();
  #started = false;
  /** The engine's own run behind `#engine`'s guarded `sync`, with the link it was built for (`linkKeyOf`). */
  #inner: { readonly link: string; readonly run: () => Promise<SyncRunResult> } | null = null;
  /** Link changes of this tab queued or running (`#exclusiveLink`); runs are skipped while any is. */
  #linkOps = 0;
  /** Aborts of the runs waiting for the tabs' lock, so this tab's own link change never waits behind them. */
  readonly #lockWaiters = new Set<AbortController>();
  /** A run was skipped for this tab's own link change: it is rerun when the last one ends. */
  #rerunAfterLink = false;
  /** True while the replace's first sync runs: it holds the tabs' lock already (`#replace`), so it takes none. */
  #lockHeldByReplace = false;
  #held = false;
  /** Bumped by every link or unlink (`#link`, `#quiesce`), so a join can tell its question went stale. */
  #linkGeneration = 0;
  /**
   * A join's records could not be written back after it failed (in this session or at start): its staging stays for
   * the next start, and until then this session links nothing (`setUp` and `join` answer `storage`), so a new join
   * can't overwrite that staging.
   */
  #recoveryPending = false;
  /** A replaced recovery code a cancelled sign-in could not put back (`unrestoredRecoveryCode`). */
  #unrestoredCode: string | null = null;
  /**
   * While a replace's first sync runs: what it has written so far, each recorded in the staging before it is applied
   * (`#recordingLocal`), so an undo deletes only those records. Null at any other time.
   */
  #replaceWrites: Map<string, string> | null = null;
  /**
   * While a replace's first sync runs: the space the player saw in the join question. That sync must find this very
   * space (same epoch), never create one or pass a recreated one (`#install`'s guarded API). Null at any other time.
   */
  #replaceSpace: SpaceInfo | null = null;
  /** While a replace's first sync runs: its staging's operation, which every recorded write names. */
  #replaceOperation: string | null = null;
  /**
   * The tail of the local save changes that must not interleave: a replace's snapshot, staging and delete, and a past
   * game's removal (`whileSyncPaused`). Each waits for the one before it (`#exclusiveLocal`).
   */
  #localLock: Promise<unknown> = Promise.resolve();
  /** The tail of the link changes queued so far: each waits for the one before it (`#exclusiveLink`). */
  #linkLock: Promise<unknown> = Promise.resolve();

  constructor(deps: SyncServiceDeps) {
    this.#d = deps;
    this.#api = deps.api ?? defaultServiceApi;
    this.#staging = deps.replaceStaging ?? new MemoryReplaceStaging();
    this.#locks = (deps.locks === undefined ? browserLinkLocks() : deps.locks) ?? refusingLinkLocks;
    this.#noLocks = this.#locks === refusingLinkLocks;
    this.status = new SyncStatusStore(OFF_STATUS);
    this.#code = loadSyncCode(deps.storage);
    this.#scheduler = new SyncScheduler({
      engine: () => this.#engine,
      status: this.status,
      onSaveDataChanged: deps.onSaveDataChanged ?? onSaveDataChanged,
      ...(deps.document ? { document: deps.document } : {}),
      ...(deps.window ? { window: deps.window } : {}),
      ...(deps.appState ? { appState: deps.appState } : {}),
      ...(deps.timers ? { timers: deps.timers } : {}),
      ...(deps.now ? { now: deps.now } : {}),
    });
  }

  /** Whether this device is linked to a sync space (a saved recovery code), before or after the engine is up. */
  isOn(): boolean {
    return this.#code !== null || this.#account !== null;
  }

  /** Whether the link is a recovery code (an account link has none to show or hand on). */
  hasRecoveryLink(): boolean {
    return this.#code !== null;
  }

  /** Whether the link is an account's (a device session, no recovery code). */
  hasAccountLink(): boolean {
    return this.#account !== null;
  }

  /**
   * Signed in to an account: replaces any recovery-code link and starts syncing with the account's space. A link change
   * like any other (`#exclusiveLink`), under the tabs' lock, so every other tab's next run sees the new link and stops
   * syncing the old one (`#fenced`). Links only the session stored now: one a newer sign-in (here or in another tab)
   * replaced, or a cancelled sign-in cleared, is not linked. `expectedCode`: the recovery code the player agreed to
   * replace (null: none); a different code stored since (another tab's join) is not replaced, and the session, still
   * marked `pendingReplace` beside it, is dropped so no later start finishes a switch nobody agreed to. Missing: not
   * checked. The code a `pendingReplace` session replaces is dropped here, under the lock (`reconcileAccountTransition`).
   * Answers whether it linked: `unavailable` when the tabs' lock could not be requested (nothing changed), `superseded`
   * when the link stored now is not the one this sign-in was for, `recovery-pending` when a failed replace's saves are
   * still to come back: linked now, the next start would restore them under the account and merge them unasked.
   */
  linkAccount(creds: SyncCredentials, expectedCode?: string | null): Promise<AccountLinkResult> {
    this.#answerQuestionsLater();
    return this.#exclusiveLink<AccountLinkResult>(
      async () => {
        const storage = this.#d.storage;
        if (loadAccountSession(storage)?.token !== creds.token) return "superseded";
        if (this.#recoveryPending) return "recovery-pending";
        const code = loadSyncCode(storage);
        if (expectedCode !== undefined && code !== null && code !== expectedCode) {
          clearAccountSession(storage);
          return "superseded";
        }
        // A marker naming a code other than the stored one drops the session (`reconcileAccountTransition`).
        if (reconcileAccountTransition(storage) !== null) return "superseded";
        // `#catchUp` usually engages the session just stored before this runs, but clears no state and starts no sync, so
        // the link is always made afresh. State left by a sign-out the app never finished is of this same space: trusted,
        // it would push everything removed here while signed out as deletions from the account.
        await this.#quiesce();
        clearSyncCode(storage);
        this.#code = null;
        await this.#clearState();
        this.#account = creds;
        this.#install(creds);
        // Linked again: what was noted at the last sign-out is out of date.
        await this.#dropLeftNote();
        for (const listener of [...this.#changeListeners]) listener();
        // The first sync runs once this change ends: a run asked for while it holds the lock is skipped.
        this.#rerunAfterLink = true;
        return "linked";
      },
      true,
      () => (this.#noLocks ? "no-locks" : "unavailable"),
    );
  }

  /**
   * What linking the account of `creds` would mix, asked before anything of the sign-in is stored (issue #1159): a
   * question only when this device holds saves (`hasDeviceSaves`) and so does the account's space: one with only
   * settings or deleted records has nothing to stand in for this device's games. A space not made yet is empty.
   * Changes nothing on either side. A space or a device that can't be read is a failure, so the caller never links without having asked. The device
   * is read first, under the link lock (never half-way through a start's recovery or another tab's replace), and one
   * without saves needs no request.
   */
  async accountJoinPreview(creds: SyncCredentials): Promise<AccountPreviewResult> {
    // A conflict question holds the lock until it is answered.
    this.#answerQuestionsLater();
    const local = await this.#exclusiveLink<ServiceResult<{ readonly records: readonly LogicalRecord[] }>>(
      async () => {
        if (this.#recoveryPending) return RECOVERY_PENDING;
        try {
          return { ok: true, records: await this.#d.local.snapshot() };
        } catch (error) {
          const message = error instanceof Error ? error.message : String(error);
          return { ok: false, failure: { kind: "error", message } };
        }
      },
      true,
      () => (this.#noLocks ? NO_LOCKS : UNAVAILABLE),
    );
    if (!local.ok) return local;
    // Saves last synced with another account (issue #1159): never sent to this one unasked, even when it holds nothing.
    const last = lastSpaceOf(this.#d.storage);
    const switched = last !== null && last !== creds.spaceId;
    let move: Awaited<ReturnType<MoveGuard["replacing"]>> = null;
    try {
      if (switched) move = await this.#moveVerdict(last, creds.spaceId, local.records);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      return { ok: false, failure: { kind: "error", message } };
    }
    if (move === "refuse") return { ok: false, failure: { kind: "move-unproven" } };
    if (!move && !hasDeviceSaves(countDeviceSaves(local.records))) return { ok: true, question: null };
    // One dropped request is asked again: the caller's sign-in code is spent, so a failure costs a whole new sign-in.
    const found = await twice(() => this.#api.spaceInfo(creds));
    if (!found.ok && found.failure.kind !== "not-found") return found;
    const space = found.ok ? found.info : null;
    let accountEmpty = space === null || space.cursor === 0;
    if (!move && !accountEmpty) {
      const holds = await this.#spaceHoldsSaves(creds);
      // A switch of accounts asks either way: unread, the space counts as holding saves.
      if (!holds.ok && !switched) return holds;
      accountEmpty = holds.ok && !holds.saves;
    }
    if (!move && !switched && accountEmpty) return { ok: true, question: null };
    const preview = joinPreviewOf(local.records, space ?? { bytes: 0 });
    const saves = savesFingerprint(local.records);
    const flags = {
      ...(accountEmpty ? { accountEmpty: true as const } : {}),
      ...(move ? { mustReplace: true as const } : {}),
    };
    return { ok: true, question: { preview, space, saves, ...flags } };
  }

  async #moveVerdict(
    last: string,
    space: string,
    records: MoveDevice["records"],
  ): Promise<Awaited<ReturnType<MoveGuard["replacing"]>>> {
    const move = this.#d.move;
    if (!move) return null;
    return move.replacing(last, space, {
      records,
      openGameId: this.#d.local.openGameId(),
      ownMods: modsNotedHere(this.#d.storage),
      linkedByCode: loadSyncCode(this.#d.storage) !== null,
    });
  }

  /** Whether a space holds a game, campaign, deck or kept progress; a record that can't be opened counts as one. */
  async #spaceHoldsSaves(creds: SyncCredentials): Promise<SyncResult<{ readonly saves: boolean }>> {
    const api = this.#d.engineApi ?? defaultSyncApi;
    let since = 0;
    for (;;) {
      const from = since;
      const got = await twice(() => api.changes(creds, from));
      if (!got.ok) return got.failure.kind === "not-found" ? { ok: true, saves: false } : got;
      for (const { key, data, deleted } of got.changes.records) {
        if (deleted || data === undefined) continue;
        try {
          if (hasDeviceSaves(countDeviceSaves([await openRecord(creds, key, data)]))) return { ok: true, saves: true };
        } catch {
          return { ok: true, saves: true };
        }
      }
      if (!got.changes.more || got.changes.cursor <= since) return { ok: true, saves: false };
      since = got.changes.cursor;
    }
  }

  /**
   * Signed in to an account, with the account's saves to stand in for this device's (`JoinChoice` "replace", whose steps
   * and undo this shares). `session` is stored only here, once the replace is staged and the old link left: stored any
   * sooner, a start after a crash (or another tab) would link the account and merge. `expectedCode` is the recovery code
   * the player agreed to replace (null: none), `asked` what the question showed. Any other link stored since answers
   * `link-changed`, and a save made or changed since (a game played in another tab) `saves-changed`, with nothing
   * changed: the player agreed to lose only what they were shown. A failure leaves the device, its saves and its old link as they were.
   */
  replaceWithAccount(
    session: StoredAccountSession,
    creds: SyncCredentials,
    expectedCode: string | null,
    asked: Pick<AccountJoinQuestion, "space" | "saves">,
  ): Promise<ServiceResult> {
    this.#answerQuestionsLater();
    return this.#exclusiveLink<ServiceResult>(
      async () => {
        if (this.#recoveryPending) return RECOVERY_PENDING;
        const stored = storedLinkKey(this.#d.storage);
        if (stored !== (expectedCode === null ? null : `code:${expectedCode}`)) {
          return { ok: false, failure: { kind: "link-changed" } };
        }
        let proven: ((records: MoveDevice["records"]) => Promise<boolean>) | undefined;
        try {
          const records = await this.#d.local.snapshot();
          if (savesFingerprint(records) !== asked.saves) {
            return { ok: false, failure: { kind: "saves-changed" } };
          }
          const last = lastSpaceOf(this.#d.storage);
          if (last !== null && last !== creds.spaceId) {
            const verdict = await this.#moveVerdict(last, creds.spaceId, records);
            if (verdict === "refuse") return { ok: false, failure: { kind: "move-unproven" } };
            // Asked again of the snapshot the delete works from: a save made meanwhile is not proven.
            if (verdict === "replace") {
              proven = async (now) => (await this.#moveVerdict(last, creds.spaceId, now)) !== "refuse";
            }
          }
        } catch (error) {
          const message = error instanceof Error ? error.message : String(error);
          return { ok: false, failure: { kind: "error", message } };
        }
        // An account with no space yet gets an empty one, so the replace has a space to hold its first sync to.
        let space = asked.space;
        if (space === null) {
          const made = await this.#api.createSpace(creds);
          if (!made.ok) return made;
          space = made.info;
        }
        const previous = this.#code;
        let kept: KeptSyncState | null = null;
        if (previous !== null) {
          await this.#quiesce();
          kept = await this.#readState();
          if (kept === null) {
            await this.#relink(previous);
            return STORAGE_FAILURE;
          }
        }
        const link = (): boolean => this.#linkSession(session, creds);
        const replaced = await this.#replace(creds, linkKeyOf(creds), previous, kept, space, link, proven);
        if (replaced.ok) {
          rememberSpace(this.#d.storage, creds.spaceId);
          await this.#dropLeftNote();
        }
        // Undone only in part: the rest waits in the staging for the next start, so "kept as it was" would be untrue.
        return !replaced.ok && this.#recoveryPending ? RECOVERY_PENDING : replaced;
      },
      true,
      () => (this.#noLocks ? NO_LOCKS : UNAVAILABLE),
    );
  }

  /** Stores an account session and brings its engine up, with no sync yet. `false` when it could not be kept. */
  #linkSession(session: StoredAccountSession, creds: SyncCredentials): boolean {
    if (!saveAccountSession(this.#d.storage, session)) return false;
    this.#linkGeneration++;
    this.#account = creds;
    this.#install(creds);
    for (const listener of [...this.#changeListeners]) listener();
    return true;
  }

  /**
   * Signed out of the account (`token`'s session; missing: whichever is linked): stops syncing here, under the tabs'
   * lock. Local saves stay. `restoreCode`: the recovery code a cancelled sign-in replaced, linked again, unless another
   * link has been stored since (a newer sign-in, another tab's join), which stands.
   */
  unlinkAccount(token?: string, restoreCode?: string | null): Promise<void> {
    this.#answerQuestionsLater();
    return this.#exclusiveLink(
      async () => {
        const storage = this.#d.storage;
        // `#catchUp` has run: a session the account service already cleared is no longer linked here.
        if (this.#account !== null && (token === undefined || this.#account.token === token)) {
          await this.#stopSyncing();
        }
        if (storedLinkKey(storage) !== null) return;
        await this.#clearState();
        if (!restoreCode) return;
        if (!this.#recoveryPending && saveSyncCode(storage, restoreCode) && loadSyncCode(storage) === restoreCode) {
          await this.#takeUpStoredLink();
          for (const listener of [...this.#changeListeners]) listener();
          this.#rerunAfterLink = true;
          return;
        }
        clearSyncCode(storage);
        // Not put back (storage refused it, or a join's undo is pending): never dropped silently. The status names it,
        // whatever later statuses say, until a join or setup succeeds, so the player can note it and join with it again.
        this.#unrestoredCode = restoreCode;
        this.status.keepUnrestoredCode(restoreCode);
        this.status.set({ state: "error", lastSyncedAt: null });
      },
      true,
      () => undefined,
    );
  }

  /**
   * The recovery code a cancelled sign-in replaced and could not link again (`unlinkAccount`), kept for this session so
   * it is not lost (the status line shows it too); null when there is none, or once a join or setup succeeded.
   */
  unrestoredRecoveryCode(): string | null {
    return this.#unrestoredCode;
  }

  /** The saved recovery code (ungrouped), for "Show recovery code"; null when sync is off. */
  recoveryCode(): string | null {
    return this.#code;
  }

  /**
   * Boot: undoes a join's replace the app never finished (`JoinChoice`), derives the saved code's credentials and
   * starts
   * syncing. Safe to call once; a damaged code reads as off.
   */
  async start(): Promise<void> {
    if (this.#started) return;
    this.#started = true;
    let dropped: string | null = null;
    await this.#exclusiveLink(
      async () => {
        // A crash mid code-to-account switch is finished first, under the lock, so no tab is mid-way through it. A
        // switch whose agreed code was replaced since is dropped instead, and its session revoked below.
        dropped = reconcileAccountTransition(this.#d.storage)?.dropped ?? null;
        // Another tab may have changed the link while this one waited for the lock: start from what is stored now.
        const stored = loadSyncCode(this.#d.storage);
        if (stored !== this.#code) {
          this.#code = stored;
          this.#linkGeneration++;
        }
        await this.#recoverReplace();
        // An unlink the app never finished may have left its sync state, which would be trusted if a crash then came
        // between a new sign-in to the same space being stored and linked (`linkAccount`).
        if (!this.#recoveryPending && storedLinkKey(this.#d.storage) === null) await this.#clearState();
      },
      false,
      // The lock could not be requested: whether another tab's join is mid-way is unknown, so nothing is recovered or
      // synced this session (its journal, if any, stays for the next start).
      () => this.#holdForRecovery(),
    );
    // Best effort, never waited on: the account service's sign-out queues a sync unlink behind this start's lock.
    const revoke = this.#d.signOutAccount;
    if (dropped !== null && revoke) void revoke(dropped).catch(() => undefined);
    if (this.#code !== null && this.#engine === null) {
      try {
        await this.#engageWith(this.#code);
      } catch {
        // WebCrypto is missing: sync stays off for this session, the code stays saved.
        this.#engine = null;
      }
    } else if (this.#d.accountCredentials && !this.#recoveryPending) {
      try {
        const creds = await this.#d.accountCredentials();
        if (creds) {
          this.#account = creds;
          this.#install(creds);
        }
      } catch {
        this.#engine = null;
      }
    }
    this.#scheduler.start();
  }

  /** Turns sync on with a fresh recovery code. Nothing is saved when the space can't be created. */
  setUp(): Promise<ServiceResult<{ readonly recoveryCode: string }>> {
    return this.#exclusiveLink(
      () => this.#setUp(),
      true,
      () => UNAVAILABLE,
    ).then((result) => this.#settledUnrestored(result));
  }

  /** A join or setup that succeeded links a code the player has in hand: a code not restored earlier is let go. */
  #settledUnrestored<T extends ServiceResult<object>>(result: T): T {
    if (result.ok && this.#unrestoredCode !== null) {
      this.#unrestoredCode = null;
      this.status.keepUnrestoredCode(null);
    }
    return result;
  }

  async #setUp(): Promise<ServiceResult<{ readonly recoveryCode: string }>> {
    if (this.#code !== null) return { ok: true, recoveryCode: this.#code };
    if (this.#recoveryPending) return STORAGE_FAILURE;
    const code = (this.#d.newCode ?? newRecoveryCode)();
    let creds: SyncCredentials;
    try {
      creds = await (this.#d.derive ?? deriveCredentials)(code);
    } catch {
      return { ok: false, failure: { kind: "unsupported" } };
    }
    const created = await this.#api.createSpace(creds);
    if (!created.ok) return created;
    return this.#adopt(creds).then((ok) => (ok ? { ok: true, recoveryCode: creds.recoveryCode } : STORAGE_FAILURE));
  }

  /**
   * Joins the space a typed recovery code belongs to. A code no space belongs to is `wrong-code`: nothing is created.
   */
  async join(recoveryCode: string, options: JoinOptions = {}): Promise<ServiceResult> {
    const code = parseRecoveryCode(recoveryCode);
    if (!code) return { ok: false, failure: { kind: "invalid-code" } };
    if (this.#code === code) return { ok: true };
    // The link this join's question (if any) is about: a change to it before the commit makes the answer stale. The
    // stored code too, which another tab may change (`#commitJoin`).
    const generation = this.#linkGeneration;
    const linked = storedLinkKey(this.#d.storage);
    let creds: SyncCredentials;
    try {
      creds = await (this.#d.derive ?? deriveCredentials)(code);
    } catch {
      return { ok: false, failure: { kind: "unsupported" } };
    }
    // The space is looked up, not created: every code derives a valid space id, so a mistyped one would otherwise
    // quietly start an empty space and the player would believe they had joined theirs.
    const found = await this.#api.spaceInfo(creds);
    if (!found.ok) return found.failure.kind === "not-found" ? { ok: false, failure: { kind: "wrong-code" } } : found;
    let choice: JoinChoice = "merge";
    if (options.onExisting && found.info.cursor > 0) {
      try {
        const records = await this.#d.local.snapshot();
        const preview = joinPreviewOf(records, found.info);
        if (hasDeviceSaves(preview.device)) choice = await options.onExisting(preview);
      } catch (error) {
        return {
          ok: false,
          failure: { kind: "error", message: error instanceof Error ? error.message : String(error) },
        };
      }
    }
    if (choice === "cancel") return { ok: false, failure: { kind: "cancelled" } };
    this.#answerQuestionsLater();
    return this.#exclusiveLink(
      () => this.#commitJoin(code, creds, choice, { generation, linked }, found.info),
      true,
      () => UNAVAILABLE,
    ).then((result) => this.#settledUnrestored(result));
  }

  /** A join's changes, once the player chose (`JoinChoice`), run under the link lock. */
  async #commitJoin(
    code: string,
    creds: SyncCredentials,
    choice: Exclude<JoinChoice, "cancel">,
    asked: { readonly generation: number; readonly linked: string | null },
    space: SpaceInfo,
  ): Promise<ServiceResult> {
    // Another join or setup may have linked this very space while the player was deciding: nothing is left to do, and a
    // replace now would delete records that space's sync already counts as this device's.
    if (this.#code === code) return { ok: true };
    // Any other change to the link meanwhile (a join or setup of another space, an unlink, the cloud copy deleted):
    // the question described what was at stake then, so this join changes nothing (Codex review, PR #1403).
    // Another tab's change counts the same: it may have joined (or replaced onto) a space while the question was open.
    if (this.#linkGeneration !== asked.generation || storedLinkKey(this.#d.storage) !== asked.linked) {
      return { ok: false, failure: { kind: "link-changed" } };
    }
    if (this.#recoveryPending) return STORAGE_FAILURE;
    // An account link is left first, signed out as well as unsynced, so no later start links the account again. It has
    // no code to roll back to: the join goes on as onto an unlinked device.
    if (this.#account !== null) await this.#leaveAccount();
    const previous = this.#code;
    if (!this.#canKeepCode(code, previous)) return STORAGE_FAILURE;
    // Step 2: the old space's runs stop and its state is read, but nothing is cleared until the staging is written.
    let kept: KeptSyncState | null = null;
    if (previous !== null) {
      await this.#quiesce();
      kept = await this.#readState();
      if (kept === null) {
        // Without the old state a rollback could not put the old space back as it was: nothing was cleared yet, so the
        // join stops here and the old space syncs on (Codex review, PR #1403).
        await this.#relink(previous);
        return STORAGE_FAILURE;
      }
    }
    if (choice === "replace") return this.#replace(creds, code, previous, kept, space);
    const staged = await this.#stage(choice, code, previous, kept);
    if (!staged.ok) {
      // Nothing was cleared or deleted: the old space is linked again as it was, its sync state untouched.
      if (previous !== null) await this.#relink(previous);
      return { ok: false, failure: staged.failure };
    }
    if (previous !== null) await this.#forget();
    let adopted = false;
    try {
      adopted = await this.#adopt(creds);
    } catch {
      // Treated as a refusal to keep the code: rolled back below.
    }
    // A rollback that could not put the old sync state back keeps the staging for the next start.
    const undone = adopted || (await this.#rollBack(NOTHING_TO_UNDO, previous, kept));
    if (staged.written && undone) await this.#dropStaging(staged.operation);
    return adopted ? { ok: true } : STORAGE_FAILURE;
  }

  /**
   * Step 3 of `JoinChoice`: writes what the join is about to change to the staging, before the old link or anything
   * else is cleared, so an app closed at any later point is undone at the next start (`#recoverReplace`). A replace
   * snapshots the records it will delete and every key the device holds; a merge, which deletes nothing, stages only
   * the old link and sync state, and only when there is an old link (a merge onto an unlinked device has nothing to
   * lose).
   */
  async #stage(
    choice: Exclude<JoinChoice, "cancel">,
    next: string,
    previous: string | null,
    kept: KeptSyncState | null,
    proven?: (records: MoveDevice["records"]) => Promise<boolean>,
  ): Promise<StageResult> {
    // This join's own id: the staging is its alone (`sync-replace-staging.ts`), and a write over another join's
    // staging is refused rather than overwriting it.
    const operation = newOperationId();
    try {
      if (choice === "merge") {
        if (previous === null) return { ok: true, written: false, operation, records: [], before: new Set() };
        await this.#staging.write({ operation, mode: "merge", previous, next, records: [], before: [], kept });
        return { ok: true, written: true, operation, records: [], before: new Set() };
      }
      const records = await this.#d.local.snapshot();
      const open = this.#d.local.openGameId();
      if (proven && !(await proven(records))) return { ok: false, failure: { kind: "move-unproven" } };
      const keys = new Set(keysToReplace(records, open, modsNotedHere(this.#d.storage)));
      const openPrefix = open === null ? null : `game:${open}:`;
      // Kept but still the first sync's to overwrite or delete (the open game's campaign runs, its seats' decks):
      // staged
      // too, so an undo can put them back (Codex review, PR #1403). The open game itself sync never writes.
      const staged: StagedRecord[] = records
        .filter(
          ({ key }) => keys.has(key) || (isSyncedKey(key) && (openPrefix === null || !key.startsWith(openPrefix))),
        )
        .map(({ key, value, hash }) => (keys.has(key) ? { key, value, hash } : { key, value, hash, protected: true }));
      const before = new Set(records.map((record) => record.key));
      await this.#staging.write({
        operation,
        mode: "replace",
        previous,
        next,
        records: staged,
        before: [...before],
        kept,
      });
      return { ok: true, written: true, operation, records: staged, before };
    } catch (error) {
      return { ok: false, failure: { kind: "error", message: error instanceof Error ? error.message : String(error) } };
    }
  }

  /**
   * A join's "replace", steps 3 to 5 of `JoinChoice`: stages, leaves the old space and deletes this device's records,
   * all while no sync runs and no past game's removal does (`#exclusiveLocal`), then links the new space and waits for
   * its first sync; any failure is rolled back (`#failReplace`).
   *
   * The delete is a compare-and-delete (`deleteUnchanged`): a save edited between the snapshot and the delete (another
   * tab, a deck saved on this one) is left as it is, and the replace is undone (`saves-changed`), so the edit is never
   * lost and the player can choose again (Codex review, PR #1403).
   *
   * The first sync must bring in the space the question showed (`space`): it may not create a space nor pass a
   * recreated one (`#replaceSpace`), and one that could not read some of the space's records (`unreadable`) or left
   * some unapplied because a newer build wrote them (`heldNewer`: a newer database version, a store this build lacks)
   * or left a game of the space for later because the space holds only part of it (`incomplete`: another device's
   * upload cut off mid-way) failed: a replace commits only when every record of the space was applied. Either way the replace is undone and this device's saves come back, rather than an empty or incomplete space
   * standing in for them (Codex review, PR #1403).
   */
  async #replace(
    creds: SyncCredentials,
    next: string,
    previous: string | null,
    kept: KeptSyncState | null,
    space: SpaceInfo,
    link: () => boolean = () => this.#link(creds),
    proven?: (records: MoveDevice["records"]) => Promise<boolean>,
  ): Promise<ServiceResult> {
    const release = this.#scheduler.pauseRuns();
    let prepared: { readonly staged: StageResult; readonly deleted: SyncServiceFailure | null };
    try {
      prepared = await this.#exclusiveLocal(async () => {
        await this.#scheduler.idle();
        const staged = await this.#stage("replace", next, previous, kept, proven);
        if (!staged.ok) return { staged, deleted: null };
        if (previous !== null) await this.#forget();
        return { staged, deleted: await this.#deleteLocalSaves(staged.records) };
      });
    } finally {
      release();
    }
    const { staged, deleted } = prepared;
    if (!staged.ok) {
      // Nothing was cleared or deleted: the old space is linked again as it was, its sync state untouched.
      if (previous !== null) await this.#relink(previous);
      return { ok: false, failure: staged.failure };
    }
    const { records, before, operation } = staged;
    const fail = (undo: ReplaceUndo, failure: SyncServiceFailure) =>
      this.#failReplace(undo, previous, kept, failure, operation);
    if (deleted !== null) return fail({ records, pulled: null }, deleted);
    // From here every write the new space's sync makes is recorded first (`#recordingLocal`), until the replace
    // settles.
    const writes = new Map<string, string>();
    this.#replaceWrites = writes;
    this.#replaceSpace = space;
    this.#replaceOperation = operation;
    let linked = false;
    try {
      linked = link();
    } catch {
      // Treated as a refusal to keep the code: rolled back below.
    }
    if (!linked) return fail({ records, pulled: null }, STORAGE);
    // The old space's last run has settled (`#quiesce`), but its scheduler bookkeeping may not have: this first
    // sync must be the new space's own run, not the tail of the old one.
    await this.#scheduler.idle();
    this.#lockHeldByReplace = true;
    let first: SyncRunResult | null;
    try {
      first = await this.#scheduler.syncNow();
    } finally {
      this.#lockHeldByReplace = false;
    }
    const unreadable = first?.ok === true && (first.unreadable ?? 0) > 0;
    const heldNewer = first?.ok === true && (first.heldNewer ?? 0) > 0;
    // A game the space holds only part of (another device's upload cut off mid-way) was left for a later run: it did
    // not arrive, so the replace cannot commit on it (Codex review, PR #1403).
    const incomplete = first?.ok === true && (first.incomplete ?? 0) > 0;
    if (first?.ok && !unreadable && !heldNewer && !incomplete) {
      // Committed only now, after the checks: the engine wrote the new space's sync state before them, so a start
      // after a crash here must find the marker, not that state, to keep the replace (Codex review, PR #1403).
      if (!(await this.#commitStaging(operation))) return fail({ records, pulled: { before, writes } }, STORAGE);
      this.#replaceWrites = null;
      this.#replaceSpace = null;
      this.#replaceOperation = null;
      return { ok: true };
    }
    const failure: SyncServiceFailure =
      first?.ok === true
        ? // Records this build can't use, because a newer one wrote them: updating fixes it, trying later doesn't.
          heldNewer
          ? { kind: "replace-needs-update" }
          : { kind: "replace-incomplete" }
        : first === null || first.failure.kind === "retry-later"
          ? { kind: "unavailable" }
          : first.failure;
    return fail({ records, pulled: { before, writes } }, failure);
  }

  /**
   * Rolls a failed replace back and drops its staging, unless the records or the old sync state could not be put back:
   * then the staging stays (it holds the only copy of what may be gone), sync stays off for this session, and the next
   * start retries (Codex review, PR #1403).
   */
  async #failReplace(
    undo: ReplaceUndo,
    previous: string | null,
    kept: KeptSyncState | null,
    failure: SyncServiceFailure,
    operation: string,
  ): Promise<ServiceResult> {
    if (await this.#rollBack({ ...undo, operation }, previous, kept)) await this.#dropStaging(operation);
    return { ok: false, failure };
  }

  /** Drops the staging of `operation` (missing: a row staged without one), never another join's. */
  async #dropStaging(operation: string | undefined): Promise<void> {
    try {
      await this.#staging.clear(operation);
    } catch {
      // A staging left behind is settled at the next start (`#recoverReplace`): kept only when nothing is left to undo.
    }
  }

  /**
   * A checked replace's last step: marks its staging committed, then drops it. A crash between the two leaves a
   * committed staging, which the next start only drops. False when neither could be written: the staging still reads
   * as uncommitted, the next start would undo the replace, so the caller undoes it now.
   */
  async #commitStaging(operation: string): Promise<boolean> {
    let marked = false;
    try {
      await this.#staging.commit(operation);
      marked = true;
    } catch {
      // Dropping the staging below commits the replace as well.
    }
    try {
      await this.#staging.clear(operation);
      return true;
    } catch {
      return marked;
    }
  }

  /** A second device's QR code: puts the recovery code in a transfer room under a long key. */
  async linkDevice(): Promise<
    ServiceResult<{ readonly link: SyncLinkAddress; readonly expiresAt: number; readonly typedText: string }>
  > {
    if (this.#code === null) return { ok: false, failure: { kind: "not-on" } };
    try {
      const sent = await (this.#d.sendLink ?? sendSyncLink)(this.#code);
      return sent.ok
        ? { ok: true, link: sent.link, expiresAt: sent.expiresAt, typedText: formatLinkCode(sent.typed) }
        : { ok: false, failure: { kind: "link", failure: sent.failure } };
    } catch (error) {
      return { ok: false, failure: { kind: "error", message: error instanceof Error ? error.message : String(error) } };
    }
  }

  /** Join's one field: a typed link code (16 characters) or a 25-character recovery code, in that order. */
  async joinWithInput(input: string, options: JoinOptions = {}): Promise<ServiceResult> {
    const code = parseLinkCode(input);
    if (code) {
      let got: ReceiveLinkResult;
      try {
        got = await (this.#d.receiveLinkCode ?? receiveSyncLinkCode)(code);
      } catch (error) {
        return {
          ok: false,
          failure: { kind: "error", message: error instanceof Error ? error.message : String(error) },
        };
      }
      return got.ok
        ? this.join(got.recoveryCode, options)
        : { ok: false, failure: { kind: "link", failure: got.failure } };
    }
    return this.join(input, options);
  }

  /** Scanned a link: fetches the recovery code from its room and joins. The caller has asked the player first. */
  async joinFromLink(link: SyncLinkAddress, options: JoinOptions = {}): Promise<ServiceResult> {
    let got: ReceiveLinkResult;
    try {
      got = await (this.#d.receiveLink ?? receiveSyncLink)(link);
    } catch (error) {
      return { ok: false, failure: { kind: "error", message: error instanceof Error ? error.message : String(error) } };
    }
    if (!got.ok) return { ok: false, failure: { kind: "link", failure: got.failure } };
    return this.join(got.recoveryCode, options);
  }

  /** The Sync now button. Resolves when the run ends; null when sync is off. */
  syncNow(): Promise<SyncRunResult | null> {
    return this.#scheduler.syncNow();
  }

  /** Continue: runs (or joins) a sync, but never waits longer than the scheduler's timeout. */
  async syncBeforeResume(gameId: string): Promise<ResumeSync> {
    if (!this.isOn()) return "off";
    this.#emitResume(true);
    try {
      const result = await this.#scheduler.syncBeforeResume(gameId);
      // A question about this very game is the player's to answer: resuming past it would play the wrong copy.
      if (result === "timeout" && this.#queue.some((p) => p.conflict.gameId === gameId) && this.#inFlight) {
        try {
          await this.#inFlight;
        } catch {
          // The run's own failure was already shown.
        }
        return "synced";
      }
      return result;
    } finally {
      this.#emitResume(false);
    }
  }

  /**
   * Stops syncing on this device. Local saves stay; the cloud copy stays for other devices. False, changing nothing,
   * when the tabs' lock cannot be requested.
   */
  unlink(): Promise<boolean> {
    this.#answerQuestionsLater();
    return this.#exclusiveLink(
      async () => {
        if (this.#account !== null) await this.#leaveAccount();
        else await this.#stopSyncing();
        return true;
      },
      true,
      () => false,
    );
  }

  /**
   * Runs `work` with no sync run in progress and none starting until it settles: a run already going is waited out
   * first (answering its questions is the player's, as ever). Past games' removal (#1159) writes a removed game's kept
   * progress and deletes the game in here, so no run's snapshot or apply falls between the two. With sync off it only
   * runs `work`.
   *
   * The wait for a run in progress has no limit: a run blocked on a conflict question holds the removal until the
   * player answers it (or unlinks, which answers "later"). Nor has the pause: runs start again only once `work` settles
   * (resolved or failed), never while its writes may still land, since a run's snapshot or apply between them could
   * bring a removed game back or push half a removal (Codex review, PR #1403). A removal that never settles keeps sync
   * paused for the rest of that session; its worker dying, the only way it would, already breaks the session, and the
   * next start syncs as usual.
   */
  async whileSyncPaused<T>(work: () => Promise<T>, removing: readonly string[] = []): Promise<T> {
    let release: (() => void) | null = null;
    try {
      // Under the tabs' lock like a link change (`#exclusiveLink`), so no other tab's run interleaves with the rows
      // being written and the games deleted (Codex P1, PR #1403): it waits for a run in another tab without blocking
      // the page (the removal UI shows busy) and, when the lock cannot be requested, throws `SyncLockRefused` with
      // nothing removed. This tab's runs are skipped while it is queued and rerun after it (`#rerunAfterLink`), which
      // pushes the removal's tombstones and kept rows; the pause is released only after that, so that rerun waits for
      // it.
      return await this.#exclusiveLink(
        async () => {
          release = this.#scheduler.pauseRuns();
          await this.#scheduler.idle();
          // Not while a replace snapshots, stages and deletes (`#replace`): a removal between them would be undone by
          // its rollback, or its game deleted from under the staging.
          return this.#exclusiveLocal(async () => {
            // Games moved to this account and removed from it again are no longer proven here (issue #1159).
            const space = loadAccountSession(this.#d.storage)?.spaceId;
            if (space !== undefined && removing.length > 0) {
              await this.#d.move?.losing(space, (item) => item.kind !== "game" || !removing.includes(item.id));
            }
            return work();
          });
        },
        false,
        () => {
          throw new SyncLockRefused();
        },
      );
    } finally {
      const paused = release as (() => void) | null;
      paused?.();
      // Whatever the work changed is pushed now (the tombstones and the kept rows), not at some later change.
      if (paused !== null && this.#engine) void this.#scheduler.syncNow();
    }
  }

  /**
   * Syncs, then says what a replace of the account's saves would start from (issue #1159). Changes nothing of the
   * saves. The same refusals as `replaceSyncedSaves`, so the player is not asked about what cannot be done.
   */
  previewSyncedReplace(work: ReplaceSavesWork<unknown>): Promise<ReplacePreview> {
    this.#answerQuestionsLater();
    return this.#exclusiveLink<ReplacePreview>(
      async () => {
        const ready = await this.#readyToReplace(work);
        if (!ready.ok) return ready;
        const { current: records, heldRuns, shown } = ready;
        return { ok: true, records, heldRuns, shown };
      },
      true,
      () => ({ ok: false, reason: this.#noLocks ? "failed" : "busy" }),
    );
  }

  /**
   * Makes this device's synced records, and so the account's, what `work.plan` says (issue #1159, "Replace the
   * account's data"). Account links only: a recovery code's space has no such action, and is refused (`failed`).
   *
   * Under the tabs' lock, so no other tab syncs or changes the link meanwhile, and with this tab's other runs skipped:
   *  1. A sync must complete with nothing left over, so every record of the account is known here and its deletion
   *     will be pushed. Offline or failing: refused, nothing changed. So is an account whose saves are no longer
   *     `shown`, the ones the player agreed to lose, and a result too big for the account's space.
   *  2. The records about to change and the sync state are staged durably, with the hash of everything to be written.
   *     A game that changes at all is staged, deleted and written whole.
   *  3. The old records are deleted, each only if it is still as read (`saves-changed` otherwise), the new ones written
   *     and the staging committed. A failure here, or a start that finds the staging uncommitted, puts records and
   *     state back (`#undoReplace`: never over a value changed since).
   *  4. A sync pushes the difference. The sync state was kept, so a record gone here is a deletion there. If it does
   *     not finish (`uploaded`), the replace stands and a later run carries on.
   *
   * Another device's writes merge as ever: its new records arrive here, its edit of a record deleted here brings the
   * record back (an edit beats a delete), and a game played on there since is asked about.
   */
  replaceSyncedSaves<T>(work: ReplaceSavesWork<T>, shown?: string): Promise<ReplaceSavesResult<T>> {
    this.#answerQuestionsLater();
    return this.#exclusiveLink<ReplaceSavesResult<T>>(
      () => this.#replaceSyncedSaves(work, shown),
      true,
      () => ({ ok: false, reason: this.#noLocks ? "failed" : "busy" }),
    );
  }

  /** Every check before a replace may write, run under the tabs' lock. */
  async #readyToReplace(
    work: ReplaceSavesWork<unknown>,
  ): Promise<ReplaceReady | { readonly ok: false; readonly reason: ReplaceSavesFailure }> {
    const refuse = (reason: ReplaceSavesFailure) => ({ ok: false, reason }) as const;
    if (this.#recoveryPending) return refuse("recovery-pending");
    const account = this.#account;
    if (account === null) return refuse("failed");
    const link = linkKeyOf(account);
    const inUse = async (): Promise<ReplaceSavesFailure | null> => {
      if (this.#d.local.openGameId() !== null) return "game-open";
      const other = await work.otherPagesOpen();
      return other === null ? "unknown-pages" : other ? "game-open" : null;
    };
    const before = await inUse();
    if (before !== null) return refuse(before);
    // A full space with a change unsent is no reason to refuse: the pull was whole, and the change is among what goes.
    const notSynced = await this.#syncWhileHeld(true);
    if (notSynced !== null) {
      // A question this run had to put off ("later") is asked by the run that follows.
      this.#rerunAfterLink = true;
      return refuse(notSynced);
    }
    // The run may have found the link gone (signed out elsewhere), and the player may have opened a game meanwhile.
    if (storedLinkKey(this.#d.storage) !== link) return refuse("failed");
    const after = await inUse();
    if (after !== null) return refuse(after);
    try {
      const current = await this.#d.local.snapshot();
      const changes = await work.plan(current);
      const here = new Set(current.map((record) => record.key));
      const held = [...(await this.#d.state.entries()).values()]
        .filter((entry) => entry.kept && !here.has(entry.key))
        .map((entry) => entry.key)
        .sort();
      const tooBig = await this.#wouldNotFit(account, current, changes);
      if (tooBig !== null) return refuse(tooBig);
      const shown = [savesFingerprint(current), ...held].join("\n");
      return { ok: true, link, current, changes, heldRuns: held.length, shown };
    } catch {
      return refuse("failed");
    }
  }

  /**
   * Whether what the space would hold once `changes` are pushed is over its cap: every synced record as sealed, and a
   * bare row for every deletion, this one's and earlier ones (`RECORD_ROW_OVERHEAD_BYTES`).
   */
  async #wouldNotFit(
    creds: SyncCredentials,
    current: readonly LogicalRecord[],
    changes: ReplaceChanges,
  ): Promise<ReplaceSavesFailure | null> {
    const found = await this.#api.spaceInfo(creds);
    if (!found.ok) return found.failure.kind === "unavailable" ? "offline" : "failed";
    const after = new Map<string, unknown>(current.map((record) => [record.key, record.value]));
    for (const key of changes.deleted) after.delete(key);
    for (const { key, value } of changes.write) after.set(key, value);
    let bytes = 0;
    for (const [key, value] of after) {
      if (!isSyncedKey(key)) continue;
      const database = /^db:([^:]+):/.exec(key)?.[1];
      const version = SAVED_DATABASES.find((spec) => spec.name === database)?.version;
      const { data } = await sealRecord(creds, key, value, Date.now(), {
        writer: { app: CLIENT_VERSION, content: this.#d.contentVersion ?? "" },
        ...(version === undefined ? {} : { db: version }),
      });
      // A record over the record cap is never sent (`SyncEngine`).
      if (Math.floor((data.length * 3) / 4) <= MAX_RECORD_BYTES) bytes += data.length + RECORD_ROW_OVERHEAD_BYTES;
    }
    const known = [...(await this.#d.state.entries()).keys()].filter((key) => !key.startsWith("~"));
    const gone = new Set([...known, ...current.map((record) => record.key)]);
    for (const key of gone) if (!after.has(key) && isSyncedKey(key)) bytes += RECORD_ROW_OVERHEAD_BYTES;
    return bytes > found.info.maxBytes ? "too-large" : null;
  }

  async #replaceSyncedSaves<T>(work: ReplaceSavesWork<T>, shown?: string): Promise<ReplaceSavesResult<T>> {
    const refuse = (reason: ReplaceSavesFailure) => ({ ok: false, reason }) as const;
    const ready = await this.#readyToReplace(work);
    if (!ready.ok) return ready;
    if (shown !== undefined && shown !== ready.shown) return refuse("saves-changed");
    const { link, current, changes } = ready;
    const kept = await this.#readState();
    if (kept === null) return refuse("storage");

    // A game is one unit: any change to it takes all of its records out and writes all of its new ones.
    const touched = new Set([...changes.deleted, ...changes.write.map((w) => w.key)]);
    const games = new Set([...touched].map(gameOfKey).filter((id) => id !== null));
    const write = [...changes.write];
    const written = new Set(write.map((w) => w.key));
    const gone = new Set(changes.deleted);
    for (const { key, value } of current) {
      const game = gameOfKey(key);
      if (game === null || !games.has(game)) continue;
      touched.add(key);
      if (!written.has(key) && !gone.has(key)) write.push({ key, value });
    }
    const doomed = current.filter(({ key }) => touched.has(key)).map(({ key, value, hash }) => ({ key, value, hash }));
    const operation = newOperationId();
    const writes = new Map<string, string>(changes.deleted.map((key) => [key, DELETED_HASH]));
    let copies: readonly { readonly key: string; readonly value: unknown }[];
    let records: StagedRecord[];
    try {
      for (const { key, value } of write) writes.set(key, await hashValue(value));
      copies = (await this.#d.local.copiesAt?.(write.map((w) => w.key))) ?? [];
      records = [...doomed, ...copies.map(({ key, value }) => ({ key: COPY_PREFIX + key, value }))];
      await this.#staging.write({
        operation,
        mode: "replace",
        previous: null,
        next: `${OVERWRITE_PREFIX}${link}`,
        records,
        before: current.map((record) => record.key),
        kept,
      });
      await this.#staging.recordWrites(
        [...writes].map(([key, hash]) => ({ key, hash })),
        operation,
      );
    } catch (error) {
      await this.#dropStaging(operation);
      return refuse(writeFailure(error));
    }

    // A move delivered here (issue #1159) is no longer proven by what this takes out: said before anything is written.
    try {
      const space = this.#account?.spaceId;
      if (space !== undefined) {
        const after = new Map(current.map(({ key, hash }) => [key, hash]));
        for (const [key, hash] of writes) {
          if (hash === DELETED_HASH) after.delete(key);
          else after.set(key, hash);
        }
        await this.#d.move?.losing(space, (item) => holdsItem(after, item));
      }
    } catch {
      await this.#dropStaging(operation);
      return refuse("storage");
    }

    const before = new Set(current.map((record) => record.key));
    /** Keys a save made since the snapshot took back: left as they are, and no part of the undo. */
    let left: readonly string[] = [];
    let failure: ReplaceSavesFailure | null = null;
    try {
      left = await this.#d.local.deleteUnchanged(doomed.map(({ key, value }) => ({ key, value })));
      if (left.length > 0) failure = "saves-changed";
      else {
        if (copies.length > 0) await this.#d.local.removeCopies?.(copies.map((copy) => copy.key));
        await this.#d.local.apply(write, []);
        await this.#releaseHeldRuns();
        if (!(await this.#commitStaging(operation))) failure = "storage";
      }
    } catch (error) {
      failure = writeFailure(error);
    }
    if (failure !== null) {
      const taken = new Set(left.map((key) => gameOfKey(key) ?? key));
      const ours = (key: string): boolean => !taken.has(gameOfKey(key) ?? key);
      const undo = {
        operation,
        records: records.filter((record) => ours(record.key)),
        pulled: { before, writes: new Map([...writes].filter(([key]) => ours(key))) },
      };
      if ((await this.#undoReplace(undo)) && (await this.#restoreState(kept))) {
        await this.#dropStaging(operation);
        return refuse(failure);
      }
      // The staging stays for the next start; nothing syncs a half-written device meanwhile.
      await this.#quiesce();
      this.#holdForRecovery();
      return refuse("recovery-pending");
    }

    const value = await work.finish();
    for (const listener of [...this.#appliedListeners]) listener();
    // Pushed now; whatever does not get through goes with a later run, as any change does.
    const uploaded = (await this.#syncWhileHeld()) === null;
    this.#rerunAfterLink = true;
    return { ok: true, value, uploaded };
  }

  /**
   * Runs `work` as a link change does: under the tabs' lock, with every other run skipped until it ends, so its own
   * writes and its `sync()` calls are not interleaved with another tab's or this one's (`account-move/`).
   */
  holdingLink<T>(work: (held: HeldLink) => Promise<T>): Promise<HoldingLinkResult<T>> {
    this.#answerQuestionsLater();
    return this.#exclusiveLink<HoldingLinkResult<T>>(
      async () => {
        if (this.#recoveryPending) return { ok: false, reason: "storage" };
        const value = await work({
          spaceId: this.#account?.spaceId ?? null,
          sync: () => this.#runWhileHeld(),
          entries: () => this.#d.state.entries(),
          spaceHashes: () => this.#spaceHashes(),
        });
        // Whatever it wrote and did not push goes with the run that follows.
        this.#rerunAfterLink = true;
        return { ok: true, value };
      },
      true,
      () => ({ ok: false, reason: this.#noLocks ? "no-locks" : "busy" }),
    );
  }

  async #spaceHashes(): Promise<SyncResult<{ readonly hashes: ReadonlyMap<string, string> }>> {
    const creds = this.#account;
    if (creds === null) return { ok: false, failure: { kind: "not-found" } };
    const api = this.#d.engineApi ?? defaultSyncApi;
    const hashes = new Map<string, string>();
    const names = new Map<string, string>();
    let since = 0;
    for (;;) {
      const got = await api.changes(creds, since);
      if (!got.ok) return got;
      for (const { key, data, deleted } of got.changes.records) {
        const known = names.get(key);
        if (known !== undefined) hashes.delete(known);
        if (deleted || data === undefined) continue;
        try {
          const opened = await openRecord(creds, key, data);
          names.set(key, opened.key);
          hashes.set(opened.key, await hashValue(opened.value));
        } catch {
          // Not readable, so not proof of anything.
        }
      }
      if (!got.changes.more || got.changes.cursor <= since) return { ok: true, hashes };
      since = got.changes.cursor;
    }
  }

  async #runWhileHeld(): Promise<SyncRunResult | null> {
    await this.#scheduler.idle();
    this.#lockHeldByReplace = true;
    try {
      return await this.#scheduler.syncNow();
    } finally {
      this.#lockHeldByReplace = false;
    }
  }

  /**
   * Before the player's sign-out ends the session: while a move is pending, one run, so a change made moments ago is in
   * the account and counts as proven. A failure only means the next sign-in refuses.
   */
  async syncBeforeLeaving(): Promise<void> {
    if (await this.#d.move?.pending()) await this.syncNow();
  }

  /**
   * The player is signing out and the server has accepted the session being ended: notes what is proven to be in the
   * account, for a move under way (`MoveGuard.left`). Called before the unlink, which forgets the sync state.
   */
  async noteLeftAccount(): Promise<void> {
    this.#answerQuestionsLater();
    try {
      await this.#exclusiveLink(async () => {
        const space = this.#account?.spaceId;
        if (space === undefined || this.#recoveryPending) return;
        // A run under way could still drop the note, or change what it reads.
        await this.#quiesce();
        await this.#d.move?.left(space);
      });
    } catch {
      // No note: a later sign-in refuses rather than deletes.
      await this.dropLeftAccountNote();
    }
  }

  /** A session ended other than by an accepted sign-out: nothing is proven to be in its account. */
  async dropLeftAccountNote(): Promise<void> {
    await this.#dropLeftNote();
  }

  /** The player is about to delete the account of `spaceId` (`MoveGuard.deleting`); false when that can't be noted. */
  async accountDeleting(spaceId: string): Promise<boolean> {
    this.#answerQuestionsLater();
    try {
      return await this.#exclusiveLink(
        async () => {
          await this.#d.move?.deleting(spaceId);
          return true;
        },
        true,
        () => false,
      );
    } catch {
      return false;
    }
  }

  /**
   * The player deleted the account of `spaceId`: a new account afterwards is not asked about as a switch, unless a move
   * is pending (`MoveGuard.deleted`).
   */
  async accountDeleted(spaceId: string): Promise<void> {
    let pending = true;
    try {
      pending = await this.#exclusiveLink(
        async () => (await this.#d.move?.deleted(spaceId)) ?? false,
        true,
        () => true,
      );
    } catch {
      // Unknown: asking once too often is the safe side.
    }
    if (!pending) forgetSpace(this.#d.storage, spaceId);
  }

  async #dropLeftNote(): Promise<void> {
    try {
      await this.#d.move?.forget();
    } catch {
      // Storage refused it: the note names one space and each record's value, so it proves no changed save.
    }
  }

  /**
   * One sync run while this change holds the tabs' lock. Null when it completed with nothing of the space left
   * unapplied here; else why it did not.
   */
  async #syncWhileHeld(fullWillDo = false): Promise<ReplaceSavesFailure | null> {
    const run = await this.#runWhileHeld();
    if (run === null) return "busy";
    if (!run.ok && !(fullWillDo && run.failure.kind === "space-full")) {
      const { kind } = run.failure;
      if (kind === "unavailable") return "offline";
      return kind === "retry-later" || kind === "rate-limited" ? "busy" : "failed";
    }
    // Records this build cannot read or use would stay in the account beside the file's.
    if ((run.heldNewer ?? 0) > 0 || (run.unreadable ?? 0) > 0) return "failed";
    // A game waiting on the player's answer, or half uploaded by another device.
    return run.waiting > 0 || (run.incomplete ?? 0) > 0 ? "busy" : null;
  }

  /**
   * A campaign run sync holds apart from the account's (`SyncedEntry.kept`, `against`) would outlive a replace, or be
   * overwritten by the account's: its entry becomes an ordinary changed one, so what this device holds now is pushed.
   */
  async #releaseHeldRuns(): Promise<void> {
    const held = [...(await this.#d.state.entries()).values()].filter((entry) => entry.kept || entry.against);
    await this.#d.state.putEntries(
      held.map(({ key, recordKey, version }) => ({
        key,
        recordKey,
        version,
        hash: REPLACED_HASH,
        stamp: 0,
        deleted: false,
      })),
    );
  }

  /**
   * A `replaceSyncedSaves` the app never committed: this device's records and sync state go back as staged. The link
   * is not touched. Under another link meanwhile (signed out), the state is the other link's business and is cleared.
   */
  async #recoverOverwrite(staged: StagedReplace): Promise<void> {
    if (!staged.committed) {
      const undone = await this.#undoReplace({
        operation: staged.operation,
        records: staged.records,
        pulled: {
          before: new Set(staged.before),
          writes: new Map((staged.writes ?? []).map((write) => [write.key, write.hash])),
        },
      });
      const sameLink = staged.next === `${OVERWRITE_PREFIX}${storedLinkKey(this.#d.storage)}`;
      if (undone && !(sameLink && staged.kept)) await this.#clearState();
      else if (!undone || !(await this.#restoreState(staged.kept!))) {
        this.#holdForRecovery();
        return;
      }
    }
    await this.#dropStaging(staged.operation);
  }

  /** Deletes the cloud copy for every device, then unlinks this one. On failure nothing changes. */
  deleteCloudData(): Promise<ServiceResult> {
    this.#answerQuestionsLater();
    return this.#exclusiveLink(
      () => this.#deleteCloudData(),
      true,
      () => UNAVAILABLE,
    );
  }

  async #deleteCloudData(): Promise<ServiceResult> {
    if (this.#code === null) return { ok: false, failure: { kind: "not-on" } };
    let creds: SyncCredentials;
    try {
      creds = await (this.#d.derive ?? deriveCredentials)(this.#code);
    } catch {
      return { ok: false, failure: { kind: "unsupported" } };
    }
    const deleted = await this.#api.deleteSpace(creds);
    // A space that is already gone is the state the player asked for.
    if (!deleted.ok && deleted.failure.kind !== "not-found") return deleted;
    await this.#stopSyncing();
    return { ok: true };
  }

  // ---- what screens listen to ------------------------------------------------------------------------------------

  /** Conflicts waiting for an answer are delivered at once to a new listener. Returns the unsubscribe. */
  onConflict(listener: (pending: PendingConflict) => void): Unsubscribe {
    this.#conflictListeners.add(listener);
    for (const pending of [...this.#queue]) listener(pending);
    return () => this.#conflictListeners.delete(listener);
  }

  /** True once a conflict was put off ("later") because a game was on the table; reading it clears it. */
  takeHeldConflicts(): boolean {
    const held = this.#held;
    this.#held = false;
    return held;
  }

  /** Conflicts not yet answered. */
  pendingConflicts(): readonly PendingConflict[] {
    return [...this.#queue];
  }

  /** A sync wrote records to this device (a list or a deck screen should read again). */
  onApplied(listener: () => void): Unsubscribe {
    this.#appliedListeners.add(listener);
    return () => this.#appliedListeners.delete(listener);
  }

  /** This device was linked or unlinked (screens that show the state redraw). */
  onLinkChange(listener: () => void): Unsubscribe {
    this.#changeListeners.add(listener);
    return () => this.#changeListeners.delete(listener);
  }

  /** True while Continue is waiting on the check for newer saves (the busy banner shows after a beat). */
  onResumeChecking(listener: (checking: boolean) => void): Unsubscribe {
    this.#resumeListeners.add(listener);
    return () => this.#resumeListeners.delete(listener);
  }

  // ---- internals -------------------------------------------------------------------------------------------------

  /**
   * Runs `work` once every link change queued before it has settled; the next one waits for this one. With the tabs'
   * lock (`LinkLocks`), `work` holds it throughout and, unless `catchUp` is false (the startup recovery does its own),
   * first catches up with what other tabs did (`#catchUp`).
   */
  #exclusiveLink<T>(work: () => Promise<T>, catchUp = true, refused?: () => T): Promise<T> {
    this.#linkOps++;
    // Runs waiting for the lock give way: this change (and a replace's idle wait) must never wait behind them.
    for (const waiter of [...this.#lockWaiters]) waiter.abort();
    const locked = () =>
      this.#crossTab(async () => {
        if (catchUp) await this.#catchUp();
        return work();
      });
    const run = this.#linkLock.then(locked, locked);
    this.#linkLock = run.catch(() => undefined);
    return run
      .catch((error: unknown) => {
        if (error instanceof LockRefused && refused) return refused();
        throw error;
      })
      .finally(() => {
        if (--this.#linkOps > 0 || !this.#rerunAfterLink) return;
        this.#rerunAfterLink = false;
        if (this.#engine) void this.#scheduler.syncNow();
      });
  }

  /**
   * Runs `work` holding the tabs' link lock (`LINK_LOCK`) until it settles. Where requesting it fails before `work`
   * ran (no Web Locks included), `LockRefused` is thrown and `work` never runs: a destructive change must not go ahead
   * unlocked.
   */
  async #crossTab<T>(work: () => Promise<T>): Promise<T> {
    const locks = this.#locks;
    let ran = false;
    try {
      return await locks.request(LINK_LOCK, {}, () => {
        ran = true;
        return work();
      });
    } catch (error) {
      if (ran) throw error;
      throw new LockRefused();
    }
  }

  /**
   * One ordinary sync run of `self` (the engine built for `code`), under the tabs' lock so it never overlaps another
   * tab's link change or run, and fenced (`#fenced`). Null: the run was skipped (the scheduler tries again later).
   * Never waits on this tab's own link change (`#linkOps`) or, unless `wait` (the Sync now button), on another tab.
   */
  async #runGuarded(link: string, self: SchedulerEngine, wait: boolean): Promise<SyncRunResult | null> {
    if (this.#lockHeldByReplace) return this.#fenced(link, self);
    if (this.#linkOps > 0) {
      this.#rerunAfterLink = true;
      return null;
    }
    const locks = this.#locks;
    const abort = new AbortController();
    if (wait) this.#lockWaiters.add(abort);
    let ran = false;
    try {
      return await locks.request(
        LINK_LOCK,
        wait ? { signal: abort.signal } : { ifAvailable: true },
        async (granted) => {
          if (!granted) return null;
          ran = true;
          this.#lockWaiters.delete(abort);
          return this.#fenced(link, self);
        },
      );
    } catch (error) {
      if (ran) throw error;
      // Not requested, or given up for this tab's own link change (which reruns it): skipped, never run unlocked.
      if (abort.signal.aborted) this.#rerunAfterLink = true;
      return null;
    } finally {
      this.#lockWaiters.delete(abort);
    }
  }

  /**
   * Under the tabs' lock, just before a run's snapshot, apply and push: the run goes ahead only if `self` is still this
   * tab's engine and the link in storage is the one it was built for. Another tab's change to the link stops it
   * instead: the stored link is taken up (`#catchUp`) and, if there is one, synced in its place; the old space is never
   * touched again.
   */
  async #fenced(link: string, self: SchedulerEngine): Promise<SyncRunResult | null> {
    if (this.#engine !== self || this.#inner === null) return null;
    if (storedLinkKey(this.#d.storage) === link) return this.#inner.run();
    await this.#catchUp();
    const next = this.#inner;
    if (!this.#engine || !next || storedLinkKey(this.#d.storage) !== next.link) return null;
    return next.run();
  }

  /**
   * Under the tabs' lock, before a link change: settles a join another tab staged and never finished (closed or killed
   * mid-replace, which released the lock: `#recoverReplace`), then takes up the link another tab left in storage, so
   * this tab's change starts from the device as it is: a join answered meanwhile is stale (`link-changed`), a setup
   * finds the space another tab made, an unlink forgets the space another tab joined (Codex P1, PR #1403).
   */
  async #catchUp(): Promise<void> {
    if (this.#recoveryPending) return;
    const view = this.#linkKey();
    await this.#recoverReplace();
    if (this.#recoveryPending) {
      // The journal could not be undone: sync stays off this session, this tab's engine included.
      await this.#quiesce();
      return;
    }
    const stored = storedLinkKey(this.#d.storage);
    if (stored === view && this.#linkKey() === view) return;
    // This tab's engine still syncs the link it knew: stopped, then the stored one engaged in its place.
    await this.#quiesce();
    await this.#takeUpStoredLink();
    for (const listener of [...this.#changeListeners]) listener();
  }

  /**
   * Engages the link in storage (a recovery code, else an account session), once this tab's engine has stopped
   * (`#quiesce`). Before `start()` only the code is read; `start()` engages it.
   */
  async #takeUpStoredLink(): Promise<void> {
    const code = loadSyncCode(this.#d.storage);
    this.#code = code;
    this.#account = null;
    try {
      if (code !== null) {
        if (this.#started) await this.#engageWith(code);
      } else if (this.#started && loadAccountSession(this.#d.storage) !== null) {
        const creds = (await this.#d.accountCredentials?.()) ?? null;
        if (creds) {
          this.#account = creds;
          this.#install(creds);
        }
      }
    } catch {
      // WebCrypto is missing: sync stays off for this session, the link stays saved (as `start()` leaves it).
      this.#engine = null;
    }
    if (!this.isOn()) this.status.set({ state: "off", lastSyncedAt: null });
  }

  /** The link this tab syncs, as `storedLinkKey` reads the stored one. */
  #linkKey(): string | null {
    if (this.#code !== null) return `code:${this.#code}`;
    return this.#account === null ? null : linkKeyOf(this.#account);
  }

  /**
   * Runs `work` once the local changes queued before it (`#localLock`) have settled; the next one waits for this one.
   */
  #exclusiveLocal<T>(work: () => Promise<T>): Promise<T> {
    const run = this.#localLock.then(work, work);
    this.#localLock = run.catch(() => undefined);
    return run;
  }

  #emitResume(checking: boolean): void {
    for (const listener of [...this.#resumeListeners]) listener(checking);
  }

  /** Saves the code, brings the engine up and runs the first sync. `false` when the code could not be kept. */
  async #adopt(creds: SyncCredentials): Promise<boolean> {
    if (!this.#link(creds)) return false;
    // The first sync: pulls what the space holds and pushes this device's saves. Not awaited, the status shows it.
    void this.#scheduler.syncNow();
    return true;
  }

  /** Saves the code and brings the engine up, with no sync yet. `false` when the code could not be kept. */
  #link(creds: SyncCredentials): boolean {
    if (!saveSyncCode(this.#d.storage, creds.recoveryCode)) return false;
    this.#linkGeneration++;
    this.#code = creds.recoveryCode;
    this.#install(creds);
    for (const listener of [...this.#changeListeners]) listener();
    return true;
  }

  /**
   * Whether storage takes `code`: writes it, then puts `previous` back (or clears it), so a join can refuse before it
   * leaves the old space or deletes anything (`JoinChoice`, step 1). Storage that took the new code but refuses the old
   * one back is cleared and refused too: it must never be left naming a space this device did not join (the device
   * keeps syncing the old space this session, and reads as unlinked at the next start).
   */
  #canKeepCode(code: string, previous: string | null): boolean {
    const storage = this.#d.storage;
    if (!saveSyncCode(storage, code)) return false;
    if (previous !== null) {
      if (saveSyncCode(storage, previous) && loadSyncCode(storage) === previous) return true;
      clearSyncCode(storage);
      return false;
    }
    clearSyncCode(storage);
    return loadSyncCode(storage) === null;
  }

  /**
   * A join's "replace", step 4 of `JoinChoice`: once the records are staged (`#stage`) and the old space left, clears
   * the sync state, so the first sync of the new space starts with no entries and a record gone here is not pushed as a
   * deletion (the engine tombstones only keys it has an entry for): it only pulls. Then deletes the staged records
   * (every synced record but the open game's and what it names: `keysToReplace`; never a `protected` one), each only if
   * it still holds the staged value (`deleteUnchanged`). Null on success, else the failure (`saves-changed` when one
   * was edited since the snapshot and left); some records may be gone by then, and `#rollBack` writes them back.
   */
  async #deleteLocalSaves(records: readonly StagedRecord[]): Promise<SyncServiceFailure | null> {
    const doomed = records.filter((record) => !record.protected);
    let changed: readonly string[] = [];
    try {
      await this.#d.state.clear();
      if (doomed.length > 0)
        changed = await this.#d.local.deleteUnchanged(doomed.map(({ key, value }) => ({ key, value })));
    } catch (error) {
      return { kind: "error", message: error instanceof Error ? error.message : String(error) };
    }
    if (doomed.length > 0) for (const listener of [...this.#appliedListeners]) listener();
    return changed.length > 0 ? { kind: "saves-changed" } : null;
  }

  /**
   * Undoes a join that failed after leaving the old space (`JoinChoice`): undoes a replace's deletions
   * (`#undoReplace`),
   * puts the old space's sync state back (`kept`) and links the old space again, so its next sync pushes the edits this
   * device had not pushed yet instead of taking the space's older copies. False when the deleted records or the old
   * sync state could not be put back, or the old space could not be linked again (its code not saved, its keys not
   * derived): the device then stays unlinked, sync stays off for this session (`#recoveryPending`), and the caller
   * keeps
   * the staging, which holds the old code, for the next start to retry (Codex review, PR #1403).
   */
  async #rollBack(undo: ReplaceUndo, previous: string | null, kept: KeptSyncState | null): Promise<boolean> {
    this.#engine = null;
    this.#inFlight = null;
    this.#code = null;
    clearSyncCode(this.#d.storage);
    if (this.#account !== null && loadAccountSession(this.#d.storage)?.token === this.#account.token) {
      clearAccountSession(this.#d.storage);
    }
    this.#account = null;
    // A run of the new space started since (a change's push) finishes before its records are undone.
    await this.#scheduler.idle();
    this.#replaceWrites = null;
    this.#replaceSpace = null;
    this.#replaceOperation = null;
    const restored = await this.#undoReplace(undo);
    // The new space's first sync may have written its own entries: none of them may stay (they would push the records
    // undone here as deleted).
    if (undo.pulled !== null || !restored) await this.#clearState();
    // Without the old sync state, the old space's next sync would merge from scratch and could let its older copies
    // overwrite edits this device never pushed: the state is retried at the next start, from the staging.
    if (!restored || (previous !== null && kept !== null && !(await this.#restoreState(kept)))) {
      this.#holdForRecovery();
      for (const listener of [...this.#changeListeners]) listener();
      return false;
    }
    if (previous === null) {
      for (const listener of [...this.#changeListeners]) listener();
      return true;
    }
    if (!(await this.#relink(previous))) {
      // The old code is kept only in the staging now: the next start saves it again (`#recoverReplace`).
      clearSyncCode(this.#d.storage);
      this.#holdForRecovery();
      return false;
    }
    return true;
  }

  /**
   * Links `previous` again with its sync state as it is, and starts its sync (a rollback's last step). False when its
   * code could not be saved or its keys derived: the device is then unlinked (listeners told).
   */
  async #relink(previous: string): Promise<boolean> {
    let relinked = false;
    try {
      relinked = await this.#adopt(await (this.#d.derive ?? deriveCredentials)(previous));
    } catch {
      // WebCrypto is gone: this device stays unlinked, as `start()` leaves it.
    }
    if (!relinked) for (const listener of [...this.#changeListeners]) listener();
    return relinked;
  }

  /**
   * Writes back the records a replace deleted and, once the new space was linked (`pulled`), deletes each record its
   * first sync wrote that the device did not hold before, if it still holds what the sync wrote: a record made or
   * changed since by the player is theirs and stays. Never the open game's. False when the write failed.
   *
   * A staged record is written back only where its key is gone, or still holds exactly what the replacement's first
   * sync wrote there (`writes`): any other value under it was changed since the staging (in another tab, or after a
   * restart before this recovery) and is newer than the snapshot, so it stays (Codex review, PR #1403). One that still
   * holds the staged value (the delete never reached it) needs no write.
   */
  async #undoReplace(undo: ReplaceUndo): Promise<boolean> {
    const writes: ReadonlyMap<string, string> = undo.pulled?.writes ?? new Map();
    const copies = undo.records
      .filter((record) => record.key.startsWith(COPY_PREFIX))
      .map(({ key, value }) => ({ key: key.slice(COPY_PREFIX.length), value }));
    const records = undo.records.filter((record) => !record.key.startsWith(COPY_PREFIX));
    try {
      if (undo.records.length === 0 && writes.size === 0) return true;
      const current = new Map((await this.#d.local.snapshot()).map((record) => [record.key, record.hash]));
      const open = this.#d.local.openGameId();
      // A game changed since (or open now) stays whole as it is; records put back one by one would splice two games.
      const staged = new Map(records.map((record) => [record.key, record.hash]));
      const games = new Set([...staged.keys(), ...writes.keys()].map(gameOfKey).filter((id) => id !== null));
      const moved = new Set<string>();
      for (const [key, hash] of current) {
        const id = gameOfKey(key);
        if (id === null || !games.has(id)) continue;
        // Still as staged: nothing to keep apart, open or not.
        if (hash !== staged.get(key) && (hash !== writes.get(key) || id === open)) moved.add(id);
      }
      const stays = (key: string): boolean => moved.has(gameOfKey(key) ?? "");
      const restore = records
        .filter((record) => {
          // Staged by a version that still synced it (the app was updated before this recovery): it is this device's own now,
          // and refused by `apply`, which would keep every other record from coming back.
          if (!isSyncedKey(record.key) || stays(record.key)) return false;
          const now = current.get(record.key);
          const wrote = writes.get(record.key);
          // A protected record was never deleted by the replace: gone, it is put back only if the sync deleted it.
          if (now === undefined) return !record.protected || wrote === DELETED_HASH;
          return now !== record.hash && wrote === now;
        })
        .map(({ key, value }) => ({ key, value }));
      let gone: string[] = [];
      if (undo.pulled !== null && writes.size > 0) {
        const before = undo.pulled.before;
        gone = [...current]
          .filter(([key, hash]) => !before.has(key) && writes.get(key) === hash && !stays(key))
          .map(([key]) => key);
      }
      if (restore.length > 0 || gone.length > 0) {
        dropSettingsOf(
          gone.filter((key) => key.startsWith("ls:")).map((key) => key.slice(3)),
          this.#d.storage,
        );
        await this.#d.local.apply(restore, gone);
      }
      if (copies.length > 0) await this.#d.local.restoreCopies?.(copies);
      // The replaced game of each one that stayed comes back beside it, whole.
      for (const id of moved) {
        const old = records.filter((record) => gameOfKey(record.key) === id);
        // The id comes from the operation, so a recovery that runs again finds its copy made.
        if (old.some((record) => record.key === `game:${id}:meta`))
          await this.#d.local.copyGame(standalone(old), `kept-${undo.operation ?? "journal"}-${id}`);
      }
    } catch {
      for (const listener of [...this.#appliedListeners]) listener();
      return false;
    }
    for (const listener of [...this.#appliedListeners]) listener();
    return true;
  }

  /**
   * At start: a join staged and never finished (`JoinChoice`) is undone, or its staging only dropped, by where it got
   * to (the transitions are in order, and each check reads what the one after it would have changed):
   *  - the old code is still saved: the join stopped before it left the old space (or a rollback already put
   *    everything back), so nothing changed: dropped.
   *  - the replace was committed (`#commitStaging`: its first sync succeeded and was checked), or the new code is saved
   *    by a merge (its first sync is an ordinary sync): dropped.
   *  - otherwise (no code, or a replace never committed): undone. The new space's sync state is no sign of a finished
   *    replace: the engine writes it before the service checks the sync (a record it could not read, a recreated
   *    space), so a crash in between would keep a replace that check fails (Codex review, PR #1403).
   * Undoing writes the staged records back (never over a value changed since: `#undoReplace`), deletes what the new
   * space's sync pulled, puts the old sync state and code back and drops the staging. If the write-back, the state's
   * restore or saving the old code fails, the staging stays, the device is unlinked and sync stays off
   * this session (`#recoveryPending`), and the next start tries again.
   */
  async #recoverReplace(): Promise<void> {
    let staged: StagedReplace | null;
    try {
      staged = await this.#staging.read();
    } catch {
      // Unknown whether a join is waiting to be undone: syncing now, or a new join overwriting the staging, could lose
      // the only copy of what it set aside. Sync stays off this session, the code and the staging stay as they are, and
      // the next start reads again (Codex review, PR #1403).
      this.#holdForRecovery();
      return;
    }
    if (!staged) return;
    if (staged.next.startsWith(OVERWRITE_PREFIX)) return this.#recoverOverwrite(staged);
    const storage = this.#d.storage;
    const replace = staged.mode !== "merge";
    const saved = loadSyncCode(storage);
    if (staged.previous !== null && saved === staged.previous) {
      await this.#dropStaging(staged.operation);
      return;
    }
    if ((replace && staged.committed) || (!replace && saved === staged.next)) {
      await this.#dropStaging(staged.operation);
      return;
    }
    const undone =
      !replace ||
      (await this.#undoReplace({
        operation: staged.operation,
        records: staged.records,
        pulled: {
          before: new Set(staged.before),
          writes: new Map((staged.writes ?? []).map((write) => [write.key, write.hash])),
        },
      }));
    await this.#clearState();
    // A replace by an account's saves: its session goes with it, here and (best effort) on the Worker, or this start
    // would link the account again and merge what was just put back.
    const session = loadAccountSession(storage);
    if (session && accountLinkKey(session) === staged.next) {
      clearAccountSession(storage);
      void this.#d.signOutAccount?.(session.token).catch(() => undefined);
    }
    if (!undone || (staged.previous !== null && staged.kept && !(await this.#restoreState(staged.kept)))) {
      // Sync stays off this session; the staging (with the old code and state) stays for the next start to try again.
      clearSyncCode(storage);
      this.#holdForRecovery();
      return;
    }
    if (staged.previous !== null) {
      if (!saveSyncCode(storage, staged.previous) || loadSyncCode(storage) !== staged.previous) {
        // The staging holds the only copy of the old code: it stays, sync stays off, and the next start saves the code
        // again (the records and state put back above are found already back) (Codex review, PR #1403).
        clearSyncCode(storage);
        this.#holdForRecovery();
        return;
      }
    } else {
      clearSyncCode(storage);
    }
    this.#code = loadSyncCode(storage);
    await this.#dropStaging(staged.operation);
  }

  /** Sync off for this session, link changes refused (`storage`): a staged join awaits the next start. */
  #holdForRecovery(): void {
    this.#code = null;
    this.#recoveryPending = true;
    this.status.set({ state: "off", lastSyncedAt: null });
  }

  async #clearState(): Promise<void> {
    try {
      await this.#d.state.clear();
    } catch {
      // A leftover is discarded at the next start without a link, or by a link to another space (keyed by space id).
    }
  }

  async #engageWith(code: string): Promise<void> {
    const creds = await (this.#d.derive ?? deriveCredentials)(code);
    this.#install(creds);
  }

  #install(creds: SyncCredentials): void {
    const link = linkKeyOf(creds);
    const engine = new SyncEngine({
      credentials: creds,
      local: this.#recordingLocal(),
      state: this.#d.state,
      resolveConflict: (conflict) => this.#ask(conflict),
      ...(this.#d.contentVersion ? { contentVersion: this.#d.contentVersion } : {}),
      api: this.#guardedApi(this.#d.engineApi ?? defaultSyncApi),
      // A replace's first sync only pulls: nothing reaches the space until the replace has committed (`#replace`).
      pullOnly: () => this.#replaceSpace !== null,
      ...(this.#d.describeGame ? { describeGame: this.#d.describeGame } : {}),
      ...(this.#d.now ? { now: this.#d.now } : {}),
    });
    const guarded: SchedulerEngine = {
      sync: (options) => this.#runGuarded(link, guarded, options?.wait === true),
    };
    this.#inner = {
      link,
      run: () => {
        const run = engine.sync().then(async (result) => {
          // A revoked session or a deleted account: nothing noted about an account left is to be trusted.
          if (!result.ok && result.failure.kind === "not-found" && creds.recoveryCode === "") {
            await this.#dropLeftNote();
          }
          // Not a replace's pull, which may still be undone: its commit records it.
          if (result.ok && creds.recoveryCode === "" && this.#replaceSpace === null) {
            rememberSpace(this.#d.storage, creds.spaceId);
          }
          if (result.applied > 0) for (const listener of [...this.#appliedListeners]) listener();
          return result;
        });
        this.#inFlight = run;
        // A revoked session reads as "no such space": ask the account routes, after the run (a sign-out waits for it).
        if (this.#account !== null && this.#d.checkAccountSession) {
          const check = this.#d.checkAccountSession;
          void run.then((result) => {
            if (!result.ok && result.failure.kind === "not-found") void check().catch(() => undefined);
          });
        }
        return run;
      },
    };
    this.#engine = guarded;
  }

  /**
   * The engine's API, held to the space a replace's question showed while its first sync runs (`#replaceSpace`): the
   * engine's "create the space" (it calls that whenever its sync state is new) only looks the space up, and a space
   * that is gone, or was recreated (another epoch) since the question, answers `not-found`, as does a page of changes
   * from another epoch. The engine would otherwise make an empty space, or start over in a recreated one, and the
   * replace would trade this device's saves for nothing (Codex review, PR #1403). No batch is sent at all until the
   * replace has committed. At any other time it is `api` as is.
   */
  #guardedApi(api: SyncEngineApi): SyncEngineApi {
    const gone = { ok: false, failure: { kind: "not-found" } } as const;
    return {
      ...api,
      createSpace: async (creds) => {
        const expected = this.#replaceSpace;
        if (expected === null) return api.createSpace(creds);
        const found = await this.#api.spaceInfo(creds);
        if (!found.ok) return found;
        if (found.info.epoch !== expected.epoch) return gone;
        return { ok: true, info: found.info, created: false };
      },
      changes: async (creds, since) => {
        const got = await api.changes(creds, since);
        const expected = this.#replaceSpace;
        if (expected !== null && got.ok && got.changes.epoch !== expected.epoch) return gone;
        return got;
      },
      // Never while a replace is unsettled: its runs only pull (`pullOnly`), and this refuses a batch outright should
      // one slip through, since a write the space accepted could not be undone by a rollback (Codex review, PR #1403).
      batch: async (creds, ops) =>
        this.#replaceSpace === null ? api.batch(creds, ops) : { ok: false, failure: { kind: "unavailable" } },
    };
  }

  /**
   * The engine's view of this device's saves: while a replace's first sync runs (`#replaceWrites`), each batch of
   * writes
   * is recorded in the staging, with the hash of each value, before it is applied, so an undo (now or at the next
   * start) deletes only what the sync wrote. A recording that fails fails the write, and so the first sync.
   */
  #recordingLocal(): LocalSaveData {
    const local = this.#d.local;
    return {
      snapshot: () => local.snapshot(),
      openGameId: () => local.openGameId(),
      copyGame: (records, id) => local.copyGame(records, id),
      apply: async (write, deleted) => {
        const log = this.#replaceWrites;
        if (log !== null && (write.length > 0 || deleted.length > 0)) {
          // Deletes first, as `apply` does them, so a key deleted and written in one apply is recorded as written.
          const recorded: StagedWrite[] = [
            ...deleted.map((key) => ({ key, hash: DELETED_HASH })),
            ...(await Promise.all(write.map(async ({ key, value }) => ({ key, hash: await hashValue(value) })))),
          ];
          await this.#staging.recordWrites(recorded, this.#replaceOperation ?? undefined);
          for (const { key, hash } of recorded) log.set(key, hash);
        }
        return local.apply(write, deleted);
      },
    };
  }

  #ask(conflict: GameConflict): Promise<ConflictChoice> {
    if (this.#d.onTable?.()) {
      this.#held = true;
      return Promise.resolve("later");
    }
    // A link change is queued for the lock this run holds: it cannot wait on a player's answer.
    if (this.#linkOps > 0) return Promise.resolve("later");
    return new Promise<ConflictChoice>((resolve) => {
      let answered = false;
      const pending: PendingConflict = {
        conflict,
        answer: (choice) => {
          if (answered) return;
          // The engine treats "keep both" on a campaign game as a programming error: refuse it here.
          if (choice === "keep-both" && conflict.campaign) return;
          answered = true;
          const at = this.#queue.indexOf(pending);
          if (at >= 0) this.#queue.splice(at, 1);
          resolve(choice);
        },
      };
      this.#queue.push(pending);
      for (const listener of [...this.#conflictListeners]) listener(pending);
    });
  }

  /**
   * Under the tabs' lock: an account link ends with its sign-out, not only its sync, so no later start links it again.
   * The link and the stored session are dropped here (`#stopSyncing`); the account service's sign-out (which tells the
   * Worker, then unlinks through this service, so it queues for the lock this holds) is started, not waited for. It is
   * handed the session's token, read before the clear: the account service may be built only now, from storage.
   */
  async #leaveAccount(): Promise<void> {
    const token = this.#account?.token ?? loadAccountSession(this.#d.storage)?.token;
    await this.#stopSyncing();
    const signOut = this.#d.signOutAccount;
    if (signOut && token) void signOut(token).catch(() => undefined);
  }

  /**
   * Puts back the sync state `#readState` read. Entries go first and the meta last, so a failure part-way never
   * leaves a cursor without the entries it stands for: on any failure the state is cleared again and false is returned,
   * for the caller to keep the staging and try again at the next start.
   */
  async #restoreState(kept: KeptSyncState): Promise<boolean> {
    try {
      await this.#d.state.clear();
      await this.#d.state.putEntries(kept.entries);
      await this.#d.state.setMeta(kept.meta);
      return true;
    } catch {
      await this.#clearState();
      return false;
    }
  }

  /** Waits out a run in progress (answering its questions), then forgets the space, the code and the sync state. */
  async #stopSyncing(): Promise<void> {
    await this.#quiesce();
    await this.#forget();
  }

  /**
   * Answers this tab's open conflict questions "later" before a link change queues for the tabs' lock: the run that
   * asked holds that lock until it is answered, so waiting for the lock first would wait on the question for ever.
   */
  #answerQuestionsLater(): void {
    for (const pending of [...this.#queue]) pending.answer("later");
  }

  /**
   * Stops the engine and waits out a run in progress (answering its questions "later"); the code and the sync state
   * stay, so a join can stage them before anything is cleared (`#stage`). Bumps `#linkGeneration`.
   */
  async #quiesce(): Promise<void> {
    this.#linkGeneration++;
    for (const pending of [...this.#queue]) pending.answer("later");
    const running = this.#inFlight;
    this.#engine = null;
    if (running) {
      try {
        await running;
      } catch {
        // The run's own failure was already shown; the space is being left anyway.
      }
    }
    for (const pending of [...this.#queue]) pending.answer("later");
    this.#inFlight = null;
  }

  /** The sync state, for a join's rollback (`#rollBack`); null if it could not be read (the join then stops). */
  async #readState(): Promise<KeptSyncState | null> {
    try {
      return { meta: await this.#d.state.meta(), entries: [...(await this.#d.state.entries()).values()] };
    } catch {
      return null;
    }
  }

  /** Forgets the code and the sync state, once runs have stopped (`#quiesce`). */
  async #forget(): Promise<void> {
    clearSyncCode(this.#d.storage);
    if (this.#account !== null) clearAccountSession(this.#d.storage);
    this.#code = null;
    this.#account = null;
    try {
      await this.#d.state.clear();
    } catch {
      // A leftover is discarded at the next start without a link, or by a link to another space (keyed by space id).
    }
    try {
      // A copy flagged against the cloud's run (docs/online-campaigns.md 6.2) is a plain copy once nothing syncs it any more.
      await this.#d.local.settleCloudRuns?.();
    } catch {
      // The flag is cleared by the next sync's end, or the player's promotion is refused until then.
    }
    this.status.set({ state: "off", lastSyncedAt: null });
    for (const listener of [...this.#changeListeners]) listener();
  }
}

/** What `#stage` answers: what it staged, or why it could not. */
type StageResult =
  | {
      readonly ok: true;
      readonly written: boolean;
      /** The join's staging operation (`StagedReplace.operation`), made even when nothing was written. */
      readonly operation: string;
      readonly records: readonly StagedRecord[];
      readonly before: ReadonlySet<string>;
    }
  | { readonly ok: false; readonly failure: SyncServiceFailure };

/** The old space's sync state, read as a join leaves it, so a failed join can put it back (`#rollBack`). */
interface KeptSyncState {
  readonly meta: SyncMeta;
  readonly entries: readonly SyncedEntry[];
}

/**
 * What undoing a replace takes: the records it deleted and, once the new space was linked (else null: nothing can have
 * been pulled), every key the device held before and what the first sync wrote (key to the hash of the value written).
 */
interface ReplaceUndo {
  /** The staging's operation (`StagedReplace.operation`); absent from one staged before it had any. */
  readonly operation?: string | undefined;
  readonly records: readonly StagedRecord[];
  readonly pulled: { readonly before: ReadonlySet<string>; readonly writes: ReadonlyMap<string, string> } | null;
}

const NOTHING_TO_UNDO: ReplaceUndo = { records: [], pulled: null };

/**
 * The link stored for every tab, as one comparable key: the recovery code, else the account session (its token and
 * space). A code takes precedence, as at `start()`: a session still marked `pendingReplace` beside it is a switch not
 * made yet (`linkAccount` makes it under the tabs' lock).
 */
function storedLinkKey(storage: CodeStorage): string | null {
  const code = loadSyncCode(storage);
  if (code !== null) return `code:${code}`;
  const session = loadAccountSession(storage);
  return session === null ? null : accountLinkKey(session);
}

const accountLinkKey = (session: { readonly token: string; readonly spaceId: string }): string =>
  `account:${session.token}:${session.spaceId}`;

/** The key (`storedLinkKey`) of the link `creds` sync: a recovery code's, or an account session's (no code). */
function linkKeyOf(creds: SyncCredentials): string {
  return creds.recoveryCode !== "" ? `code:${creds.recoveryCode}` : accountLinkKey(creds);
}

/** A join's staging operation id: random, so two tabs never make the same one. */
function newOperationId(): string {
  const random = globalThis.crypto?.randomUUID?.bind(globalThis.crypto);
  return random ? random() : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
}

const STORAGE: SyncServiceFailure = { kind: "storage" };

/** Only a full disk is called one. */
const writeFailure = (error: unknown): "storage" | "failed" =>
  (error as { name?: unknown } | null)?.name === "QuotaExceededError" ? "storage" : "failed";

/** The tabs' lock could not be requested: a link change answers this and changes nothing (fail closed). */
const UNAVAILABLE: { readonly ok: false; readonly failure: SyncServiceFailure } = {
  ok: false,
  failure: { kind: "unavailable" },
};

/** As `UNAVAILABLE`, where the browser has no Web Locks at all, so trying again can't help. */
const NO_LOCKS: { readonly ok: false; readonly failure: SyncServiceFailure } = {
  ok: false,
  failure: { kind: "no-locks" },
};

const RECOVERY_PENDING: { readonly ok: false; readonly failure: SyncServiceFailure } = {
  ok: false,
  failure: { kind: "recovery-pending" },
};

/** Runs a read again, once, when the first got no answer. */
async function twice<T>(read: () => Promise<SyncResult<T>>): Promise<SyncResult<T>> {
  const first = await read();
  return first.ok || first.failure.kind !== "unavailable" ? first : read();
}

/** Thrown by `whileSyncPaused` when the tabs' lock could not be requested: nothing was removed. */
export class SyncLockRefused extends Error {
  constructor() {
    super("The sync lock could not be requested.");
  }
}

/** Thrown by `#crossTab` when the browser refused the lock request; the work behind it never ran. */
class LockRefused extends Error {
  constructor() {
    super("The sync lock could not be requested.");
  }
}

const STORAGE_FAILURE: { readonly ok: false; readonly failure: SyncServiceFailure } = {
  ok: false,
  failure: STORAGE,
};
