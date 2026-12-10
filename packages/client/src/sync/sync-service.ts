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
 */
import { parseRecoveryCode } from "@mc/sync-worker/sync-protocol";
import type { SpaceInfo } from "@mc/sync-worker/sync-protocol";
import type { TransferFailure } from "../save-data/transfer-client.js";
import { hasDeviceSaves, joinPreviewOf, keysToReplace, type JoinPreview } from "./join-preview.js";
import { onSaveDataChanged, type SaveDataChangeReason } from "./save-data-changed.js";
import * as syncApi from "./sync-api.js";
import type { SyncFailure, SyncResult } from "./sync-api.js";
import {
  clearSyncCode,
  deriveCredentials,
  loadSyncCode,
  newRecoveryCode,
  saveSyncCode,
  type CodeStorage,
  type SyncCredentials,
} from "./sync-credentials.js";
import { SyncEngine, type SyncEngineApi, type SyncRunResult } from "./sync-engine.js";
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

export interface SyncServiceDeps {
  /** `localStorage`, where the recovery code is kept. */
  readonly storage: CodeStorage;
  readonly local: LocalSaveData;
  readonly state: SyncStateStore;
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
  /** The player chose not to join when asked what to do with this device's saves (`JoinOptions.onExisting`). */
  | { readonly kind: "cancelled" }
  /**
   * The player answered the join question, but the link changed while they were choosing (another join, a setup, an
   * unlink, the cloud copy deleted): the answer was about a device and a space no longer at stake, so nothing changed.
   */
  | { readonly kind: "link-changed" }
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
 * linked this very space answers ok: there is nothing left to do.) Otherwise a merge or a replace runs in this order, each step
 * only once the one before it succeeded:
 *  1. Storage check: the new code is written to storage and the old one (or none) put back at once. A browser that
 *     refuses either write answers `storage` with nothing changed: no record deleted, the old link kept and still
 *     syncing (if the old code could not be put back, storage is cleared rather than left naming the new space).
 *  2. The old space is left (a run in progress is waited out, its code and sync state forgotten). Nothing is pushed to
 *     it, so it keeps every record. Its sync state is read first and kept aside for a rollback.
 *  3. Replace only: one snapshot of this device's records is taken, the sync state cleared and the records
 *     `keysToReplace` names deleted. The new space's first sync then only pulls: a record gone here has no state entry,
 *     so no deletion is pushed.
 *  4. The new code is saved and the first sync started.
 * If step 3 or 4 fails, the records step 3 deleted are written back from its snapshot, the old space's sync state kept
 * at step 2 is put back, and the old space (if any) is linked again; the join answers `error` (or `storage`). With its
 * state back, the old space's next sync pushes this device's edits it had not pushed yet, rather than letting the
 * space's older copies overwrite them. If the write-back failed, the state is left clear instead, so that sync is a
 * plain merge that pulls back what the write-back could not restore (a kept entry would push those records as deleted).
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

type Unsubscribe = () => void;

export class SyncService {
  readonly status: SyncStatusStore;
  readonly #d: SyncServiceDeps;
  readonly #api: SyncServiceApi;
  readonly #scheduler: SyncScheduler;
  #code: string | null;
  #engine: SchedulerEngine | null = null;
  #inFlight: Promise<unknown> | null = null;
  readonly #conflictListeners = new Set<(pending: PendingConflict) => void>();
  readonly #queue: PendingConflict[] = [];
  readonly #appliedListeners = new Set<() => void>();
  readonly #changeListeners = new Set<() => void>();
  readonly #resumeListeners = new Set<(checking: boolean) => void>();
  #started = false;
  #held = false;
  /** Bumped by every link or unlink (`#adopt`, `#stopSyncing`), so a join can tell its question went stale. */
  #linkGeneration = 0;
  /** The tail of the link changes queued so far: each waits for the one before it (`#exclusiveLink`). */
  #linkLock: Promise<unknown> = Promise.resolve();

