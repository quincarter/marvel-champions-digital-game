import { FeatureElement } from "../../../dom/feature-element.js";
import { type ModStoreEventDetail } from "./mod-store-events.types.js";
import { MOD_STORE_FEATURE } from "./mod-store-events.feature.js";

/** The base of the Mod Store's elements: one typed way to speak to the scene (`mc-mod-store`). */
export abstract class ModStoreElement extends FeatureElement<ModStoreEventDetail> {
  protected override readonly feature = MOD_STORE_FEATURE;
}
