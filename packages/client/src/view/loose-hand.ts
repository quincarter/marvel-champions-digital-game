/**
 * The hand on a loose-cards table: cards held as a fan. They overlap when they do not fit side by side, the outer
 * ones sit lower and tilted, and a card picked out (mouse or focus) is lifted straight and whole, the others making
 * room for it (`partFan`).
 */

import { CARD_ASPECT, type CardSlot, type Rect } from "./layout.js";

export const FAN_MAX_ANGLE = 6;
/** Degrees added per card of the hand, so two or three cards are barely tilted. */
const ANGLE_PER_CARD = 1.5;
/** Side by side with room to spare, each card still laps the next by this much of a card's width. */
const EASY_STEP = 0.85;
/** The tightest the row packs before the cards shrink (or, scrolling, run past the zone). */
const TIGHT_STEP = 0.52;
/** How small a shrinking card gets before the row packs tighter instead. */
const SHRINK_FLOOR = 0.7;
/** The share of a card above the bottom edge when its foot runs off it. */
const HANG_VISIBLE = 0.76;
/** The least of a larger card still above the edge: its name, cost and picture. */
const SUNK_VISIBLE = 0.5;
/** How much lower the outermost card sits than the middle one, as a share of the card's height. */
const DIP = 0.08;
const RAISE = 0.08;
/** Room under a picked-out card for the focus ring. */
const RING_ROOM = 7;
/** The strip of a card a reason tag needs to read across it, and turned on its side (one line). */
const ACROSS_STRIP = 50;
const SIDEWAYS_STRIP = 24;
/** A tag on its side wrapped to two lines takes this much: the row never packs tighter, it scrolls instead. */
export const PACKED_STRIP = 36;

/** How a card's reason tag lies in the `strip` of the card that shows; null when too little does. */
export function tagLie(strip: number): "across" | "sideways" | null {
  if (strip >= ACROSS_STRIP) return "across";
  return strip >= SIDEWAYS_STRIP ? "sideways" : null;
}

export interface FanCard extends CardSlot {
  /** Degrees, turned about the card's center. */
  readonly angle: number;
  /** Where the card stands when picked out: straight, and whole above the area's bottom. */
  readonly raised: Rect;
  /** The width of the card left of the next card over it: what a tag on it has to fit. */
  readonly seen: number;
}

export interface FanOptions {
  readonly count: number;
  readonly landscape?: readonly boolean[] | undefined;
  /** Cards keep their size and the row runs past the area, to be dragged sideways. */
  readonly scroll: boolean;
  /** The area ends at the screen's edge, so a card's foot may run off it. */
  readonly hang: boolean;
  /** How much larger the cards are than the area is made for (`handSink`): a hanging hand sinks by it. */
  readonly sink?: number;
  /** The least of each card left of the next, for a row whose every card is there to be pressed. */
  readonly strip?: number;
}

/**
 * A layout may answer a larger card size with a taller hand, or keep the hand's height for the rows over it. Kept, the
 * cards still grow and their feet go further off the screen.
 */
export const handSink = (height: number, standardHeight: number, cardScale: number): number =>
  height > standardHeight ? 1 : Math.max(1, cardScale);

