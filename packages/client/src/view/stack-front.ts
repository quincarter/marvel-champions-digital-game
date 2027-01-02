/** How the front card of a closed stack lies, as the player chose (`Settings.stackFront`). Pure geometry. */

import type { GroupCard, GroupLie } from "./card-group.js";
import type { Rect } from "./layout.js";

/** `auto`: as the group lies (`view/card-group.ts`): a wide cut of its art on a small table, else the whole card once it can be read. */
export const STACK_FRONTS = ["auto", "art", "card"] as const;
export type StackFront = (typeof STACK_FRONTS)[number];

/** A strip grows to no more than this on what a narrower front card leaves, and to no more than this share of that card. */
const STRIP_MOST = 64;
const STRIP_SHARE = 0.8;

/**
 * `lie` with its front card as `choice` has it; `aspect` is a card's width for its height. `hasCard`: whether the card at
 * `index` is drawn whole in a place of that size; one that is not (a scheme with more to say) stays as it was.
 */
export function withStackFront(
  lie: GroupLie,
  choice: StackFront,
  aspect: number,
  hasCard: (index: number, rect: Rect) => boolean = () => true,
): GroupLie {
  const front = lie.mode === "stack" ? lie.cards.find((card) => card.front) : undefined;
  if (!front) return lie;
  if (choice === "art")
    return { ...lie, cards: lie.cards.map((card) => (card === front ? { ...card, look: "tile" as const } : card)) };
  if (choice !== "card" || front.look === "whole") return lie;
  const { rect } = front;
  const width = Math.floor(Math.min(rect.width, rect.height * aspect));
  const height = Math.floor(width / aspect);
  if (!hasCard(front.index, { ...rect, width, height })) return lie;
  const strips = lie.cards.length - 1;
  const most = Math.min(STRIP_MOST, width * STRIP_SHARE);
  const spare = strips > 0 ? (rect.width - width) / strips : 0;
  let x = Math.min(...lie.cards.map(({ shown }) => shown.x));
  const cards = lie.cards.map((card): GroupCard => {
    const left = x;
    if (card === front) {
      x += width;
      const whole: Rect = { x: left, y: rect.y, width, height };
      return { ...card, rect: whole, shown: whole, look: "whole" };
    }
    const each = Math.floor(Math.max(card.shown.width, Math.min(most, card.shown.width + spare)));
    x += each;
    const more = each - card.shown.width;
    const before = card.index < front.index;
    // It goes on under its neighbor as far as it did, and is no taller than the card it lies beside.
    const size = { width: card.rect.width + more, height: card.rect.height - (rect.height - height) };
    const shown: Rect = { ...card.shown, x: left, width: each, height: size.height };
    return { ...card, rect: { ...card.rect, ...size, x: before ? left : left + each - size.width }, shown };
  });
  return { ...lie, cards };
}
