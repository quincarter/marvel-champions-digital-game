/**
 * Which campaign boxes' unlock splash (#1524) the player has seen: one mark per finished box, shared by the Finale's
 * "Show what I unlocked" and the Saga's own replay of a splash never seen. Kept in `localStorage` under an `mc-*` key,
 * so the save-data export and device sync carry it like `mc-rank-seen`, with the storage passed in so the rule is
 * tested without a browser.
 *
 * A player who finished boxes before the splash existed is not shown them all at once: the first progress read with
 * no record stored marks every box already won as seen (`baselineUnlockSplashSeen`).
 */
import { notifySaveDataChanged } from "../sync/save-data-changed.js";

export const UNLOCK_SPLASH_SEEN_KEY = "mc-unlock-splash-seen";

type PrefStorage = Pick<Storage, "getItem" | "setItem">;

const browserStorage = (): PrefStorage | null => {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
};

/** The boxes whose splash was seen, or null when nothing was ever stored (or the store holds nonsense or can't be read). */
export function unlockSplashesSeen(storage: PrefStorage | null = browserStorage()): ReadonlySet<string> | null {
  try {
    const raw = storage?.getItem(UNLOCK_SPLASH_SEEN_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? new Set(parsed.filter((id): id is string => typeof id === "string")) : null;
  } catch {
    return null;
  }
}

function write(ids: ReadonlySet<string>, storage: PrefStorage | null): void {
  try {
    storage?.setItem(UNLOCK_SPLASH_SEEN_KEY, JSON.stringify([...ids].sort()));
    notifySaveDataChanged("progress");
  } catch {
    // A full or blocked store only means the splash may play again.
  }
}

/** Marks a finished box's splash as seen, wherever it played. */
export function rememberUnlockSplashSeen(campaignId: string, storage: PrefStorage | null = browserStorage()): void {
  const seen = unlockSplashesSeen(storage) ?? new Set<string>();
  if (seen.has(campaignId)) return;
  write(new Set([...seen, campaignId]), storage);
}

/** With no record yet, every box already won counts as seen. A stored record is left alone. */
export function baselineUnlockSplashSeen(
  wonCampaignIds: readonly string[],
  storage: PrefStorage | null = browserStorage(),
): void {
  if (unlockSplashesSeen(storage) !== null) return;
  write(new Set(wonCampaignIds), storage);
}

/**
 * The first won box, in `candidates`' order, whose splash was never seen: what the Saga plays on arrival. Null when
 * every one was, or before the baseline was taken (no record: nothing is known to be new).
 */
export function unseenUnlockSplash(
  candidates: readonly string[],
  storage: PrefStorage | null = browserStorage(),
): string | null {
  const seen = unlockSplashesSeen(storage);
  if (seen === null) return null;
  return candidates.find((id) => !seen.has(id)) ?? null;
}
