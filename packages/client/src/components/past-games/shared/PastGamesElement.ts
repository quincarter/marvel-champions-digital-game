import { FeatureElement } from "../../../dom/feature-element.js";
import { PAST_GAMES_EVENT, type PastGamesEventDetail } from "./past-games-events.types.js";

/** The base of Past games' elements: one typed way to speak to the scene (`mc-past-games`). */
export abstract class PastGamesElement extends FeatureElement<PastGamesEventDetail> {
  static override featureEvent = PAST_GAMES_EVENT;
}
