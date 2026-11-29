import { FeatureElement } from "../../../dom/feature-element.js";
import { type SideStoryEventDetail } from "./side-story-events.types.js";
import { SIDE_STORY_FEATURE } from "./side-story-events.feature.js";

/** The base of the side-story elements: one typed way to speak to the scene (`mc-side-story`). */
export abstract class SideStoryElement extends FeatureElement<SideStoryEventDetail> {
  protected override readonly feature = SIDE_STORY_FEATURE;
}
