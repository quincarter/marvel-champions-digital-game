import { defineFeature } from "../../dom/feature-schema.js";
import { DECKS_EVENT, type DecksEvent } from "./decks.types.js";

/** The feature event name and the payload each of its types carries (the compiler checks it against DecksEvent). */
export const DECKS_FEATURE = defineFeature<DecksEvent>(DECKS_EVENT, {
  action: {
    action: ["string"],
  },
  tab: {
    tab: ["string"],
  },
  deck: {
    deckId: ["string"],
    via: ["string"],
  },
  search: {
    list: ["string"],
    text: ["string"],
  },
  chip: {
    list: ["string"],
    id: ["string"],
  },
  input: {
    field: ["string"],
    text: ["string"],
  },
  card: {
    cardId: ["string"],
    via: ["string"],
  },
});
