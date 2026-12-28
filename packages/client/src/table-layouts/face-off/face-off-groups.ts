/**
 * How Face-off's wide tables make way for a group of cards that fans out where it lies. The field's schemes and the
 * villain's cards under them trade height; the player's row and the two sides never move.
 */

import { villainPlaceOf } from "../../view/stack-state.js";
import type { StackGroup } from "../../view/stack-state.js";

/** The row of schemes while the villain's cards are out: tiles that still say name and threat. */
const SCHEMES_SHORT = 80;
/** The row of schemes with the side schemes out: the main scheme's bar over them, this tall with room for it. */
const SCHEMES_OPEN = { share: 0.42, most: 300 } as const;
/** What the villain's cards keep under it, so each still shows its health. */
const ENEMIES_KEEP = 104;

/** Which of the villain's two rows `group` needs; null for one of the player's, whose row has its own room. */
export function villainRowOf(group: StackGroup | null): "schemes" | "enemies" | null {
  const place = villainPlaceOf(group);
  return place === "attached" ? "enemies" : place;
}

/** What the opened side schemes' row has over them: the main scheme's bar, their heading and the fan's own room. */
const OPEN_OVERHEAD = 83;

/**
 * Whether the side schemes would open larger than they lie in the row at rest; in a low window they would not, and they
 * fan out where they lie instead.
 */
export const schemesGrow = (rest: Rows, size: RowsSize): boolean =>
  villainRows(rest, "schemes", size).schemes - OPEN_OVERHEAD >= rest.schemes;

interface Rows {
  readonly schemes: number;
  readonly enemies: number;
}

interface RowsSize {
  /** The whole height of the field's rows. */
  readonly rows: number;
  /** What a row of chips adds under the schemes. */
  readonly chips: number;
}

/** The heights of the two rows with `open` out; together they stay what they were at rest. */
export function villainRows(rest: Rows, open: "schemes" | "enemies" | null, { rows, chips }: RowsSize): Rows {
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
