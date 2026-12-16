/**
 * Which campaign boxes' unlock splash (#1524) the player has seen: one mark per finished box, shared by the Finale's
 * "Show what I unlocked" and the Saga's own replay of a splash never seen. Kept in `localStorage` under an `mc-*` key,
 * so the save-data export and device sync carry it, with the storage passed in so the rule is tested without a browser.
 *
 * The record holds `since`, the time this install first read progress with the splash in it, and the boxes seen. Only a
 * win finished after `since` can be news: a player who finished boxes before the splash existed, or a new device that
 * syncs old wins in later, is not shown them all at once. Device sync merges two records (`mergeUnlockSplashSeen`): the
 * earlier `since` and every box either one saw.
 */
import { notifySaveDataChanged } from "../sync/save-data-changed.js";

export const UNLOCK_SPLASH_SEEN_KEY = "mc-unlock-splash-seen";

type PrefStorage = Pick<Storage, "getItem" | "setItem">;

export interface UnlockSplashSeen {
  /** Epoch milliseconds: wins finished before this are never news. */
  readonly since: number;
  readonly seen: ReadonlySet<string>;
}

const browserStorage = (): PrefStorage | null => {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
};

function parse(raw: unknown): UnlockSplashSeen | null {
  try {
    const value: unknown = typeof raw === "string" ? JSON.parse(raw) : raw;
    if (typeof value !== "object" || value === null) return null;
    const { since, seen } = value as { since?: unknown; seen?: unknown };
    if (typeof since !== "number" || !Number.isFinite(since) || !Array.isArray(seen)) return null;
    return { since, seen: new Set(seen.filter((id): id is string => typeof id === "string")) };
  } catch {
    return null;
  }
}

const textOf = (record: UnlockSplashSeen): string =>
  JSON.stringify({ since: record.since, seen: [...record.seen].sort() });

/** The stored record, or null when nothing was ever stored (or the store holds nonsense or can't be read). */
export function unlockSplashesSeen(storage: PrefStorage | null = browserStorage()): UnlockSplashSeen | null {
  try {
    return parse(storage?.getItem(UNLOCK_SPLASH_SEEN_KEY) ?? null);
  } catch {
    return null;
  }
}

function write(record: UnlockSplashSeen, storage: PrefStorage | null): void {
  try {
    storage?.setItem(UNLOCK_SPLASH_SEEN_KEY, textOf(record));
    notifySaveDataChanged("progress");
  } catch {
    // A full or blocked store only means the splash may play again.
  }
}

/** With no record yet, starts one at `now`: every win before it counts as seen. A stored record is left alone. */
export function baselineUnlockSplashSeen(now: number, storage: PrefStorage | null = browserStorage()): void {
  if (unlockSplashesSeen(storage) !== null) return;
  write({ since: now, seen: new Set() }, storage);
}

/** Marks a finished box's splash as seen, wherever it played. */
export function rememberUnlockSplashSeen(
  campaignId: string,
  now: number = Date.now(),
  storage: PrefStorage | null = browserStorage(),
): void {
  const record = unlockSplashesSeen(storage) ?? { since: now, seen: new Set<string>() };
  if (record.seen.has(campaignId)) return;
  write({ since: record.since, seen: new Set([...record.seen, campaignId]) }, storage);
}

/** Whether this box's splash is news: never seen, and won after `since`. False before the baseline was taken. */
export function splashIsNews(
  campaignId: string,
  wonAt: number,
  storage: PrefStorage | null = browserStorage(),
): boolean {
  const record = unlockSplashesSeen(storage);
  return record !== null && !record.seen.has(campaignId) && wonAt > record.since;
}

/**
 * The first box, in `candidates`' order, whose splash is news (`wonAt` gives its latest win's time): what the Saga
 * plays on arrival. Null when none is, or before the baseline was taken.
 */
export function unseenUnlockSplash(
  candidates: readonly string[],
  wonAt: (campaignId: string) => number,
  storage: PrefStorage | null = browserStorage(),
): string | null {
  return candidates.find((id) => splashIsNews(id, wonAt(id), storage)) ?? null;
}

/** Device sync's merge of two records: the earlier `since`, and every box either device saw. Nonsense loses. */
export function mergeUnlockSplashSeen(local: unknown, remote: unknown): string {
  const a = parse(local);
  const b = parse(remote);
  if (!a || !b) return a ? textOf(a) : b ? textOf(b) : typeof local === "string" ? local : JSON.stringify(local);
  return textOf({ since: Math.min(a.since, b.since), seen: new Set([...a.seen, ...b.seen]) });
}
