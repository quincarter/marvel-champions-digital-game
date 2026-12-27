/**
 * Whether the table's room chat is a window the player can move and pop out (issue #659): only over a table of loose
 * cards on a desktop. Everywhere else it is the centred dialog.
 */
import type { DialogPlace } from "@mc/ui";
import type { BoardLayout, FormFactor } from "./layout.js";

export const chatInWindow = (layout: { readonly looseCards?: boolean; readonly formFactor: FormFactor }): boolean =>
  layout.looseCards === true && layout.formFactor === "desktop";

/**
 * Where the window first opens. A hero drawn as a side of the table has their name, health and powers low on the left,
 * where it would otherwise lie: it opens over the villain's cards between the two sides instead. That is also clear of
 * the villain phase beside the table, but for its widened panel. Null: the window's own place, low on the left.
 */
export const chatOpeningPlace = ({ sides, zones }: Pick<BoardLayout, "sides" | "zones">): DialogPlace | null =>
  sides && zones.enemies ? { x: Math.round(zones.enemies.x), y: Math.round(zones.enemies.y) } : null;
