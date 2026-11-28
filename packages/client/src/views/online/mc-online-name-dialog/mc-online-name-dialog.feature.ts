import { defineFeature } from "../../../dom/feature-schema.js";
import { ONLINE_NAME_EVENT, type OnlineNameEventDetail } from "./mc-online-name-dialog.types.js";

/** The feature event name and the payload each of its types carries (the compiler checks it against OnlineNameEventDetail). */
export const ONLINE_NAME_FEATURE = defineFeature<OnlineNameEventDetail>(ONLINE_NAME_EVENT, {
  input: {
    text: ["string"],
  },
  continue: {},
  cancel: {},
});
