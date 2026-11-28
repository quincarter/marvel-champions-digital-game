import { FeatureElement } from "../../dom/feature-element.js";
import { SEATS_EVENT, type SeatsEvent } from "./seats.types.js";

/**
 * The base of Take your seats' elements: the one `mc-seats` event. The relay (`dom/feature-relay.ts`) turns a control's
 * `mc-pressed` (an `@mc/ui` chip, row or card, or the screen's own `mc-seats-part` around a control with a look of its
 * own) into that event; an `mc-button` of a section says its press with `emit`.
 */
export abstract class SeatsElement extends FeatureElement<SeatsEvent> {
  static override featureEvent = SEATS_EVENT;
  static override pressRelay = { keepUnknown: true };
}
