/** The line Set up the table shows after a saved modular set combination is loaded (#1383): what came in and what did not. */
import { t, tPlural } from "../../i18n/translate.js";
import type { MessageKey } from "../../i18n/translate.js";
import type { ModularComboLoad, NemesisComboReason, NemesisComboRefusal } from "../../view/modular-combos.js";

/** The notice line for each reason a saved nemesis set was refused; one the game cannot play reads as unavailable. */
const NEMESIS_REFUSAL_KEYS: Readonly<Record<NemesisComboReason, MessageKey>> = {
  off: "tableSetup.comboNemesisOff",
  room: "tableSetup.comboNemesisRoom",
  scenario: "tableSetup.comboNemesisScenario",
  seated: "tableSetup.comboNemesisSeated",
  villain: "tableSetup.comboNemesisVillain",
  locked: "tableSetup.comboNemesisLocked",
  notNemesis: "tableSetup.comboUnavailable",
  own: "tableSetup.comboUnavailable",
};

/** The refused sets grouped by their line, in the order the lines first come up. */
function nemesisRefusalLines(refused: readonly NemesisComboRefusal[]): Map<MessageKey, string[]> {
  const lines = new Map<MessageKey, string[]>();
  for (const { setId, reason } of refused) {
    const key = NEMESIS_REFUSAL_KEYS[reason];
    lines.set(key, [...(lines.get(key) ?? []), setId]);
  }
  return lines;
}

/**
 * "Loaded “Hydra night”." and, where it applies: the sets this scenario cannot take, the sets the full count left out,
 * and how the count compares with what the scenario calls for (short of it, or past it under the house rule).
 */
export function comboLoadNotice(name: string, load: ModularComboLoad, nameOf: (setId: string) => string): string {
  const names = (ids: readonly string[]): string => ids.map(nameOf).join(", ");
  const parts = [t("tableSetup.comboLoaded", { name })];
  if (load.unavailable.length > 0) parts.push(t("tableSetup.comboUnavailable", { sets: names(load.unavailable) }));
  // A saved nemesis set that did not come back (#1559): one line for each reason, naming its sets.
  for (const [key, ids] of nemesisRefusalLines(load.nemesisRefused)) parts.push(t(key, { sets: names(ids) }));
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
