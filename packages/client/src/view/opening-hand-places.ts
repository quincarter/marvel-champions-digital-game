/**
 * The mulligan on a table of loose cards (#659): the opening hand held as large as it fits, the yellow box that asks
 * under it, and on a phone the heading over the cards. Where they go follows from what the table shows, never from
 * which table it is: between two sides that run down the screen, under two faces at its head, or along the player's own
 * row. Pure.
 */

import { CARD_ASPECT, type BoardLayout, type Rect } from "./layout.js";
import { isPhoneSetup, setupStepPanelRect } from "./setup-table-places.js";

/** The widest a card is drawn, times the Card size setting's factor. */
const WIDEST = 240;
/** One row along the player's row, beside their hero and piles, is taken while its cards are at least this wide. */
const BESIDE_HERO = 128;
/** Narrower than this the cards take the room over them too: a phone's, or a low page's. */
const PHONE_READABLE = 110;
/** Clear of the piles while that costs a card no more than this share of its width. */
const CLEAR_OF_PILES = 0.85;

const BOX = { width: 660, height: 126, edge: 16, seats: 34, stacked: 34 } as const;
/** Under this a box's heading takes a line of its own over the words. */
const STACKED_UNDER = 600;
/** The least room worth standing the words in, beside the heading. */
const WORDS_BESIDE = 150;
/** The heading's row, and where the words start once they have a line of their own under it. */
const HEAD = { row: 40, under: 38 } as const;
/** The most the words may add to a box: a refusal's long reason. */
const MOST_WORDS = 102;
const PHONE_BOX = { portrait: 100, sideways: 60, seats: 38 } as const;
/** A phone's heading over the cards: one line, two with the hero's name, three for a refusal's reason. */
const HEADING = { one: 24, named: 40, refused: 46 } as const;
/** The small buttons: what each is wide, the gap between them, and the press area under every one. */
const LINK = { guide: 68, log: 96, gap: 6, press: 44 } as const;

/** The box's words as the screen measures them, so its size follows the language and not a count of characters. */
export interface BoxText {
  /** The heading's width at its full size. */
  readonly heading: number;
  /** How tall the words wrap to in this width. */
  readonly words: (width: number) => number;
}

const SHORT: BoxText = { heading: 120, words: () => 34 };

/** A small button: what is drawn, and the finger-tall area that presses it. */
export interface Press {
  readonly at: Rect;
  readonly hit: Rect;
}

export interface MulliganBoxParts {
  /** The other seats' line; null alone at the table. */
  readonly seats: Press | null;
  /** The heading, in the box off a phone. */
  readonly head: Rect | null;
  /** The words, beside the heading or on a line of their own under it. */
  readonly words: Rect | null;
  readonly stacked: boolean;
  /** Where a phone's box says the discards stay, where it has room. */
  readonly note: Rect | null;
  readonly guide: Press | null;
  readonly log: Press;
  readonly keep: Rect;
  readonly swap: Rect;
}

