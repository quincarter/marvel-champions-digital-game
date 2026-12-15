/**
 * Deck check's Showcase picture as a PNG file (#1443): made in `workers/deck-showcase.worker.ts` where the browser has
 * workers and `OffscreenCanvas` (one worker for the picture, stopped once it answers), else painted on the main thread
 * the same way (`art/deck-showcase-paint.ts`).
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

export interface ShowcaseReply {
  readonly id: number;
  readonly blob: Blob | null;
  /** The worker couldn't make it (no `OffscreenCanvas` 2D, an error): `UNAVAILABLE`, made on the main thread. */
  readonly failed?: boolean;
}

/**
 * How long the worker may take. Past it the picture is given up rather than made again on the main thread: a slow
 * worker is almost always slow fetching the scans, which the main thread would have to fetch again.
 */
const WORKER_TIMEOUT_MS = 30_000;

/** The worker couldn't start or paint (no `OffscreenCanvas` 2D, an error): the main thread makes the picture. */
const UNAVAILABLE = "unavailable" as const;

const FAMILIES: ReadonlySet<string> = new Set([font.display, font.body]);

let nextId = 1;

function inWorker(spec: ShowcaseSpec): Promise<Blob | null | typeof UNAVAILABLE> {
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
    const finish = (blob: Blob | null | typeof UNAVAILABLE): void => {
      clearTimeout(timer);
      worker.terminate();
      resolve(blob);
    };
    const timer = setTimeout(() => finish(null), WORKER_TIMEOUT_MS);
    worker.onmessage = (event: MessageEvent<ShowcaseReply>) => {
      if (event.data.id === id) finish(event.data.failed ? UNAVAILABLE : event.data.blob);
    };
    worker.onerror = () => finish(UNAVAILABLE);
    // A reply that cannot be cloned back (the Blob) is painted here instead of waiting out the timeout.
    worker.onmessageerror = () => finish(UNAVAILABLE);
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

async function onMainThread(spec: ShowcaseSpec): Promise<Blob | null> {
  const layout = showcaseLayout(spec);
  const canvas = document.createElement("canvas");
  canvas.width = layout.width;
  canvas.height = layout.height;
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
  return new Promise((resolve) => canvas.toBlob((blob) => resolve(blob), "image/png"));
}

/** The picture as a PNG, or null when it couldn't be made (or took too long). Never rejects. */
export async function renderShowcase(spec: ShowcaseSpec): Promise<Blob | null> {
  try {
    const made = await inWorker(spec);
    if (made !== UNAVAILABLE) return made;
    // The same limit as the worker's: an image that never loads or errors must not leave the button busy.
    return await Promise.race([
      onMainThread(spec),
      new Promise<null>((resolve) => setTimeout(() => resolve(null), WORKER_TIMEOUT_MS)),
    ]);
  } catch {
    // An older browser's canvas missing something the painter uses (Safari 15 has no `roundRect`).
    return null;
  }
}
