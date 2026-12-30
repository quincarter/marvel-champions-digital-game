/**
 * Table view: picking the table's layout, from the table's own button, the Pause menu or Settings > Display. Everything
 * here comes from the list of layouts (`table-layouts/index.ts`); with one layout there is nothing to pick, and every
 * way in is hidden (`tableViewOffered`).
 */
import type { GameState } from "@mc/engine";
import type { CardLanguage } from "../art/card-language.js";
import { languageNow, listAnd, t } from "../i18n/translate.js";
import type { Settings } from "../settings.js";
import type { RoomState } from "../live/room-state.js";
import { inRoomGame } from "./whose-turn.js";
import {
  DEFAULT_TABLE_LAYOUT_ID,
  TABLE_LAYOUTS,
  tableLayoutAbsent,
  tableLayoutShown,
  tableLayoutEntry,
} from "../table-layouts/index.js";
import type { LayoutShape, TableLayoutEntry } from "../table-layouts/table-layout.js";

/** Whether the chosen layout lays the minions as the player picks: elsewhere the Minions setting does nothing. */
export const minionLayoutOffered = (
  saved: string | null,
  layouts: readonly TableLayoutEntry[] = TABLE_LAYOUTS,
): boolean => tableLayoutEntry(saved, layouts).minionLayouts === true;

/** Whether the chosen layout asks "Which form?" in a yellow box: elsewhere the Forms setting does nothing. */
export const formPickerOffered = (
  saved: string | null,
  layouts: readonly TableLayoutEntry[] = TABLE_LAYOUTS,
): boolean => tableLayoutEntry(saved, layouts).formPickers === true;

/** Whether the chosen layout places the villain's labels as the player picks: elsewhere that setting does nothing. */
export const villainLabelsOffered = (
  saved: string | null,
  layouts: readonly TableLayoutEntry[] = TABLE_LAYOUTS,
): boolean => tableLayoutEntry(saved, layouts).villainLabels === true;

/** Whether the chosen layout has a desktop and a tablet look: elsewhere the Table density setting does nothing. */
export const tableDensityOffered = (
  saved: string | null,
  layouts: readonly TableLayoutEntry[] = TABLE_LAYOUTS,
): boolean => tableLayoutEntry(saved, layouts).densities === true;

/** Whether the chosen layout offers the villain phase recap as a list too: elsewhere there is no grid/list choice. */
export const recapViewsOffered = (
  saved: string | null,
  layouts: readonly TableLayoutEntry[] = TABLE_LAYOUTS,
): boolean => tableLayoutEntry(saved, layouts).recapViews === true;

/** The tables a hero or an ally is dragged onto its target on, by name. */
export const dragToTargetTables = (layouts: readonly TableLayoutEntry[] = TABLE_LAYOUTS): string =>
  listAnd(layouts.filter((entry) => entry.dragsToTarget).map((entry) => entry.name[languageNow()]));

/**
 * Whether there is a choice of layouts: the button, the Pause row, the Settings section and the shortcut ask only this.
 */
export const tableViewOffered = (layouts: readonly TableLayoutEntry[] = TABLE_LAYOUTS): boolean => layouts.length > 1;

/**
 * Two teams against each other, and the tables of an Epic game, have strips and areas of their own that only Classic
 * has a place for (the owner, 2026-12-27): their table is Classic whatever is picked, and Table view says so.
 */
export const classicTableOnly = (game: Pick<GameState, "teams"> | null, room: RoomState): boolean =>
  (game?.teams?.length ?? 0) > 0 || (inRoomGame(room) && room.epic !== null);

/** The layout this game's table is drawn with, as it is saved. */
export const tableLayoutFor = (
  settings: Pick<Settings, "tableLayout">,
  game: Pick<GameState, "teams"> | null,
  room: RoomState,
): string | null => (classicTableOnly(game, room) ? DEFAULT_TABLE_LAYOUT_ID : settings.tableLayout);

/** One tile of the layout picker, worded. */
export interface LayoutChoice {
  readonly id: string;
  readonly name: string;
  readonly about: string;
  readonly picture: readonly LayoutShape[];
  readonly pictures?: TableLayoutEntry["pictures"];
  readonly selected: boolean;
}

export function layoutChoicesOf(
  settings: Pick<Settings, "tableLayout">,
  layouts: readonly TableLayoutEntry[] = TABLE_LAYOUTS,
  language: CardLanguage = languageNow(),
): readonly LayoutChoice[] {
  const inUse = tableLayoutShown(settings.tableLayout, layouts);
  return layouts.map(({ id, name, about, picture, pictures }) => ({
    id,
    name: name[language],
    about: about[language],
    picture,
    ...(pictures ? { pictures } : {}),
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
  language: languageNow(),
});
