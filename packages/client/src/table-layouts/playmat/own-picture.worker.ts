/** Downsizes the player's picture off the main thread (`own-picture.ts`). One worker per picture. */

import { shrinkPicture, type ShrinkResult } from "./own-picture-shrink.js";

/** `null`: the worker could not do it, and the page tries. */
export type ShrinkReply = ShrinkResult | null;

/** The client compiles with the DOM lib only, so this names the members of the worker global that are used. */
interface WorkerGlobal {
  postMessage(message: ShrinkReply): void;
  onmessage: ((event: MessageEvent<Blob>) => void) | null;
}
const worker = self as unknown as WorkerGlobal;

worker.onmessage = async ({ data }) => {
  try {
    worker.postMessage(await shrinkPicture(data, (width, height) => new OffscreenCanvas(width, height)));
  } catch {
    worker.postMessage(null);
  }
};
