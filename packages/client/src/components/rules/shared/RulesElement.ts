import { FeatureElement } from "../../../dom/feature-element.js";
import { type RulesEventDetail } from "./rules-events.types.js";
import { RULES_FEATURE } from "./rules-events.feature.js";

/** The base of the Rules reference elements: one typed way to speak to the scene (`mc-rules`). */
export abstract class RulesElement extends FeatureElement<RulesEventDetail> {
  protected override readonly feature = RULES_FEATURE;
}
