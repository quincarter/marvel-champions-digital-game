import { defineFeature } from "../../dom/feature-schema.js";
import { SEATS_EVENT, type SeatsEvent } from "./seats.types.js";

/** The feature event name and the payload each of its types carries (the compiler checks it against SeatsEvent). */
export const SEATS_FEATURE = defineFeature<SeatsEvent>(SEATS_EVENT, {
  seat: {
    index: ["number"],
  },
  clear: {
    index: ["number"],
    deckId: ["string", "null"],
  },
  "clear-seat": {},
  action: {
    action: ["string"],
  },
  search: {
    text: ["string"],
  },
  toggle: {
    what: ["string"],
  },
  chip: {
    id: ["string"],
  },
  "chip-info": {
    id: ["string"],
  },
  "tip-link": {},
  shelf: {
    id: ["string"],
    change: ["string"],
  },
  hero: {
    key: ["string"],
    via: ["string"],
  },
  deck: {
    deckId: ["string"],
  },
  "decks-close": {},
});
