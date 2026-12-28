/**
 * Hand cards' boxes the motion is sliding shut (`motion.ts`). It alone moves them until they are there, following
 * wherever the fan would have each one, so the fan leaves them be (`hand-fan.ts`).
 */
export const closingBoxes = new WeakSet<object>();
