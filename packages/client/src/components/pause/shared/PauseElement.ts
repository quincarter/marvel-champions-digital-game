import { FeatureElement } from "../../../dom/feature-element.js";
import { PAUSE_EVENT, pauseDetailOf, type PauseEventDetail } from "./pause-events.types.js";

/**
 * The base of Pause's section elements: the relay turns what the generic controls raise (`mc-pressed` from an `@mc/ui`
 * row, cell or card) into the one `mc-pause` event, and leaves a press it does not read to bubble. A section with an
 * `mc-button` of its own says its press with `emit`.
 */
export abstract class PauseElement extends FeatureElement<PauseEventDetail> {
  static override featureEvent = PAUSE_EVENT;
  static override pressRelay = { detailOf: pauseDetailOf, keepUnknown: true };
}
