import { defineFeature } from "../../../dom/feature-schema.js";
import { ONLINE_EVENT, type OnlineEventDetail } from "./online-events.types.js";

/** The feature event name and the payload each of its types carries (the compiler checks it against OnlineEventDetail). */
export const ONLINE_FEATURE = defineFeature<OnlineEventDetail>(ONLINE_EVENT, {
  back: {},
  name: {},
  host: {},
  join: {},
  code: {
    text: ["string"],
  },
  live: {
    target: ["string"],
  },
});
