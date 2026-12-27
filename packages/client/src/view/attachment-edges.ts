/**
 * Attachments tucked behind their host card as card edges stepping away from it: each is a whole card, offset so that a
 * strip of it shows. Pure layout: `scenes/board/loose/attachment-edges.ts` draws what this decides.
 */
import type { Rect } from "./layout.js";

/** The strip each card shows beside a host `EDGE_HOST_HEIGHT` tall; it scales with the host. */
export const EDGE_STEP = 43;
export const EDGE_HOST_HEIGHT = 284;
/** The narrowest strip that still holds a line of text and a finger. */
export const EDGE_MIN_STEP = 22;

export interface AttachmentEdge {
  /** The whole card, mostly hidden behind the host and the edges nearer to it. */
  readonly card: Rect;
  /** The part that shows: what is pressed and hovered. */
  readonly strip: Rect;
}

export interface AttachmentEdgesLayout {
  readonly side: "left" | "right";
  /** Nearest the host first, one per attachment drawn. */
  readonly edges: readonly AttachmentEdge[];
  /** The strip past the last edge that counts the attachments without one; null when every one has its edge. */
  readonly more: Rect | null;
}

/** The step a host this tall gets when there is room for every attachment. */
export const edgeStepFor = (cardHeight: number): number =>
  Math.max(EDGE_MIN_STEP, Math.round((cardHeight * EDGE_STEP) / EDGE_HOST_HEIGHT));

/**
 * `count` edges between `card` and the far side of `room`, on whichever side of the card the room lies. The step
 * tightens to hold them all; past the narrowest, the last strip counts the rest. Null with nothing to draw, or when not
 * even one strip fits.
 */
export function attachmentEdgesLayout(card: Rect, room: Rect, count: number): AttachmentEdgesLayout | null {
  if (count <= 0) return null;
  const side = room.x + room.width / 2 <= card.x + card.width / 2 ? "left" : "right";
  const available = Math.floor(side === "left" ? card.x - room.x : room.x + room.width - (card.x + card.width));
  if (available < EDGE_MIN_STEP) return null;
  let step = edgeStepFor(card.height);
  let shown = count;
  if (count * step > available) {
    if (count * EDGE_MIN_STEP <= available) step = Math.floor(available / count);
    else {
      shown = Math.floor(available / EDGE_MIN_STEP) - 1;
      step = Math.min(step, Math.floor(available / (shown + 1)));
    }
  }
  const sign = side === "left" ? -1 : 1;
  const stripAt = (index: number): Rect => ({
    x: side === "left" ? card.x - (index + 1) * step : card.x + card.width + index * step,
    y: card.y,
    width: step,
    height: card.height,
  });
  const edges = Array.from({ length: shown }, (_unused, index) => ({
    card: { ...card, x: card.x + sign * (index + 1) * step },
    strip: stripAt(index),
  }));
  return { side, edges, more: shown < count ? stripAt(shown) : null };
}
