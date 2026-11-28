import { defineFeature, oneOfAt } from "../../../dom/feature-schema.js";
import { RULES_EVENT, type RulesEventDetail } from "./rules-events.types.js";

/** The feature event name and the payload each of its types carries (the compiler checks it against RulesEventDetail). */
export const RULES_FEATURE = defineFeature<RulesEventDetail>(RULES_EVENT, {
  back: {},
  scope: {
    scope: oneOfAt<RulesEventDetail, "scope", "scope">()(["all", "table"]),
  },
  tab: {
    tab: ["string"],
  },
  search: {
    value: ["string"],
  },
  "search-focus": {
    focused: ["boolean"],
  },
  card: {
    key: ["string"],
  },
  origin: {
    boxId: ["string"],
  },
});
