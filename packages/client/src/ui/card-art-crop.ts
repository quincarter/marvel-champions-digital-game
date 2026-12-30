/**
 * A card's picture filling a small square beside words, cut as the log cuts it (`view/art-window.ts`): the art alone,
 * a card back whole across on its emblem. A pack's own card has no printed template to go by, so it covers the square.
 */
import type Phaser from "phaser";
import type { CardType } from "@mc/content";
import type { PictureFocus } from "@mc/ui";
import { CARD_BACKS, type ArtSource } from "../art/art-source.js";
import { artKeyFor, drawArt, type cardArt } from "../art/card-art.js";
import { isPackArtKey } from "../art/pack-art.js";
import { artCutOf, BACK_CUT } from "../view/art-window.js";
import { windowCrop, type ArtWindow } from "../view/loose-scheme-tiles.js";
import type { Rect } from "../view/layout.js";

const isCardBack = (source: ArtSource | null): boolean =>
  Object.values(CARD_BACKS).some((back) => back?.key === source?.key);

/** The square a focus takes of a scan, in the scan's own pixels. */
function squareOn(size: { readonly width: number; readonly height: number }, focus: PictureFocus) {
  const side = Math.min(size.width, size.height) / (focus.zoom ?? 1);
  return { x: (focus.x ?? 0.5) * (size.width - side), y: (focus.y ?? 0.5) * (size.height - side), side };
}

/** Draws `source`'s picture into the square `rect`; false while there is none to draw. */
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
  const focus = isCardBack(source) ? BACK_CUT : !isPackArtKey(given) && type ? artCutOf(type) : null;
  if (!focus) return drawArt(scene, given, rect, { fit: "cover" }) !== null;
  // The copy to draw is chosen by the size the whole card would be at this cut's scale.
  const scale = rect.width / squareOn(table, focus).side;
  const whole = { ...rect, width: table.width * scale, height: table.height * scale };
  const key = artKeyFor(scene, given, whole, { fit: "cover" }) ?? given;
  const cut = squareOn(scene.textures.get(key).getSourceImage(), focus);
  const zoom = rect.width / cut.side;
  scene.add
    .image(rect.x - cut.x * zoom, rect.y - cut.y * zoom, key)
    .setOrigin(0, 0)
    .setScale(zoom)
    .setCrop(cut.x, cut.y, cut.side, cut.side);
  return true;
}

/** Fills `rect` with the `window` of a scan whose texture is in, `focusY` of the way down what is left out. */
export function drawArtWindow(
  scene: Phaser.Scene,
  given: string,
  window: ArtWindow,
  rect: Rect,
  focusY?: number,
): Phaser.GameObjects.Image {
  const table = scene.textures.get(given).getSourceImage();
  // The copy to draw is chosen by the size the whole card would be at this cut's scale.
  const { scale } = windowCrop(table, window, rect, focusY);
  const whole = { ...rect, width: table.width * scale, height: table.height * scale };
  const key = artKeyFor(scene, given, whole, { fit: "cover" }) ?? given;
  const cut = windowCrop(scene.textures.get(key).getSourceImage(), window, rect, focusY);
  return scene.add
    .image(rect.x - cut.crop.x * cut.scale, rect.y - cut.crop.y * cut.scale, key)
    .setOrigin(0, 0)
    .setScale(cut.scale)
    .setCrop(cut.crop.x, cut.crop.y, cut.crop.width, cut.crop.height);
}
