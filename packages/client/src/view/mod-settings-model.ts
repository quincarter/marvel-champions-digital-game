/**
 * The Extras "Mod settings" tab as plain data (#1135): for each loaded pack that declares settings, a heading with the
 * pack's name and one row per setting, worded in the app's language (`resolvePackText`) and showing the player's value
 * (`resolvePackSettingValues`: the saved one that still fits the declaration, else the declared default). A toggle is a
 * switch row that says ON or OFF in words; a choice is a strip of cells with the chosen one marked. No Phaser, no DOM,
 * no storage: the scene hands in the packs and what is saved.
 */
import { resolvePackText, type PackSetting } from "@mc/content";
import type { McSettingsRow } from "@mc/ui";
import type { ExtrasEventDetail } from "../components/extras/shared/extras-events.types.js";
import { t } from "../i18n/translate.js";
import { resolvePackSettingValues } from "../packs/pack-settings-store.js";
import type { PackRuntime } from "../packs/pack-runtime.js";

type ModPack = Pick<PackRuntime, "id" | "name" | "settings">;

/** The packs that declare at least one setting, in the order given. */
export const packsWithSettings = <P extends ModPack>(packs: readonly P[]): readonly P[] =>
  packs.filter((pack) => (pack.settings?.length ?? 0) > 0);

const press = (pack: string, setting: string, value: boolean | string): ExtrasEventDetail => ({
  type: "mod-setting",
  pack,
  setting,
  value,
});

function rowOf(pack: string, setting: PackSetting, value: boolean | string | undefined, lang: string): McSettingsRow {
  const id = `${pack}:${setting.id}`;
  const detail = setting.detail === undefined ? "" : resolvePackText(setting.detail, lang);
  if (setting.kind === "toggle") {
    const on = value === true;
    return {
      kind: "switch",
      id,
      stop: `mod:${id}`,
      title: resolvePackText(setting.label, lang),
      detail,
      state: t(on ? "settings.toggleOn" : "settings.toggleOff"),
      on,
      unavailable: false,
      action: press(pack, setting.id, !on),
    };
  }
  return {
    kind: "choice",
    id,
    heading: resolvePackText(setting.label, lang),
    detail,
    options: setting.options.map((option) => ({
      stop: `mod:${id}:${option.value}`,
      label: resolvePackText(option.label, lang),
      selected: value === option.value,
      action: press(pack, setting.id, option.value),
    })),
  };
}

/**
 * The tab's rows. `saved` reads what is stored for a pack id (`savedPackSettings`); `lang` is the app's language.
 * Empty when no pack declares a setting.
 */
export function modSettingsRowsOf(
  packs: readonly ModPack[],
  saved: (packId: string) => unknown,
  lang: string,
): readonly McSettingsRow[] {
  const rows: McSettingsRow[] = [];
  for (const pack of packsWithSettings(packs)) {
    const settings = pack.settings ?? [];
    const values = resolvePackSettingValues(settings, saved(pack.id));
    rows.push({ kind: "heading", id: `${pack.id}:heading`, text: pack.name });
    for (const setting of settings) rows.push(rowOf(pack.id, setting, values[setting.id], lang));
  }
  return rows;
}
