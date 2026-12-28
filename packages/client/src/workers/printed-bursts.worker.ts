/** Finds the bursts a card scan prints, off the main thread (`art/printed-bursts.ts` owns it; `view/printed-burst.ts` looks). */
import type { BurstReply, BurstRequest } from "../art/printed-bursts.js";
import { findPrintedBursts } from "../view/printed-burst.js";

/** The client compiles with the DOM lib, so this names the members of the worker global actually used. */
interface WorkerGlobal {
  postMessage(message: BurstReply): void;
  onmessage: ((event: MessageEvent<BurstRequest>) => void) | null;
}

const worker = self as unknown as WorkerGlobal;

worker.onmessage = ({ data: { id, kind, pixels } }) =>
  worker.postMessage({ id, found: findPrintedBursts(pixels, kind) });
