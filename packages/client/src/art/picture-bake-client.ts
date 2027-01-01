/**
 * A picture baked for the slot it is drawn in, as a canvas Phaser can upload: scaled to that size (issue #722), and
 * gray when asked (issue #716). Baked in `workers/picture-bake.worker.ts` where the browser has workers and
 * `OffscreenCanvas`; elsewhere on the main thread, the same way (`art/grayscale.ts`).
 */
import { inTurn } from "./big-pictures.js";
import { canvasOf } from "./bitmap-canvas.js";
import { fromSiteRoot } from "../view/site-root.js";
import { bakedSizeOf, grayscalePixels, type Size } from "./grayscale.js";
import { pixelatedSizeOf, type PixelateCrop } from "./pixelate.js";
import { roundCardCorners } from "./card-corners.js";

export interface BakeRequest {
  readonly id: number;
  readonly url: string;
  /** The slot it is drawn in, in device pixels: it is baked no larger than that needs. */
  readonly slot: Size;
  /** Mixed to gray (a locked tile's ghost). */
  readonly gray: boolean;
  /** Baked as a few big cells of one part of the picture (a sealed issue's comic page): see `PixelateCrop`. */
  readonly pixelate?: PixelateCrop;
  /** A card scan cut with a printed card's rounded corners (`Settings.cardCorners`, `art/card-corners.ts`). */
  readonly rounded?: boolean;
}

export interface BakeReply {
  readonly id: number;
  readonly bitmap: ImageBitmap | null;
  /** The bake failed in the worker (a fetch it couldn't make, a decode error), not a missing picture: bake it here. */
  readonly failed?: boolean;
  /** Not the answer yet: more of the picture has arrived, or a big one is being decoded. */
  readonly working?: true;
}

/** How long a bake may take in the worker before it is done on the main thread instead. */
export const BAKE_WORKER_TIMEOUT_MS = 4000;

/** No answer from the worker (it failed to start, or was stopped): the picture is baked on the main thread. */
const UNAVAILABLE = "unavailable" as const;
type WorkerAnswer = ImageBitmap | null | typeof UNAVAILABLE;

let worker: Worker | null | undefined;
/** How often the worker has been heard: one still at work is slow (a big picture, a slow line), not stuck. */
let answers = 0;
let nextId = 1;
const pending = new Map<number, (answer: WorkerAnswer) => void>();

function bakeWorker(): Worker | null {
  if (worker !== undefined) return worker;
  worker = null;
  if (typeof Worker === "undefined" || typeof OffscreenCanvas === "undefined") return null;
  try {
    const made = new Worker(new URL("../workers/picture-bake.worker.ts", import.meta.url), {
      type: "module",
      name: "mc-picture-bake",
    });
    made.onmessage = (event: MessageEvent<BakeReply>) => {
      answers++;
      const { id, bitmap, failed, working } = event.data;
      if (working) return;
      const settle = pending.get(id);
      pending.delete(id);
      if (settle) settle(failed ? UNAVAILABLE : bitmap);
      else bitmap?.close(); // Answered after its request timed out: nobody is waiting for it.
    };
    made.onerror = () => retireWorker();
    worker = made;
  } catch {
    worker = null;
  }
  return worker;
}

/**
 * Stops using the worker (it failed to start, or stopped answering): everything waiting on it goes to the main thread,
 * and so does every later bake, rather than each one waiting out the timeout.
 */
function retireWorker(): void {
  const retired = worker;
  worker = null;
  retired?.terminate();
  for (const settle of pending.values()) settle(UNAVAILABLE);
  pending.clear();
}

/** The file at `url`, or null where only an `<img>` may have it. */
async function downloaded(url: string): Promise<Blob | null> {
  if (typeof createImageBitmap !== "function" || typeof fetch !== "function") return null;
  try {
    const response = await fetch(url);
    return response.ok ? await response.blob() : null;
  } catch {
    return null;
  }
}

/** The picture decoded the way `decodedPicture` does (fetched, then `createImageBitmap`), or as a CORS image. */
async function decodedSource(file: Blob | null, url: string): Promise<ImageBitmap | HTMLImageElement | null> {
  if (file) {
    try {
      return await createImageBitmap(file);
    } catch {
      // Fall through to the plain image.
    }
  }
  return new Promise((resolve) => {
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = url;
  });
}

/** Bakes on the main thread, where there is no worker to do it (or it didn't answer). */
async function bakeOnMain(
  url: string,
  slot: Size,
  gray: boolean,
  pixelate?: PixelateCrop,
  rounded = false,
): Promise<HTMLCanvasElement | null> {
  const file = await downloaded(url);
  return inTurn(slot, () => bakedFile(file, url, slot, gray, pixelate, rounded));
}

