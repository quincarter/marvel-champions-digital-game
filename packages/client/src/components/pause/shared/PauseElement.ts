import { FeatureElement } from "../../../dom/feature-element.js";
import { pauseDetailOf, type PauseEventDetail } from "./pause-events.types.js";
import { PAUSE_FEATURE } from "./pause-events.feature.js";

/**
 * The base of Pause's section elements: the relay turns what the generic controls raise (`mc-pressed` from an `@mc/ui`
 * row, cell or card) into the one `mc-pause` event, and leaves a press it does not read to bubble. A section with an
 * `mc-button` of its own says its press with `emit`.
 */
export abstract class PauseElement extends FeatureElement<PauseEventDetail> {
  protected override readonly feature = PAUSE_FEATURE;
  protected override readonly pressRelay = { detailOf: pauseDetailOf, keepUnknown: true };
}