export interface OpeningHandPlaces {
  readonly cards: readonly Rect[];
  /** The yellow box, and what is in it. */
  readonly box: Rect;
  readonly parts: MulliganBoxParts;
  /** The ink panel that takes the box's place while the cards move; the hand keeps clear of both. */
  readonly panel: Rect;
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
  /** Whether the box offers the Mission guide. */
  readonly guide?: boolean;
  /** The box's words as measured; left out, two short lines. */
  readonly text?: BoxText;
  /** The last answer was turned down: a phone's heading gives the reason room. */
  readonly refused?: boolean;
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
function setupSpan(input: Pick<OpeningHandInput, "viewport" | "layout">): Span {
  const columns = isPhoneSetup(input.viewport) ? null : columnsOf(input);
  return columns ?? { left: input.viewport.x, right: right(input.viewport) };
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
  const { box, parts } = mulliganBox(input);
  const panel = stepPanel(input);
  // The hand stays put from the deal to the answer, so it keeps clear of whichever of the two stands taller.
  const under = Math.min(box.y, panel.y);
  const held = { box, parts, panel };
  if (isPhoneSetup(input.viewport)) return { ...held, ...phonePlaces(input, under) };
  return { ...held, heading: null, cards: tableCards(input, under) };
}

/** The panel never lies over a side of the table that runs down the screen. */
function stepPanel(input: OpeningHandInput): Rect {
  const full = setupStepPanelRect(input.viewport, input.others);
  if (isPhoneSetup(input.viewport)) return full;
  const span = setupSpan(input);
  const width = Math.min(full.width, span.right - span.left - 8);
  return { ...full, x: Math.round((span.left + span.right - width) / 2), width };
}

function tableCards(input: OpeningHandInput, under: number): Rect[] {
  const { viewport, layout, count } = input;
  const { zones } = layout;
  const scale = Math.max(1, input.cardScale ?? 1);
  const cap = WIDEST * scale;
  const gap = 8;
  const full: Span = { left: viewport.x + 16, right: right(viewport) - 16 };
  const bottom = under - 12;
  const underBar = foot(zones.chrome) + 8;
  const centred = (fit: Fit, span: Span, top: number): Rect[] => {
    const at = top + Math.max(0, (bottom - top - tall(fit, gap)) / 2);
    return laid(count, fit, span, at, gap);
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
    const beside = columns ? [encounter, piles].flatMap((each) => each ?? []) : [];
    const between: Span = {
      left: Math.max(span.left, ...beside.filter(({ x }) => x < middle).map((each) => right(each) + 8)),
      right: Math.min(span.right, ...beside.filter(({ x }) => x > middle).map(({ x }) => x - 8)),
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
  // Over the rest of the table where the row alone leaves nothing to read: a low page, or a team's taller box.
  const over =
    scale > 1 || Math.max(along.width, fitted(count, full, bottom - rowTop, gap, cap, 2).width) < PHONE_READABLE;
  const free = fitted(count, full, bottom - (over ? underBar : rowTop), gap, cap, 2);
  const keeps = over ? along.width >= free.width : along.width >= Math.min(BESIDE_HERO, free.width);
  const fit = keeps ? along : free;
  const span = keeps ? beside : full;
  // Beside the hero it lies in the middle of its row; over the hero's card there is no row left to keep to, and it
  // stands on the box.
  const height = tall(fit, gap);
  const on = keeps && me ? Math.min(me.y + (me.height - height) / 2, bottom - height) : bottom - height;
  const at = Math.max(underBar, on);
  return laid(count, fit, span, at, gap);
}

function phonePlaces(input: OpeningHandInput, under: number): Pick<OpeningHandPlaces, "cards" | "heading"> {
  const { viewport, layout, count, others } = input;
  const { zones } = layout;
  const sideways = viewport.width > viewport.height;
  const gap = 6;
  const span: Span = { left: viewport.x + 8, right: right(viewport) - 8 };
  const usual = others > 0 && !sideways ? HEADING.named : HEADING.one;
  const head = input.refused ? HEADING.refused : usual;
  const bottom = under - 6;
  const underBar = Math.max(foot(zones.chrome), viewport.y + 36) + 2;
  const cap = WIDEST * Math.max(1, input.cardScale ?? 1);
  // Sideways a second row is taken where it makes the cards larger: a hand of ten or more.
  const rows = sideways ? 2 : 3;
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
    heading: { x: span.left, y: headingTop, width: span.right - span.left, height: head },
  };
}

/** The yellow box, sized to what it says, and where everything in it sits. */
function mulliganBox(input: OpeningHandInput): { readonly box: Rect; readonly parts: MulliganBoxParts } {
  const { viewport, others } = input;
  const phone = isPhoneSetup(viewport);
  const sideways = viewport.width > viewport.height;
  const bottom = viewport.y + viewport.height;
  const seated = others > 0;
  const pad = phone ? 8 : 16;
  const gap = phone ? 8 : 10;
  const span = setupSpan(input);
  const width = phone ? viewport.width : Math.min(BOX.width, span.right - span.left - 8);
  const x = phone ? viewport.x : Math.round((span.left + span.right - width) / 2);
  const left = x + pad;
  const inner = width - pad * 2;
  const linked = input.guide ? LINK.log + LINK.gap + LINK.guide : LINK.log;

  // Off a phone the words stand beside the heading where they fit there in its row, else under it.
  const text = input.text ?? SHORT;
  const heading = Math.min(Math.ceil(text.heading), Math.round(inner * 0.42));
  const room = inner - heading - 12 - linked - 12;
  // At a table of several the hero's name stands beside the heading, where the words would have.
  const stacked = !phone && (seated || width < STACKED_UNDER || room < WORDS_BESIDE || text.words(room) > HEAD.row);
  const words = stacked ? Math.min(MOST_WORDS, Math.ceil(text.words(inner))) : 0;
  const extra = stacked ? Math.max(BOX.stacked, words + HEAD.under - HEAD.row) : 0;

  const height = phone
    ? (sideways ? PHONE_BOX.sideways : PHONE_BOX.portrait) + (seated ? PHONE_BOX.seats : 0)
    : BOX.height + (seated ? BOX.seats : 0) + extra;
  const box: Rect = { x, y: bottom - height - (phone ? 0 : BOX.edge), width, height };

  // A small button presses over the empty room above and below it.
  const press = (at: Rect, above = Math.floor((LINK.press - at.height) / 2)): Press => ({
    at,
    hit: { ...at, y: at.y - Math.max(0, above), height: Math.max(LINK.press, at.height) },
  });
  // Guide and Setup log, from the right edge of what is theirs; `above` keeps their press under the seats'.
  const links = (end: number, y: number, tall: number, above: number) => {
    const log = { x: end - LINK.log, y, width: LINK.log, height: tall };
    return {
      log: press(log, above),
      guide: input.guide
        ? press({ x: log.x - LINK.gap - LINK.guide, y, width: LINK.guide, height: tall }, above)
        : null,
    };
  };
  const halves = (y: number, across: number, tall: number) => {
    const half = Math.floor((across - gap) / 2);
    return {
      keep: { x: left, y, width: half, height: tall },
      swap: { x: left + half + gap, y, width: half, height: tall },
    };
  };
  const seats = (y: number, tall: number, above: number): Press | null =>
    seated ? press({ x: left, y, width: inner, height: tall }, above) : null;

  if (phone) {
    const top = box.y + 8 + (seated ? PHONE_BOX.seats : 0);
    const bare = { head: null, words: null, stacked: false, seats: seats(box.y + 4, 30, 8) };
    if (sideways) {
      const small = links(left + inner, top, 44, 0);
      const start = (small.guide ?? small.log).at.x;
      const across = Math.min(Math.round(inner * 0.62), start - left - gap);
      const noteX = left + across + gap;
      const spare = start - noteX - gap;
      const note = spare >= 110 ? { x: noteX, y: top, width: spare, height: 44 } : null;
      return { box, parts: { ...bare, note, ...small, ...halves(top, across, 44) } };
    }
    const small = links(left + inner, top, 30, 6);
    const note = { x: left, y: top, width: (small.guide ?? small.log).at.x - left - 8, height: 30 };
    return { box, parts: { ...bare, note, ...small, ...halves(box.y + box.height - 54, inner, 46) } };
  }

  const top = box.y + 10 + (seated ? BOX.seats : 0);
  const small = links(left + inner, top + 5, 30, 4);
  const start = (small.guide ?? small.log).at.x;
  const head: Rect = stacked
    ? { x: left, y: top, width: start - left - 10, height: HEAD.under }
    : { x: left, y: top, width: heading, height: HEAD.row };
  return {
    box,
    parts: {
      seats: seats(box.y + 10, 26, 9),
      head,
      words: stacked
        ? { x: left, y: top + HEAD.under, width: inner, height: Math.max(BOX.stacked, words) }
        : { x: left + heading + 12, y: top, width: room, height: HEAD.row },
      stacked,
      note: null,
      ...small,
      ...halves(box.y + box.height - 60, inner, 48),
    },
  };
}

/**
 * Where the arrows and the D-pad go from the box's own buttons, where the nearest thing that way is not the answer: up
 * from Mulligan to the small buttons over it, from those to the other seats' line (`seat`, where there is one), and
 * from the topmost back to the card that was left. Null for every other step.
 */
export function mulliganBoxStep(
  focus: string | null,
  direction: "up" | "down" | "left" | "right",
  cameFrom: string | null,
  rectOf: (key: string) => Rect | undefined,
  seat: string | null = null,
): string | null {
  const back = cameFrom !== null && rectOf(cameFrom) ? cameFrom : null;
  if (focus !== null && focus === seat) return direction === "up" ? back : direction === "down" ? "log" : null;
  // Continue stands where the two answers did while a new hand is read (#1827), and is stepped to and from like them.
  const answer = rectOf("confirm") ? "confirm" : "continue";
  const swap = rectOf(answer);
  const over = (key: string): boolean => {
    const rect = rectOf(key);
    return rect !== undefined && swap !== undefined && rect.y + rect.height <= swap.y;
  };
  if (focus === answer && direction === "up") return over("log") ? "log" : null;
  if ((focus !== "guide" && focus !== "log") || !over(focus)) return null;
  if (direction === "down") return answer;
  if (direction === "up") return seat ?? back;
  return null;
}
