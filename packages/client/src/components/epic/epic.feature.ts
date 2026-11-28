import { defineFeature } from "../../dom/feature-schema.js";
import { EPIC_EVENT, type EpicEvent } from "./epic.types.js";

/** The feature event name and the payload each of its types carries (the compiler checks it against EpicEvent). */
export const EPIC_FEATURE = defineFeature<EpicEvent>(EPIC_EVENT, {
  remote: {
    rowKey: ["string"],
    characterId: ["string"],
  },
  watch: {
    table: ["string"],
  },
  drop: {
    table: ["string"],
  },
  host: {
    table: ["string"],
    participant: ["string", "null"],
  },
  done: {},
  close: {},
});
