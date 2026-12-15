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
import {
  resolvePackSettingValues,
  type PackChecklistValue,
  type PackSettingValue,
} from "../packs/pack-settings-store.js";
import { houseRuleDefaultRowInfoOf } from "./settings-rows.js";
import type { PackRuntime } from "../packs/pack-runtime.js";

type ModPack = Pick<PackRuntime, "id" | "name" | "settings">;

/**
 * The setting id a house-rule pack's "on by default" switch presses with (#1424). It is not a declared setting: its leading
 * colon is a character the pack schema forbids in a setting id, so no pack can declare it and the row and focus stop
 * (`mod:<pack>::house-rule-default`) never meet a declared `house-rule-default`. The value stays where it always was,
 * `Settings.houseRulesDefault`.
 */
export const HOUSE_RULE_DEFAULT_SETTING = ":house-rule-default";

/** The installed house rules and which are on by default (`Settings.houseRulesDefault`), for the Mod settings tab. */
export interface ModHouseRules {
  readonly rules: readonly { readonly id: string; readonly name: string; readonly description?: string }[];
  readonly defaults: readonly string[];
}

/** The packs that declare at least one setting, or are an installed house rule (`houseRules`), in the order given. */
export const packsWithSettings = <P extends ModPack>(packs: readonly P[], houseRules?: ModHouseRules): readonly P[] =>
  packs.filter(
    (pack) => (pack.settings?.length ?? 0) > 0 || (houseRules?.rules.some((rule) => rule.id === pack.id) ?? false),
  );

/** The house rule's "on by default" switch: the first row of its pack's block. */
function houseRuleDefaultRowOf(rule: ModHouseRules["rules"][number], defaults: readonly string[]): McSettingsRow {
  const info = houseRuleDefaultRowInfoOf({ houseRulesDefault: defaults }, rule);
  return {
    kind: "switch",
    id: `${rule.id}:${HOUSE_RULE_DEFAULT_SETTING}`,
    stop: `mod:${rule.id}:${HOUSE_RULE_DEFAULT_SETTING}`,
    title: info.title,
    detail: info.detail,
    state: t(info.on ? "settings.toggleOn" : "settings.toggleOff"),
    on: info.on,
    unavailable: false,
    action: press(rule.id, HOUSE_RULE_DEFAULT_SETTING, !info.on),
  };
}

function press(pack: string, setting: string, value: boolean | string | PackChecklistValue): ExtrasEventDetail {
  return { type: "mod-setting", pack, setting, value };
}

/**
 * A checklist as rows, with no new row kind: a strip headed by the setting's label with "All on" and "All off" (the one
 * that matches every option is marked), then one switch row per option, each pressing the whole new record.
 */
function checklistRowsOf(
  pack: string,
  setting: Extract<PackSetting, { kind: "checklist" }>,
  value: PackChecklistValue,
  lang: string,
): readonly McSettingsRow[] {
  const id = `${pack}:${setting.id}`;
  const every = (on: boolean): PackChecklistValue =>
    Object.fromEntries(setting.options.map((option) => [option.value, on] as const));
  const allOn = setting.options.every((option) => value[option.value] === true);
  const allOff = setting.options.every((option) => value[option.value] === false);
  return [
    {
      kind: "choice",
      id: `${id}:all`,
      heading: resolvePackText(setting.label, lang),
      detail: setting.detail === undefined ? "" : resolvePackText(setting.detail, lang),
      options: [
        {
          stop: `mod:${id}:all-on`,
          label: t("modSettings.allOn"),
          selected: allOn,
          action: press(pack, setting.id, every(true)),
        },
        {
          stop: `mod:${id}:all-off`,
          label: t("modSettings.allOff"),
          selected: allOff,
          action: press(pack, setting.id, every(false)),
        },
      ],
    },
    ...setting.options.map((option): McSettingsRow => {
      const on = value[option.value] === true;
      return {
        kind: "switch",
        id: `${id}:opt:${option.value}`,
        stop: `mod:${id}:opt:${option.value}`,
        title: resolvePackText(option.label, lang),
        detail: "",
        state: t(on ? "settings.toggleOn" : "settings.toggleOff"),
        on,
        unavailable: false,
        action: press(pack, setting.id, { ...value, [option.value]: !on }),
      };
    }),
  ];
}

function rowOf(pack: string, setting: PackSetting, value: PackSettingValue | undefined, lang: string): McSettingsRow {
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
  if (setting.kind === "checklist") throw new Error("a checklist is drawn by checklistRowsOf");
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

/** One pack's rows: its "on by default" switch when it is a house rule, then a row per declared setting. */
function packRowsOf(
  pack: ModPack,
  saved: (packId: string) => unknown,
  lang: string,
  houseRules?: ModHouseRules,
): readonly McSettingsRow[] {
  const rows: McSettingsRow[] = [];
  const settings = pack.settings ?? [];
  const values = resolvePackSettingValues(settings, saved(pack.id));
  const rule = houseRules?.rules.find((one) => one.id === pack.id);
  if (rule) rows.push(houseRuleDefaultRowOf(rule, houseRules!.defaults));
  for (const setting of settings) {
    const value = values[setting.id];
    if (setting.kind === "checklist")
      rows.push(...checklistRowsOf(pack.id, setting, value as PackChecklistValue, lang));
    else rows.push(rowOf(pack.id, setting, value, lang));
  }
  return rows;
}

/**
 * The tab's rows. A house-rule pack's block opens with its "on by default" switch (`houseRules`). `saved` reads what
 * is stored for a pack id (`savedPackSettings`); `lang` is the app's language.
 * Empty when no pack declares a setting and none is a house rule.
 */
export function modSettingsRowsOf(
  packs: readonly ModPack[],
  saved: (packId: string) => unknown,
  lang: string,
  houseRules?: ModHouseRules,
): readonly McSettingsRow[] {
  const rows: McSettingsRow[] = [];
  for (const pack of packsWithSettings(packs, houseRules)) {
    rows.push(
      { kind: "heading", id: `${pack.id}:heading`, text: pack.name },
      ...packRowsOf(pack, saved, lang, houseRules),
    );
  }
  return rows;
}

/**
 * One pack's block on its own, without the heading (the Mod Store's settings sheet names the pack itself): the same rows the
 * tab draws for it, so values and the house-rule default behave alike. Null when the pack is not loaded or has none.
 */
export function modPackSettingsRowsOf(
  packId: string,
  packs: readonly ModPack[],
  saved: (packId: string) => unknown,
  lang: string,
  houseRules?: ModHouseRules,
): { readonly name: string; readonly rows: readonly McSettingsRow[] } | null {
  const pack = packsWithSettings(packs, houseRules).find((one) => one.id === packId);
  return pack ? { name: pack.name, rows: packRowsOf(pack, saved, lang, houseRules) } : null;
}
