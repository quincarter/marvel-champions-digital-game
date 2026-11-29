import { FeatureElement } from "../../dom/feature-element.js";
import { type SeatsEvent } from "./seats.types.js";
import { SEATS_FEATURE } from "./seats.feature.js";

/**
 * The base of Take your seats' elements: the one `mc-seats` event. The relay (`dom/feature-relay.ts`) turns a control's
 * `mc-pressed` (an `@mc/ui` chip, row or card, or the screen's own `mc-seats-part` around a control with a look of its
 * own) into that event; an `mc-button` of a section says its press with `emit`.
 */
export abstract class SeatsElement extends FeatureElement<SeatsEvent> {
  protected override readonly feature = SEATS_FEATURE;
  protected override readonly pressRelay = { keepUnknown: true };
}
