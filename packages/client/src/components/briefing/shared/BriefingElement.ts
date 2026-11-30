import { FeatureElement } from "../../../dom/feature-element.js";
import { BRIEFING_FEATURE } from "../briefing.feature.js";
import type { BriefingDetail } from "../briefing.types.js";

/**
 * The base of every Briefing element that speaks to the scene (`emit` raises `mc-briefing`) or hears what the generic
 * controls raise: the feature relay turns an `@mc/ui` chip, card or row `mc-pressed` carrying a Briefing action into the
 * one typed event, and only when this feature authored the control and the payload fits the schema (`briefing.feature.ts`).
 * A press it does not own bubbles on unread.
 */
export abstract class BriefingElement extends FeatureElement<BriefingDetail> {
  protected override readonly feature = BRIEFING_FEATURE;
  protected override readonly pressRelay = { keepUnknown: true };
}
