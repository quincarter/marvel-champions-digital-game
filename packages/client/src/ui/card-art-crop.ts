/**
 * A card's picture filling a small box beside words: the art alone, never the text box. A scheme is printed sideways
 * with its picture to one side; an upright card is cut round its picture; a card back and a pack's own card have no
 * printed template to go by, so they are shown whole across.
 */
import type Phaser from "phaser";
import type { CardType } from "@mc/content";
import { CARD_BACKS, type ArtSource } from "../art/art-source.js";
import { artKeyFor, drawArt, type cardArt } from "../art/card-art.js";
import { isPackArtKey } from "../art/pack-art.js";
import type { Rect } from "../view/layout.js";
import { MAIN_SCHEME_ART, SIDE_SCHEME_ART, isSidewaysScan, windowCrop } from "../view/loose-scheme-tiles.js";
import { scanCrop } from "../view/side-panel-layout.js";

/** How far down the box an upright card's face sits. */
const FACE_AT = 0.4;

const isCardBack = (source: ArtSource | null): boolean =>
  Object.values(CARD_BACKS).some((back) => back?.key === source?.key);

/** Draws `source`'s picture into `rect`; false while there is none to draw. */
export function drawCardArtCrop(
  scene: Phaser.Scene,
  art: ReturnType<typeof cardArt>,
  rect: Rect,
  source: ArtSource | null,
  type: CardType | undefined,
): boolean {
  const given = art.request(scene, source);
  if (!given || !scene.textures.exists(given)) return false;
  const table = scene.textures.get(given).getSourceImage();
  if (!table.width || !table.height) return false;
  const sideways = isSidewaysScan(table.width, table.height);
  const scheme =
    type === "main_scheme"
      ? MAIN_SCHEME_ART
      : type === "side_scheme" || type === "player_side_scheme"
        ? SIDE_SCHEME_ART
        : null;
  if (isPackArtKey(given) || isCardBack(source) || (sideways && !scheme)) {
    return drawArt(scene, given, rect, { fit: "cover" }) !== null;
  }
  const window = sideways ? scheme : null;
  const cutOf = (size: { readonly width: number; readonly height: number }) => {
    if (window) {
      const { crop, scale } = windowCrop(size, window, rect);
      return { ...crop, scale };
    }
    const cut = scanCrop(size, rect, rect.height * FACE_AT);
    return {
      x: cut.cropX,
      y: cut.cropY,
      width: rect.width / cut.scale,
      height: rect.height / cut.scale,
      scale: cut.scale,
    };
  };
  // The copy to draw is chosen by the size the whole card would be at this cut's scale.
  const { scale } = cutOf(table);
  const whole = { ...rect, width: table.width * scale, height: table.height * scale };
  const key = artKeyFor(scene, given, whole, { fit: "cover" }) ?? given;
  const cut = cutOf(scene.textures.get(key).getSourceImage());
  scene.add
    .image(rect.x - cut.x * cut.scale, rect.y - cut.y * cut.scale, key)
    .setOrigin(0, 0)
    .setScale(cut.scale)
    .setCrop(cut.x, cut.y, cut.width, cut.height);
  return true;
}
