/**
 * One press on a mod's setting, shared by the two places that show them: Extras' Mod settings tab (`ExtrasFlow`) and the
 * settings sheet over the Mod Store (`ModStoreFlow`), so a value and a house rule's "on by default" switch save the same
 * way wherever they are changed.
 */
import { installedSetupHouseRules } from "../../packs/game-packs.js";
import { loadedPacks } from "../../packs/pack-registry.js";
import { setPackSetting } from "../../packs/pack-settings-store.js";
import { appSession } from "../../session.js";
import { HOUSE_RULE_DEFAULT_SETTING } from "../../view/mod-settings-model.js";
import { nextSettingsAfterHouseRuleDefault } from "../../view/settings-rows.js";

/**
 * Applies a switch or cell: saved only for a setting a loaded pack declares, with a value it allows, or a house rule's "on by
 * default" switch (#1424: the same setting Settings held, `houseRulesDefault`). Returns whether anything changed.
 */
export function applyModSetting(
  packId: string,
  settingId: string,
  value: boolean | string | Readonly<Record<string, boolean>>,
): boolean {
  const rules = installedSetupHouseRules();
  if (settingId === HOUSE_RULE_DEFAULT_SETTING && rules.some((rule) => rule.id === packId)) {
    const session = appSession();
    // The press says the value it wants (`value`), never "flip": a repeated press of the same value changes nothing.
    if (session.settings.houseRulesDefault.includes(packId) === (value === true)) return false;
    const next = nextSettingsAfterHouseRuleDefault(session.settings, packId, rules);
    if (next === session.settings) return false;
    session.settings = next;
    return true;
  }
  const setting = loadedPacks()
    .find((pack) => pack.id === packId)
    ?.settings?.find((one) => one.id === settingId);
  return setting !== undefined && setPackSetting(packId, setting, value);
}
