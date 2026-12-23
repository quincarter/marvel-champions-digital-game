/**
 * Draws Tic-Tac-Toe's grid on the choice sheet (`view/tic-tac-toe-grid.ts`): the card's thick # with a resource in each
 * empty space and a damage token on each filled one. A space that can be picked is lit; the one picked holds the token
 * about to land, ringed.
 */
import type Phaser from "phaser";
import { accent, ink, resourceHue, surface, typeRole } from "../tokens.js";
import { iconFontReady, resourceGlyph, resourceGlyphSpec } from "../view/resource-glyphs.js";
import type { GridLayout, GridSpace, TicTacToeGrid } from "../view/tic-tac-toe-grid.js";
import type { Rect } from "../view/layout.js";
import { bangers } from "./campaign-chrome.js";
import { textStyle } from "./theme.js";

export function drawTicTacToeGrid(
  scene: Phaser.Scene,
  grid: TicTacToeGrid,
  layout: GridLayout,
  picked: GridSpace | null,
): void {
  const g = scene.add.graphics();
  const icons = iconFontReady();
  grid.spaces.forEach((space, index) => {
    const rect = layout.spaces[index]!;
    const open = space.state === "open";
    g.fillStyle(resourceHue[space.type].hex, open ? 0.38 : 0.1).fillRect(rect.x, rect.y, rect.width, rect.height);
    const cx = rect.x + rect.width / 2;
    const cy = rect.y + rect.height / 2;
    const across = Math.min(rect.width, rect.height);
    if (space.state === "filled") return drawToken(scene, cx, cy, across * 0.3, 1);
    if (space === picked) return drawToken(scene, cx, cy, across * 0.3, 0.85);
    const spec = resourceGlyphSpec({ ...typeRole.barTitle, size: Math.round(across * 0.5) }, icons);
    scene.add
      .text(
        cx,
        cy,
        resourceGlyph(space.type, icons),
        textStyle(spec, surface.ink.hex, open ? ink.secondary : ink.illegal),
      )
      .setOrigin(0.5);
  });

  // The printed #: two bars each way, over the tints and under the pick's ring.
  const { x, y, width, height } = layout.grid;
  const bar = Math.max(5, Math.round(height * 0.025));
  const lines = scene.add.graphics().fillStyle(surface.inkMark.hex, 1);
  for (const third of [1, 2]) {
    lines.fillRoundedRect(x + (width * third) / 3 - bar / 2, y, bar, height, bar / 2);
    lines.fillRoundedRect(x, y + (height * third) / 3 - bar / 2, width, bar, bar / 2);
  }
  if (picked) ring(lines, layout.spaces[grid.spaces.indexOf(picked)]!, bar);
}

function ring(g: Phaser.GameObjects.Graphics, rect: Rect, bar: number): void {
  const inset = bar / 2 + 2;
  g.lineStyle(4, accent.heroRed.hex, 1);
  g.strokeRect(rect.x + inset, rect.y + inset, rect.width - inset * 2, rect.height - inset * 2);
}

/** One damage, as a token. */
function drawToken(scene: Phaser.Scene, x: number, y: number, radius: number, alpha: number): void {
  scene.add
    .graphics()
    .fillStyle(accent.redDeep.hex, alpha)
    .fillCircle(x, y, radius)
    .lineStyle(3, surface.inkOnHue.hex, alpha)
    .strokeCircle(x, y, radius);
  scene.add.text(x, y, "1", textStyle(bangers(Math.round(radius * 1.3)), surface.paperOnInk.hex, alpha)).setOrigin(0.5);
}