/** `area.height` runs from the top of the middle card to the lowest point a card may be seen. */
export function looseFan(
  area: Rect,
  { count, landscape, scroll, hang, sink = 1, strip = PACKED_STRIP }: FanOptions,
): readonly FanCard[] {
  if (count <= 0 || area.height <= 0 || area.width <= 0) return [];
  const full = hang ? area.height / Math.max(SUNK_VISIBLE, HANG_VISIBLE / sink) : area.height / (1 + DIP);
  const sideways = Array.from({ length: count }, (_unused, i) => landscape?.[i] === true);
  // Widths and the row's parts in card heights, so the height that fits can be solved for.
  const widths = sideways.map((turned) => (turned ? 1 : CARD_ASPECT));
  const rest = widths.slice(0, -1).reduce((total, width) => total + width, 0);
  const last = widths[count - 1]!;
  // A tilted outer card reaches this far past its own side.
  const lean = Math.sin((FAN_MAX_ANGLE * Math.PI) / 180) / 2;
  const tight = area.width / (rest * TIGHT_STEP + last + lean * 2);
  const usual = hang ? area.height / HANG_VISIBLE : full;
  const fitted = Math.min(usual, Math.max(usual * SHRINK_FLOOR, tight));
  // Larger cards in a row that is already full lap each other further, down to the strip a tag still reads on.
  const packed = (area.width - (rest * PACKED_STRIP) / CARD_ASPECT) / (last + lean * 2);
  const height = scroll ? full : Math.max(fitted, Math.min((fitted * full) / usual, packed));
  const margin = lean * height;
  const room = area.width - margin * 2 - last * height;
  const fitting = rest > 0 ? room / (rest * height) : EASY_STEP;
  const least = Math.max(scroll ? TIGHT_STEP : 0, Math.min(1, strip / (CARD_ASPECT * height)));
  const step = Math.min(EASY_STEP, Math.max(least, fitting));
  const rowWidth = (rest * step + last) * height;
  const start = area.x + Math.max(margin, (area.width - rowWidth) / 2);

  const spread = Math.min(FAN_MAX_ANGLE, (count - 1) * ANGLE_PER_CARD);
  const bottom = area.y + area.height;
  let x = start;
  return widths.map((share, i): FanCard => {
    const width = share * height;
    const cardHeight = sideways[i] ? width * CARD_ASPECT : height;
    const t = count > 1 ? (i - (count - 1) / 2) / ((count - 1) / 2) : 0;
    const angle = t * spread;
    const dip = DIP * height * (angle / FAN_MAX_ANGLE) ** 2;
    // A sideways card is shorter: it sits in the middle of what shows of its neighbours.
    const down = sideways[i] ? Math.max(0, Math.min(height, area.height) - cardHeight) / 2 : 0;
    const slot: Rect = { x, y: area.y + down + dip, width, height: cardHeight };
    const raisedY = Math.min(bottom - cardHeight - (hang ? RING_ROOM : 0), slot.y - RAISE * height);
    const seen = i === count - 1 ? width : Math.min(width, width * step);
    x += width * step;
    return { ...slot, kind: "full", angle, seen, raised: { ...slot, y: raisedY } };
  });
}

/**
 * Where the row's cards stand while the one at `lifted` is picked out, so it hides none of them: what follows it moves
 * on by what it covered, and where the row has no more room the strips left of each card narrow alike. A row that
 * scrolls narrows them no further than `strip` and runs on instead. The picked-out card moves only if it must.
 */
export function partFan(
  cards: readonly FanCard[],
  lifted: number,
  area: Pick<Rect, "x" | "width">,
  { scroll, strip = PACKED_STRIP }: { readonly scroll: boolean; readonly strip?: number },
): readonly number[] {
  const first = cards[0];
  const last = cards.length - 1;
  if (!first || !cards[lifted] || lifted >= last) return cards.map((card) => card.x);
  const whole = (i: number): boolean => i === lifted || i === last;
  const strips = cards.map((card, i) => (whole(i) ? card.width : card.seen));
  const lean = (Math.sin((FAN_MAX_ANGLE * Math.PI) / 180) * first.height) / 2;
  const from = Math.min(first.x, area.x + lean);
  const to = Math.max(cards[last]!.x + cards[last]!.width, area.x + area.width - lean);
  const fixed = cards[lifted]!.width + cards[last]!.width;
  const loose = strips.reduce((total, seen) => total + seen, 0) - fixed;
  const share = loose > 0 ? Math.min(1, Math.max(0, to - from - fixed) / loose) : 1;
  const shown = strips.map((seen, i) => (whole(i) ? seen : Math.max(seen * share, scroll ? Math.min(seen, strip) : 0)));
  const before = shown.slice(0, lifted).reduce((total, seen) => total + seen, 0);
  const all = shown.reduce((total, seen) => total + seen, 0);
  let x = Math.max(from, Math.min(cards[lifted]!.x - before, to - all));
  return shown.map((seen) => {
    const at = x;
    x += seen;
    return at;
  });
}

