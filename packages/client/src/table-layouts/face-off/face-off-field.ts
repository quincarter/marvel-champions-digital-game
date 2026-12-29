/**
 * The field between the two sides: the villain's red and your blue meeting under a dot screen, with a slanted band for
 * each one's cards.
 */
import type Phaser from "phaser";
import { accent, signal, surface } from "../../tokens.js";
import type { BoardLayout, Rect } from "../../view/layout.js";

const DOT_STEP = 10;
const DOTS = "face-off-dots";

/** The color halfway between two. */
const between = (a: number, b: number): number =>
  [16, 8, 0].reduce((sum, bits) => sum + ((((a >> bits) & 255) + ((b >> bits) & 255)) >> 1) * 2 ** bits, 0);

export function drawFaceOffField(scene: Phaser.Scene, layout: BoardLayout, area: Rect): void {
  const { sides, zones, viewport, tableWindow } = layout;
  if (!layout.looseCards) return;
  const red = accent.redDeep.hex;
  const blue = signal.cost.hex;
  // The table's own width: what is docked beside it takes the rest of the screen.
  const start = tableWindow.x;
  const end = start + tableWindow.width;
  const middle = start + tableWindow.width / 2;
  const g = scene.add.graphics();
  // The same picture whichever part of the screen is asked for: a scrolling table asks for its bands again.
  const across = (from: number, to: number, y: number, height: number, left: number, right: number, alpha: number) => {
    const top = Math.max(y, area.y);
    const bottom = Math.min(y + height, area.y + area.height);
    if (bottom <= top) return;
    // The plain color first: Canvas has no gradients and fills with that.
    g.fillStyle(from < middle ? left : right, alpha);
    g.fillGradientStyle(left, right, left, right, alpha).fillRect(from, top, to - from, bottom - top);
  };
  g.fillStyle(surface.ink.hex, 1).fillRect(area.x, area.y, area.width, area.height);
  // An open log on a small screen takes the sides away; the field stays under the hand. Sides that share the top of an
  // upright table end over its cards.
  const foot = sides ? sides.villain.rect.y + sides.villain.rect.height : 0;
  const facing = !!zones.enemies && foot > zones.enemies.y;
  // Side by side each half is its owner's color; facing across the field the villain's cards are the upper band.
  const edge = facing ? between(blue, red) : null;
  across(start, middle, viewport.y, viewport.height, blue, edge ?? blue, facing ? 0.4 : 0.3);
  across(middle, end, viewport.y, viewport.height, edge ?? red, red, 0.4);
  dots(scene, area);
  // On a table that scrolls the bands move with their cards, and what is asked for is only the pinned strips over them.
  if (!facing || layout.scrollY > 0) return;
  // A low phone has your cards and the villain's side by side in one row: each band ends where the other's begins.
  const beside = zones.playArea?.y === zones.enemies?.y ? zones.playArea : null;
  const meet = beside ? beside.x + beside.width + 3 : null;
  const band = (rect: Rect | null, color: number, leansIn: "top" | "foot"): void => {
    if (!rect || !sides) return;
    const mine = rect === zones.playArea;
    const left = (!mine && meet) || sides.hero.rect.x + sides.hero.rect.width - sides.hero.lean.by * 0.7;
    const right = (mine && meet) || sides.villain.rect.x + sides.villain.lean.by * 0.7;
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
    // A ring as thick as the dot is wide: a paper line is the same in both color schemes, where a paper fill would keep
    // dark mode's charcoal in the picture (`paintDotGrid`, which a layout cannot load outside a browser).
    pen.lineStyle(1.2, surface.paper.hex, 1).strokeCircle(DOT_STEP / 2, DOT_STEP / 2, 0.6);
    pen.generateTexture(DOTS, DOT_STEP, DOT_STEP);
    pen.destroy();
  }
  scene.add
    .tileSprite(area.x, area.y, area.width, area.height, DOTS)
    .setOrigin(0, 0)
    .setTilePosition(area.x % DOT_STEP, area.y % DOT_STEP)
    .setAlpha(0.09);
}
