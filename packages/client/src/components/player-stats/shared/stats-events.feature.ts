import { defineFeature, oneOfAt } from "../../../dom/feature-schema.js";
import { STATS_EVENT, type StatsEventDetail } from "./stats-events.types.js";

/** The feature event name and the payload each of its types carries (the compiler checks it against StatsEventDetail). */
export const STATS_FEATURE = defineFeature<StatsEventDetail>(STATS_EVENT, {
  back: {},
  source: {
    source: oneOfAt<StatsEventDetail, "source", "source">()(["you", "everyone"]),
  },
  tab: {
    tab: oneOfAt<StatsEventDetail, "tab", "tab">()([
      "overview",
      "heroes",
      "villains",
      "matchups",
      "aspects",
      "encounter",
      "records",
      "all-cards",
      "decks",
      "cards",
    ]),
  },
  filter: {
    filter: oneOfAt<StatsEventDetail, "filter", "filter">()(["difficulty", "hero", "villain", "clear", "toggle"]),
  },
  share: {},
  "hero-step": {
    direction: oneOfAt<StatsEventDetail, "hero-step", "direction">()([1, -1]),
  },
  "focus-step": {
    direction: oneOfAt<StatsEventDetail, "focus-step", "direction">()([1, -1]),
  },
  "focus-row": {
    row: ["number"],
  },
  "open-focus": {
    row: ["number"],
  },
  view: {
    view: oneOfAt<StatsEventDetail, "view", "view">()(["heat", "stamps", "shelves", "focus"]),
  },
  grid: {
    kind: oneOfAt<StatsEventDetail, "grid", "kind">()(["heroes", "modulars"]),
  },
  "grid-toggle": {
    toggle: oneOfAt<StatsEventDetail, "grid-toggle", "toggle">()(["counts", "played", "flip"]),
  },
  "grid-cursor": {
    row: ["number"],
    column: ["number"],
  },
  "hide-signature": {},
  "open-game": {
    gameId: ["string"],
  },
  card: {
    cardId: ["string"],
  },
});
