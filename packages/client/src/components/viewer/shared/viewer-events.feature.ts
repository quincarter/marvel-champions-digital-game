import { defineFeature, oneOfAt } from "../../../dom/feature-schema.js";
import { VIEWER_EVENT, type ViewerEventDetail } from "./viewer-events.types.js";

/** The feature event name and the payload each of its types carries (the compiler checks it against ViewerEventDetail). */
export const VIEWER_FEATURE = defineFeature<ViewerEventDetail>(VIEWER_EVENT, {
  close: {},
  step: {
    direction: oneOfAt<ViewerEventDetail, "step", "direction">()([1, -1]),
  },
  promo: {},
});
