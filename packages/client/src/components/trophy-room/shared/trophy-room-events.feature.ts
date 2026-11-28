import { defineFeature } from "../../../dom/feature-schema.js";
import { TROPHY_ROOM_EVENT, type TrophyRoomEventDetail } from "./trophy-room-events.types.js";

/** The feature event name and the payload each of its types carries (the compiler checks it against TrophyRoomEventDetail). */
export const TROPHY_ROOM_FEATURE = defineFeature<TrophyRoomEventDetail>(TROPHY_ROOM_EVENT, {
  back: {},
  stats: {},
  "filters-toggle": {},
  "expand-all": {},
  sort: {
    sort: ["string"],
  },
  direction: {
    descending: ["boolean"],
  },
  family: {
    id: ["string"],
  },
  achievement: {
    id: ["string"],
  },
  close: {},
});