/** The box a tilted card fills. */
export function turnedBounds(rect: Rect, angle: number): Rect {
  const radians = (Math.abs(angle) * Math.PI) / 180;
  const width = rect.width * Math.cos(radians) + rect.height * Math.sin(radians);
  const height = rect.width * Math.sin(radians) + rect.height * Math.cos(radians);
  return { x: rect.x + (rect.width - width) / 2, y: rect.y + (rect.height - height) / 2, width, height };
}

function within(x: number, y: number, rect: Rect, angle: number): boolean {
  const radians = (-angle * Math.PI) / 180;
  const dx = x - rect.x - rect.width / 2;
  const dy = y - rect.y - rect.height / 2;
  return (
    Math.abs(dx * Math.cos(radians) - dy * Math.sin(radians)) <= rect.width / 2 &&
    Math.abs(dx * Math.sin(radians) + dy * Math.cos(radians)) <= rect.height / 2
  );
}

/** The card the mouse has picked out, and where the mouse was when it did. */
export interface FanHover {
  readonly index: number;
  readonly x: number;
  readonly y: number;
}

/**
 * What a picked-out card answers to: itself, straight, down to its resting foot or `floor` (the screen's edge). Picked
 * out by the mouse it also reaches back to where the mouse picked it (`grip`), since it may move aside as it lifts;
 * by focus alone it keeps to its own sides, so a touch beside it is the neighbour's.
 */
export function liftedRect(card: FanCard, floor: number, grip: Pick<FanHover, "x" | "y"> | null): Rect {
  const rest = turnedBounds(card, card.angle);
  const { raised } = card;
  const x = Math.min(raised.x, grip?.x ?? raised.x);
  const y = Math.min(raised.y, grip?.y ?? raised.y);
  const right = Math.max(raised.x + raised.width, grip?.x ?? raised.x);
  const bottom = Math.max(raised.y + raised.height, Math.min(floor, rest.y + rest.height));
  return { x, y, width: right - x, height: bottom - y };
}

export interface FanLift {
  readonly hovered: FanHover | null;
  readonly focused: number | null;
  readonly floor: number;
}

/**
 * The card under a point as the fan is drawn: the one picked out is on top (the mouse's, else the focused one), then
 * the latest resting card there. Null off the fan.
 */
export function fanCardAt(cards: readonly FanCard[], x: number, y: number, lift: FanLift): number | null {
  const up = lift.hovered?.index ?? lift.focused;
  if (up !== null && cards[up] && within(x, y, liftedRect(cards[up], lift.floor, lift.hovered), 0)) return up;
  for (let i = cards.length - 1; i >= 0; i--) {
    if (i !== up && within(x, y, cards[i]!, cards[i]!.angle)) return i;
  }
  return null;
}

/**
 * The highest a picked-out card stands over a loose-cards table's hand zone (`scenes/board/hand.ts` fans it 4 px under
 * the zone's top, its foot off the screen where the zone ends there): nothing to be read may lie under this. `sink` is
 * the hand's own (`handSink`): a larger card stands higher.
 */
export function raisedHandTop(hand: Rect, screenHeight: number, sink = 1): number {
  const hang = hand.y + hand.height >= screenHeight - 24;
  const top = hand.y + 4;
  const bottom = hang ? screenHeight : hand.y + hand.height - 4;
  const [card] = looseFan(
    { x: hand.x, y: top, width: hand.width, height: bottom - top },
    { count: 1, scroll: false, hang, sink },
  );
  return card ? card.raised.y : hand.y;
}
