import { campaignCardsById } from "../../../content/campaign-pool.js";
import type { CampaignRecord } from "../../../engine/campaign-storage.js";
import { campaignService } from "../../../session.js";
import { isMarketPendingChoice } from "../../../view/campaign-market-model.js";

/**
 * Whether the runner's very next question is the Market's, read without writing the run. An issue already composed has had its
 * Market visit, so the answer is no then, though the preview would look past the composed game.
 */
export async function marketOpenOf(record: CampaignRecord): Promise<boolean> {
  if (record.attempt || !record.position.nextNodeId) return false;
  const choice = await campaignService().previewNextChoice(record);
  return choice !== null && isMarketPendingChoice(choice, (id) => campaignCardsById().get(id));
}
