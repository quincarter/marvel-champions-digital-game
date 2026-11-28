import { defineFeature, oneOfAt } from "../../../dom/feature-schema.js";
import { PAST_GAMES_EVENT, type PastGamesEventDetail } from "./past-games-events.types.js";

/** The feature event name and the payload each of its types carries (the compiler checks it against PastGamesEventDetail). */
export const PAST_GAMES_FEATURE = defineFeature<PastGamesEventDetail>(PAST_GAMES_EVENT, {
  back: {},
  "open-file": {},
  "export-tracker": {},
  filter: {
    filter: oneOfAt<PastGamesEventDetail, "filter", "filter">()(["all", "won", "lost"]),
  },
  select: {
    id: ["string"],
  },
  close: {},
  action: {
    id: ["string"],
    action: oneOfAt<PastGamesEventDetail, "action", "action">()(["watch", "share", "export", "log"]),
  },
});
