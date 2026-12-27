/** What every picture tile is made of: its frame and picture, plates of words, counts, and its name. */

import type Phaser from "phaser";
import type { InstanceId } from "@mc/engine";
import { CARD_BACKS, type ArtSource } from "../../../../art/art-source.js";
import { artKeyFor, drawArt } from "../../../../art/card-art.js";
import { isPackArtKey } from "../../../../art/pack-art.js";
import { accent, font, signal, status as statusHue, statusInk, surface, typeRole } from "../../../../tokens.js";
import { paintCardPanel, strokeCardShape } from "../../../../ui/card-frame.js";
import { textStyle } from "../../../../ui/theme.js";
import { fitText, fitTight, fitWrapped } from "../../../../ui/widgets.js";
import type { Rect } from "../../../../view/layout.js";
import { TILE_INSET } from "../../../../view/picture-tile.js";
import { scanCrop } from "../../../../view/side-panel-layout.js";
import type { PlateTone } from "../../../../view/tile-plates.js";
import type { BoardDrawContext } from "../../context.js";
import { targetState } from "../../selection.js";
import { skewPath } from "../schemes.js";

const isCardBack = (art: ArtSource | null): boolean => Object.values(CARD_BACKS).some((back) => back?.key === art?.key);

/** How far down a tile its card's face sits. */
const FACE_AT = 0.4;

/** The card's picture filling `rect`: the art alone, never the text box. */
export function drawTileArt(ctx: BoardDrawContext, rect: Rect, art: ArtSource | null, alpha: number): boolean {
  const { scene } = ctx;
  const given = ctx.art.request(scene, art);
  if (!given || !scene.textures.exists(given)) return false;
  const table = scene.textures.get(given).getSourceImage();
  if (!table.width || !table.height) return false;
  // A card printed sideways, a card back or a pack's own card has its picture somewhere else.
  if (isPackArtKey(given) || table.width > table.height || isCardBack(art))
    return drawArt(scene, given, rect, { fit: "cover", alpha }) !== null;
  // The copy to draw is chosen by the size the whole card would be at this cut's scale.
  const { scale } = scanCrop(table, rect, rect.height * FACE_AT);
  const whole = { ...rect, width: table.width * scale, height: table.height * scale };
  const key = artKeyFor(scene, given, whole, { fit: "cover" }) ?? given;
  const cut = scanCrop(scene.textures.get(key).getSourceImage(), rect, rect.height * FACE_AT);
  scene.add
    .image(rect.x - cut.cropX * cut.scale, rect.y - cut.cropY * cut.scale, key)
    .setOrigin(0, 0)
    .setScale(cut.scale)
    .setAlpha(alpha)
    .setCrop(cut.cropX, cut.cropY, rect.width / cut.scale, rect.height / cut.scale);
  return true;
}

export interface TileLook {
  /** The player's own identity: a cream frame. */
  readonly hero?: boolean;
  /** Something on it can be used now: a gold edge. */
  readonly usable?: boolean;
  /** Where the words along the foot start, which stand on shade. */
  readonly shadeFrom: number;
}

/** The frame a tile's picture lies in, the picture, and the shade its name stands on. */
export function drawTileGround(
  ctx: BoardDrawContext,
  rect: Rect,
  id: InstanceId,
  art: ArtSource | null,
  dim: number,
  look: TileLook,
): void {
  const { scene } = ctx;
  const state = targetState(ctx.controller.selection, id);
  const inner: Rect = {
    x: rect.x + TILE_INSET,
    y: rect.y + TILE_INSET,
    width: rect.width - TILE_INSET * 2,
    height: rect.height - TILE_INSET * 2,
  };
  const g = scene.add.graphics();
  paintCardPanel(g, rect, state);
  g.fillStyle(surface.ink.hex, 1).fillRect(inner.x, inner.y, inner.width, inner.height);
  drawTileArt(ctx, inner, art, dim);
  const over = scene.add.graphics();
  const foot = inner.y + inner.height;
  // Two steps of shade, so the name reads over any picture.
  const soft = Math.max(inner.y, look.shadeFrom - 8);
  over.fillStyle(surface.ink.hex, 0.3).fillRect(inner.x, soft, inner.width, foot - soft);
  over.fillStyle(surface.ink.hex, 0.5).fillRect(inner.x, look.shadeFrom, inner.width, foot - look.shadeFrom);
  if (state !== "rest") return;
  if (look.usable) strokeCardShape(over.lineStyle(2.5, signal.caution.hex, 1), rect, -1);
  else if (look.hero) strokeCardShape(over.lineStyle(3, surface.paper.hex, 1), rect, -1);
}

