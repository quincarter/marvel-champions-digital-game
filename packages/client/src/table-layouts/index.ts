/**
 * The list of table layouts, and the one in use.
 *
 * To add a layout: a folder of its own beside `classic/`, a line here that imports it on demand, and its browser tests
 * in `e2e/table-layouts/<id>/`. To remove one: delete all three. No other file may name it
 * (`table-layouts.guard.test.ts`), and a player who had picked it gets Classic.
 */

import { classicLayout } from "./classic/classic-layout.js";
import type { TableLayout, TableLayoutEntry } from "./table-layout.js";

export const DEFAULT_TABLE_LAYOUT_ID = "classic";

export const TABLE_LAYOUTS: readonly TableLayoutEntry[] = [
  // Always in the bundle: it is what a layout that cannot be loaded falls back to, offline included.
  { id: DEFAULT_TABLE_LAYOUT_ID, load: async () => classicLayout },
];

let current: { readonly id: string; readonly layout: TableLayout } = {
  id: DEFAULT_TABLE_LAYOUT_ID,
  layout: classicLayout,
};
let latestPick = 0;

/** The layout the table is drawn with. */
export const currentTableLayout = (): TableLayout => current.layout;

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
  const loaded = (await entry?.load().catch(() => null)) ?? null;
  if (pick === latestPick)
    current =
      entry && loaded ? { id: entry.id, layout: loaded } : { id: DEFAULT_TABLE_LAYOUT_ID, layout: classicLayout };
  return current.id;
}
