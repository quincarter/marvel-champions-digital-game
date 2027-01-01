import type { Size } from "./grayscale.js";

/** A picture baked this large is likely to decode to tens of megabytes. */
const BIG_SLOT_PIXELS = 1024 * 1024;
let bigOnes: Promise<unknown> = Promise.resolve();

/** Runs `bake`, big pictures one at a time: several decoded at once can cost a phone the page. */
export function inTurn<T>(slot: Size, bake: () => Promise<T>): Promise<T> {
  if (slot.width * slot.height < BIG_SLOT_PIXELS) return bake();
  const mine = bigOnes.then(bake);
  bigOnes = mine.catch(() => undefined);
  return mine;
}
