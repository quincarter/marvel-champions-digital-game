/**
 * Inspect's picture, the one part that stays in the canvas: the scan (full size once it arrives) on a parchment ground,
 * drawn at the box the page leaves empty (`mc-inspect-card` / `mc-inspect-sheet`'s `artArea`) and shown through the
 * region's hole. The page asks `artStateOf` first (is there a scan, how tall is its box), the scene draws the picture
 * after the page has laid out.
 */
import type Phaser from "phaser";
import type { ArtSource } from "../../art/art-source.js";
import { cardArt, drawArt } from "../../art/card-art.js";
import { surface } from "../../tokens.js";
import type { Rect } from "../../view/layout.js";
import type { ScanSize } from "../../view/inspect-mode.js";

export interface ArtState {
  /** The texture key the scan is held under, or null when there is none to draw. */
  readonly key: string | null;
  readonly scan: ScanSize | null;
}

/** Requests the scan (a redraw asks again every time) and says whether it is loaded and how big it is. */
export function artStateOf(scene: Phaser.Scene, art: ArtSource | null): ArtState {
  const key = cardArt(scene).request(scene, art);
  if (!key || !scene.textures.exists(key)) return { key: null, scan: null };
  const image = scene.textures.get(key).getSourceImage();
  return { key, scan: { width: image.width, height: image.height } };
}

export class ArtLayer {
  #objects: Phaser.GameObjects.GameObject[] = [];
  readonly #scene: Phaser.Scene;

  constructor(scene: Phaser.Scene) {
    this.#scene = scene;
  }

  /** Draws the scan, `contain`ed in `rect`, over parchment; `alpha` follows the page's fade, `dy` its slide. */
  draw(key: string | null, rect: Rect | null, alpha: number, dy: number): void {
    this.clear();
    if (!key || !rect || rect.width <= 0 || rect.height <= 0) return;
    const at: Rect = { ...rect, y: rect.y + dy };
    const ground = this.#scene.add.graphics();
    ground.fillStyle(surface.parchment.hex, 1).fillRect(at.x, at.y, at.width, at.height).setAlpha(alpha);
    const image = drawArt(this.#scene, key, at);
    image?.setAlpha(alpha);
    this.#objects = image ? [ground, image] : [ground];
  }

  clear(): void {
    for (const object of this.#objects) object.destroy();
    this.#objects = [];
  }
}
