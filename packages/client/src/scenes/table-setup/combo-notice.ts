/** The line Set up the table shows after a saved modular set combination is loaded (#1383): what came in and what did not. */
import { t, tPlural } from "../../i18n/translate.js";
import type { ModularComboLoad } from "../../view/modular-combos.js";

/**
 * "Loaded “Hydra night”." and, where it applies: the sets this scenario cannot take, the sets the full count left out,
 * and how the count compares with what the scenario calls for (short of it, or past it under the house rule).
 */
export function comboLoadNotice(name: string, load: ModularComboLoad, nameOf: (setId: string) => string): string {
  const names = (ids: readonly string[]): string => ids.map(nameOf).join(", ");
  const parts = [t("tableSetup.comboLoaded", { name })];
  if (load.unavailable.length > 0) parts.push(t("tableSetup.comboUnavailable", { sets: names(load.unavailable) }));
  if (load.nemesisRefused.length > 0)
    parts.push(
      t(load.nemesisOff ? "tableSetup.comboNemesisOff" : "tableSetup.comboNemesisRefused", {
        sets: names(load.nemesisRefused),
      }),
    );
  if (load.leftOver.length > 0) {
    parts.push(t("tableSetup.comboLeftOver", { sets: names(load.leftOver), takes: load.range.max }));
    // The setting only adds sets where the house rule applies (not a pool, Mojo's set-aside picks or a range).
    if (load.houseAllowed) parts.push(t("tableSetup.comboHouseHint"));
  }
  // A nemesis set only ever takes one of the scenario's places, so the house rule's hint would not help it.
  if (load.nemesisLeftOver.length > 0)
    parts.push(t("tableSetup.comboNemesisLeftOver", { sets: names(load.nemesisLeftOver), takes: load.range.max }));
  // The Hood keeps a fixed number in: the sets that filled the places the combination left open are named.
  if (load.filled.length > 0)
    parts.push(t("tableSetup.comboFilled", { sets: names(load.filled), takes: load.range.max }));
  // A pooled scenario never holds the deal: a short pick is dropped and its sets are drawn at random.
  if (load.counted < load.range.min)
    parts.push(
      tPlural(load.pooled ? "tableSetup.comboShortPooled" : "tableSetup.comboShort", load.range.min - load.counted),
    );
  else if (load.counted > load.range.max)
    parts.push(tPlural("tableSetup.comboOver", load.counted - load.range.max, { takes: load.range.max }));
  return parts.join(" ");
}
