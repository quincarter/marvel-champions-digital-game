import { defineFeature, oneOfAt } from "../../../dom/feature-schema.js";
import { BUILDER_EVENT, type DeckBuilderEventDetail } from "./deck-builder-events.types.js";

/** The feature event name and the payload each of its types carries (the compiler checks it against DeckBuilderEventDetail). */
export const BUILDER_FEATURE = defineFeature<DeckBuilderEventDetail>(BUILDER_EVENT, {
  back: {},
  "identity-search": {
    text: ["string"],
  },
  "pick-hero": {
    id: ["string"],
  },
  "hero-inspect": {
    id: ["string"],
  },
  start: {
    id: ["string", "null"],
  },
  "start-back": {},
  "identity-card": {},
  aspect: {
    aspect: ["string"],
  },
  "aspect-info": {
    aspect: ["string"],
  },
  "aspect-hover": {
    aspect: ["string"],
    over: ["boolean"],
  },
  "tip-hover": {
    over: ["boolean"],
  },
  "tip-close": {},
  "tip-link": {
    aspect: ["string"],
  },
  name: {
    text: ["string"],
  },
  tab: {
    tab: oneOfAt<DeckBuilderEventDetail, "tab", "tab">()(["deck", "pool", "games"]),
  },
  "rail-tab": {
    tab: oneOfAt<DeckBuilderEventDetail, "rail-tab", "tab">()(["deck", "games"]),
  },
  "chart-tab": {
    tab: oneOfAt<DeckBuilderEventDetail, "chart-tab", "tab">()(["curve", "odds"]),
  },
  show: {
    key: oneOfAt<DeckBuilderEventDetail, "show", "key">()(["hideHero", "hideBasic"]),
  },
  "type-filter": {
    id: ["string"],
  },
  quick: {
    id: ["string"],
  },
  trait: {
    dir: oneOfAt<DeckBuilderEventDetail, "trait", "dir">()([1, -1]),
  },
  "pack-step": {
    dir: oneOfAt<DeckBuilderEventDetail, "pack-step", "dir">()([1, -1]),
  },
  "pack-pick": {},
  "cycle-pick": {},
  sort: {},
  then: {},
  "filters-toggle": {},
  search: {
    text: ["string"],
  },
  "search-help": {},
  "pool-view": {},
  add: {
    cardId: ["string"],
  },
  remove: {
    cardId: ["string"],
  },
  open: {
    cardId: ["string"],
    face: ["string", "null", "undefined"],
  },
  odds: {
    part: oneOfAt<DeckBuilderEventDetail, "odds", "part">()(["group-prev", "group-next", "fewer", "more", "opening"]),
  },
  reward: {
    cardId: ["string"],
    included: ["boolean"],
  },
  "deck-sort": {},
  review: {},
  precon: {},
  clear: {},
  delete: {},
  freeze: {},
  save: {},
  "games-step": {
    dir: oneOfAt<DeckBuilderEventDetail, "games-step", "dir">()([1, -1]),
  },
  "games-source": {
    source: oneOfAt<DeckBuilderEventDetail, "games-source", "source">()(["everyone", "yours"]),
  },
  "games-share": {},
  "help-use": {
    query: ["string"],
  },
  "help-copy": {
    index: ["number"],
    query: ["string"],
  },
  "pick-all": {},
  "pick-toggle": {
    id: ["string"],
  },
  "sheet-close": {},
});
