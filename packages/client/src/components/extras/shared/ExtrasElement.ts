import { FeatureElement } from "../../../dom/feature-element.js";
import { EXTRAS_EVENT, type ExtrasEventDetail } from "./extras-events.types.js";

/** The base of the Extras elements: one typed way to speak to the scene (`mc-extras`). */
export abstract class ExtrasElement extends FeatureElement<ExtrasEventDetail> {
  static override featureEvent = EXTRAS_EVENT;
}
