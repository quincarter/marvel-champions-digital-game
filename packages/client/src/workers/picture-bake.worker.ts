/**
 * Bakes a picture off the main thread: fetches and decodes it, scales it to the slot it is drawn in (issue #722), mixes
 * its pixels to gray when asked (issue #716, `art/grayscale.ts`) and cuts a card scan's rounded corners when asked
 * (`art/card-corners.ts`) on an `OffscreenCanvas`, and hands the bitmap back.
 * The main thread only uploads it.
 */
import { inTurn } from "../art/big-pictures.js";
import { bakedSizeOf, grayscalePixels, type Size } from "../art/grayscale.js";
import type { BakeReply, BakeRequest } from "../art/picture-bake-client.js";
import { pixelatedSizeOf, type PixelateCrop } from "../art/pixelate.js";
import { roundCardCorners } from "../art/card-corners.js";

/** The client compiles with the DOM lib only, so this names the members of the worker global that are used. */
interface WorkerGlobal {
  postMessage(message: BakeReply, transfer?: Transferable[]): void;
  addEventListener(type: "message", listener: (event: MessageEvent<BakeRequest>) => void): void;
}
const worker = self as unknown as WorkerGlobal;

/** The picture's bytes, saying at each part that arrives that the worker is at work, however slow the line. */
async function downloaded(response: Response, id: number): Promise<Blob> {
  if (!response.body) return response.blob();
  const parts: Uint8Array<ArrayBuffer>[] = [];
  const reader = response.body.getReader();
  for (let part = await reader.read(); !part.done; part = await reader.read()) {
    parts.push(part.value);
    worker.postMessage({ id, bitmap: null, working: true });
  }
  return new Blob(parts, { type: response.headers.get("content-type") ?? "" });
}

async function bakedBitmapOf(
  id: number,
  url: string,
  slot: Size,
  gray: boolean,
  pixelate?: PixelateCrop,
  rounded = false,
): Promise<ImageBitmap | null> {
  const response = await fetch(url);
  if (!response.ok) return null;
  const file = await downloaded(response, id);
  return inTurn(
    slot,
    () => bakedFile(file, slot, gray, pixelate, rounded),
    () => worker.postMessage({ id, bitmap: null, working: true }),
  );
}

async function bakedFile(
  file: Blob,
  slot: Size,
  gray: boolean,
  pixelate: PixelateCrop | undefined,
  rounded: boolean,
): Promise<ImageBitmap | null> {
  const source = await createImageBitmap(file);
  if (pixelate) {
    // A part of the picture drawn as a handful of cells, so no panel line or figure survives (a sealed issue's page).
    const tiny = pixelatedSizeOf(pixelate);
    const small = new OffscreenCanvas(tiny.width, tiny.height);
    const draw = small.getContext("2d");
    if (!draw) {
      source.close();
      throw new Error("No 2D context on an OffscreenCanvas here");
    }
    const { x, y, w, h } = pixelate.crop;
    draw.drawImage(source, x, y, w, h, 0, 0, tiny.width, tiny.height);
    source.close();
    return small.transferToImageBitmap();
  }
  const size = bakedSizeOf(source, slot);
  const canvas = new OffscreenCanvas(size.width, size.height);
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) {
    source.close();
    throw new Error("No 2D context on an OffscreenCanvas here");
  }
  context.imageSmoothingQuality = "high";
  context.drawImage(source, 0, 0, size.width, size.height);
  source.close();
  if (rounded) roundCardCorners(context, canvas.width, canvas.height);
  if (gray) {
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
    grayscalePixels(pixels.data);
    context.putImageData(pixels, 0, 0);
  }
  return canvas.transferToImageBitmap();
}

worker.addEventListener("message", (event) => {
  const { id, url, slot, gray, pixelate, rounded } = event.data;
  bakedBitmapOf(id, url, slot, gray, pixelate, rounded === true).then(
    (bitmap) => worker.postMessage({ id, bitmap }, bitmap ? [bitmap] : []),
    () => worker.postMessage({ id, bitmap: null, failed: true }),
  );
});