async function bakedFile(
  file: Blob | null,
  url: string,
  slot: Size,
  gray: boolean,
  pixelate?: PixelateCrop,
  rounded = false,
): Promise<HTMLCanvasElement | null> {
  const source = await decodedSource(file, url);
  if (!source) return null;
  const width = source instanceof HTMLImageElement ? source.naturalWidth : source.width;
  const height = source instanceof HTMLImageElement ? source.naturalHeight : source.height;
  if (pixelate) {
    const tiny = pixelatedSizeOf(pixelate);
    const canvas = document.createElement("canvas");
    canvas.width = tiny.width;
    canvas.height = tiny.height;
    const context = canvas.getContext("2d");
    if (!context) return null;
    const { x, y, w, h } = pixelate.crop;
    context.drawImage(source, x, y, w, h, 0, 0, tiny.width, tiny.height);
    if (!(source instanceof HTMLImageElement)) source.close();
    return canvas;
  }
  const size = bakedSizeOf({ width, height }, slot);
  const canvas = document.createElement("canvas");
  canvas.width = size.width;
  canvas.height = size.height;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) return null;
  context.imageSmoothingQuality = "high";
  context.drawImage(source, 0, 0, size.width, size.height);
  if (!(source instanceof HTMLImageElement)) source.close();
  if (rounded) roundCardCorners(context, canvas.width, canvas.height);
  if (!gray) return canvas;
  try {
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
    grayscalePixels(pixels.data);
    context.putImageData(pixels, 0, 0);
  } catch {
    return null; // A picture the page may not read back (cross-origin without CORS): no gray copy.
  }
  return canvas;
}

/**
 * The picture at `url` baked to cover `slot` (gray when asked), or null when it can't be loaded. A worker that answers
 * nothing at all for `BAKE_WORKER_TIMEOUT_MS` (stopped under memory pressure, a fetch that hangs) is not waited on for
 * good: it is retired and the bake moves to the main thread, so the picture's key never stays loading. A worker that
 * answered other bakes meanwhile, or says it is still at work, is only slow, and is given another period rather than
 * moving the work back here.
 *
 * `forPage` is for a canvas put on the page itself rather than handed to Phaser: it is always a plain 2D canvas. A
 * `bitmaprenderer` canvas on screen crashed the Android app's WebView (158, Vulkan, a Pixel) on its first draw: the
 * RenderThread died on a SIGTRAP in WebView's Vulkan draw, right after the Title art arrived (PR #1093).
 */
export async function decodedBakedPicture(
  url: string,
  slot: Size,
  gray: boolean,
  pixelate?: PixelateCrop,
  forPage: boolean = false,
): Promise<HTMLCanvasElement | null> {
  return bake(url, slot, gray, pixelate, forPage, false);
}

/** A card scan baked for the table (`art/card-art.ts`): as `decodedBakedPicture`, its corners rounded when asked. */
export function decodedCardScan(url: string, slot: Size, rounded: boolean): Promise<HTMLCanvasElement | null> {
  return bake(url, slot, false, undefined, false, rounded);
}

async function bake(
  url: string,
  slot: Size,
  gray: boolean,
  pixelate: PixelateCrop | undefined,
  forPage: boolean,
  rounded: boolean,
): Promise<HTMLCanvasElement | null> {
  const baker = bakeWorker();
  if (!baker) return bakeOnMain(url, slot, gray, pixelate, rounded);
  const id = nextId++;
  const absolute = fromSiteRoot(url, document.baseURI);
  const answer = await new Promise<WorkerAnswer>((resolve) => {
    let heard = answers;
    let timer: ReturnType<typeof setTimeout>;
    const expire = (): void => {
      if (worker === baker && answers !== heard) {
        heard = answers;
        timer = setTimeout(expire, BAKE_WORKER_TIMEOUT_MS);
        return;
      }
      pending.delete(id);
      resolve(UNAVAILABLE);
      if (worker === baker) retireWorker();
    };
    timer = setTimeout(expire, BAKE_WORKER_TIMEOUT_MS);
    pending.set(id, (reply) => {
      clearTimeout(timer);
      resolve(reply);
    });
    baker.postMessage({
      id,
      url: absolute,
      slot: { width: slot.width, height: slot.height },
      gray,
      ...(pixelate ? { pixelate } : {}),
      ...(rounded ? { rounded } : {}),
    } satisfies BakeRequest);
  });
  if (answer === UNAVAILABLE) return bakeOnMain(url, slot, gray, pixelate, rounded);
  // The worker's own null is a picture that didn't load (a 404): fetching it again here would fail the same way.
  if (!answer) return null;
  // bakeOnMain's canvases are plain 2D ones already; only the worker's bitmap needs the copy for the page.
  return forPage ? canvasOf(answer, true) : canvasOf(answer);
}
