import { defineFeature, oneOfAt } from "../../../dom/feature-schema.js";
import { TROPHY_ROOM_EVENT, type TrophyRoomEventDetail } from "./trophy-room-events.types.js";

/** The feature event name and the payload each of its types carries (the compiler checks it against TrophyRoomEventDetail). */
export const TROPHY_ROOM_FEATURE = defineFeature<TrophyRoomEventDetail>(TROPHY_ROOM_EVENT, {
  back: {},
  stats: {},
  "filters-toggle": {},
  "expand-all": {},
  sort: {
    sort: oneOfAt<TrophyRoomEventDetail, "sort", "sort">()(["name", "category", "completion", "points"]),
  },
  direction: {
    descending: ["boolean"],
  },
  family: {
    id: oneOfAt<TrophyRoomEventDetail, "family", "id">()([
      "heroes",
      "villains",
      "decks",
      "wins",
      "doppelgangers",
      "archenemies",
      "campaigns",
      "expert",
      "feats",
      "together",
      "epic",
      "competitive",
      "hosting",
      "funny",
      "teamups",
      "mods",
    ]),
  },
  achievement: {
    id: ["string"],
  },
  close: {},
});
