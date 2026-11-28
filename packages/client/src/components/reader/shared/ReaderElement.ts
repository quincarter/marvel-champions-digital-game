import { FeatureElement } from "../../../dom/feature-element.js";
import { type ReaderEventDetail } from "./reader-events.types.js";
import { READER_FEATURE } from "./reader-events.feature.js";

/** The base of the Extras reader elements: one typed way to speak to the scene (`mc-reader`). */
export abstract class ReaderElement extends FeatureElement<ReaderEventDetail> {
  protected override readonly feature = READER_FEATURE;
}
