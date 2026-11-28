import { defineFeature } from "../../dom/feature-schema.js";
import { SAVE_DATA_EVENT, type SaveDataEventDetail } from "./save-data.types.js";

/** The feature event name and the payload each of its types carries (the compiler checks it against SaveDataEventDetail). */
export const SAVE_DATA_FEATURE = defineFeature<SaveDataEventDetail>(SAVE_DATA_EVENT, {
  back: {},
  action: {
    id: ["string"],
  },
  menu: {},
  replace: {},
  copy: {},
  "new-code": {},
  receive: {},
  "status-export": {},
});
