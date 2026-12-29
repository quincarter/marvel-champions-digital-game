/**
 * How tightly a table of loose cards packs a wide screen, as the player chose (`Settings.tableDensity`): whole cards in
 * rows, as on a desktop, or the larger pictures of a tablet. Held here for every layout to ask (`isShortTable`), as the
 * layouts' own options are (`table-layouts/stored-options.ts`).
 */
export const TABLE_DENSITIES = ["desktop", "tablet"] as const;
export type TableDensity = (typeof TABLE_DENSITIES)[number];

let held: TableDensity = "desktop";

export const holdTableDensity = (density: TableDensity): void => {
  held = density;
};

export const heldTableDensity = (): TableDensity => held;
