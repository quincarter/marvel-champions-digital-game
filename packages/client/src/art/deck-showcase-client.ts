/**
 * Deck check's Showcase picture (#1443, #1556): made in `workers/deck-showcase.worker.ts` where the browser has workers
 * and `OffscreenCanvas`, else painted on the main thread the same way (`art/deck-showcase-paint.ts`).
 *
 * One job per picture. It paints once and hands out a JPEG, which the preview shows and Save writes (a PNG of a
 * readable deck runs 10 to 16 MB). The clipboard's PNG is encoded only when Copy asks for it, from the same painted
 * canvas and kept under Discord's limit (`art/showcase-png.ts`); so a job that may be copied (a computer's) keeps its
 * worker until it is cancelled, and one that never is (a phone's, which shares the JPEG) stops it at once. A job the
 * preview no longer wants (it closed, or Show usage asked for another picture) is cancelled: its worker is ended.
 */
import { pageFontSources } from "./card-face-baker.js";
import type { FontSource } from "./card-face-protocol.js";
import { paintShowcase, type ShowcaseContext, type ShowcaseImage } from "./deck-showcase-paint.js";
import { fittedPng } from "./showcase-png.js";
import { font } from "../tokens.js";
import { showcaseLayout, showcaseUrls, type ShowcaseSpec } from "../view/deck-showcase-model.js";

export type ShowcaseRequest =
  /** Paint the picture and answer its JPEG; `keep` holds the canvas for a later `png`. */
  | {
      readonly kind: "paint";
      readonly id: number;
      readonly spec: ShowcaseSpec;
      readonly fonts: readonly FontSource[];
      readonly keep: boolean;
    }
  /** Encode the kept canvas as the clipboard's PNG. */
  | { readonly kind: "png"; readonly id: number };

export type ShowcaseReply =
  | { readonly id: number; readonly kind: "jpeg" | "png"; readonly blob: Blob | null }
  /** The worker couldn't paint (no `OffscreenCanvas` 2D, an error): the main thread makes the picture instead. */
  | { readonly id: number; readonly kind: "failed" };

/** The JPEG's quality: the card text stays sharp, the file a fraction of the PNG's. */
export const SHOWCASE_JPEG_QUALITY = 0.9;

export interface ShowcasePicture {
  /** The preview's picture and the saved file. */
  readonly jpeg: Blob;
  /** The clipboard's PNG, encoded on the first ask; null when it can't be (the job is cancelled, or was not kept). */
  png(): Promise<Blob | null>;
}

export interface ShowcaseJob {
  /** The picture, or null when it couldn't be made, took too long or the job was cancelled. Never rejects. */
  readonly picture: Promise<ShowcasePicture | null>;
  /** Ends the job: its worker stops, an unmade picture resolves null and `png()` answers null from now on. */
  cancel(): void;
}

export interface ShowcaseOptions {
  /** The picture may be copied (a computer): the painted canvas is kept for `png()`. */
  readonly keepForPng: boolean;
}

/** What a job runs on; the tests give their own. */
export interface ShowcaseDeps {
  /** A worker for the picture, or null where there is none (no `Worker` or `OffscreenCanvas`). */
  readonly spawn: () => Worker | null;
  readonly fonts: () => readonly FontSource[];
  /** The picture painted here, where the worker can't. */
  readonly onMainThread: (
    spec: ShowcaseSpec,
    options: ShowcaseOptions,
    signal: AbortSignal,
  ) => Promise<ShowcasePicture | null>;
}

/**
 * How long the worker may take to paint, and to encode the PNG. Past it the picture is given up rather than made again
 * on the main thread: a slow worker is almost always slow fetching the scans, which the main thread would fetch again.
 */
export const SHOWCASE_TIMEOUT_MS = 45_000;

const FAMILIES: ReadonlySet<string> = new Set([font.display, font.body]);

function spawnWorker(): Worker | null {
  if (typeof Worker === "undefined" || typeof OffscreenCanvas === "undefined") return null;
  try {
    return new Worker(new URL("../workers/deck-showcase.worker.ts", import.meta.url), {
      type: "module",
      name: "mc-deck-showcase",
    });
  } catch {
    return null;
  }
}

const DEFAULT_DEPS: ShowcaseDeps = {
  spawn: spawnWorker,
  fonts: () => pageFontSources(FAMILIES),
  onMainThread,
};

let nextId = 1;

