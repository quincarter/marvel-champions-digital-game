import { defineFeature, oneOfAt } from "../../../dom/feature-schema.js";
import { MUSIC_EVENT, type MusicEventDetail } from "./music-events.types.js";

/** The feature event name and the payload each of its types carries (the compiler checks it against MusicEventDetail). */
export const MUSIC_FEATURE = defineFeature<MusicEventDetail>(MUSIC_EVENT, {
  press: {
    key: ["string"],
  },
  slide: {
    share: ["number"],
    commit: ["boolean"],
  },
  step: {
    direction: oneOfAt<MusicEventDetail, "step", "direction">()([1, -1]),
  },
});
