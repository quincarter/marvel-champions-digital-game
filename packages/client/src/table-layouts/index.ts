/**
 * The list of table layouts, and the one in use.
 *
 * To add a layout: a folder of its own beside `classic/`, a line here that imports it on demand, and its browser tests
 * in `e2e/table-layouts/<id>/`. The folder also holds `landing/landing.json`, which says what the landing page shows of
 * it, and the clips and pictures `scripts/record-landing-tables.mjs` makes from that. To remove one: delete all three. No other file may name it
 * (`table-layouts.guard.test.ts`), and a player who had picked it gets Classic.
 */

import { state, watch } from "../shared/stores/signals.js";
import { classicIntro } from "./classic/intro.js";
import { classicLayout } from "./classic/classic-layout.js";
import { devTableLayout } from "./dev-table-layout.js";
import { faceOffIntro } from "./face-off/intro.js";
import { playmatIntro } from "./playmat/intro.js";
import { CARD_SEARCH_WORDS } from "./face-off/card-search-words.js";
import { MAT_SEARCH_WORDS } from "./playmat/mat-search-words.js";
import type { TableLayout, TableLayoutEntry } from "./table-layout.js";

export const DEFAULT_TABLE_LAYOUT_ID = "classic";

export const TABLE_LAYOUTS: readonly TableLayoutEntry[] = [
  // Always in the bundle: it is what a layout that cannot be loaded falls back to, offline included.
  {
    id: DEFAULT_TABLE_LAYOUT_ID,
    ...classicIntro,
    picture: [
      { d: "M0 0H120V76H0Z", fill: "ink" },
      { d: "M5 7H41V35H5ZM45 7H101V35H45ZM5 39H33V61H5Z", fill: "paper" },
      { d: "M105 7H115V35H105Z", fill: "caution" },
      { d: "M37 39H115V61H37Z", fill: "parchment" },
      { d: "M5 66H115V72H5Z", fill: "red" },
    ],
    load: async () => classicLayout,
  },
  {
    id: "playmat",
    picture: [
      { d: "M0 0H120V76H0Z", fill: "ink" },
      { d: "M4 4H116V30H4ZM4 34H116V60H4Z", fill: "red" },
      { d: "M8 9H30V24H8ZM62 7H76V27H62ZM80 9H92V25H80ZM8 37H22V57H8ZM28 39H40V56H28ZM44 39H56V56H44Z", fill: "paper" },
      { d: "M104 8H112V18H104ZM104 38H112V48H104Z", fill: "caution" },
      { d: "M40 64H80V76H40Z", fill: "parchment" },
    ],
    ...playmatIntro,
    searchWords: MAT_SEARCH_WORDS,
    minionLayouts: true,
    formPickers: true,
    villainLabels: true,
    densities: true,
    recapViews: true,
    dragsToTarget: true,
    load: async () => (await import("./playmat/playmat-layout.js")).playmatLayout(),
    loadOptions: async () => {
      await import("./playmat/mc-playmat-options/mc-playmat-options.js");
      return () => document.createElement("mc-playmat-options");
    },
  },
  {
    id: "face-off",
    picture: [
      { d: "M0 0H120V76H0Z", fill: "ink" },
      { d: "M0 0H33L27 76H0Z", fill: "caution" },
      { d: "M87 0H120V76H93Z", fill: "red" },
      { d: "M36 6H84V14H36Z", fill: "parchment" },
      { d: "M37 19H51V36H37ZM54 19H68V36H54ZM71 19H84V36H71ZM36 41H50V58H36ZM53 41H67V58H53Z", fill: "paper" },
      { d: "M42 64H52V76H42ZM55 62H65V76H55ZM68 64H78V76H68Z", fill: "parchment" },
    ],
    ...faceOffIntro,
    searchWords: CARD_SEARCH_WORDS,
    minionLayouts: true,
    formPickers: true,
    villainLabels: true,
    densities: true,
    recapViews: true,
    dragsToTarget: true,
    load: async () => (await import("./face-off/face-off-layout.js")).faceOffLayout,
    loadOptions: async () => {
      await import("./face-off/mc-face-off-options/mc-face-off-options.js");
      return () => document.createElement("mc-face-off-options");
    },
  },
  // Never in a shipped build: a second table for the tests and `?tableLayouts=test`.
  ...(__MC_TEST_HOOKS__ && new URLSearchParams(globalThis.location?.search).get("tableLayouts") === "test"
    ? [devTableLayout(classicLayout)]
    : []),
];

