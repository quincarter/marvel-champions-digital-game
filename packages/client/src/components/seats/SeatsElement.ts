import { FeatureElement } from "../../dom/feature-element.js";
import { SEATS_EVENT, type SeatsEvent } from "./seats.types.js";

/**
 * The base of Take your seats' elements: the one `mc-seats` event, and a pressable part carrying `data-action` (and
 * its `data-stop` key) runs `act` through the shared tap rule.
 */
export abstract class SeatsElement extends FeatureElement<SeatsEvent> {
  static override featureEvent = SEATS_EVENT;

  /** What a press on the part named `action` does. */
  protected abstract override act(action: string, part: HTMLElement): void;
}
