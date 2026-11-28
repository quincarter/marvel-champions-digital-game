import { defineFeature } from "../../../dom/feature-schema.js";
import { INSPECT_EVENT, type InspectEventDetail } from "./inspect-events.types.js";

/** The feature event name and the payload each of its types carries (the compiler checks it against InspectEventDetail). */
export const INSPECT_FEATURE = defineFeature<InspectEventDetail>(INSPECT_EVENT, {
  close: {},
  dismiss: {},
  side: {},
  expand: {},
  action: {
    id: ["string"],
  },
  keyword: {
    id: ["string"],
  },
  card: {
    id: ["string"],
  },
  rules: {
    query: ["string"],
  },
});
