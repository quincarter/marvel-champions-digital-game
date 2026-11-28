import { defineFeature, oneOfAt } from "../../../dom/feature-schema.js";
import { DECK_CHECK_EVENT, type DeckCheckEventDetail } from "./deck-check-events.types.js";

/** The feature event name and the payload each of its types carries (the compiler checks it against DeckCheckEventDetail). */
export const DECK_CHECK_FEATURE = defineFeature<DeckCheckEventDetail>(DECK_CHECK_EVENT, {
  back: {},
  edit: {},
  start: {},
  sort: {},
  tab: {
    tab: oneOfAt<DeckCheckEventDetail, "tab", "tab">()(["cards", "curve", "aspect"]),
  },
  filter: {
    filter: ["string"],
  },
  tip: {
    aspect: ["string"],
  },
  "tip-link": {
    aspect: ["string"],
  },
  "tip-close": {},
  card: {
    key: ["string"],
  },
});
