import { FeatureElement } from "../../../dom/feature-element.js";
import { CAMPAIGN_BETWEEN_FEATURE } from "../campaign-between.feature.js";
import type { CampaignBetweenEvent } from "../campaign-between.types.js";

/**
 * The base of every Between scenarios element that speaks to the screen (`emit` raises `mc-campaign-between`) or hears what
 * the generic controls raise: the feature relay turns a press carrying one of this feature's actions into the one typed
 * event, only when this feature authored the control and the payload fits the schema (`campaign-between.feature.ts`).
 */
export abstract class BetweenElement extends FeatureElement<CampaignBetweenEvent> {
  protected override readonly feature = CAMPAIGN_BETWEEN_FEATURE;
  protected override readonly pressRelay = { keepUnknown: true };
}
