import { FeatureElement } from "../../../dom/feature-element.js";
import { type DeckCheckEventDetail } from "./deck-check-events.types.js";
import { DECK_CHECK_FEATURE } from "./deck-check-events.feature.js";

/** The base of Deck check's elements: one typed way to speak to the scene (`mc-deck-check`). */
export abstract class DeckCheckElement extends FeatureElement<DeckCheckEventDetail> {
  protected override readonly feature = DECK_CHECK_FEATURE;
}
