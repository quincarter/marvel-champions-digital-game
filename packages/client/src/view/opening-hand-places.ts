/**
 * The mulligan on a table of loose cards (#659): the opening hand held as large as it fits, the yellow box that asks
 * under it, and on a phone the heading over the cards. Where they go follows from what the table shows, never from
 * which table it is: between two sides that run down the screen, under two faces at its head, or along the player's own
 * row. Pure.
 */

import { CARD_ASPECT, type BoardLayout, type Rect } from "./layout.js";
import { isPhoneSetup } from "./setup-table-places.js";

/** The widest a card is drawn, times the Card size setting's factor. */
const WIDEST = 240;
/** One row along the player's row, beside their hero and piles, is taken while its cards are at least this wide. */
const BESIDE_HERO = 128;
/** Narrower than this a phone's cards take the room over them too. */
const PHONE_READABLE = 110;
/** Clear of the piles while that costs a card no more than this share of its width. */
const CLEAR_OF_PILES = 0.85;

const BOX = { width: 660, height: 126, edge: 16, seats: 34, stacked: 34 } as const;
/** Under this a box's heading takes a line of its own over the words. So it does for words longer than `WORDY_OVER`. */
const STACKED_UNDER = 600;
/** Characters of the box's words that no longer stand beside its heading in two lines. */
const WORDY_OVER = 100;
const PHONE_BOX = { portrait: 100, sideways: 60, seats: 34 } as const;
/** A phone's heading over the cards: one line, or two with the hero's name. */
const HEADING = { one: 24, named: 40 } as const;

export interface OpeningHandPlaces {
  readonly cards: readonly Rect[];
  /** The yellow box. */
  readonly box: Rect;
  /** A phone's heading, over the cards; null where the box holds it. */
  readonly heading: Rect | null;
}

export interface OpeningHandInput {
  readonly viewport: Rect;
  readonly layout: Pick<BoardLayout, "zones" | "sides">;
  readonly count: number;
  /** Other seats at the table: their line, and whose hand this is, take room. */
  readonly others: number;
  /** The Card size setting's factor. */
  readonly cardScale?: number;
  /** What the box says beside its heading, for a language that says it at more length. */
  readonly words?: string;
}

interface Span {
  readonly left: number;
  readonly right: number;
}

interface Fit {
  readonly rows: number;
  readonly perRow: number;
  readonly width: number;
}

const right = (rect: Rect): number => rect.x + rect.width;
const foot = (rect: Rect | null | undefined): number => (rect ? rect.y + rect.height : 0);

/** Two sides of the table that run down the screen, with the cards' room between them. */
function columnsOf(input: Pick<OpeningHandInput, "viewport" | "layout">): Span | null {
  const { sides } = input.layout;
  if (!sides || sides.villain.rect.height < input.viewport.height * 0.6) return null;
  return { left: right(sides.hero.rect), right: sides.villain.rect.x };
}

/** Where a box or panel of setup's may lie from side to side: never over a side that runs down the screen. */
export function setupSpan(input: Pick<OpeningHandInput, "viewport" | "layout">): Span {
  const columns = isPhoneSetup(input.viewport) ? null : columnsOf(input);
  return columns ?? { left: input.viewport.x, right: right(input.viewport) };
}

export function mulliganBox(input: Pick<OpeningHandInput, "viewport" | "layout" | "others" | "words">): Rect {
  const { viewport, others } = input;
  const bottom = viewport.y + viewport.height;
  if (isPhoneSetup(viewport)) {
    const base = viewport.width > viewport.height ? PHONE_BOX.sideways : PHONE_BOX.portrait;
    const height = base + (others > 0 ? PHONE_BOX.seats : 0);
    return { x: viewport.x, y: bottom - height, width: viewport.width, height };
  }
  const span = setupSpan(input);
  const width = Math.min(BOX.width, span.right - span.left - 8);
  // At a table of several the hero's name stands beside the heading, where the words would have.
  const stacked = width < STACKED_UNDER || others > 0 || (input.words?.length ?? 0) > WORDY_OVER;
  const height = BOX.height + (others > 0 ? BOX.seats : 0) + (stacked ? BOX.stacked : 0);
  return { x: Math.round((span.left + span.right - width) / 2), y: bottom - height - BOX.edge, width, height };
}

/** As many rows, up to `most`, as make the cards largest. */
function fitted(count: number, span: Span, height: number, gap: number, cap: number, most: number): Fit {
  let best: Fit = { rows: 1, perRow: Math.max(1, count), width: 0 };
  for (let rows = 1; rows <= Math.max(1, Math.min(most, count)); rows++) {
    const perRow = Math.max(1, Math.ceil(count / rows));
    const byWidth = (span.right - span.left - gap * (perRow - 1)) / perRow;
    const byHeight = ((height - gap * (rows - 1)) / rows) * CARD_ASPECT;
    const width = Math.floor(Math.max(1, Math.min(cap, byWidth, byHeight)));
    if (width > best.width) best = { rows, perRow, width };
  }
  return best;
}

