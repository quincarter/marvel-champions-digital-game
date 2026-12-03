/**
 * Inspect's picture: the scan, on a parchment ground, drawn whole as an image in the page's picture box
 * (`mc-inspect-card` / `mc-inspect-sheet`). It used to be drawn in the canvas through a hole in the page, which showed
 * the page underneath over a routed page, whose canvas is hidden (#1148). The scene still loads the scan as a texture
 * first (`artStateOf`): its size decides the box's shape, and its arrival redraws the page.
 */
import type Phaser from "phaser";
import type { ArtSource } from "../../art/art-source.js";
import type { PictureSource } from "@mc/ui";
import { cardArt } from "../../art/card-art.js";
import type { PictureLeases } from "../../dom/picture-leases.js";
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

/**
 * The scan as the page draws it, an image in the picture box: its URL, held by `leases` while it is mounted (a custom
 * pack's `blob:` URL), and the key to read it again by if it fails to load; null when there is no scan.
 */
export function scanPictureOf(leases: PictureLeases, art: ArtSource | null, missing: string): PictureSource | null {
  const held = leases.image(art);
  if (held.src === null) return null;
  return { src: held.src, missing, ...(held.retry !== undefined ? { retry: held.retry } : {}) };
}
