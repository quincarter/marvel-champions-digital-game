import { defineFeature } from "../../dom/feature-schema.js";
import { NAME_CONFLICT_EVENT, type NameConflictEvent } from "./name-conflict.types.js";

/** The feature event name and the payload each of its types carries (the compiler checks it against NameConflictEvent). */
export const NAME_CONFLICT_FEATURE = defineFeature<NameConflictEvent>(NAME_CONFLICT_EVENT, {
  replace: {
    index: ["number"],
  },
  keep: {
    index: ["number"],
  },
  select: {
    cardId: ["string"],
  },
  inspect: {
    cardId: ["string"],
  },
  confirm: {},
  cancel: {},
  back: {},
  continue: {},
});
