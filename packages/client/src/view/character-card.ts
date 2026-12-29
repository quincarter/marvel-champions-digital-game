/**
 * Where a character's own card lies on a side of the table that shows their picture (`TableSide.card`): on the side with
 * its text to read, or tucked under it with an edge showing. It is what their attack is made with: it leaves from here
 * and comes back.
 */

import { CARD_ASPECT, type Rect, type TableSide, type TableSideCard } from "./layout.js";
import { innerEdgeAt, type Point } from "./side-panel-layout.js";

export interface CardSpot {
  /** `unseen`: it was to be shown and has no room, so it is not drawn; it lies under its side and slides out as a tucked one. */
  readonly mode: TableSideCard["mode"] | "unseen";
  /** The whole card where it lies, the part under the side included. */
  readonly rest: Rect;
  /** Where it is wholly in sight, once slid out. The same as `rest` for a card that is shown. */
  readonly out: Rect;
  /** The part of a tucked card that shows. Null for a shown one and an unseen one. */
  readonly edge: Rect | null;
  /** What a tucked card is seen in while it slides: everything past the edge it lies under. Null for a shown one. */
  readonly beyond: readonly Point[] | null;
}

const GAP = 6;
/** A card shorter than this has text too small to read, so it is tucked away instead. */
export const LEAST_SHOWN = 180;
/** The tallest a character's own card is shown on their side. */
export const MOST_SHOWN = 340;
/** The top of a side its face has to itself, and what is left of that where a card has no other room. */
const FACE_SHARE = 0.3;
const FACE_LEAST = 0.15;
const MOST_TUCKED = 300;
/** Far past any screen. */
const FAR = 1e4;

export interface CardRoom {
  /** Where the side's words, and the small cards over them, start. */
  readonly stackTop: number;
  /** The foot of the tag in its top corner. */
  readonly tagFoot: number;
  /** A shown card's height without those small cards: it moves up for them rather than shrink, as far as the face lets it. */
  readonly keeps?: number;
}

export function characterCardSpot(side: TableSide, card: TableSideCard, room: CardRoom): CardSpot {
  const { rect, info, lean } = side;
  if (card.under === "foot") return underFoot(side, card);
  if (card.mode === "shown") {
    const bottom = room.stackTop - GAP;
    const highest = Math.max(room.tagFoot + GAP, rect.y + rect.height * FACE_LEAST);
    const top = Math.max(
      highest,
      Math.min(bottom - Math.max(LEAST_SHOWN, room.keeps ?? 0), rect.y + rect.height * FACE_SHARE),
    );
    const height = Math.floor(Math.min(bottom - top, info.width / CARD_ASPECT, MOST_SHOWN));
    if (height >= LEAST_SHOWN) {
      const width = Math.round(height * CARD_ASPECT);
      const x = lean.edge === "right" ? info.x : info.x + info.width - width;
      const at: Rect = { x, y: bottom - height, width, height };
      return { mode: "shown", rest: at, out: at, edge: null, beyond: null };
    }
  }
  const height = Math.round(Math.min(MOST_TUCKED, rect.height * 0.5));
  const width = Math.round(height * CARD_ASPECT);
  const y = Math.round(rect.y + rect.height * 0.45 - height / 2);
  const middle = innerEdgeAt(side, y + height / 2);
  const [head, foot] = [innerEdgeAt(side, y), innerEdgeAt(side, y + height)];
  const right = lean.edge === "right";
  const far = right ? FAR : -FAR;
  const rest: Rect = { x: right ? middle + card.peek - width : middle - card.peek, y, width, height };
  const out: Rect = { ...rest, x: right ? Math.max(head, foot) + GAP : Math.min(head, foot) - GAP - width };
  const edge: Rect = { x: right ? middle : middle - card.peek, y, width: card.peek, height };
  const [top, bottom] = [rect.y, rect.y + rect.height];
  const beyond: Point[] = [
    { x: innerEdgeAt(side, top), y: top },
    { x: far, y: top },
    { x: far, y: bottom },
    { x: innerEdgeAt(side, bottom), y: bottom },
  ];
  if (card.mode === "tucked") return { mode: "tucked", rest, out, edge, beyond };
  // A sliver of a card that was to be read says nothing: it lies wholly under its side.
  const under: Rect = { ...rest, x: right ? Math.min(head, foot) - width : Math.max(head, foot) };
  return { mode: "unseen", rest: under, out, edge: null, beyond };
}

function underFoot({ rect }: TableSide, card: TableSideCard): CardSpot {
  const height = Math.round(rect.height);
  const width = Math.round(height * CARD_ASPECT);
  const x = Math.round(rect.x + (rect.width - width) / 2);
  const foot = rect.y + rect.height;
  const rest: Rect = { x, y: foot + card.peek - height, width, height };
  const beyond: Point[] = [
    { x: -FAR, y: foot },
    { x: FAR, y: foot },
    { x: FAR, y: FAR },
    { x: -FAR, y: FAR },
  ];
  const tucked = card.mode === "tucked";
  return {
    mode: tucked ? "tucked" : "unseen",
    rest,
    out: { ...rest, y: foot + GAP },
    edge: tucked ? { x, y: foot, width, height: card.peek } : null,
    beyond,
  };
}

/** Where the card's middle is, `share` of the way out from where it lies (eased both ends). */
export function slidOut({ rest, out }: CardSpot, share: number): Point {
  const t = Math.max(0, Math.min(1, share));
  const eased = t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
  return {
    x: rest.x + rest.width / 2 + (out.x - rest.x) * eased,
    y: rest.y + rest.height / 2 + (out.y - rest.y) * eased,
  };
}
