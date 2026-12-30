/** The moment for which the "Which form?" box takes no press after its forms have moved. */
import type { Rect } from "./layout.js";
import { INLINE_ARM_MS } from "./villain-walkthrough.js";

/** Where each question's forms were last drawn, and when they last moved under the player. */
const drawnAt = new WeakMap<object, { readonly slots: string; readonly moved: number }>();

/**
 * Whether the forms have stood where they are for a moment. A wide card that comes in late (Archangel's) moves them, and
 * no press meant for one may take the other. Called at each draw; `question` is the same object while it is open.
 */
export function settledForms(question: object, places: readonly Rect[], now = Date.now): () => boolean {
  const slots = JSON.stringify(places);
  const last = drawnAt.get(question);
  const moved = !last ? -Infinity : last.slots === slots ? last.moved : now();
  drawnAt.set(question, { slots, moved });
  return () => now() - moved >= INLINE_ARM_MS;
}
