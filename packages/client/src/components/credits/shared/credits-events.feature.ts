import { defineFeature } from "../../../dom/feature-schema.js";
import { CREDITS_EVENT, type CreditsEventDetail } from "./credits-events.types.js";

/** The feature event name and the payload each of its types carries (the compiler checks it against CreditsEventDetail). */
export const CREDITS_FEATURE = defineFeature<CreditsEventDetail>(CREDITS_EVENT, {
  back: {},
});
