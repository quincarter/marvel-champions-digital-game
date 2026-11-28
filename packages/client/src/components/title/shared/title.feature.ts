import { defineFeature } from "../../../dom/feature-schema.js";
import { TITLE_EVENT, type TitleEventDetail } from "./title.types.js";

/** The feature event name and the payload each of its types carries (the compiler checks it against TitleEventDetail). */
export const TITLE_FEATURE = defineFeature<TitleEventDetail>(TITLE_EVENT, {
  press: {
    key: ["string"],
  },
});
