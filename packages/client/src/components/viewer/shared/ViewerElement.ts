import { FeatureElement } from "../../../dom/feature-element.js";
import { type ViewerEventDetail } from "./viewer-events.types.js";
import { VIEWER_FEATURE } from "./viewer-events.feature.js";

/** The base of the Extras viewer elements: one typed way to speak to the scene (`mc-viewer`). */
export abstract class ViewerElement extends FeatureElement<ViewerEventDetail> {
  protected override readonly feature = VIEWER_FEATURE;
}
