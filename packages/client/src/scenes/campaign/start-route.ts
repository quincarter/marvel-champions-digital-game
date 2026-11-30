/**
 * Where "start a new run of this campaign" goes (issue #609): the Roster, except for a campaign with a Balanced
 * version (Galaxy's Most Wanted, with the GMW Fixes mod installed), which asks Play as normal or Rebalance first. A
 * Resume never comes through here.
 */
import type Phaser from "phaser";
import { goToScreen } from "../../ui/transitions.js";
import { hasBalancedPrompt } from "../../view/campaign-balanced-model.js";
import { balancedModInstalled } from "../../packs/game-packs.js";
import { SCENES } from "../keys.js";

/** The screen a new run of `campaignId` starts on, and what it is given: for a screen that hands over through its own host. */
export function campaignStartTarget(
  campaignId: string,
  expertCampaign = false,
): { readonly key: string; readonly data: object } {
  return {
    key: hasBalancedPrompt(campaignId, balancedModInstalled()) ? SCENES.campaignBalanced : SCENES.campaignRoster,
    data: { campaignId, ...(expertCampaign ? { expertCampaign: true } : {}) },
  };
}

export function goToCampaignStart(scene: Phaser.Scene, campaignId: string, expertCampaign = false): void {
  const target = campaignStartTarget(campaignId, expertCampaign);
  goToScreen(scene, target.key, target.data);
}
