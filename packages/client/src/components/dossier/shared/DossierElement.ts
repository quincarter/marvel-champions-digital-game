import { FeatureElement } from "../../../dom/feature-element.js";
import { DOSSIER_FEATURE } from "../dossier.feature.js";
import type { DossierEvent } from "../dossier.types.js";

/**
 * The base of every Dossier element that speaks to the scene (`emit` raises `mc-dossier`) or hears what the generic controls
 * raise: the feature relay turns a press carrying a Dossier action into the one typed event, only when this feature
 * authored the control and the payload fits the schema (`dossier.feature.ts`).
 */
export abstract class DossierElement extends FeatureElement<DossierEvent> {
  protected override readonly feature = DOSSIER_FEATURE;
  protected override readonly pressRelay = { keepUnknown: true };
}
