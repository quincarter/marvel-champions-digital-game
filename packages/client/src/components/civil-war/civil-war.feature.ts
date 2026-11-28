import { defineFeature } from "../../dom/feature-schema.js";
import { CIVIL_WAR_EVENT, type CivilWarEventDetail } from "./civil-war.types.js";

/** The feature event name and the payload each of its types carries (the compiler checks it against CivilWarEventDetail). */
export const CIVIL_WAR_FEATURE = defineFeature<CivilWarEventDetail>(CIVIL_WAR_EVENT, {
  act: {
    action: ["string"],
  },
  inspect: {
    cardId: ["string"],
    face: ["object"],
    choice: ["object", "undefined"],
  },
  sheet: {
    id: ["string", "null"],
  },
});
