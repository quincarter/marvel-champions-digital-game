import { defineFeature } from "../../dom/feature-schema.js";
import { SETTINGS_EVENT, type SettingsEventDetail } from "./settings.types.js";

/** The feature event name and the payload each of its types carries (the compiler checks it against SettingsEventDetail). */
export const SETTINGS_FEATURE = defineFeature<SettingsEventDetail>(SETTINGS_EVENT, {
  back: {},
  search: {},
  tab: {
    id: ["string"],
  },
  press: {
    key: ["string"],
  },
  result: {
    id: ["string"],
  },
});
