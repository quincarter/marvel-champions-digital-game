import { defineFeature } from "../../../dom/feature-schema.js";
import { EXTRAS_EVENT, type ExtrasEventDetail } from "./extras-events.types.js";

/** The feature event name and the payload each of its types carries (the compiler checks it against ExtrasEventDetail). */
export const EXTRAS_FEATURE = defineFeature<ExtrasEventDetail>(EXTRAS_EVENT, {
  back: {},
  door: {
    id: ["string"],
  },
  tab: {
    id: ["string"],
  },
  tile: {
    id: ["string"],
  },
  player: {
    action: ["string"],
  },
  volume: {
    share: ["number"],
    commit: ["boolean"],
  },
  "volume-step": {
    direction: ["number"],
  },
});
