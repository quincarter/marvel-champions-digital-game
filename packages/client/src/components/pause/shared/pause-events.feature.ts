import { defineFeature, oneOfAt } from "../../../dom/feature-schema.js";
import { PAUSE_EVENT, type PauseEventDetail } from "./pause-events.types.js";

/** The feature event name and the payload each of its types carries (the compiler checks it against PauseEventDetail). */
export const PAUSE_FEATURE = defineFeature<PauseEventDetail>(PAUSE_EVENT, {
  menu: {
    id: oneOfAt<PauseEventDetail, "menu", "id">()([
      "close",
      "stats",
      "report",
      "settings",
      "resume",
      "full-game-log",
      "rules-reference",
      "save-quit",
      "music",
      "watch-link",
      "show-hand",
      "guide-stop-tutorial",
      "guide-turn-guide-off",
      "manual-adjust",
      "concede",
      "concede-confirm-yes",
      "concede-confirm-cancel",
    ]),
  },
  keyword: {
    id: ["string"],
  },
  moment: {
    id: ["string"],
  },
  "quick-toggle": {},
  quick: {
    id: ["string"],
  },
  table: {
    id: ["string"],
  },
  "card-size": {
    value: ["string"],
  },
  "guide-level": {
    value: ["string"],
  },
  guide: {
    id: ["string"],
  },
  result: {
    id: ["string"],
  },
  setting: {
    id: ["string"],
    value: ["string", "undefined"],
  },
});
