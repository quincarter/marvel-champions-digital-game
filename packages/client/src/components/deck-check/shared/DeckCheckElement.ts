import { FeatureElement } from "../../../dom/feature-element.js";
import { DECK_CHECK_EVENT, type DeckCheckEventDetail } from "./deck-check-events.types.js";

/** The base of Deck check's elements: one typed way to speak to the scene (`mc-deck-check`). */
export abstract class DeckCheckElement extends FeatureElement<DeckCheckEventDetail> {
  static override featureEvent = DECK_CHECK_EVENT;
}
