/** The Table view button's mark: a table split into areas, as solid tiles with no frame, which a boxed button would lose. */
import type Phaser from "phaser";
import { markColor } from "./theme.js";

/** The mark's own size in px: as tall as the icons beside it, and clear of the border on a phone's 22 px button. */
export const TABLE_LAYOUT_ICON = { width: 18, height: 14 } as const;

/** A tall tile, a wide one beside it, and two cards under that; `[x, y, width, height]` from the mark's top left. */
const TILES = [
  [0, 0, 6, 14],
  [8, 0, 10, 6],
  [8, 8, 4, 6],
  [14, 8, 4, 6],
] as const;

/** The mark centred on (`cx`, `cy`), on whole pixels so its gaps stay sharp. `color` is the button's text colour. */
export function drawTableLayoutIcon(
  graphics: Phaser.GameObjects.Graphics,
  cx: number,
  cy: number,
  color: number,
): void {
  const x = Math.round(cx - TABLE_LAYOUT_ICON.width / 2);
  const y = Math.round(cy - TABLE_LAYOUT_ICON.height / 2);
  // `markColor`: a plain paper fill turns charcoal in dark mode, dark on the button's own ink.
  graphics.fillStyle(markColor(color), 1);
  for (const [left, top, width, height] of TILES) graphics.fillRect(x + left, y + top, width, height);
}
