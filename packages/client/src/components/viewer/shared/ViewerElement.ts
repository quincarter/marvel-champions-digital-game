import { FeatureElement } from "../../../dom/feature-element.js";
import { VIEWER_EVENT, type ViewerEventDetail } from "./viewer-events.types.js";

/** The base of the Extras viewer elements: one typed way to speak to the scene (`mc-viewer`). */
export abstract class ViewerElement extends FeatureElement<ViewerEventDetail> {
  static override featureEvent = VIEWER_EVENT;
}
