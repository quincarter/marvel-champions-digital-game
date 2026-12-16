/**
 * The Saga's replay of an unlock splash never seen (#1524): a box won without its Finale's "Show what I unlocked" being
 * pressed plays its splash on the next Saga visit. One mark per box (`platform/unlock-splash-seen.ts`) covers both
 * places; the splash marks it seen as it plays.
 */
import { unseenUnlockSplash } from "../../../platform/unlock-splash-seen.js";
import { UNLOCK_CAMPAIGNS, type Unlocks } from "../../../progression/unlocks.js";
import { campaignOpensWaves } from "../../../view/unlock-splash-model.js";
import type { CampaignUnlocksData } from "../routes.js";

type PrefStorage = Pick<Storage, "getItem" | "setItem">;

/** Boxes this page load already offered: a store that can't keep the mark never replays a splash in a loop. */
const offered = new Set<string>();

/**
 * The splash the Saga should play now, in release order, or null: none unseen, or everything open (nothing was
 * unlocked by a win then). Offered once per page load.
 */
export function unseenSplashFor(unlocked: Unlocks, storage?: PrefStorage | null): CampaignUnlocksData | null {
  if (unlocked.everything) return null;
  const won = new Set(unlocked.progress.wonCampaignIds);
  const candidates = UNLOCK_CAMPAIGNS.map((box) => box.campaignId).filter(
    (id) => won.has(id) && campaignOpensWaves(id) && !offered.has(id),
  );
  const campaignId = storage === undefined ? unseenUnlockSplash(candidates) : unseenUnlockSplash(candidates, storage);
  if (campaignId === null) return null;
  offered.add(campaignId);
  const expertRun = unlocked.progress.wonExpertCampaignIds.includes(campaignId);
  return { campaignId, expertRun, expertAlreadyOpen: expertRun };
}

/** For the tests: forget what this page load offered. */
export function forgetOfferedSplashes(): void {
  offered.clear();
}