const tall = (fit: Fit, gap: number): number => fit.rows * Math.round(fit.width / CARD_ASPECT) + (fit.rows - 1) * gap;

function laid(count: number, fit: Fit, span: Span, top: number, gap: number): Rect[] {
  const height = Math.round(fit.width / CARD_ASPECT);
  return Array.from({ length: count }, (_, i) => {
    const row = Math.floor(i / fit.perRow);
    const inRow = Math.min(fit.perRow, count - row * fit.perRow);
    const rowWidth = inRow * fit.width + (inRow - 1) * gap;
    return {
      x: Math.round((span.left + span.right - rowWidth) / 2) + (i % fit.perRow) * (fit.width + gap),
      y: Math.round(top) + row * (height + gap),
      width: fit.width,
      height,
    };
  });
}

export function openingHandPlaces(input: OpeningHandInput): OpeningHandPlaces {
  const box = mulliganBox(input);
  if (isPhoneSetup(input.viewport)) return phonePlaces(input, box);
  const { viewport, layout, count } = input;
  const { zones } = layout;
  const scale = Math.max(1, input.cardScale ?? 1);
  const cap = WIDEST * scale;
  const gap = 8;
  const full: Span = { left: viewport.x + 16, right: right(viewport) - 16 };
  const bottom = box.y - 12;
  const underBar = foot(zones.chrome) + 8;
  const centred = (fit: Fit, span: Span, top: number): OpeningHandPlaces => {
    const at = top + Math.max(0, (bottom - top - tall(fit, gap)) / 2);
    return { cards: laid(count, fit, span, at, gap), box, heading: null };
  };
  const columns = columnsOf(input);
  const underSchemes = Math.max(underBar, foot(zones.threat) + 8);

  if (columns || layout.sides) {
    const span = columns ? { left: columns.left + 8, right: columns.right - 8 } : full;
    // Under the schemes while that leaves cards to read; larger cards asked for, or a low table, go over them.
    const faces = columns ? underBar : Math.max(underBar, foot(layout.sides?.hero.rect) + 8);
    let top = underSchemes;
    let fit = fitted(count, span, bottom - top, gap, cap, 3);
    if (scale > 1 || fit.width < BESIDE_HERO) {
      top = faces;
      fit = fitted(count, span, bottom - top, gap, cap, 3);
    }
    const piles = zones.myPiles;
    const encounter = zones.encounter;
    const middle = viewport.x + viewport.width / 2;
    const between: Span = {
      left: columns && encounter && encounter.x < middle ? Math.max(span.left, right(encounter) + 8) : span.left,
      right: columns && piles && piles.x > middle ? Math.min(span.right, piles.x - 8) : span.right,
    };
    const clear = fitted(count, between, bottom - top, gap, cap, 3);
    return clear.width >= fit.width * CLEAR_OF_PILES ? centred(clear, between, top) : centred(fit, span, top);
  }

  // The player's own row: along it, beside their hero and piles, where that reads.
  const me = zones.me;
  const piles = zones.myPiles;
  const rowTop = me ? me.y : underSchemes;
  const middle = viewport.x + viewport.width / 2;
  const beside: Span = {
    left: me && me.x < middle ? Math.max(full.left, right(me) + 16) : full.left,
    right: piles && piles.x > middle ? Math.min(full.right, piles.x - 16) : full.right,
  };
  const along = fitted(count, beside, bottom - rowTop, gap, cap, 1);
  const free = fitted(count, full, bottom - (scale > 1 ? underBar : rowTop), gap, cap, 2);
  const keeps = scale > 1 ? along.width >= free.width : along.width >= Math.min(BESIDE_HERO, free.width);
  const fit = keeps ? along : free;
  const span = keeps ? beside : full;
  // Beside the hero it lies in the middle of its row; over the hero's card there is no row left to keep to, and it
  // stands on the box.
  const height = tall(fit, gap);
  const on = keeps && me ? Math.min(me.y + (me.height - height) / 2, bottom - height) : bottom - height;
  const at = Math.max(underBar, on);
  return { cards: laid(count, fit, span, at, gap), box, heading: null };
}

