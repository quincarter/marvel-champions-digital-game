import type { PrintingOptionModel } from "../mc-printing-option/mc-printing-option.types.js";

/** The identity's printings (issue #1186): the main one and each alternate, with the one the deck uses marked. */
export interface PrintingPickerModel {
  readonly label: string;
  readonly options: readonly PrintingOptionModel[];
  /** Why the choice is locked (a campaign's frozen deck), or null. */
  readonly disabled: string | null;
}