/** Bold words centred in `at`, never under the caption size. */
export function drawTileWords(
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

const plateColors = (tone: PlateTone): { readonly fill: number; readonly ink: number } => {
  if (tone === "ability") return { fill: signal.caution.hex, ink: surface.inkOnHue.hex };
  if (tone === "danger") return { fill: accent.heroRed.hex, ink: surface.paper.hex };
  if (tone === "good") return { fill: signal.heal.hex, ink: surface.paper.hex };
  if (tone === "keyword") return { fill: surface.paper.hex, ink: surface.ink.hex };
  if (tone === "note" || tone === "icons") return { fill: surface.ink.hex, ink: surface.paper.hex };
  return { fill: statusHue[tone].hex, ink: statusInk[tone] };
};

/** A plate of words on a tile. */
export function drawTilePlate(scene: Phaser.Scene, at: Rect, words: string, tone: PlateTone, alpha = 1): void {
  const { fill, ink } = plateColors(tone);
  const g = scene.add.graphics();
  g.fillStyle(fill, 0.94 * alpha).fillRect(at.x, at.y, at.width, at.height);
  g.lineStyle(1, tone === "note" ? surface.paper.hex : surface.ink.hex, 0.8 * alpha);
  g.strokeRect(at.x, at.y, at.width, at.height);
  drawTileWords(scene, at, words, ink, tone === "icons" ? 11 : 10, alpha, tone === "icons");
}

/** A stat on its own colour, the number after its label. */
export function drawTileStat(scene: Phaser.Scene, at: Rect, words: string, hue: number, alpha = 1): void {
  const g = scene.add.graphics();
  g.fillStyle(hue, alpha).fillRect(at.x, at.y, at.width, at.height);
  g.lineStyle(1, surface.paper.hex, 0.9 * alpha).strokeRect(at.x, at.y, at.width, at.height);
  drawTileWords(scene, at, words, surface.paper.hex, 11, alpha);
}

/** A count in a gold disc: the counters on a card. */
export function drawTileCounter(scene: Phaser.Scene, at: Rect, count: number, alpha = 1): void {
  const g = scene.add.graphics();
  const cx = at.x + at.width / 2;
  const cy = at.y + at.height / 2;
  g.fillStyle(signal.caution.hex, alpha).fillCircle(cx, cy, at.width / 2);
  g.lineStyle(1.5, surface.ink.hex, alpha).strokeCircle(cx, cy, at.width / 2);
  drawTileWords(scene, at, String(count), surface.inkOnHue.hex, 12, alpha);
}

/** A tile's name along the foot of its picture; a hero's stands on a leaning plate, as the names on big pictures do. */
export function drawTileName(
  scene: Phaser.Scene,
  { rect, lines }: { readonly rect: Rect; readonly lines: 1 | 2 },
  words: string,
  hero: boolean,
  dim: number,
): void {
  if (!hero) {
    const style = textStyle({ ...typeRole.rowTitle, lineHeight: 1 }, surface.paper.hex, dim);
    const text = scene.add.text(0, 0, words, { ...style, align: "center" });
    if (lines === 1) fitTight(text, rect.width, typeRole.rowTitle.size);
    else fitWrapped(text, rect.width, 2, typeRole.rowTitle.size);
    text.setPosition(rect.x + (rect.width - text.width) / 2, rect.y + rect.height - text.height + 1);
    return;
  }
  const plate = scene.add.graphics();
  const text = scene.add.text(0, 0, words.toUpperCase(), {
    ...textStyle({ ...typeRole.rowTitle, size: 14 }, surface.ink.hex, dim),
    fontStyle: "bold italic",
  });
  fitTight(text, rect.width - 14, 14);
  const at: Rect = { x: rect.x, y: rect.y, width: text.width + 14, height: rect.height - 2 };
  skewPath(plate.fillStyle(surface.paper.hex, dim), at, at.y + at.height / 2).fillPath();
  text.setPosition(at.x + 7, at.y + (at.height - text.height) / 2);
}