const current = state<{ readonly id: string; readonly layout: TableLayout }>({
  id: DEFAULT_TABLE_LAYOUT_ID,
  layout: classicLayout,
});
let latestPick = 0;
/** A download this long is worth telling the player about; a layout already here never takes it. */
const LATE_MS = 300;
/** The layouts whose code is not here, though it was asked for: still on its way, or not to be had the last time. */
const absent = state<ReadonlyMap<string, "late" | "missing">>(new Map());
const setAbsent = (id: string, why: "late" | "missing" | null): void => {
  if ((absent.get().get(id) ?? null) === why) return;
  const next = new Map(absent.get());
  if (why) next.set(id, why);
  else next.delete(id);
  absent.set(next);
};

/**
 * Calls `onChange` when another layout comes into use, or one is late or turns out not to be had, whoever asked for it:
 * what shows the player's choice draws again. Returns the way to stop.
 */
export const watchTableLayout = (onChange: () => void): (() => void) =>
  watch(() => [current.get(), absent.get()], onChange);

/**
 * The list's line for a saved choice, or Classic's for none, or for one this build does not have. What was saved stays
 * as it is, so a build that has the layout shows it again.
 */
export const tableLayoutEntry = (
  saved: string | null,
  layouts: readonly TableLayoutEntry[] = TABLE_LAYOUTS,
): TableLayoutEntry => layouts.find((entry) => entry.id === saved) ?? layouts[0]!;

/**
 * A layout's code, or null when it cannot be fetched (offline, on a device that never had it). `ready` brings in
 * whatever else it is wanted with, which counts toward its being late.
 */
export async function loadTableLayout(
  entry: TableLayoutEntry,
  ready?: (layout: TableLayout) => Promise<unknown>,
): Promise<TableLayout | null> {
  const late = setTimeout(() => setAbsent(entry.id, "late"), LATE_MS);
  const loaded = await entry.load().catch(() => null);
  // Not to be had: the layout is still put in use, and brings it in when it can.
  if (loaded) await ready?.(loaded)?.catch(() => {});
  clearTimeout(late);
  setAbsent(entry.id, loaded ? null : "missing");
  return loaded;
}

/** Why a layout that was asked for is not here, or null when nothing keeps it. */
export const tableLayoutAbsent = (id: string): "late" | "missing" | null => absent.get().get(id) ?? null;

/**
 * The layout the player is looking at for a saved choice: the one in use while the chosen one is late or missing, as
 * when the choice was made on another device.
 */
export function tableLayoutShown(saved: string | null, layouts: readonly TableLayoutEntry[] = TABLE_LAYOUTS): string {
  const { id } = tableLayoutEntry(saved, layouts);
  return tableLayoutAbsent(id) ? current.get().id : id;
}

/** Puts a layout whose code is here in use at once. The caller redraws the table. */
export function useTableLayout(id: string, layout: TableLayout): void {
  latestPick++;
  putInUse({ id, layout });
}

/** The one in use stays when it is picked again, with what it holds; another one lets go of what it held. */
function putInUse(next: { readonly id: string; readonly layout: TableLayout }): void {
  const previous = current.get();
  if (next.id === previous.id) return;
  current.set(next);
  previous.layout.leave?.();
}

/** Stays with the layout in use: one asked for earlier (`chooseTableLayout`) and still on its way is not put in use. */
export const keepTableLayout = (): void => void latestPick++;

/** The saved id of the layout the table is drawn with. */
export const tableLayoutInUse = (): string => current.get().id;

/** Whether the table in use is one of loose cards (every one but Classic), before it has been laid out. */
export const looseTableInUse = (): boolean => tableLayoutInUse() !== DEFAULT_TABLE_LAYOUT_ID;

/** The layout the table is drawn with. */
export const currentTableLayout = (): TableLayout => current.get().layout;

/**
 * Puts a layout in use by its saved id, and says which one is in use afterwards. An id no longer in the list, or a
 * layout whose code cannot be fetched (offline, on a device that never had it), comes to Classic. Of two picks made
 * close together the later one stands, whichever loads first. The caller redraws the table.
 */
export async function chooseTableLayout(
  id: unknown,
  layouts: readonly TableLayoutEntry[] = TABLE_LAYOUTS,
): Promise<string> {
  const pick = ++latestPick;
  const entry = layouts.find((candidate) => candidate.id === id);
  // Every board start picks the saved layout again: the one in use stays as it is, with what it holds.
  if (entry?.id === current.get().id) return entry.id;
  const loaded = entry ? await loadTableLayout(entry) : null;
  if (pick === latestPick)
    putInUse(
      entry && loaded ? { id: entry.id, layout: loaded } : { id: DEFAULT_TABLE_LAYOUT_ID, layout: classicLayout },
    );
  return current.get().id;
}
