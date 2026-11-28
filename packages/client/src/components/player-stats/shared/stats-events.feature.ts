import { defineFeature } from "../../../dom/feature-schema.js";
import { STATS_EVENT, type StatsEventDetail } from "./stats-events.types.js";

/** The feature event name and the payload each of its types carries (the compiler checks it against StatsEventDetail). */
export const STATS_FEATURE = defineFeature<StatsEventDetail>(STATS_EVENT, {
  back: {},
  source: {
    source: ["string"],
  },
  tab: {
    tab: ["string"],
  },
  filter: {
    filter: ["string"],
  },
  share: {},
  "hero-step": {
    direction: ["number"],
  },
  "focus-step": {
    direction: ["number"],
  },
  "focus-row": {
    row: ["number"],
  },
  "open-focus": {
    row: ["number"],
  },
  view: {
    view: ["string"],
  },
  grid: {
    kind: ["string"],
  },
  "grid-toggle": {
    toggle: ["string"],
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
