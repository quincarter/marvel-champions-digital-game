import { FeatureElement } from "../../../dom/feature-element.js";
import { READER_EVENT, type ReaderEventDetail } from "./reader-events.types.js";

/** The base of the Extras reader elements: one typed way to speak to the scene (`mc-reader`). */
export abstract class ReaderElement extends FeatureElement<ReaderEventDetail> {
  static override featureEvent = READER_EVENT;
}
