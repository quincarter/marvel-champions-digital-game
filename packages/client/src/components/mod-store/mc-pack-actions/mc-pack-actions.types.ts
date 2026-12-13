import type { PackAction } from "../../../view/mod-store-model.js";

import type { ModStoreSize } from "../shared/mod-store-size.types.js";

/** The gear after the buttons: whose settings it opens and what it is called. */
export interface PackGearModel {
  readonly pack: string;
  readonly label: string;
}

export interface McPackActionsProps {
  /** A phone's buttons share the row equally. */
  size: ModStoreSize;
  /** The buttons the pack's state offers (`actionsOf`), in order, already translated. */
  actions: readonly PackAction[];
  /** The settings gear at the row's end; null for a pack with no settings (or not installed). */
  gear: PackGearModel | null;
}
