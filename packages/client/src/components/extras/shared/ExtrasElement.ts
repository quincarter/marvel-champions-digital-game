import { FeatureElement } from "../../../dom/feature-element.js";
import { type ExtrasEventDetail } from "./extras-events.types.js";
import { EXTRAS_FEATURE } from "./extras-events.feature.js";

/** The base of the Extras elements: one typed way to speak to the scene (`mc-extras`). */
export abstract class ExtrasElement extends FeatureElement<ExtrasEventDetail> {
  protected override readonly feature = EXTRAS_FEATURE;
}
