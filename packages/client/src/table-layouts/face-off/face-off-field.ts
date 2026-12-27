/**
 * The field between the two sides: the villain's red and your blue meeting under a dot screen, with a slanted band for
 * each one's cards.
 */
import type Phaser from "phaser";
import { accent, signal, surface } from "../../tokens.js";
import type { BoardLayout, Rect } from "../../view/layout.js";

const DOT_STEP = 10;
const DOTS = "face-off-dots";

export function drawFaceOffField(scene: Phaser.Scene, layout: BoardLayout, area: Rect): void {
  const { sides, zones, viewport } = layout;
  if (!sides) return;
  const red = accent.redDeep.hex;
  const blue = signal.cost.hex;
  const g = scene.add.graphics();
  // The same picture whichever part of the screen is asked for: a scrolling table asks for its bands again.
  const across = (from: number, to: number, y: number, height: number, left: number, right: number, alpha: number) => {
    const top = Math.max(y, area.y);
    const bottom = Math.min(y + height, area.y + area.height);
    if (bottom > top) g.fillGradientStyle(left, right, left, right, alpha).fillRect(from, top, to - from, bottom - top);
  };
  g.fillStyle(surface.ink.hex, 1).fillRect(area.x, area.y, area.width, area.height);
  const facing = sides.hero.rect.height > viewport.height / 2 || sides.villain.rect.height > viewport.height / 2;
  // Side by side each half is its owner's color; facing across the field the villain's cards are the upper band.
  if (facing) across(viewport.x, viewport.x + viewport.width, viewport.y, viewport.height, red, blue, 0.4);
  else {
    const middle = viewport.x + viewport.width / 2;
    across(viewport.x, middle, viewport.y, viewport.height, blue, blue, 0.3);
    across(middle, viewport.x + viewport.width, viewport.y, viewport.height, red, red, 0.4);
  }
  dots(scene, area);
  // On a table that scrolls the bands move with their cards, and what is asked for is only the pinned strips over them.
  if (!facing || layout.scrollY > 0) return;
  const band = (rect: Rect | null, color: number, leansIn: "top" | "foot"): void => {
    if (!rect) return;
    const left = sides.hero.rect.x + sides.hero.rect.width - sides.hero.lean.by * 0.7;
    const right = sides.villain.rect.x + sides.villain.lean.by * 0.7;
    const cut = (right - left) * 0.03;
    const [y, foot] = [rect.y - 5, rect.y + rect.height + 5];
    const [top, low] = leansIn === "top" ? [cut, 0] : [0, cut];
    g.fillStyle(color, 0.34)
      .beginPath()
      .moveTo(left + top, y);
    g.lineTo(right - top, y)
      .lineTo(right - low, foot)
      .lineTo(left + low, foot)
      .closePath()
      .fillPath();
  };
  band(zones.enemies, accent.heroRed.hex, "foot");
  band(zones.playArea, blue, "top");
}

/** The print's dot screen, as one small repeated picture. */
function dots(scene: Phaser.Scene, area: Rect): void {
  if (!scene.textures.exists(DOTS)) {
    const pen = scene.make.graphics({}, false);
    pen.fillStyle(surface.paper.hex, 1).fillCircle(DOT_STEP / 2, DOT_STEP / 2, 1.2);
    pen.generateTexture(DOTS, DOT_STEP, DOT_STEP);
    pen.destroy();
  }
  scene.add
    .tileSprite(area.x, area.y, area.width, area.height, DOTS)
    .setOrigin(0, 0)
    .setTilePosition(area.x % DOT_STEP, area.y % DOT_STEP)
    .setAlpha(0.09);
}
