/**
 * Deck check's Showcase picture (#1443, #1556): made in `workers/deck-showcase.worker.ts` where the browser has workers
 * and `OffscreenCanvas` (one worker for the picture, stopped once it has answered), else painted on the main thread the
 * same way (`art/deck-showcase-paint.ts`).
 *
 * The picture comes twice: first as a JPEG, which the preview shows and Save writes (a PNG of a readable deck runs 10 to
 * 16 MB), then as a PNG for the clipboard, which takes nothing else everywhere. The JPEG is handed out as soon as it is
 * made; the PNG follows from the same painted canvas.
 */
import { pageFontSources } from "./card-face-baker.js";
import type { FontSource } from "./card-face-protocol.js";
import { paintShowcase, type ShowcaseContext, type ShowcaseImage } from "./deck-showcase-paint.js";
import { font } from "../tokens.js";
import { showcaseLayout, showcaseUrls, type ShowcaseSpec } from "../view/deck-showcase-model.js";

export interface ShowcaseRequest {
  readonly id: number;
  readonly spec: ShowcaseSpec;
  readonly fonts: readonly FontSource[];
}

export type ShowcaseReply =
  /** The picture as a JPEG, then as a PNG (null when that one couldn't be encoded). */
  | { readonly id: number; readonly kind: "jpeg" | "png"; readonly blob: Blob | null }
  /** The worker couldn't make it (no `OffscreenCanvas` 2D, an error): the main thread makes it instead. */
  | { readonly id: number; readonly kind: "failed" };

/** The JPEG's quality: the card text stays sharp, the file a fraction of the PNG's. */
export const SHOWCASE_JPEG_QUALITY = 0.9;

export interface ShowcasePicture {
  /** The preview's picture and the saved file. */
  readonly jpeg: Blob;
  /** The clipboard's picture, made after the JPEG; null when it couldn't be made. Never rejects. */
  readonly png: Promise<Blob | null>;
}

/**
 * How long the worker may take. Past it the picture is given up rather than made again on the main thread: a slow
 * worker is almost always slow fetching the scans, which the main thread would have to fetch again.
 */
const WORKER_TIMEOUT_MS = 45_000;

/** The worker couldn't start or paint (no `OffscreenCanvas` 2D, an error): the main thread makes the picture. */
const UNAVAILABLE = "unavailable" as const;

const FAMILIES: ReadonlySet<string> = new Set([font.display, font.body]);

let nextId = 1;

function inWorker(spec: ShowcaseSpec): Promise<ShowcasePicture | null | typeof UNAVAILABLE> {
  if (typeof Worker === "undefined" || typeof OffscreenCanvas === "undefined") return Promise.resolve(UNAVAILABLE);
  return new Promise((resolve) => {
    let worker: Worker;
    try {
      worker = new Worker(new URL("../workers/deck-showcase.worker.ts", import.meta.url), {
        type: "module",
        name: "mc-deck-showcase",
      });
    } catch {
      resolve(UNAVAILABLE);
      return;
    }
    const id = nextId++;
    let answered = false;
    let settlePng: (blob: Blob | null) => void = () => {};
    const png = new Promise<Blob | null>((done) => (settlePng = done));
    const stop = (): void => {
      clearTimeout(timer);
      worker.terminate();
      settlePng(null);
    };
    const answer = (picture: ShowcasePicture | null | typeof UNAVAILABLE): void => {
      if (answered) return;
      answered = true;
      if (picture === null || picture === UNAVAILABLE) stop();
      resolve(picture);
    };
    const failed = (): void => (answered ? stop() : answer(UNAVAILABLE));
    // The PNG has the same limit, counted from the press: the clipboard is never left waiting.
    const timer = setTimeout(() => {
      answer(null);
      stop();
    }, WORKER_TIMEOUT_MS);
    worker.onmessage = (event: MessageEvent<ShowcaseReply>) => {
      const reply = event.data;
      if (reply.id !== id) return;
      if (reply.kind === "failed") return failed();
      if (reply.kind === "jpeg") return answer(reply.blob ? { jpeg: reply.blob, png } : null);
      settlePng(reply.blob);
      stop();
    };
    worker.onerror = failed;
    // A reply that cannot be cloned back (the Blob) is painted here instead of waiting out the timeout.
    worker.onmessageerror = failed;
    const request: ShowcaseRequest = { id, spec, fonts: pageFontSources(FAMILIES) };
    worker.postMessage(request);
  });
}

function loadedImage(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = url;
  });
}

const blobOf = (canvas: HTMLCanvasElement, type: string, quality?: number): Promise<Blob | null> =>
  new Promise((resolve) => {
    try {
      canvas.toBlob((blob) => resolve(blob), type, quality);
    } catch {
      resolve(null);
    }
  });

async function onMainThread(spec: ShowcaseSpec): Promise<ShowcasePicture | null> {
  const layout = showcaseLayout(spec);
  const canvas = document.createElement("canvas");
  canvas.width = layout.pixelWidth;
  canvas.height = layout.pixelHeight;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  await document.fonts?.ready;
  const urls = showcaseUrls(spec);
  const loaded = await Promise.all(urls.map(loadedImage));
  const images = new Map<string, ShowcaseImage>();
  urls.forEach((url, i) => {
    const image = loaded[i];
    if (image) images.set(url, image);
  });
  paintShowcase(ctx as ShowcaseContext, spec, layout, images);
  const jpeg = await blobOf(canvas, "image/jpeg", SHOWCASE_JPEG_QUALITY);
  return jpeg ? { jpeg, png: blobOf(canvas, "image/png") } : null;
}

/** The picture, or null when it couldn't be made (or took too long). Never rejects. */
export async function renderShowcase(spec: ShowcaseSpec): Promise<ShowcasePicture | null> {
  try {
    const made = await inWorker(spec);
    if (made !== UNAVAILABLE) return made;
    // The same limit as the worker's: an image that never loads or errors must not leave the preview busy.
    return await Promise.race([
      onMainThread(spec),
      new Promise<null>((resolve) => setTimeout(() => resolve(null), WORKER_TIMEOUT_MS)),
    ]);
  } catch {
    // An older browser's canvas missing something the painter uses.
    return null;
  }
}
