import type { Size } from "./grayscale.js";

/** A picture baked this large is likely to decode to tens of megabytes. */
const BIG_SLOT_PIXELS = 1024 * 1024;
const BUSY_EVERY_MS = 1000;
/** A decode that takes longer than this many of those is taken to be stuck: the next one starts. */
const MOST_BUSY = 30;
let bigOnes: Promise<unknown> = Promise.resolve();

/**
 * Runs `bake`, big pictures one at a time: several decoded at once can cost a phone the page. One can take a slow phone
 * seconds, so `busy` is called each second while it does, but not for ever.
 */
export function inTurn<T>(slot: Size, bake: () => Promise<T>, busy: () => void = () => undefined): Promise<T> {
  if (slot.width * slot.height < BIG_SLOT_PIXELS) return bake();
  const before = bigOnes;
  let done = (): void => undefined;
  bigOnes = new Promise<void>((resolve) => (done = resolve));
  const mine = before.then(async () => {
    let left = MOST_BUSY;
    const beat = setInterval(() => {
      if (left-- > 0) return busy();
      clearInterval(beat);
      done();
    }, BUSY_EVERY_MS);
    try {
      return await bake();
    } finally {
      clearInterval(beat);
      done();
    }
  });
  return mine;
}
