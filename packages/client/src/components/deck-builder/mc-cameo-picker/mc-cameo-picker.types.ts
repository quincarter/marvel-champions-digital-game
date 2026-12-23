import type { CameoOptionModel } from "../mc-cameo-option/mc-cameo-option.types.js";

export interface CameoPickerModel {
  readonly title: string;
  readonly search: { readonly text: string; readonly placeholder: string; readonly clearLabel: string };
  /** The allies the search leaves, best first (all of them, by name, with no search). */
  readonly options: readonly CameoOptionModel[];
  /** Shown when the search matches no ally. */
  readonly emptyText: string;
  readonly closeLabel: string;
}
