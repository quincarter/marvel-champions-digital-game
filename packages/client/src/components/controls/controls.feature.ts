import { defineFeature, oneOfAt } from "../../dom/feature-schema.js";
import { CONTROLS_EVENT, type ControlsEventDetail } from "./controls.types.js";

/** The feature event name and the payload each of its types carries (the compiler checks it against ControlsEventDetail). */
export const CONTROLS_FEATURE = defineFeature<ControlsEventDetail>(CONTROLS_EVENT, {
  back: {},
  tab: {
    id: oneOfAt<ControlsEventDetail, "tab", "id">()(["controller", "keyboard"]),
  },
  choose: {
    row: oneOfAt<ControlsEventDetail, "choose", "row">()(["source", "labels", "hand"]),
    value: ["string"],
  },
  toggle: {
    row: oneOfAt<ControlsEventDetail, "toggle", "row">()(["hints", "nintendo"]),
  },
  "hint-slide": {
    share: ["number"],
  },
  "hint-step": {
    direction: oneOfAt<ControlsEventDetail, "hint-step", "direction">()([1, -1]),
  },
});
