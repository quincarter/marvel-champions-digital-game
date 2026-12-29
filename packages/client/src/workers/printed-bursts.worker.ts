/** Finds the bursts a card scan prints, off the main thread (`art/printed-bursts.ts` owns it; `view/printed-burst.ts` looks). */
import type { BurstReply, BurstRequest } from "../art/printed-bursts.js";
import { findPrintedBursts, readBurstPixels } from "../view/printed-burst.js";

/** The client compiles with the DOM lib, so this names the members of the worker global actually used. */
interface WorkerGlobal {
  postMessage(message: BurstReply): void;
  onmessage: ((event: MessageEvent<BurstRequest>) => void) | null;
}

const worker = self as unknown as WorkerGlobal;
const reader = new OffscreenCanvas(1, 1).getContext("2d", { willReadFrequently: true });

worker.onmessage = ({ data: { id, kind, scan } }) => {
  const pixels = reader && readBurstPixels(reader, scan);
  scan.close();
  worker.postMessage({ id, found: pixels ? findPrintedBursts(pixels, kind) : null });
};
