import { FeatureElement } from "../../../dom/feature-element.js";
import { STATS_EVENT, type StatsEventDetail } from "./stats-events.types.js";

/**
 * The base of Your stats' container elements: one typed way to speak to the scene (`mc-player-stats`). The relay turns a
 * control's `mc-pressed` (`mc-chip`, `mc-button`, a row or card) into the screen's own event.
 */
export abstract class StatsElement extends FeatureElement<StatsEventDetail> {
  static override featureEvent = STATS_EVENT;
  static override pressRelay = {};
}
