import { FeatureElement } from "../../../dom/feature-element.js";
import { AFTERMATH_FEATURE } from "../aftermath.feature.js";
import type { AftermathEvent } from "../aftermath.types.js";

/**
 * The base of every Aftermath element that speaks to the scene (`emit` raises `mc-aftermath`) or hears what the generic controls
 * raise: the feature relay turns a press carrying an Aftermath action into the one typed event, only when this feature authored the
 * control and the payload fits the schema (`aftermath.feature.ts`).
 */
export abstract class AftermathElement extends FeatureElement<AftermathEvent> {
  protected override readonly feature = AFTERMATH_FEATURE;
  protected override readonly pressRelay = { keepUnknown: true };
}
