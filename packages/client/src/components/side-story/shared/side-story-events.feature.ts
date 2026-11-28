import { defineFeature } from "../../../dom/feature-schema.js";
import { SIDE_STORY_EVENT, type SideStoryEventDetail } from "./side-story-events.types.js";

/** The feature event name and the payload each of its types carries (the compiler checks it against SideStoryEventDetail). */
export const SIDE_STORY_FEATURE = defineFeature<SideStoryEventDetail>(SIDE_STORY_EVENT, {
  close: {},
  next: {},
  back: {},
});
