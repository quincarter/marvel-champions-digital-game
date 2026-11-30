/**
 * A part of a picture as a tiny pixelated image a panel can show (`image-rendering: pixelated`), baked off the main thread
 * (`art/picture-bake-client.ts`, `workers/picture-bake.worker.ts`): the sealed issues of The Run, where the real page must not read through.
 * The answer is a data URL of a few dozen pixels; it is kept by what was asked, so a redraw asks again for nothing.
 */
import { decodedBakedPicture } from "../art/picture-bake-client.js";
import type { PixelateCrop } from "../art/pixelate.js";

const done = new Map<string, string | null>();
const waiting = new Map<string, Promise<string | null>>();

const keyOf = (url: string, pixelate: PixelateCrop): string =>
  `${url}|${pixelate.crop.x},${pixelate.crop.y},${pixelate.crop.w},${pixelate.crop.h}|${pixelate.cells}`;

/** The pixelated picture asked for if it is ready, else undefined (and `pixelatedCrop` has been asked to make it). */
export function pixelatedCropNow(url: string, pixelate: PixelateCrop): string | null | undefined {
  return done.get(keyOf(url, pixelate));
}

/** Bakes `pixelate` of the picture at `url` and resolves to a data URL, or null when it cannot be made. */
export function pixelatedCrop(url: string, pixelate: PixelateCrop): Promise<string | null> {
  const key = keyOf(url, pixelate);
  if (done.has(key)) return Promise.resolve(done.get(key) ?? null);
  let promise = waiting.get(key);
  if (!promise) {
    promise = decodedBakedPicture(url, { width: pixelate.cells, height: pixelate.cells }, false, pixelate)
      .then((canvas) => (canvas ? canvas.toDataURL("image/png") : null))
      .catch(() => null)
      .then((result) => {
        done.set(key, result);
        waiting.delete(key);
        return result;
      });
    waiting.set(key, promise);
  }
  return promise;
}
