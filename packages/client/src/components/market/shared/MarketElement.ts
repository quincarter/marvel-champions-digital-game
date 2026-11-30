import { FeatureElement } from "../../../dom/feature-element.js";
import { MARKET_FEATURE } from "../market.feature.js";
import type { MarketEvent } from "../market.types.js";

/**
 * The base of every Market element that speaks to the scene (`emit` raises `mc-market`) or hears what the generic controls raise:
 * the feature relay turns a press carrying a Market action into the one typed event, only when this feature authored the control
 * and the payload fits the schema (`market.feature.ts`).
 */
export abstract class MarketElement extends FeatureElement<MarketEvent> {
  protected override readonly feature = MARKET_FEATURE;
  protected override readonly pressRelay = { keepUnknown: true };
}
