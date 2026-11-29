import { FeatureElement } from "../../../dom/feature-element.js";
import { type PastGamesEventDetail } from "./past-games-events.types.js";
import { PAST_GAMES_FEATURE } from "./past-games-events.feature.js";

/** The base of Past games' elements: one typed way to speak to the scene (`mc-past-games`). */
export abstract class PastGamesElement extends FeatureElement<PastGamesEventDetail> {
  protected override readonly feature = PAST_GAMES_FEATURE;
}
