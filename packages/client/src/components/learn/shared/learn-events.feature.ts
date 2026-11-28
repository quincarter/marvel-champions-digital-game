import { defineFeature } from "../../../dom/feature-schema.js";
import { LEARN_EVENT, type LearnEventDetail } from "./learn-events.types.js";

/** The feature event name and the payload each of its types carries (the compiler checks it against LearnEventDetail). */
export const LEARN_FEATURE = defineFeature<LearnEventDetail>(LEARN_EVENT, {
  close: {},
  "tell-more": {},
  start: {},
  glossary: {
    heading: ["string"],
  },
  tip: {
    open: ["boolean"],
  },
  lesson: {
    id: ["string"],
  },
  aspect: {
    aspect: ["string"],
  },
  reference: {},
  box: {
    id: ["string"],
  },
  continue: {},
  option: {
    value: ["string"],
  },
  back: {},
  "suit-up": {},
});
