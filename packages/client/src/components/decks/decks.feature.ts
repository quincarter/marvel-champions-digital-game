import { defineFeature, oneOfAt } from "../../dom/feature-schema.js";
import { DECKS_EVENT, type DecksEvent } from "./decks.types.js";

/** The feature event name and the payload each of its types carries (the compiler checks it against DecksEvent). */
export const DECKS_FEATURE = defineFeature<DecksEvent>(DECKS_EVENT, {
  action: {
    action: oneOfAt<DecksEvent, "action", "action">()([
      "back",
      "filters-toggle",
      "player-stats",
      "new-deck",
      "ie-paste-toggle",
      "ie-marvelcdb-toggle",
      "ie-export",
      "paste-import",
      "marvelcdb-import",
      "pool-filters-toggle",
      "pane-deck",
      "pane-games",
      "games-against",
      "games-open",
      "card-back",
      "card-inspect",
      "stats-check",
      "stats-edit",
      "stats-delete",
      "stats-duplicate",
      "stats-play",
      "stats-add",
      "stats-preview",
      "stats-copy-link",
      "stats-open-link",
    ]),
  },
  tab: {
    tab: oneOfAt<DecksEvent, "tab", "tab">()(["decks", "cards", "stats"]),
  },
  deck: {
    deckId: ["string"],
    via: oneOfAt<DecksEvent, "deck", "via">()(["press", "inspect"]),
  },
  search: {
    list: oneOfAt<DecksEvent, "search", "list">()(["deck", "pool"]),
    text: ["string"],
  },
  chip: {
    list: oneOfAt<DecksEvent, "chip", "list">()(["deck", "pool"]),
    id: ["string"],
  },
  input: {
    field: oneOfAt<DecksEvent, "input", "field">()(["paste", "marvelcdb"]),
    text: ["string"],
  },
  card: {
    cardId: ["string"],
    via: oneOfAt<DecksEvent, "card", "via">()(["press", "inspect"]),
  },
});
