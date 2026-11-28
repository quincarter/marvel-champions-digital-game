import { defineFeature } from "../../dom/feature-schema.js";
import { SCENARIO_SELECT_EVENT, type ScenarioSelectDetail } from "./scenario-select.types.js";

/** The feature event name and the payload each of its types carries (the compiler checks it against ScenarioSelectDetail). */
export const SCENARIO_SELECT_FEATURE = defineFeature<ScenarioSelectDetail>(SCENARIO_SELECT_EVENT, {
  press: {
    key: ["string"],
  },
  tile: {
    key: ["string"],
  },
  inspect: {
    key: ["string"],
  },
  search: {
    value: ["string"],
  },
});