/** Starts making `spec`'s picture. */
export function startShowcase(
  spec: ShowcaseSpec,
  options: ShowcaseOptions,
  deps: ShowcaseDeps = DEFAULT_DEPS,
): ShowcaseJob {
  const abort = new AbortController();
  const signal = abort.signal;
  const cancelled = new Promise<null>((resolve) => signal.addEventListener("abort", () => resolve(null)));
  const withLimit = <T>(work: Promise<T | null>): Promise<T | null> =>
    Promise.race([
      work,
      cancelled,
      new Promise<null>((resolve) => setTimeout(() => resolve(null), SHOWCASE_TIMEOUT_MS)),
    ]);
  const fallback = (): Promise<ShowcasePicture | null> =>
    withLimit(deps.onMainThread(spec, options, signal).catch(() => null));

  let worker: Worker | null = null;
  try {
    worker = deps.spawn();
  } catch {
    worker = null;
  }
  if (!worker) return { picture: fallback(), cancel: () => abort.abort() };

  const live = worker;
  const id = nextId++;
  let ended = false;
  const end = (): void => {
    if (ended) return;
    ended = true;
    live.terminate();
  };
  signal.addEventListener("abort", end);
  // One reply awaited at a time: the JPEG, then each PNG asked for.
  let awaiting: ((reply: ShowcaseReply | null) => void) | null = null;
  const next = (): Promise<ShowcaseReply | null> => new Promise((resolve) => (awaiting = resolve));
  const hear = (reply: ShowcaseReply | null): void => {
    const waiter = awaiting;
    awaiting = null;
    waiter?.(reply);
  };
  live.onmessage = (event: MessageEvent<ShowcaseReply>) => {
    if (event.data.id === id) hear(event.data);
  };
  // An error, or a reply that cannot be cloned back (the Blob): what was awaited fails.
  live.onerror = () => hear({ id, kind: "failed" });
  live.onmessageerror = () => hear({ id, kind: "failed" });

  let png: Promise<Blob | null> | null = null;
  const askPng = (): Promise<Blob | null> => {
    // A PNG already asked for is handed out again, though the worker has ended since.
    if (png) return signal.aborted ? Promise.resolve(null) : png;
    if (!options.keepForPng || ended) return Promise.resolve(null);
    png = (async () => {
      const reply = next();
      live.postMessage({ kind: "png", id } satisfies ShowcaseRequest);
      const answer = await withLimit(reply);
      // The PNG was the last thing the worker was kept for.
      end();
      return answer?.kind === "png" ? answer.blob : null;
    })();
    return png;
  };

  const picture = (async (): Promise<ShowcasePicture | null> => {
    const reply = next();
    live.postMessage({
      kind: "paint",
      id,
      spec,
      fonts: deps.fonts(),
      keep: options.keepForPng,
    } satisfies ShowcaseRequest);
    const answer = await withLimit(reply);
    if (signal.aborted) return null;
    if (answer === null) {
      end();
      return null;
    }
    if (answer.kind === "failed") {
      end();
      return fallback();
    }
    if (!options.keepForPng || answer.kind !== "jpeg" || !answer.blob) end();
    return answer.kind === "jpeg" && answer.blob ? { jpeg: answer.blob, png: askPng } : null;
  })();
  return { picture, cancel: () => abort.abort() };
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

/** `canvas` drawn at `scale` of its size, as a PNG. */
async function scaledPng(canvas: HTMLCanvasElement, scale: number): Promise<Blob | null> {
  if (scale >= 1) return blobOf(canvas, "image/png");
  const small = document.createElement("canvas");
  small.width = Math.max(1, Math.round(canvas.width * scale));
  small.height = Math.max(1, Math.round(canvas.height * scale));
  const ctx = small.getContext("2d");
  if (!ctx) return null;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(canvas, 0, 0, small.width, small.height);
  return blobOf(small, "image/png");
}

async function onMainThread(
  spec: ShowcaseSpec,
  options: ShowcaseOptions,
  signal: AbortSignal,
): Promise<ShowcasePicture | null> {
  const layout = showcaseLayout(spec);
  const canvas = document.createElement("canvas");
  canvas.width = layout.pixelWidth;
  canvas.height = layout.pixelHeight;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  await document.fonts?.ready;
  const urls = showcaseUrls(spec);
  const loaded = await Promise.all(urls.map(loadedImage));
  if (signal.aborted) return null;
  const images = new Map<string, ShowcaseImage>();
  urls.forEach((url, i) => {
    const image = loaded[i];
    if (image) images.set(url, image);
  });
  paintShowcase(ctx as ShowcaseContext, spec, layout, images);
  const jpeg = await blobOf(canvas, "image/jpeg", SHOWCASE_JPEG_QUALITY);
  if (!jpeg) return null;
  return heldPicture(jpeg, options.keepForPng ? (scale) => scaledPng(canvas, scale) : null, signal);
}

/**
 * A picture painted on the main thread: its JPEG, and its PNG encoded by `encodeAt` (the painted canvas, drawn at a
 * scale) on the first Copy and handed out again on every later one. The canvas (held by `encodeAt`) is let go once the
 * PNG is made or the job is cancelled; null `encodeAt` (a phone's job) never copies.
 */
export function heldPicture(
  jpeg: Blob,
  encodeAt: ((scale: number) => Promise<Blob | null>) | null,
  signal: AbortSignal,
): ShowcasePicture {
  let encode = encodeAt;
  const release = (): void => {
    encode = null;
  };
  signal.addEventListener("abort", release);
  let png: Promise<Blob | null> | null = null;
  return {
    jpeg,
    png: () => {
      // The PNG already made comes first: the canvas it came from is gone by now.
      if (png) return signal.aborted ? Promise.resolve(null) : png;
      const painting = encode;
      if (!painting || signal.aborted) return Promise.resolve(null);
      png = fittedPng(painting).finally(release);
      return png;
    },
  };
}
