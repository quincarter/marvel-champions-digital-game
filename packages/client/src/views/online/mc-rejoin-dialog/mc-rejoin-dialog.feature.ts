import { defineFeature } from "../../../dom/feature-schema.js";
import { REJOIN_EVENT, type RejoinEventDetail } from "./mc-rejoin-dialog.types.js";

/** The feature event name and the payload each of its types carries (the compiler checks it against RejoinEventDetail). */
export const REJOIN_FEATURE = defineFeature<RejoinEventDetail>(REJOIN_EVENT, {
  cancel: {},
});
