import { FeatureElement } from "../../../dom/feature-element.js";
import { TROPHY_ROOM_EVENT, type TrophyRoomEventDetail } from "./trophy-room-events.types.js";

/** The base of the Trophy Room's elements (`mc-trophy-room`); a part marked `data-action` runs `act`. */
export abstract class TrophyRoomElement extends FeatureElement<TrophyRoomEventDetail> {
  static override featureEvent = TROPHY_ROOM_EVENT;
}
