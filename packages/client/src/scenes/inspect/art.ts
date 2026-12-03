/**
 * Inspect's picture: the scan, on a parchment ground, drawn whole as an image in the page's picture box
 * (`mc-inspect-card` / `mc-inspect-sheet`). It used to be drawn in the canvas through a hole in the page, which showed
 * the page underneath over a routed page, whose canvas is hidden (#1148). The picture now owes the canvas nothing: the
 * image loads on its own, and its natural size (`ScanSizes`) decides the box's shape. A scan the table already holds as a
 * texture gives that size at once, as a hint; Inspect never asks for one.
 */
import type Phaser from "phaser";
import type { ArtSource } from "../../art/art-source.js";
import type { PictureSource } from "@mc/ui";
import type { PictureLeases } from "../../dom/picture-leases.js";
import type { ScanSize } from "../../view/inspect-mode.js";

/** The scan's size from a texture the table already loaded for it, without asking for one; null when there is none. */
export function textureSizeOf(scene: Phaser.Scene, art: ArtSource | null): ScanSize | null {
  if (!art || !scene.textures.exists(art.key)) return null;
  const image = scene.textures.get(art.key).getSourceImage();
  return image.width > 0 && image.height > 0 ? { width: image.width, height: image.height } : null;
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

/** Whether two sizes have visibly different shapes (height over width more than 1% apart). */
const differentShape = (a: ScanSize, b: ScanSize): boolean =>
  Math.abs(a.height / a.width - b.height / b.width) > 0.01 * (b.height / b.width);

/** Reads an image's natural size: `done` with it once loaded, with null if it fails. */
export type ImageProbe = (src: string, done: (size: ScanSize | null) => void) => void;

const probeImage: ImageProbe = (src, done) => {
  const image = new Image();
  image.decoding = "async";
  image.onload = () => done(image.naturalWidth > 0 ? { width: image.naturalWidth, height: image.naturalHeight } : null);
  image.onerror = () => done(null);
  image.src = src;
};

/**
 * The natural size of each scan the page shows, read from the image itself, so the picture box takes the scan's shape
 * (a landscape scheme, a portrait card) with no texture behind it. A size not yet known starts a read and is null
 * (the box keeps its card shape); `onSize` is called when one arrives, so the scene redraws.
 */
export class ScanSizes {
  readonly #sizes = new Map<string, ScanSize | "reading" | "failed">();
  readonly #onSize: () => void;
  readonly #probe: ImageProbe;
  #disposed = false;

  constructor(onSize: () => void, probe: ImageProbe = probeImage) {
    this.#onSize = onSize;
    this.#probe = probe;
  }

  /** The size to lay `src` out by: the image's own once read, else `hint` (a texture's), else null for now. */
  sizeOf(src: string | null, hint: ScanSize | null = null): ScanSize | null {
    if (src === null) return hint;
    const known = this.#sizes.get(src);
    if (known === undefined) {
      this.#sizes.set(src, "reading");
      this.#probe(src, (size) => {
        if (this.#disposed) return;
        this.#sizes.set(src, size ?? "failed");
        // A redraw only when the box would change: no hint was laid out by, or the image's shape is not the hint's (a
        // table copy is a scaled decode, so its proportions can be a little off).
        if (size && (!hint || differentShape(size, hint))) this.#onSize();
      });
    }
    return typeof known === "object" ? known : hint;
  }

  dispose(): void {
    this.#disposed = true;
    this.#sizes.clear();
  }
}
