import type { McSettingsRow } from "@mc/ui";
import type { ModStoreSize } from "../shared/mod-store-size.types.js";

/** One pack's settings sheet, already translated. */
export interface ModSettingsSheetModel {
  /** The pack's name. */
  readonly heading: string;
  /** "Mod settings", over the name. */
  readonly kicker: string;
  /** The close button's words. */
  readonly closeLabel: string;
  /** The pack's block of the Mod settings tab (`modPackSettingsRowsOf`), without its heading. */
  readonly rows: readonly McSettingsRow[];
}

export interface McModSettingsSheetProps {
  size: ModStoreSize;
  sheet: ModSettingsSheetModel | null;
}
