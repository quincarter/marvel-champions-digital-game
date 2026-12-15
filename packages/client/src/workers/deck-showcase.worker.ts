/**
 * Makes Deck check's Showcase picture off the main thread (#1443): loads the page's fonts, fetches and decodes every
 * scan the picture shows, paints it on an `OffscreenCanvas` (`art/deck-showcase-paint.ts`) and encodes it as a PNG.
 * The main thread only hands the file out. A worker that can't (no `OffscreenCanvas` 2D, no worker fonts) answers
 * `failed`, and `art/deck-showcase-client.ts` paints on the main thread instead.
 */
import { paintShowcase, type ShowcaseContext, type ShowcaseImage } from "../art/deck-showcase-paint.js";
import type { ShowcaseReply, ShowcaseRequest } from "../art/deck-showcase-client.js";
import type { FontSource } from "../art/card-face-protocol.js";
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

worker.addEventListener("message", (event) => {
  const { id, spec, fonts } = event.data;
  void (async (): Promise<ShowcaseReply> => {
    if (typeof OffscreenCanvas === "undefined") return { id, blob: null, failed: true };
    await loadFonts(fonts);
    const layout = showcaseLayout(spec);
    const canvas = new OffscreenCanvas(layout.width, layout.height);
    const ctx = canvas.getContext("2d");
    if (!ctx) return { id, blob: null, failed: true };
    const urls = showcaseUrls(spec);
    const bitmaps = await Promise.all(urls.map(decoded));
    const images = new Map<string, ShowcaseImage>();
    urls.forEach((url, i) => {
      const bitmap = bitmaps[i];
      if (bitmap) images.set(url, bitmap);
    });
    paintShowcase(ctx as unknown as ShowcaseContext, spec, layout, images);
    for (const bitmap of bitmaps) bitmap?.close();
    return { id, blob: await canvas.convertToBlob({ type: "image/png" }) };
  })().then(
    (reply) => worker.postMessage(reply),
    () => worker.postMessage({ id, blob: null, failed: true }),
  );
});
