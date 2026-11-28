import { defineFeature } from "../../dom/feature-schema.js";
import { UNLOCKS_EVENT, type UnlocksEventDetail } from "./unlocks.types.js";

/** The feature event name and the payload each of its types carries (the compiler checks it against UnlocksEventDetail). */
export const UNLOCKS_FEATURE = defineFeature<UnlocksEventDetail>(UNLOCKS_EVENT, {
  back: {},
  guide: {},
  all: {},
  pnp: {},
  row: {
    id: ["string"],
  },
});
