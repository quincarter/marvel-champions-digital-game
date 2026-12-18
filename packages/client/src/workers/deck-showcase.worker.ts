/**
 * Makes Deck check's Showcase picture off the main thread (#1443, #1556): loads the page's fonts, fetches and decodes
 * every scan the picture shows, paints it on an `OffscreenCanvas` (`art/deck-showcase-paint.ts`) and answers a JPEG (the
 * preview and the saved file). A job that may be copied keeps the canvas, and encodes the clipboard's PNG only when Copy
 * asks for it, cut small enough for Discord (`art/showcase-png.ts`); the main thread ends the worker when the job is
 * done or cancelled. The main thread only hands the files out. A worker that can't (no `OffscreenCanvas` 2D, no worker fonts) answers
 * `failed`, and `art/deck-showcase-client.ts` paints on the main thread instead.
 */
import { paintShowcase, type ShowcaseContext, type ShowcaseImage } from "../art/deck-showcase-paint.js";
import { SHOWCASE_JPEG_QUALITY, type ShowcaseReply, type ShowcaseRequest } from "../art/deck-showcase-protocol.js";
import type { FontSource } from "../art/card-face-protocol.js";
import { fittedPng } from "../art/showcase-png.js";
import { showcaseLayout, showcaseUrls } from "../view/deck-showcase-model.js";

/** The client compiles with the DOM lib only, so this names the members of the worker global that are used. */
interface WorkerGlobal {
  postMessage(message: ShowcaseReply): void;
  addEventListener(type: "message", listener: (event: MessageEvent<ShowcaseRequest>) => void): void;
  readonly fonts?: FontFaceSet;
}
const worker = self as unknown as WorkerGlobal;

let fontsLoaded: Promise<void> | null = null;

function loadFonts(fonts: readonly FontSource[]): Promise<void> {
  fontsLoaded ??= (async () => {
    const set = worker.fonts;
    if (!set || typeof FontFace === "undefined") throw new Error("no FontFaceSet in workers");
    // A face that won't load leaves its text in the fallback font rather than failing the picture.
    await Promise.allSettled(
      fonts.map(async (source) => {
        const face = new FontFace(source.family, source.src, source.descriptors);
        set.add(face);
        await face.load();
      }),
    );
  })();
  return fontsLoaded;
}

async function decoded(url: string): Promise<ImageBitmap | null> {
  try {
    const response = await fetch(url);
    if (!response.ok) return null;
    return await createImageBitmap(await response.blob());
  } catch {
    return null;
  }
}

async function painted(request: Extract<ShowcaseRequest, { kind: "paint" }>): Promise<OffscreenCanvas | null> {
  const { spec, fonts } = request;
  if (typeof OffscreenCanvas === "undefined") return null;
  await loadFonts(fonts);
  const layout = showcaseLayout(spec);
  const canvas = new OffscreenCanvas(layout.pixelWidth, layout.pixelHeight);
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const urls = showcaseUrls(spec);
  const bitmaps = await Promise.all(urls.map(decoded));
  const images = new Map<string, ShowcaseImage>();
  urls.forEach((url, i) => {
    const bitmap = bitmaps[i];
    if (bitmap) images.set(url, bitmap);
  });
  paintShowcase(ctx as unknown as ShowcaseContext, spec, layout, images);
  for (const bitmap of bitmaps) bitmap?.close();
  return canvas;
}

/** The painted canvas, kept by a job that may be copied until its PNG is asked for. */
const kept = new Map<number, OffscreenCanvas>();

/** `canvas` drawn at `scale` of its size, as a PNG. */
async function scaledPng(canvas: OffscreenCanvas, scale: number): Promise<Blob | null> {
  if (scale >= 1) return canvas.convertToBlob({ type: "image/png" });
  const small = new OffscreenCanvas(
    Math.max(1, Math.round(canvas.width * scale)),
    Math.max(1, Math.round(canvas.height * scale)),
  );
  const ctx = small.getContext("2d");
  if (!ctx) return null;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(canvas, 0, 0, small.width, small.height);
  return small.convertToBlob({ type: "image/png" });
}

worker.addEventListener("message", (event) => {
  const request = event.data;
  const { id } = request;
  void (async () => {
    if (request.kind === "png") {
      const canvas = kept.get(id);
      kept.delete(id);
      const png = canvas ? await fittedPng((scale) => scaledPng(canvas, scale)) : null;
      return worker.postMessage({ id, kind: "png", blob: png });
    }
    const canvas = await painted(request);
    if (!canvas) return worker.postMessage({ id, kind: "failed" });
    const jpeg = await canvas.convertToBlob({ type: "image/jpeg", quality: SHOWCASE_JPEG_QUALITY });
    if (request.keep) kept.set(id, canvas);
    worker.postMessage({ id, kind: "jpeg", blob: jpeg });
  })().catch(() => worker.postMessage({ id, kind: "failed" }));
});
