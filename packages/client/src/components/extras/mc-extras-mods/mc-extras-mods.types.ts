import type { McSettingsRow } from "@mc/ui";

export interface McExtrasModsProps {
  /** A heading per pack and a switch or choice row per setting (`view/mod-settings-model.ts`). */
  rows: readonly McSettingsRow[];
  /** What it says when no loaded pack declares a setting. */
  empty: string;
}
