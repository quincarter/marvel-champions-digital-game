import { defineFeature } from "../../../dom/feature-schema.js";
import { DECK_OPTIONS_EVENT, type DeckOptionsEventDetail } from "./mc-deck-options.types.js";

/** The feature event name and the payload each of its types carries (the compiler checks it against DeckOptionsEventDetail). */
export const DECK_OPTIONS_FEATURE = defineFeature<DeckOptionsEventDetail>(DECK_OPTIONS_EVENT, {
  action: {
    id: ["string"],
  },
  unavailable: {
    id: ["string"],
  },
  close: {},
});
