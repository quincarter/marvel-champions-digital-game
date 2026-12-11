/**
 * What the player sees of device sync: a small observable status and the one line that says it ("Synced 2 min ago").
 * Plain data and plain functions; the scheduler writes it, a screen subscribes.
 */
import { formatRecoveryCode, parseRecoveryCode } from "@mc/sync-worker/sync-protocol";
import { t, tPlural } from "../i18n/translate.js";
import type { SyncRunFailure } from "./sync-engine.js";

export type SyncState = "off" | "syncing" | "synced" | "pending" | "offline" | "error";

export interface SyncStatus {
  readonly state: SyncState;
  readonly lastSyncedAt: number | null;
  /** Set with `error` (and `offline`'s cause is always "unavailable"). */
  readonly failure?: SyncRunFailure;
  /** Games the player was asked about in the last run. */
  readonly conflicts?: number;
  /**
   * The last run left something alone because another device runs a newer build (records of a newer database, a
   * newer writer's record or game). Said in the status line; it clears when a later run finds nothing of the kind.
   */
  readonly newerElsewhere?: boolean;
  /**
   * The recovery code a cancelled sign-in replaced could not be linked again, so the line shows it for the player to
   * note and join with again. Kept on every later status (`SyncStatusStore.keepUnrestoredCode`) until a join or setup
   * succeeds.
   */
  readonly unrestoredCode?: string;
}

export const newerElsewhereText = (): string => t("sync.status.newerElsewhereText");

export const OFF_STATUS: SyncStatus = { state: "off", lastSyncedAt: null };

type Listener = (status: SyncStatus) => void;

export class SyncStatusStore {
  #status: SyncStatus;
  /** `SyncStatus.unrestoredCode`, carried onto every status set until cleared. */
  #unrestored: string | null = null;
  readonly #listeners = new Set<Listener>();

  constructor(initial: SyncStatus = OFF_STATUS) {
    this.#status = initial;
  }

  get(): SyncStatus {
    return this.#status;
  }

  /**
   * Merges `patch` over the current status and tells subscribers; an unchanged status tells nobody. A kept unrestored
   * code (`keepUnrestoredCode`) rides on every status, whatever the patch says.
   */
  set(patch: Partial<SyncStatus> & Pick<SyncStatus, "state">): void {
    const { unrestoredCode: _ignored, ...rest } = { lastSyncedAt: this.#status.lastSyncedAt, ...patch };
    const next: SyncStatus = this.#unrestored === null ? rest : { ...rest, unrestoredCode: this.#unrestored };
    const same =
      next.state === this.#status.state &&
      next.lastSyncedAt === this.#status.lastSyncedAt &&
      next.conflicts === this.#status.conflicts &&
      next.newerElsewhere === this.#status.newerElsewhere &&
      next.unrestoredCode === this.#status.unrestoredCode &&
      JSON.stringify(next.failure) === JSON.stringify(this.#status.failure);
    this.#status = next;
    if (!same) for (const listener of [...this.#listeners]) listener(next);
  }

  /** Keeps `code` on this status and every later one until called with null (a join or setup succeeded). */
  keepUnrestoredCode(code: string | null): void {
    if (code === this.#unrestored) return;
    this.#unrestored = code;
    this.set({ ...this.#status });
  }

  /** Subscribes (called at once with the current status); returns the unsubscribe function. */
  subscribe(listener: Listener): () => void {
    this.#listeners.add(listener);
    listener(this.#status);
    return () => this.#listeners.delete(listener);
  }
}

/** "just now", "2 min ago", "3 h ago", "5 days ago". */
export function agoText(then: number, now: number): string {
  const seconds = Math.max(0, Math.floor((now - then) / 1000));
  if (seconds < 45) return t("sync.ago.now");
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return t("sync.ago.min", { count: Math.max(1, minutes) });
  const hours = Math.round(minutes / 60);
  if (hours < 24) return t("sync.ago.hours", { count: hours });
  const days = Math.round(hours / 24);
  return tPlural("sync.ago.days", days);
}

export function failureText(failure: SyncRunFailure | undefined): string {
  switch (failure?.kind) {
    case "space-full":
      return t("sync.status.full");
    case "not-found":
      return t("sync.status.notFound");
    case "rate-limited":
      return t("sync.status.rate");
    case "blocked":
      return t("sync.status.blocked");
    case "unsupported":
      return t("sync.status.unsupported");
    case "too-large":
      return t("sync.status.tooLarge");
    case "retry-later":
      return t("sync.status.retry");
    case "unavailable":
      return t("sync.status.unavailable");
    case "error":
      return t("sync.status.error");
    default:
      return t("sync.status.failed");
  }
}

/** The line with the newer-build note after it ("Synced 2 min ago · Another device has a newer version of the game"). */
function withNote(line: string, status: SyncStatus): string {
  return status.newerElsewhere ? `${line} · ${newerElsewhereText()}` : line;
}

/** The unrestored recovery code's line (`SyncStatus.unrestoredCode`), its code grouped for reading. */
function codeNotRestoredText(unrestored: string): string {
  const parsed = parseRecoveryCode(unrestored);
  return t("sync.status.codeNotRestored", { code: parsed ? formatRecoveryCode(parsed) : unrestored });
}

export function statusLine(status: SyncStatus, now: number): string {
  if (status.unrestoredCode === undefined) return stateLine(status, now);
  // Shown in every state until a join or setup succeeds: alone when there is nothing else to say, else after the line.
  if (status.state === "error" || status.state === "off") return codeNotRestoredText(status.unrestoredCode);
  return `${stateLine(status, now)} · ${codeNotRestoredText(status.unrestoredCode)}`;
}

function stateLine(status: SyncStatus, now: number): string {
  switch (status.state) {
    case "off":
      return t("sync.status.off");
    case "syncing":
      return t("sync.status.syncing");
    case "synced":
      return withNote(
        status.lastSyncedAt === null
          ? t("sync.status.synced")
          : t("sync.status.syncedAgo", { ago: agoText(status.lastSyncedAt, now) }),
        status,
      );
    case "pending":
      return withNote(t("sync.status.pending"), status);
    case "offline":
      return t("sync.status.offline");
    case "error":
      return failureText(status.failure);
  }
}
