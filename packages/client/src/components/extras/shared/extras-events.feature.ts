import { defineFeature, oneOfAt } from "../../../dom/feature-schema.js";
import { EXTRAS_EVENT, type ExtrasEventDetail } from "./extras-events.types.js";

/** The feature event name and the payload each of its types carries (the compiler checks it against ExtrasEventDetail). */
export const EXTRAS_FEATURE = defineFeature<ExtrasEventDetail>(EXTRAS_EVENT, {
  back: {},
  door: {
    id: oneOfAt<ExtrasEventDetail, "door", "id">()(["trophies", "credits"]),
  },
  tab: {
    id: ["string"],
  },
  tile: {
    id: ["string"],
  },
  player: {
    action: oneOfAt<ExtrasEventDetail, "player", "action">()(["shuffle", "next", "pause"]),
  },
  volume: {
    share: ["number"],
    commit: ["boolean"],
  },
  "volume-step": {
    direction: oneOfAt<ExtrasEventDetail, "volume-step", "direction">()([1, -1]),
  },
});
