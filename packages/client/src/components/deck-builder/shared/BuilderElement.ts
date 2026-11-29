import { FeatureElement } from "../../../dom/feature-element.js";
import { type DeckBuilderEventDetail } from "./deck-builder-events.types.js";
import { BUILDER_FEATURE } from "./deck-builder-events.feature.js";

/**
 * The base of the deck builder's elements: the one `mc-deck-builder` event, the tap rule (`tapPart`) and the ways a
 * part says its press. Presses go through `mc-button` / `mc-chip` / `onTap`, which answer the focus route's `click()`
 * and ignore the lift that ends a swipe.
 */
export abstract class BuilderElement extends FeatureElement<DeckBuilderEventDetail> {
  protected override readonly feature = BUILDER_FEATURE;

  /** A handler that raises `detail` and keeps the part's own event (`mc-press`) from going any further. */
  protected send(detail: DeckBuilderEventDetail): (event?: Event) => void {
    return (event) => {
      event?.stopPropagation();
      this.emit(detail);
    };
  }
}