  constructor(deps: SyncServiceDeps) {
    this.#d = deps;
    this.#api = deps.api ?? defaultServiceApi;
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
    return this.#code !== null;
  }

  /** The saved recovery code (ungrouped), for "Show recovery code"; null when sync is off. */
  recoveryCode(): string | null {
    return this.#code;
  }

  /** Boot: derives the saved code's credentials and starts syncing. Safe to call once; a damaged code reads as off. */
  async start(): Promise<void> {
    if (this.#started) return;
    this.#started = true;
    if (this.#code !== null) {
      try {
        await this.#engageWith(this.#code);
      } catch {
        // WebCrypto is missing: sync stays off for this session, the code stays saved.
        this.#engine = null;
      }
    }
    this.#scheduler.start();
  }

  /** Turns sync on with a fresh recovery code. Nothing is saved when the space can't be created. */
  setUp(): Promise<ServiceResult<{ readonly recoveryCode: string }>> {
    return this.#exclusiveLink(() => this.#setUp());
  }

  async #setUp(): Promise<ServiceResult<{ readonly recoveryCode: string }>> {
    if (this.#code !== null) return { ok: true, recoveryCode: this.#code };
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
    // The link this join's question (if any) is about: a change to it before the commit makes the answer stale.
    const generation = this.#linkGeneration;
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
    return this.#exclusiveLink(() => this.#commitJoin(code, creds, choice, generation));
  }

  /** A join's changes, once the player chose (`JoinChoice`), run under the link lock. */
  async #commitJoin(
    code: string,
    creds: SyncCredentials,
    choice: Exclude<JoinChoice, "cancel">,
    generation: number,
  ): Promise<ServiceResult> {
    // Another join or setup may have linked this very space while the player was deciding: nothing is left to do, and a
    // replace now would delete records that space's sync already counts as this device's.
    if (this.#code === code) return { ok: true };
    // Any other change to the link meanwhile (a join or setup of another space, an unlink, the cloud copy deleted):
    // the question described what was at stake then, so this join changes nothing (Codex review, PR #1403).
    if (this.#linkGeneration !== generation) return { ok: false, failure: { kind: "link-changed" } };
    const previous = this.#code;
    if (!this.#canKeepCode(code, previous)) return STORAGE_FAILURE;
    const kept = previous !== null ? await this.#stopSyncing({ keepState: true }) : null;
    let deleted: readonly { key: string; value: unknown }[] = [];
    if (choice === "replace") {
      const cleared = await this.#clearLocalSaves();
      if (!cleared.ok) {
        await this.#rollBack(cleared.deleted, previous, kept);
        return { ok: false, failure: cleared.failure };
      }
      deleted = cleared.deleted;
    }
    let adopted = false;
    try {
      adopted = await this.#adopt(creds);
    } catch {
      // Treated as a refusal to keep the code: rolled back below.
    }
    if (adopted) return { ok: true };
    await this.#rollBack(deleted, previous, kept);
    return STORAGE_FAILURE;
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

  /** Stops syncing on this device. Local saves stay; the cloud copy stays for other devices. */
  unlink(): Promise<void> {
    return this.#exclusiveLink(async () => {
      await this.#stopSyncing();
    });
  }

  /**
   * Runs `work` with no sync run in progress and none starting until it settles: a run already going is waited out
   * first (answering its questions is the player's, as ever). Past games' removal (#1159) writes a removed game's kept
   * progress and deletes the game in here, so no run's snapshot or apply falls between the two. With sync off it only
   * runs `work`.
   *
   * The wait for a run in progress has no limit: a run blocked on a conflict question holds the removal until the
   * player answers it (or unlinks, which answers "later"). The pause itself is bounded once `work` starts: after
   * `PAUSE_LIMIT_MS` runs may start again even if `work` never settles, so a stuck removal can't keep sync paused for
   * the rest of the session.
   */
  async whileSyncPaused<T>(work: () => Promise<T>): Promise<T> {
    const release = this.#scheduler.pauseRuns();
    const timers = this.#d.timers ?? platformTimers;
    let limit: unknown = null;
    try {
      await this.#scheduler.idle();
      limit = timers.set(release, PAUSE_LIMIT_MS);
      return await work();
    } finally {
      if (limit !== null) timers.clear(limit);
      release();
    }
  }

  /** Deletes the cloud copy for every device, then unlinks this one. On failure nothing changes. */
  deleteCloudData(): Promise<ServiceResult> {
    return this.#exclusiveLink(() => this.#deleteCloudData());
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

  /** Runs `work` once every link change queued before it has settled; the next one waits for this one. */
  #exclusiveLink<T>(work: () => Promise<T>): Promise<T> {
    const run = this.#linkLock.then(work, work);
    this.#linkLock = run.catch(() => undefined);
    return run;
  }

  #emitResume(checking: boolean): void {
    for (const listener of [...this.#resumeListeners]) listener(checking);
  }

  /** Saves the code, brings the engine up and runs the first sync. `false` when the code could not be kept. */
  async #adopt(creds: SyncCredentials): Promise<boolean> {
    if (!saveSyncCode(this.#d.storage, creds.recoveryCode)) return false;
    this.#linkGeneration++;
    this.#code = creds.recoveryCode;
    this.#install(creds);
    for (const listener of [...this.#changeListeners]) listener();
    // The first sync: pulls what the space holds and pushes this device's saves. Not awaited, the status shows it.
    void this.#scheduler.syncNow();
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
   * A join's "replace": deletes every synced record on this device except the open game's and what it names
   * (`keysToReplace`), once sync is off. The sync state is cleared first, so the first sync of the new space starts
   * with no entries and a record gone here is not pushed as a deletion (the engine tombstones only keys it has an entry
   * for): it only pulls. Answers the records it set out to delete, from one snapshot, so a failure here or later can
   * write them back (`#rollBack`); on a failure, `deleted` is what may already be gone.
   */
  async #clearLocalSaves(): Promise<
    | { readonly ok: true; readonly deleted: readonly { key: string; value: unknown }[] }
    | {
        readonly ok: false;
        readonly failure: SyncServiceFailure;
        readonly deleted: readonly { key: string; value: unknown }[];
      }
  > {
    let deleted: { key: string; value: unknown }[] = [];
    try {
      const records = await this.#d.local.snapshot();
      const keys = new Set(keysToReplace(records, this.#d.local.openGameId()));
      deleted = records.filter((record) => keys.has(record.key)).map(({ key, value }) => ({ key, value }));
      await this.#d.state.clear();
      if (deleted.length > 0)
        await this.#d.local.apply(
          [],
          deleted.map((record) => record.key),
        );
    } catch (error) {
      return {
        ok: false,
        failure: { kind: "error", message: error instanceof Error ? error.message : String(error) },
        deleted,
      };
    }
    if (deleted.length > 0) for (const listener of [...this.#appliedListeners]) listener();
    return { ok: true, deleted };
  }

  /**
   * Undoes a join that failed after leaving the old space (`JoinChoice`): writes back the records a replace deleted,
   * puts the old space's sync state back (`kept`) and links the old space again, so its next sync pushes the edits this
   * device had not pushed yet instead of taking the space's older copies. Best effort: a write-back that fails leaves
   * those records to the old space's next sync, which pulls them; the state then stays clear, so none of them is
   * pushed as a deletion.
   */
  async #rollBack(
    deleted: readonly { key: string; value: unknown }[],
    previous: string | null,
    kept: KeptSyncState | null,
  ): Promise<void> {
    this.#engine = null;
    this.#inFlight = null;
    this.#code = null;
    clearSyncCode(this.#d.storage);
    let restored = true;
    if (deleted.length > 0) {
      try {
        await this.#d.local.apply(deleted, []);
      } catch {
        // Left to the old space's next sync, below.
        restored = false;
      }
      for (const listener of [...this.#appliedListeners]) listener();
    }
    if (previous === null) {
      for (const listener of [...this.#changeListeners]) listener();
      return;
    }
    if (kept && restored) await this.#restoreState(kept);
    let relinked = false;
    try {
      relinked = await this.#adopt(await (this.#d.derive ?? deriveCredentials)(previous));
    } catch {
      // WebCrypto is gone: this device stays unlinked, as `start()` leaves it.
    }
    if (!relinked) for (const listener of [...this.#changeListeners]) listener();
  }

  async #engageWith(code: string): Promise<void> {
    const creds = await (this.#d.derive ?? deriveCredentials)(code);
    this.#install(creds);
  }

  #install(creds: SyncCredentials): void {
    const engine = new SyncEngine({
      credentials: creds,
      local: this.#d.local,
      state: this.#d.state,
      resolveConflict: (conflict) => this.#ask(conflict),
      ...(this.#d.contentVersion ? { contentVersion: this.#d.contentVersion } : {}),
      ...(this.#d.engineApi ? { api: this.#d.engineApi } : {}),
      ...(this.#d.describeGame ? { describeGame: this.#d.describeGame } : {}),
      ...(this.#d.now ? { now: this.#d.now } : {}),
    });
    this.#engine = {
      sync: () => {
        const run = engine.sync().then((result) => {
          if (result.applied > 0) for (const listener of [...this.#appliedListeners]) listener();
          return result;
        });
        this.#inFlight = run;
        return run;
      },
    };
  }

  #ask(conflict: GameConflict): Promise<ConflictChoice> {
    if (this.#d.onTable?.()) {
      this.#held = true;
      return Promise.resolve("later");
    }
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
   * Puts back the sync state `#stopSyncing` kept. Entries go first and the meta last, so a failure part-way never
   * leaves a cursor without the entries it stands for: on any failure the state is cleared again (a plain merge).
   */
  async #restoreState(kept: KeptSyncState): Promise<void> {
    try {
      await this.#d.state.clear();
      await this.#d.state.putEntries(kept.entries);
      await this.#d.state.setMeta(kept.meta);
    } catch {
      try {
        await this.#d.state.clear();
      } catch {
        // The state is keyed by space id: a leftover is discarded at the next link.
      }
    }
  }

  /**
   * Waits out a run in progress (answering its questions), then forgets the space, the code and the sync state. With
   * `keepState` it reads the sync state just before clearing it and answers it (null if it could not be read), for a
   * join's rollback (`#rollBack`).
   */
  async #stopSyncing(options: { readonly keepState?: boolean } = {}): Promise<KeptSyncState | null> {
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
    clearSyncCode(this.#d.storage);
    this.#code = null;
    let kept: KeptSyncState | null = null;
    if (options.keepState) {
      try {
        kept = { meta: await this.#d.state.meta(), entries: [...(await this.#d.state.entries()).values()] };
      } catch {
        // Nothing to put back on a rollback: the old space's next sync is a plain merge.
      }
    }
    try {
      await this.#d.state.clear();
    } catch {
      // The state is keyed by space id: a leftover is discarded at the next link.
    }
    this.status.set({ state: "off", lastSyncedAt: null });
    for (const listener of [...this.#changeListeners]) listener();
    return kept;
  }
}

/** The old space's sync state, read as a join leaves it, so a failed join can put it back (`#rollBack`). */
interface KeptSyncState {
  readonly meta: SyncMeta;
  readonly entries: readonly SyncedEntry[];
}

/** How long `whileSyncPaused` keeps runs from starting once its work has begun. */
const PAUSE_LIMIT_MS = 60_000;

const platformTimers: Timers = {
  set: (fn, ms) => globalThis.setTimeout(fn, ms),
  clear: (handle) => globalThis.clearTimeout(handle as ReturnType<typeof setTimeout>),
};

const STORAGE_FAILURE: { readonly ok: false; readonly failure: SyncServiceFailure } = {
  ok: false,
  failure: { kind: "storage" },
};
