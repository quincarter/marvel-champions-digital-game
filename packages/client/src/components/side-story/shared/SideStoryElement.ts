import { FeatureElement } from "../../../dom/feature-element.js";
import { SIDE_STORY_EVENT, type SideStoryEventDetail } from "./side-story-events.types.js";

/** The base of the side-story elements: one typed way to speak to the scene (`mc-side-story`). */
export abstract class SideStoryElement extends FeatureElement<SideStoryEventDetail> {
  static override featureEvent = SIDE_STORY_EVENT;
}
