/**
 * Table view: picking the table's layout, from the table's own button, the Pause menu or Settings > Display. Everything
 * here comes from the list of layouts (`table-layouts/index.ts`); with one layout there is nothing to pick, and every
 * way in is hidden (`tableViewOffered`).
 */
import type { CardLanguage } from "../art/card-language.js";
import { languageNow, t } from "../i18n/translate.js";
import type { Settings } from "../settings.js";
import { TABLE_LAYOUTS, tableLayoutAbsent, tableLayoutShown } from "../table-layouts/index.js";
import type { LayoutShape, TableLayoutEntry } from "../table-layouts/table-layout.js";

/**
 * Whether there is a choice of layouts: the button, the Pause row, the Settings section and the shortcut ask only this.
 */
export const tableViewOffered = (layouts: readonly TableLayoutEntry[] = TABLE_LAYOUTS): boolean => layouts.length > 1;

/** One tile of the layout picker, worded. */
export interface LayoutChoice {
  readonly id: string;
  readonly name: string;
  readonly about: string;
  readonly picture: readonly LayoutShape[];
  readonly selected: boolean;
}

export function layoutChoicesOf(
  settings: Pick<Settings, "tableLayout">,
  layouts: readonly TableLayoutEntry[] = TABLE_LAYOUTS,
  language: CardLanguage = languageNow(),
): readonly LayoutChoice[] {
  const inUse = tableLayoutShown(settings.tableLayout, layouts);
  return layouts.map(({ id, name, about, picture }) => ({
    id,
    name: name[language],
    about: about[language],
    picture,
    selected: id === inUse,
  }));
}

export const nextSettingsAfterTableLayout = (settings: Settings, id: string): Settings => ({
  ...settings,
  tableLayout: id,
});

/**
 * What to tell a player who asked for this layout: it is still loading, or it could not be had. Null when all is well.
 */
export function layoutNoteOf(id: string): string | null {
  const absent = tableLayoutAbsent(id);
  return absent && t(absent === "late" ? "tableView.loading" : "tableView.failed");
}

/** The Settings row's own words, for the page and for the settings search. */
export const tableLayoutRowInfoOf = (settings: Pick<Settings, "tableLayout">) => ({
  title: t("tableView.layout"),
  detail: t("tableView.detail"),
  choices: layoutChoicesOf(settings),
});
