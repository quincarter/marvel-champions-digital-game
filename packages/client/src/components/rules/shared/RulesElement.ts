import { FeatureElement } from "../../../dom/feature-element.js";
import { RULES_EVENT, type RulesEventDetail } from "./rules-events.types.js";

/** The base of the Rules reference elements: one typed way to speak to the scene (`mc-rules`). */
export abstract class RulesElement extends FeatureElement<RulesEventDetail> {
  static override featureEvent = RULES_EVENT;
}
