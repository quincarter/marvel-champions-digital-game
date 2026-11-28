import { defineFeature } from "../../../dom/feature-schema.js";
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
    tab: ["string"],
  },
  "rail-tab": {
    tab: ["string"],
  },
  "chart-tab": {
    tab: ["string"],
  },
  show: {
    key: ["string"],
  },
  "type-filter": {
    id: ["string"],
  },
  quick: {
    id: ["string"],
  },
  trait: {
    dir: ["number"],
  },
  "pack-step": {
    dir: ["number"],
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
    part: ["string"],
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
    dir: ["number"],
  },
  "games-source": {
    source: ["string"],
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
