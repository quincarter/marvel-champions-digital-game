/**
 * How Face-off's wide tables make way for a group of cards that fans out where it lies. The field's schemes and the
 * villain's cards under them trade height; the player's row and the two sides never move.
 */

import type { LayoutOptions } from "../../view/layout.js";
import { hostOfGroup, type StackGroup } from "../../view/stack-state.js";

/** The row of schemes while the villain's cards are out: tiles that still say name and threat. */
const SCHEMES_SHORT = 80;
/** The row of schemes with the side schemes out: the main scheme's bar over them, this tall with room for it. */
const SCHEMES_OPEN = { share: 0.42, most: 300 } as const;
/** What the villain's cards keep under it, so each still shows its health. */
const ENEMIES_KEEP = 104;

/** Whether this table may fan a group out: a villain phase along its foot or grown over it leaves no room. */
export const opensGroups = ({ villainFoot, villainBand }: LayoutOptions): boolean =>
  (villainFoot ?? 0) === 0 && !villainBand?.tall;

/** Which of the villain's two rows `group` needs; null for one of the player's, whose row has its own room. */
export function villainRowOf(group: StackGroup | null): "schemes" | "enemies" | null {
  if (group === "schemes") return group;
  return group === "enemies" || group === "attached" || hostOfGroup(group) !== null ? "enemies" : null;
}

/** The heights of the two rows with `open` out; together they stay what they were at rest. */
export function villainRows(
  rest: { readonly schemes: number; readonly enemies: number },
  open: "schemes" | "enemies" | null,
  /** The whole height of the field's rows, and what a row of chips adds under the schemes. */
  { rows, chips }: { readonly rows: number; readonly chips: number },
): { readonly schemes: number; readonly enemies: number } {
  const both = rest.schemes + rest.enemies;
  if (open === null) return rest;
  const schemes =
    open === "schemes"
      ? Math.max(
          rest.schemes,
          Math.min(Math.round(rows * SCHEMES_OPEN.share), SCHEMES_OPEN.most + chips, both - ENEMIES_KEEP),
        )
      : Math.min(rest.schemes, SCHEMES_SHORT + chips);
  return { schemes, enemies: both - schemes };
}
