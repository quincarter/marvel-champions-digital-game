import { defineFeature } from "../../../dom/feature-schema.js";
import { PAST_GAMES_EVENT, type PastGamesEventDetail } from "./past-games-events.types.js";

/** The feature event name and the payload each of its types carries (the compiler checks it against PastGamesEventDetail). */
export const PAST_GAMES_FEATURE = defineFeature<PastGamesEventDetail>(PAST_GAMES_EVENT, {
  back: {},
  "open-file": {},
  "export-tracker": {},
  filter: {
    filter: ["string"],
  },
  select: {
    id: ["string"],
  },
  close: {},
  action: {
    id: ["string"],
    action: ["string"],
  },
});
