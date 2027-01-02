/** What every picture tile is made of: its frame and picture, plates of words, counts, and its name. */

import type Phaser from "phaser";
import type { InstanceId } from "@mc/engine";
import { CARD_BACKS, type ArtSource } from "../../../../art/art-source.js";
import { artKeyFor, drawArt } from "../../../../art/card-art.js";
import { isPackArtKey } from "../../../../art/pack-art.js";
import {
  accent,
  signal,
  statHue,
  status as statusHue,
  statusInk,
  statusTrim,
  surface,
  typeRole,
} from "../../../../tokens.js";
import { statusTrimOf } from "../../../../ui/status-paint.js";
import type { PipStatus } from "../../../../view/board-model.js";
import { paintLooseCard, strokeCardShape } from "../../../../ui/card-frame.js";
import { textStyle } from "../../../../ui/theme.js";
import { fitTight, fitWrapped } from "../../../../ui/widgets.js";
import type { Rect } from "../../../../view/layout.js";
import { slotRects, TILE_INSET, type PlateSlots } from "../../../../view/picture-tile.js";
import { scanCrop } from "../../../../view/side-panel-layout.js";
import type { PlateTone } from "../../../../view/tile-plates.js";
import type { BoardDrawContext } from "../../context.js";
import { edgeState } from "../../selection.js";
import { drawSmallWords } from "../../stat-chip.js";
import { counterKey, drawnSoFar, plateSince, tagCard, tagPictureOver, tagPlate } from "../card-parts.js";
import { skewPath } from "../comic-bar.js";

export const isCardBack = (art: ArtSource | null): boolean =>
  Object.values(CARD_BACKS).some((back) => back?.key === art?.key);

/** How far down a tile its card's face sits. */
const FACE_AT = 0.4;

/** The card's picture filling `rect`, its face `faceY` down it: the art alone, never the text box. */
export function drawTileArt(
  ctx: BoardDrawContext,
  rect: Rect,
  art: ArtSource | null,
  alpha = 1,
  faceY = rect.height * FACE_AT,
): Phaser.GameObjects.Image | null {
  const { scene } = ctx;
  const given = ctx.art.request(scene, art);
  if (!given || !scene.textures.exists(given)) return null;
  const table = scene.textures.get(given).getSourceImage();
  if (!table.width || !table.height) return null;
  // A card printed sideways, a card back or a pack's own card has its picture somewhere else.
  if (isPackArtKey(given) || table.width > table.height || isCardBack(art))
    return drawArt(scene, given, rect, { fit: "cover", alpha });
  // The copy to draw is chosen by the size the whole card would be at this cut's scale.
  const { scale } = scanCrop(table, rect, faceY);
  const whole = { ...rect, width: table.width * scale, height: table.height * scale };
  const key = artKeyFor(scene, given, whole, { fit: "cover" }) ?? given;
  const cut = scanCrop(scene.textures.get(key).getSourceImage(), rect, faceY);
  return scene.add
    .image(rect.x - cut.cropX * cut.scale, rect.y - cut.cropY * cut.scale, key)
    .setOrigin(0, 0)
    .setScale(cut.scale)
    .setAlpha(alpha)
    .setCrop(cut.cropX, cut.cropY, rect.width / cut.scale, rect.height / cut.scale);
}

export interface TileLook {
  /** The player's own identity: a cream frame. */
  readonly hero?: boolean;
  /** Too small for words (`isMiniCard`): a card's pale edge. */
  readonly mini?: boolean;
  /** Something on it can be used now: a gold edge. */
  readonly usable?: boolean;
  /** Where the words along the foot start, which stand on shade. */
  readonly shadeFrom: number;
  /** Where the words over the name start, on a tile with some: its face lies in the middle of what is above them. */
  readonly pictureFoot?: number;
}

/** Dark by the time the name starts, from nothing a little above it: thin bars, as a gradient fill blanks some GPUs. */
export function shadeUnderName(g: Phaser.GameObjects.Graphics, inner: Rect, nameTop: number, foot: number): void {
  const from = Math.max(inner.y, nameTop - 18);
  const steps = Math.max(1, Math.ceil((nameTop - from) / 2));
  for (let step = 0; step < steps; step += 1) {
    const y = from + ((nameTop - from) * step) / steps;
    g.fillStyle(surface.inkOnHue.hex, (NAME_SHADE * (step + 1)) / (steps + 1));
    g.fillRect(inner.x, y, inner.width, (nameTop - from) / steps);
  }
  g.fillStyle(surface.inkOnHue.hex, NAME_SHADE).fillRect(inner.x, nameTop, inner.width, Math.max(0, foot - nameTop));
}