function phonePlaces(input: OpeningHandInput, box: Rect): OpeningHandPlaces {
  const { viewport, layout, count, others } = input;
  const { zones } = layout;
  const sideways = viewport.width > viewport.height;
  const gap = 6;
  const span: Span = { left: viewport.x + 8, right: right(viewport) - 8 };
  const head = others > 0 && !sideways ? HEADING.named : HEADING.one;
  const bottom = box.y - 6;
  const underBar = Math.max(foot(zones.chrome), viewport.y + 36) + 2;
  const cap = WIDEST * Math.max(1, input.cardScale ?? 1);
  const rows = sideways ? 1 : 3;
  // Under the villain and the schemes, then under the schemes alone, then under the villain alone, then as high as the
  // top bar. (A table with sides has its two faces in the villain's place.)
  const villain = foot(layout.sides?.hero.rect ?? zones.villain);
  const tops = sideways
    ? [underBar]
    : [Math.max(foot(zones.threat), villain, underBar) + 4, foot(zones.threat) + 4, villain + 4, underBar];
  let top = underBar;
  let fit = fitted(count, span, bottom - underBar - head, gap, cap, rows);
  for (const each of tops) {
    const here = fitted(count, span, bottom - Math.max(underBar, each) - head, gap, cap, rows);
    if (here.width < Math.min(PHONE_READABLE, fit.width)) continue;
    top = Math.max(underBar, each);
    fit = here;
    break;
  }
  // Held sideways the hand stands on the box; upright it follows its heading.
  const headingTop = sideways ? Math.max(underBar, bottom - tall(fit, gap) - head) : top;
  return {
    cards: laid(count, fit, span, headingTop + head, gap),
    box,
    heading: { x: span.left, y: headingTop, width: span.right - span.left, height: head },
  };
}

export interface MulliganBoxParts {
  /** The other seats' line; null alone at the table. */
  readonly seats: Rect | null;
  /** The heading and words, in the box off a phone. */
  readonly head: Rect | null;
  /** The words have a line under the heading rather than beside it. */
  readonly stacked: boolean;
  /** Where a phone's box says the discards stay, where it has room. */
  readonly note: Rect | null;
  readonly guide: Rect | null;
  readonly log: Rect;
  readonly keep: Rect;
  readonly swap: Rect;
}

/** Where everything in the yellow box sits. */
export function mulliganBoxParts(box: Rect, viewport: Rect, others: number, guide: boolean): MulliganBoxParts {
  const phone = isPhoneSetup(viewport);
  const pad = phone ? 8 : 16;
  const left = box.x + pad;
  const inner = box.width - pad * 2;
  const seated = others > 0;
  const gap = phone ? 8 : 10;
  const halves = (y: number, width: number, height: number) => {
    const half = Math.floor((width - gap) / 2);
    return { keep: { x: left, y, width: half, height }, swap: { x: left + half + gap, y, width: half, height } };
  };
  // Guide and Setup log, from the right edge of what is theirs.
  const links = (end: number, y: number, height: number) => {
    const log = { x: end - 96, y, width: 96, height };
    return { log, guide: guide ? { x: log.x - 6 - 68, y, width: 68, height } : null };
  };
  if (phone) {
    const seats = seated ? { x: left, y: box.y + 4, width: inner, height: 30 } : null;
    const top = box.y + 8 + (seated ? PHONE_BOX.seats : 0);
    if (viewport.width > viewport.height) {
      const end = left + inner;
      const linked = links(end, top, 44);
      const start = (linked.guide ?? linked.log).x;
      const width = Math.min(Math.round(inner * 0.62), start - left - gap);
      const noteX = left + width + gap;
      const room = start - noteX - gap;
      return {
        seats,
        head: null,
        stacked: false,
        note: room >= 110 ? { x: noteX, y: top, width: room, height: 44 } : null,
        ...linked,
        ...halves(top, width, 44),
      };
    }
    const linked = links(left + inner, top, 30);
    return {
      seats,
      head: null,
      stacked: false,
      note: { x: left, y: top, width: (linked.guide ?? linked.log).x - left - 8, height: 30 },
      ...linked,
      ...halves(box.y + box.height - 54, inner, 46),
    };
  }
  const stacked = box.height >= BOX.height + BOX.stacked + (seated ? BOX.seats : 0);
  const seats = seated ? { x: left, y: box.y + 10, width: inner, height: 26 } : null;
  const top = box.y + 10 + (seated ? BOX.seats : 0);
  const linked = links(left + inner, top + 5, 30);
  const start = (linked.guide ?? linked.log).x;
  return {
    seats,
    head: { x: left, y: top, width: stacked ? inner : start - left - 12, height: stacked ? 74 : 40 },
    stacked,
    note: null,
    ...linked,
    ...halves(box.y + box.height - 60, inner, 48),
  };
}

/**
 * Where the arrows and the D-pad go from the box's own buttons, where the nearest thing that way is not the answer: up
 * from Mulligan to the small buttons over it, and from those back to the card that was left. Null for every other step.
 */
export function mulliganBoxStep(
  focus: string | null,
  direction: "up" | "down" | "left" | "right",
  cameFrom: string | null,
  rectOf: (key: string) => Rect | undefined,
): string | null {
  const swap = rectOf("confirm");
  const over = (key: string): boolean => {
    const rect = rectOf(key);
    return rect !== undefined && swap !== undefined && rect.y + rect.height <= swap.y;
  };
  if (focus === "confirm" && direction === "up") return over("log") ? "log" : null;
  if ((focus !== "guide" && focus !== "log") || !over(focus)) return null;
  if (direction === "down") return "confirm";
  if (direction === "up") return cameFrom !== null && rectOf(cameFrom) ? cameFrom : null;
  return null;
}
