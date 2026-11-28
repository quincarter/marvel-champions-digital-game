import { defineFeature, oneOfAt } from "../../dom/feature-schema.js";
import { SAVE_DATA_EVENT, type SaveDataEventDetail } from "./save-data.types.js";

/** The feature event name and the payload each of its types carries (the compiler checks it against SaveDataEventDetail). */
export const SAVE_DATA_FEATURE = defineFeature<SaveDataEventDetail>(SAVE_DATA_EVENT, {
  back: {},
  action: {
    id: oneOfAt<SaveDataEventDetail, "action", "id">()(["export", "send", "import", "receive", "sync", "global"]),
  },
  menu: {},
  replace: {},
  copy: {},
  "new-code": {},
  receive: {},
  "status-export": {},
});
