import { defineFeature, oneOfAt } from "../../dom/feature-schema.js";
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
    action: oneOfAt<SeatsEvent, "action", "action">()([
      "back",
      "play",
      "deck-check",
      "random",
      "game-art",
      "preconstructed",
      "rec-toggle",
      "drill-back",
      "hero-clear",
      "conflict-notice",
    ]),
  },
  search: {
    text: ["string"],
  },
  toggle: {
    what: oneOfAt<SeatsEvent, "toggle", "what">()(["search", "filters", "details"]),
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
    change: oneOfAt<SeatsEvent, "shelf", "change">()(["all", "fold"]),
  },
  hero: {
    key: ["string"],
    via: oneOfAt<SeatsEvent, "hero", "via">()(["press", "inspect"]),
  },
  deck: {
    deckId: ["string"],
  },
  "decks-close": {},
});
