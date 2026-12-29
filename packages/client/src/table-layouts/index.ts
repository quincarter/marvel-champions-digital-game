/**
 * The list of table layouts, and the one in use.
 *
 * To add a layout: a folder of its own beside `classic/`, a line here that imports it on demand, and its browser tests
 * in `e2e/table-layouts/<id>/`. To remove one: delete all three. No other file may name it
 * (`table-layouts.guard.test.ts`), and a player who had picked it gets Classic.
 */

import { state, watch } from "../shared/stores/signals.js";
import { classicLayout } from "./classic/classic-layout.js";
import { devTableLayout } from "./dev-table-layout.js";
import type { TableLayout, TableLayoutEntry } from "./table-layout.js";

export const DEFAULT_TABLE_LAYOUT_ID = "classic";

export const TABLE_LAYOUTS: readonly TableLayoutEntry[] = [
  // Always in the bundle: it is what a layout that cannot be loaded falls back to, offline included.
  {
    id: DEFAULT_TABLE_LAYOUT_ID,
    name: { en: "Classic", es: "Clásica" },
    about: { en: "Today's table", es: "La mesa de siempre" },
    picture: [
      { d: "M0 0H120V76H0Z", fill: "ink" },
      { d: "M5 7H41V35H5ZM45 7H101V35H45ZM5 39H33V61H5Z", fill: "paper" },
      { d: "M105 7H115V35H105Z", fill: "caution" },
      { d: "M37 39H115V61H37Z", fill: "parchment" },
      { d: "M5 66H115V72H5Z", fill: "red" },
    ],
    load: async () => classicLayout,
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

/** A layout's code, or null when it cannot be fetched (offline, on a device that never had it). */
export async function loadTableLayout(entry: TableLayoutEntry): Promise<TableLayout | null> {
  const late = setTimeout(() => setAbsent(entry.id, "late"), LATE_MS);
  const loaded = await entry.load().catch(() => null);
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
  current.set({ id, layout });
}

/** Stays with the layout in use: one asked for earlier (`chooseTableLayout`) and still on its way is not put in use. */
export const keepTableLayout = (): void => void latestPick++;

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
  const loaded = entry ? await loadTableLayout(entry) : null;
  if (pick === latestPick)
    current.set(
      entry && loaded ? { id: entry.id, layout: loaded } : { id: DEFAULT_TABLE_LAYOUT_ID, layout: classicLayout },
    );
  return current.get().id;
}
