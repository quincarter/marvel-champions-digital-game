/**
 * The Mod Store's per-mod settings (#1424): whether an installed pack has any (the gear on its page) and the sheet the gear
 * opens, built from the same rows as Extras' Mod settings tab (`modPackSettingsRowsOf`), so the two always agree.
 */
import type { ModSettingsSheetModel } from "../../components/mod-store/mc-mod-settings-sheet/mc-mod-settings-sheet.types.js";
import type { PackGearModel } from "../../components/mod-store/mc-pack-actions/mc-pack-actions.types.js";
import { artLanguageNow } from "../../art/art-source.js";
import { t } from "../../i18n/translate.js";
import { installedSetupHouseRules } from "../../packs/game-packs.js";
import { loadedPacks } from "../../packs/pack-registry.js";
import { savedPackSettings } from "../../packs/pack-settings-store.js";
import { appSession } from "../../session.js";
import { modPackSettingsRowsOf, packsWithSettings, type ModHouseRules } from "../../view/mod-settings-model.js";

const houseRulesNow = (): ModHouseRules => ({
  rules: installedSetupHouseRules(),
  defaults: appSession().settings.houseRulesDefault,
});

/** The gear for a pack's page: set when the pack is loaded and declares settings (or is a house rule), else null. */
export function gearOf(packId: string): PackGearModel | null {
  return packsWithSettings(loadedPacks(), houseRulesNow()).some((pack) => pack.id === packId)
    ? { pack: packId, label: t("modStore.settings.gear") }
    : null;
}

/** The sheet for one pack's settings; null when it has none (it was removed while the sheet was open). */
export function settingsSheetOf(packId: string): ModSettingsSheetModel | null {
  const block = modPackSettingsRowsOf(packId, loadedPacks(), savedPackSettings, artLanguageNow(), houseRulesNow());
  return block
    ? { heading: block.name, kicker: t("modStore.settings.kicker"), closeLabel: t("common.close"), rows: block.rows }
    : null;
}
