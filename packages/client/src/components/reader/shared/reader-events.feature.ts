import { defineFeature } from "../../../dom/feature-schema.js";
import { READER_EVENT, type ReaderEventDetail } from "./reader-events.types.js";

/** The feature event name and the payload each of its types carries (the compiler checks it against ReaderEventDetail). */
export const READER_FEATURE = defineFeature<ReaderEventDetail>(READER_EVENT, {
  back: {},
  toc: {
    index: ["number"],
  },
  contents: {},
  prev: {},
  next: {},
  pdf: {
    index: ["number"],
  },
  search: {
    value: ["string"],
  },
  "search-focus": {
    focused: ["boolean"],
  },
});