const NAME_SHADE = 0.62;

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
  const state = edgeState(ctx.controller.selection, id);
  const inner: Rect = {
    x: rect.x + TILE_INSET,
    y: rect.y + TILE_INSET,
    width: rect.width - TILE_INSET * 2,
    height: rect.height - TILE_INSET * 2,
  };
  const ground = (g: Phaser.GameObjects.Graphics, at: Rect): void => {
    const edge = { x: at.x - TILE_INSET, y: at.y - TILE_INSET };
    paintLooseCard(g, { ...edge, width: at.width + TILE_INSET * 2, height: at.height + TILE_INSET * 2 }, state);
    g.fillStyle(surface.ink.hex, 1).fillRect(at.x, at.y, at.width, at.height);
  };
  const from = drawnSoFar(scene);
  const g = scene.add.graphics();
  ground(g, inner);
  const faceY = look.pictureFoot === undefined ? undefined : (look.pictureFoot - inner.y) / 2;
  const picture = drawTileArt(ctx, inner, art, dim, faceY);
  tagCard(picture, inner, ground, g);
  const shade = scene.add.graphics();
  const foot = inner.y + inner.height;
  shadeUnderName(shade, inner, look.shadeFrom, foot);
  const shaded = Math.min(inner.y + inner.height, Math.max(inner.y, look.shadeFrom - 18));
  tagPlate([shade], "shade", { ...inner, y: shaded, height: Math.max(1, foot - shaded) });
  if (state !== "rest") return;
  const line = look.usable
    ? { width: 2.5, color: signal.caution.hex, alpha: 1 }
    : look.mini
      ? { width: 2, color: surface.paper.hex, alpha: dim }
      : look.hero
        ? { width: 3, color: surface.paper.hex, alpha: 1 }
        : null;
  if (!line) return;
  const edge = (g: Phaser.GameObjects.Graphics, at: Rect): void => {
    strokeCardShape(g.lineStyle(line.width, line.color, line.alpha), at, TILE_INSET - 1);
  };
  const over = scene.add.graphics();
  edge(over, inner);
  tagPictureOver(scene, from, edge, over);
}

const plateColors = (tone: PlateTone): { readonly fill: number; readonly ink: number } => {
  if (tone === "ability") return { fill: signal.caution.hex, ink: surface.inkOnHue.hex };
  if (tone === "danger") return { fill: accent.heroRed.hex, ink: surface.paper.hex };
  if (tone === "good") return { fill: signal.heal.hex, ink: surface.paper.hex };
  if (tone === "keyword") return { fill: surface.paper.hex, ink: surface.ink.hex };
  if (tone === "note" || tone === "icons") return { fill: surface.ink.hex, ink: surface.paper.hex };
  return { fill: statusHue[tone].hex, ink: statusInk[tone] };
};

/**
 * A plate of words on a tile, leaning as the bars do; a row of icons stands straight. `about` is what it says something
 * of, where a strip says that in fewer words: one plate, which slides from there.
 */
export function drawTilePlate(
  scene: Phaser.Scene,
  at: Rect,
  words: string,
  tone: PlateTone,
  alpha = 1,
  size = 10,
  about = tone in statusInk ? tone : `${tone}:${words}`,
): void {
  const { fill, ink } = plateColors(tone);
  const from = drawnSoFar(scene);
  const g = scene.add.graphics();
  const middle = at.y + at.height / 2;
  g.fillStyle(fill, 0.96 * alpha);
  g.lineStyle(1.5, tone === "note" ? surface.paper.hex : surface.inkOnHue.hex, 0.9 * alpha);
  if (tone === "icons") {
    g.fillRoundedRect(at.x, at.y, at.width, at.height, 4).strokeRoundedRect(at.x, at.y, at.width, at.height, 4);
  } else skewPath(g, at, middle).fillPath().strokePath();
  // A two-color status card (Weakened, Empowered) draws its own line inside the plate's edge.
  const trim = tone !== "icons" && tone in statusTrim ? statusTrimOf(tone as PipStatus, at, 1.5) : null;
  if (trim) skewPath(g.lineStyle(1.5, trim.color, alpha), trim.rect, middle).strokePath();
  drawSmallWords(scene, at, words, ink, tone === "icons" ? 11 : size, alpha, tone === "icons");
  plateSince(scene, from, about, at);
}

/** Places for cards on a plate, a card back's blue in each one taken. */
export function drawPlateSlots(scene: Phaser.Scene, at: Rect, slots: PlateSlots, alpha = 1): void {
  const from = drawnSoFar(scene);
  drawTilePlate(scene, at, "", "note", alpha);
  const g = scene.add.graphics();
  slotRects(at, slots).forEach(({ x, y, width, height }, index) => {
    if (index < slots.filled) g.fillStyle(statHue.thw.hex, alpha).fillRect(x, y, width, height);
    g.lineStyle(1, surface.paper.hex, (index < slots.filled ? 1 : 0.6) * alpha).strokeRect(x, y, width, height);
  });
  plateSince(scene, from, "slots", at);
}

/** A count in a gold disc: the counters on a card. */
export function drawTileCounter(scene: Phaser.Scene, at: Rect, count: number, name: string, alpha = 1): void {
  const from = drawnSoFar(scene);
  const g = scene.add.graphics();
  const cx = at.x + at.width / 2;
  const cy = at.y + at.height / 2;
  g.fillStyle(signal.caution.hex, alpha).fillCircle(cx, cy, at.width / 2);
  g.lineStyle(1.5, surface.ink.hex, alpha).strokeCircle(cx, cy, at.width / 2);
  drawSmallWords(scene, at, String(count), surface.inkOnHue.hex, 12, alpha);
  plateSince(scene, from, counterKey(name), at);
}

/** A tile's name along the foot of its picture; a hero's stands on a leaning plate, as the names on big pictures do. */
export function drawTileName(
  scene: Phaser.Scene,
  { rect, lines }: { readonly rect: Rect; readonly lines: 1 | 2 },
  words: string,
  hero: boolean,
  dim = 1,
): Rect | null {
  if (!hero) {
    // The plan leaves a sliver of a tile no line for a name.
    if (rect.width <= 0) return null;
    const style = textStyle({ ...typeRole.rowTitle, lineHeight: 1 }, surface.paper.hex, dim);
    const text = scene.add.text(0, 0, words, { ...style, align: "center" });
    if (lines === 1) fitTight(text, rect.width, typeRole.rowTitle.size);
    else fitWrapped(text, rect.width, 2, typeRole.rowTitle.size);
    text.setPosition(rect.x + (rect.width - text.width) / 2, rect.y + rect.height - text.height + 1);
    return null;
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
  return at;
}
