/**
 * The Saga's replay of an unlock splash never seen (#1524): a box won without its Finale's "Show what I unlocked" being
 * pressed plays its splash on the next Saga visit. One mark per box (`platform/unlock-splash-seen.ts`) covers both
 * places; the splash marks it seen as it plays.
 */
import type { CampaignSummary } from "../../../engine/campaign-storage.js";
import { countsForRun, type PlayedInRunSave } from "../../../engine/room-play.js";
import { unseenUnlockSplash } from "../../../platform/unlock-splash-seen.js";
import { UNLOCK_CAMPAIGNS, type Unlocks } from "../../../progression/unlocks.js";
import { campaignOpensWaves, winsUnlock } from "../../../view/unlock-splash-model.js";
import type { CampaignUnlocksData } from "../routes.js";

type PrefStorage = Pick<Storage, "getItem" | "setItem">;

/** Boxes this page load already offered: a store that can't keep the mark never replays a splash in a loop. */
const offered = new Set<string>();

/**
 * When each box was first won, from the shelf's summaries: its earliest won, unadjusted run that counts for this
 * device, an online copy included where this device held a seat in it (`saves` says which). The first win is what opened the next box, so a box
 * won before the seen record began and again since is not news.
 */
export function wonAtOf(
  summaries: readonly CampaignSummary[],
  saves: readonly PlayedInRunSave[] = [],
): (campaignId: string) => number {
  const first = new Map<string, number>();
  for (const summary of summaries) {
    // A copy counts only where this device held a seat in its game, as progress counts it (`countsForRun`).
    if (summary.status !== "won" || summary.adjusted || !countsForRun(summary, saves)) continue;
    const id = summary.campaignId as string;
    first.set(id, Math.min(first.get(id) ?? Number.POSITIVE_INFINITY, summary.updatedAt));
  }
  return (campaignId) => first.get(campaignId) ?? 0;
}

/**
 * The splash the Saga should play now, in release order, or null: none is news (never seen and won after the record
 * began), or a win opens nothing (everything is open, or Free picks is on). Offered once per page load.
 */
export function unseenSplashFor(
  unlocked: Unlocks,
  wonAt: (campaignId: string) => number,
  storage?: PrefStorage | null,
): CampaignUnlocksData | null {
  if (!winsUnlock(unlocked)) return null;
  const won = new Set(unlocked.progress.wonCampaignIds);
  const candidates = UNLOCK_CAMPAIGNS.map((box) => box.campaignId).filter(
    (id) => won.has(id) && campaignOpensWaves(id) && !offered.has(id),
  );
  const campaignId =
    storage === undefined ? unseenUnlockSplash(candidates, wonAt) : unseenUnlockSplash(candidates, wonAt, storage);
  if (campaignId === null) return null;
  offered.add(campaignId);
  const expertRun = unlocked.progress.wonExpertCampaignIds.includes(campaignId);
  return { campaignId, expertRun, expertAlreadyOpen: expertRun };
}

/** For the tests: forget what this page load offered. */
export function forgetOfferedSplashes(): void {
  offered.clear();
}
