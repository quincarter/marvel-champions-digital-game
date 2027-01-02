/** The small words of a crowded picture, and a stat as a chip of them (`view/stat-chip.ts`). */

import type Phaser from "phaser";
import { font, surface, typeRole } from "../../tokens.js";
import { textStyle } from "../../ui/theme.js";
import { fitText } from "../../ui/widgets.js";
import { drawnSoFar, plateSince } from "./loose/card-parts.js";
import type { Rect } from "../../view/layout.js";

/** Bold words centred in `at`, never under the caption size. */
export function drawSmallWords(
  scene: Phaser.Scene,
  at: Rect,
  words: string,
  color: number,
  size: number,
  alpha = 1,
  icons = false,
): void {
  const role = { ...typeRole.label, size, letterSpacing: 0 };
  const text = icons
    ? scene.add.text(
        0,
        0,
        words,
        textStyle({ ...role, family: font.icons, weight: 400, uppercase: false }, color, alpha),
      )
    : scene.add.text(0, 0, words, { ...textStyle(role, color, alpha), fontStyle: "bold" });
  fitText(text, at.width - 2, size);
  const x = at.x + (at.width - text.width) / 2;
  text.setPosition(Math.round(x), Math.round(at.y + (at.height - text.height) / 2));
}

/** A stat on its own colour, the number after its label; `square` for the panels every table shares. */
export function drawStatChip(
  scene: Phaser.Scene,
  at: Rect,
  words: string,
  hue: number,
  alpha = 1,
  { color = surface.paper.hex, square = false }: { readonly color?: number; readonly square?: boolean } = {},
): void {
  const from = drawnSoFar(scene);
  const g = scene.add.graphics();
  if (square) {
    g.fillStyle(hue, alpha).fillRect(at.x, at.y, at.width, at.height);
    g.lineStyle(1, surface.paper.hex, 0.9 * alpha).strokeRect(at.x, at.y, at.width, at.height);
  } else {
    g.fillStyle(hue, alpha).fillRoundedRect(at.x, at.y, at.width, at.height, 4);
    g.lineStyle(1.5, surface.inkOnHue.hex, alpha).strokeRoundedRect(at.x, at.y, at.width, at.height, 4);
  }
  drawSmallWords(scene, at, words, color, 11, alpha);
  plateSince(scene, from, `stat:${hue}`, at);
}
