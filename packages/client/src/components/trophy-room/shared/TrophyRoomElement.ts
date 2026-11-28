import { FeatureElement } from "../../../dom/feature-element.js";
import { type TrophyRoomEventDetail } from "./trophy-room-events.types.js";
import { TROPHY_ROOM_FEATURE } from "./trophy-room-events.feature.js";

/** The base of the Trophy Room's elements (`mc-trophy-room`); a part marked `data-action` runs `act`. */
export abstract class TrophyRoomElement extends FeatureElement<TrophyRoomEventDetail> {
  protected override readonly feature = TROPHY_ROOM_FEATURE;
}
