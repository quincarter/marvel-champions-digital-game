import { FeatureElement } from "../../../dom/feature-element.js";
import { MOD_STORE_EVENT, type ModStoreEventDetail } from "./mod-store-events.types.js";

/** The base of the Mod Store's elements: one typed way to speak to the scene (`mc-mod-store`). */
export abstract class ModStoreElement extends FeatureElement<ModStoreEventDetail> {
  static override featureEvent = MOD_STORE_EVENT;
}
