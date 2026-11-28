import { defineFeature } from "../../dom/feature-schema.js";
import { CONTROLS_EVENT, type ControlsEventDetail } from "./controls.types.js";

/** The feature event name and the payload each of its types carries (the compiler checks it against ControlsEventDetail). */
export const CONTROLS_FEATURE = defineFeature<ControlsEventDetail>(CONTROLS_EVENT, {
  back: {},
  tab: {
    id: ["string"],
  },
  choose: {
    row: ["string"],
    value: ["string"],
  },
  toggle: {
    row: ["string"],
  },
  "hint-slide": {
    share: ["number"],
  },
  "hint-step": {
    direction: ["number"],
  },
});
