/**
 * The hand held large over a table of loose cards (#659), for a pick made from it: one row of cards that scrolls
 * sideways where it does not fit, and a panel with the words and the answers. What the player weighs the pick against
 * (every engaged minion's health, the villain's) stays in sight over the cards. Pure.
 */

import { hit } from "../tokens.js";
import { ASKED_GAP, ASKED_PAD, askedFoot, ASKER_SIZE } from "./asked-box-layout.js";
import { hitRectAround } from "./hit-rect.js";
import { CARD_ASPECT, type Rect } from "./layout.js";
import { isPhoneSetup, setupPanelParts, setupPanelRect } from "./setup-table-places.js";

/** The narrowest a card is ever drawn: a full table on a small phone leaves no more room than this. */
export const LEAST_WIDTH = { phone: 64, wider: 72 } as const;
/** Narrower than this the whole hand is no longer shown at once: the row scrolls, its cards larger. */
const WHOLE_WIDTH = { phone: 84, wider: 72 } as const;
/** One readable row between the hero's card and the piles comes before the whole width of the screen. */
const BESIDE_WIDTH = 96;
/** The widest a card is drawn: in a row that shows whole, and in one that scrolls. */
const WIDEST = { phone: 116, wider: 170 } as const;
const WIDEST_SCROLLING = { phone: 116, wider: 150 } as const;
const GAP = 8;
const EDGE = 8;
/** Between the cards and what they stay clear of above, and the panel below. */
const CLEAR = 5;
/** What is written under each card of a row whose cards say more than their faces do, the gap over it included. */
export const HELD_CAPTION = 50;
/** How much of the card at a scrolling row's end shows, so it is seen to go on. */
const PEEK = { least: 0.25, most: 0.75 } as const;

/** A phone's panel: a line for the title and the way back, and the answers. Held sideways it gives up some height. */
const PHONE_PANEL = { least: 82, height: 100, roomy: 168, sidewaysWidth: 0.46 } as const;
/** With a way back over the answers, or a card's question there, the least panel holds a full press area for each. */
const ASKED_LEAST = hit.target * 2;
/**
 * The peek control at the end of the answers' row. Off a phone it is wide enough for its key or pad glyph beside the
 * words, or the glyph hangs over the panel's.
 */
const PEEK_WIDTH = { phone: 84, wider: 188 } as const;
const PHONE_BACK = { width: 92, height: 34 } as const;
/**
 * The yellow box in its corner, of the parts of the one beside a card (`asked-box-layout.ts`): under a title of two
 * lines, the asking card beside the words, the answers, and the ways out of it.
 */
const CORNER_TITLE = 36;
const CORNER_HEIGHT = ASKED_PAD * 2 + CORNER_TITLE + ASKER_SIZE.wide.height + ASKED_GAP * 3 + hit.target * 2;

export interface HeldHandInput {
  readonly viewport: Rect;
  /** The hero's own card on the table, and the player's piles, where the hand keeps clear of them. */
  readonly hero: Rect | null;
  readonly piles: Rect | null;
  readonly count: number;
  /** The Card size setting's factor. */
  readonly cardScale?: number;
  /**
   * A table with a side each for the hero and the villain, by where each one's name and health stand: those stay clear
   * of the cards. A phone has them above the hand, so they are not asked about there.
   */
  readonly sides?: { readonly hero: Rect; readonly villain: Rect } | null;
  /** What the cards stand under wherever they can: each engaged minion, and the villain's health. */
  readonly inSight?: readonly Rect[];
  /** The same for as long as the cards stay large by it: the hero's health. */
  readonly inSightIfRoom?: readonly Rect[];
  /** Each card has words under it (`HELD_CAPTION`). */
  readonly captions?: boolean;
  /** The panel says a card's own question, with its picture: on a phone it takes more lines than a discard's. */
  readonly roomy?: boolean;
  /** The panel has a way back over its answers, a second row of buttons. */
  readonly back?: boolean;
  /**
   * The cards came out of a pile, and the hand keeps its place: the table's own yellow box asks, in its corner, and the
   * cards stand over the hand (`floor`).
   */
  readonly corner?: { readonly x: number; readonly width: number; readonly bottom: number; readonly floor: number };
}

export interface HeldHand {
  readonly cards: readonly Rect[];
  /** The panel with the words and the buttons: under the cards, or beside them on a phone held sideways. */
  readonly panel: Rect;
  /** The window a row that is wider than it scrolls in; null where every card shows whole. */
  readonly row: Rect | null;
}

interface Span {
  readonly left: number;
  readonly right: number;
}

export function heldHand(input: HeldHandInput): HeldHand {
  const { viewport } = input;
  // Its own look whatever width a docked log leaves the table, which on a tablet may be a phone's.
  if (input.corner) return cornered(input, input.corner);
  const whole: Span = { left: viewport.x + EDGE, right: viewport.x + viewport.width - EDGE };
  const foot = viewport.y + viewport.height;
  if (isPhoneSetup(viewport)) {
    const tallestPanel = input.roomy ? PHONE_PANEL.roomy : PHONE_PANEL.height;
    if (viewport.width > viewport.height) {
      const width = Math.round(viewport.width * PHONE_PANEL.sidewaysWidth);
      const over = footOf(input.inSight, { left: viewport.x, right: viewport.x + width });
      const least = input.roomy || input.back ? ASKED_LEAST : PHONE_PANEL.least;
      const height = clamp(least, foot - over - CLEAR, tallestPanel);
      const panel = { x: viewport.x, y: foot - height, width, height };
      return { ...rowOf(input, { left: panel.x + width + EDGE, right: whole.right }, foot - CLEAR), panel };
    }
    const panel = { ...viewport, y: foot - tallestPanel, height: tallestPanel };
    return { ...rowOf(input, whole, panel.y - CLEAR), panel };
  }
  const panel = setupPanelRect(viewport);
  return { ...rowOf(input, spanOf(input, whole), panel.y - 12), panel };
}

/** Between the hero's card and the piles, or the two sides, where the cards fit there; else the whole width. */
function spanOf(input: HeldHandInput, whole: Span): Span {
  const { viewport, count, sides, hero, piles } = input;
  const middle = viewport.x + viewport.width / 2;
  const beside: Span = sides
    ? { left: sides.hero.x + sides.hero.width + EDGE, right: sides.villain.x - EDGE }
    : {
        left: hero && hero.x < middle ? Math.max(whole.left, hero.x + hero.width + EDGE * 2) : whole.left,
        right: piles && piles.x > middle ? piles.x - EDGE * 2 : whole.right,
      };
  return fitted(beside, count) >= (sides ? LEAST_WIDTH.wider : BESIDE_WIDTH) ? beside : whole;
}

/** The yellow box in its corner, and the cards over the hand beside it, or over the box where they need the width. */
function cornered(input: HeldHandInput, corner: NonNullable<HeldHandInput["corner"]>): HeldHand {
  const { viewport } = input;
  const panel = { x: corner.x, y: corner.bottom - CORNER_HEIGHT, width: corner.width, height: CORNER_HEIGHT };
  const span = spanOf(input, { left: viewport.x + EDGE, right: viewport.x + viewport.width - EDGE });
  const placed = rowOf(input, span, corner.floor);
  const last = placed.row ?? placed.cards.at(-1);
  if (!last || corner.floor <= panel.y || last.x + last.width <= panel.x - EDGE) return { ...placed, panel };
  const beside = rowOf(input, { ...span, right: Math.min(span.right, panel.x - EDGE) }, corner.floor);
  if (!beside.row && beside.cards[0]!.width >= BESIDE_WIDTH) return { ...beside, panel };
  // Too narrow beside it to read, or to see more than one: they stand over the box instead, with the whole span.
  const over = rowOf(input, span, panel.y - EDGE);
  const width = beside.cards[0]!.width;
  const shows = beside.row === null || beside.row.width >= width * 2;
  return { ...(shows && over.cards[0]!.width < Math.min(WHOLE_WIDTH.phone, width) ? beside : over), panel };
}

const clamp = (low: number, value: number, high: number): number => Math.max(low, Math.min(high, value));

/** The width of `count` cards that share a span. */
const fitted = (span: Span, count: number): number => (span.right - span.left - GAP * (count - 1)) / Math.max(1, count);

/** The lowest foot among `rects` that stand over the span; the top of the screen with none. */
const footOf = (rects: readonly Rect[] | undefined, span: Span): number =>
  Math.max(
    0,
    ...(rects ?? [])
      .filter((rect) => rect.x < span.right && rect.x + rect.width > span.left)
      .map((r) => r.y + r.height),
  );

/** One row in `span`, standing on `foot` with any words under the cards. */
function rowOf(input: HeldHandInput, span: Span, foot: number): Pick<HeldHand, "cards" | "row"> {
  const { viewport, count } = input;
  const bottom = input.captions ? foot - HELD_CAPTION : foot;
  const size = !input.corner && isPhoneSetup(viewport) ? "phone" : "wider";
  const least = LEAST_WIDTH[size];
  // The hand keeps to the player's half of the table; a phone held sideways has no lower half.
  const above = viewport.y + viewport.height * (size === "phone" && viewport.width > viewport.height ? 0.14 : 0.3);
  const byHeight = (over: number): number => Math.floor((bottom - Math.max(above, over)) * CARD_ASPECT);
  const must = footOf(input.inSight, span) + CLEAR;
  const all = byHeight(Math.max(must, footOf(input.inSightIfRoom, span) + CLEAR));
  const tallest = all >= WHOLE_WIDTH.phone ? all : byHeight(must);
  const byWidth = Math.floor(fitted(span, count));
  const scale = Math.max(1, input.cardScale ?? 1);
  const scrolls = byWidth < Math.min(WHOLE_WIDTH[size], Math.max(least, tallest));
  const width = scrolls
    ? peeking(span.right - span.left, least, Math.max(least, Math.min(WIDEST_SCROLLING[size], tallest)))
    : Math.max(least, Math.min(WIDEST[size] * scale, byWidth, tallest));
  const height = Math.round(width / CARD_ASPECT);
  const long = count * width + (count - 1) * GAP;
  const left = scrolls ? span.left : Math.round((span.left + span.right - long) / 2);
  const cards = Array.from({ length: count }, (_, i) => ({
    x: left + i * (width + GAP),
    y: bottom - height,
    width: Math.floor(width),
    height,
  }));
  const row = scrolls ? { x: span.left, y: bottom - height, width: span.right - span.left, height } : null;
  return { cards, row };
}

/** The widest card up to `most` that leaves part of another showing at the row's end; `most` where none does. */
function peeking(room: number, least: number, most: number): number {
  for (let width = most; width >= least; width--) {
    const shown = (room % (width + GAP)) / width;
    if (shown >= PEEK.least && shown <= PEEK.most) return width;
  }
  return most;
}

export interface HeldButtons {
  /** Across what the asking card's text is set, under the words. */
  readonly cardText: { readonly x: number; readonly width: number };
  readonly title: Rect;
  readonly titleLines: number;
  readonly words: Rect;
  readonly wordLines: number;
  readonly confirm: Rect;
  readonly decline: Rect | null;
  /** The way back (Nevermind), beside the title. */
  readonly back: Rect | null;
  /** The asking card's picture, before the title and the words; null with none to show. */
  readonly source: Rect | null;
  /** PEEK AT TABLE, after the answers; null where the table stays in sight. */
  readonly peek: Rect | null;
  /** Each button's press area, a full target tall where its drawn rect is shorter; none overlaps another. */
  readonly press: {
    readonly confirm: Rect;
    readonly decline: Rect | null;
    readonly back: Rect | null;
    readonly peek: Rect | null;
  };
}

/** A line of the panel's words. */
const LINE = 16;
/**
 * The least height for the asking card's picture under a phone's two-line title: what it has beside a one-line title on
 * a panel just past a discard's. Shorter, and the title keeps to one line with the picture beside it.
 */
const PICTURE_UNDER = 53;

/**
 * A card's question on a panel too short for that (a full table, a phone held sideways): the title still has two lines,
 * smaller, over one line of words and buttons that give up some height.
 */
const SHORT = { title: 30, words: 13, commit: 32 } as const;

/** Where the panel's words and buttons stand: on a phone under one another, elsewhere as the mulligan's. */
export function heldButtons(
  panel: Rect,
  viewport: Rect,
  has: { decline: boolean; back: boolean; source?: boolean; peek?: boolean; corner?: boolean },
): HeldButtons {
  if (has.corner) return cornerButtons(panel, has);
  const phone = isPhoneSetup(viewport);
  const parts = phone
    ? phoneParts(panel, has.back, has.source ?? false)
    : largeParts(panel, viewport, has.back, has.source ?? false);
  const { commit } = parts;
  const peekWidth = has.peek ? PEEK_WIDTH[phone ? "phone" : "wider"] : 0;
  const answers = commit.width - (has.peek ? peekWidth + GAP : 0);
  const half = has.decline ? Math.floor((answers - GAP) / 2) : answers;
  const left = { ...commit, width: half };
  const right = { ...commit, x: commit.x + half + GAP, width: half };
  // As the mulligan has them: on a phone "keep" is on the left.
  const swapped = has.decline && phone;
  const confirm = swapped ? right : left;
  const decline = has.decline ? (swapped ? left : right) : null;
  const peek = has.peek ? { ...commit, x: commit.x + commit.width - peekWidth, width: peekWidth } : null;
  // A phone's panel is one column: the way back presses in its top band, the answers in its bottom one.
  const band = (y: number): Rect => (phone ? { ...panel, y, height: hit.target } : panel);
  const answersTop = Math.min(commit.y, panel.y + panel.height - hit.target);
  const answerBand = phone ? { ...panel, y: answersTop, height: panel.y + panel.height - answersTop } : panel;
  // A phone's two bands never meet, so only the buttons beside a button bound it there.
  const row = [confirm, decline, peek].filter((other): other is Rect => other !== null);
  const others = phone || !parts.back ? row : [...row, parts.back];
  const answerPress = (rect: Rect): Rect =>
    hitRectAround(
      rect,
      hit.target,
      answerBand,
      others.filter((other) => other !== rect),
    );
  const press = {
    confirm: answerPress(confirm),
    decline: decline && answerPress(decline),
    peek: peek && answerPress(peek),
    back: parts.back && hitRectAround(parts.back, hit.target, band(panel.y), phone ? [] : row),
  };
  // The asking card stands before the words, down to the answers; before the title too, but not where a phone's long
  // title takes two lines of its own.
  const top = "pictureTop" in parts ? parts.pictureTop : parts.titleOver ? parts.words.y : parts.title.y;
  const tall = has.source ? Math.max(0, Math.min(commit.y - 4, press.confirm.y) - top) : 0;
  const source = has.source ? { x: parts.title.x, y: top, width: Math.floor(tall * CARD_ASPECT), height: tall } : null;
  const after = (rect: Rect): Rect =>
    source ? { ...rect, x: rect.x + source.width + GAP, width: rect.width - source.width - GAP } : rect;
  const text = after("cardTextWidth" in parts ? { ...parts.words, width: parts.cardTextWidth } : parts.words);
  return {
    source,
    cardText: { x: text.x, width: text.width },
    title: parts.titleOver ? parts.title : after(parts.title),
    titleLines: parts.titleLines,
    words: after(parts.words),
    wordLines: parts.wordLines,
    confirm,
    decline,
    back: parts.back,
    peek,
    press,
  };
}

function cornerButtons(
  panel: Rect,
  has: { decline: boolean; back: boolean; source?: boolean; peek?: boolean },
): HeldButtons {
  const x = panel.x + ASKED_PAD;
  const width = panel.width - ASKED_PAD * 2;
  const title = { x, y: panel.y + ASKED_PAD, width, height: CORNER_TITLE };
  const y = title.y + title.height + ASKED_GAP;
  const source = has.source ? { x, y, ...ASKER_SIZE.wide } : null;
  const left = source ? source.width + ASKED_PAD : 0;
  const words = { x: x + left, y, width: width - left, height: ASKER_SIZE.wide.height };
  const answersAt = y + ASKER_SIZE.wide.height + ASKED_GAP;
  const row = (top: number, count: number): Rect[] =>
    askedFoot(panel.x, panel.width, count).rects.map((rect) => ({ ...rect, y: top + rect.y }));
  const answers = row(answersAt, has.decline ? 2 : 1);
  const ways = row(answersAt + hit.target + ASKED_GAP, Number(has.back) + Number(has.peek ?? false));
  const buttons = {
    confirm: answers[0]!,
    decline: answers[1] ?? null,
    back: has.back ? ways[0]! : null,
    peek: has.peek ? ways.at(-1)! : null,
  };
  return {
    source,
    cardText: { x: words.x, width: words.width },
    title,
    titleLines: 2,
    words,
    // The count, and who asks; the card's own text takes the rest.
    wordLines: 2,
    ...buttons,
    press: buttons,
  };
}

/** How far a card's question moves its title and words up the panel, for two lines of the card under them. */
const CARD_TEXT_LIFT = 12;

function largeParts(panel: Rect, viewport: Rect, hasBack: boolean, asked: boolean) {
  const { title, words, wordLines, links, commit } = setupPanelParts(panel, viewport, hasBack ? 1 : 0);
  const lift = asked ? CARD_TEXT_LIFT : 0;
  const up = (rect: Rect): Rect => ({ ...rect, y: rect.y - lift });
  return {
    title: up(title),
    titleOver: false,
    titleLines: 1,
    // Lifted, the count stands beside the way back, so it keeps the title's width; the card's text, under both, has
    // the panel's.
    words: asked ? { ...up(words), width: title.width } : words,
    cardTextWidth: words.width,
    wordLines,
    commit,
    back: links[0] ?? null,
    pictureTop: title.y,
  };
}

function phoneParts(panel: Rect, hasBack: boolean, asked: boolean) {
  const x = panel.x + 10;
  const width = panel.width - 20;
  const top = panel.y + 7;
  const inner = hasBack ? width - PHONE_BACK.width - GAP : width;
  const commit = Math.min(44, panel.height - PHONE_BACK.height - 15);
  // A tall panel gives a long title two lines and the words the whole width under the way back. Elsewhere the title has
  // one line, and the words what is left under it, which on a discard's panel is one line.
  const commitY = panel.y + panel.height - commit - 5;
  const underY = top + PHONE_BACK.height + 2;
  const twoLines = commitY - 4 - underY >= PICTURE_UNDER;
  const back = hasBack ? { x: x + width - PHONE_BACK.width, y: top, ...PHONE_BACK } : null;
  if (asked && !twoLines) {
    const height = clamp(SHORT.commit, panel.height - SHORT.title - SHORT.words - 7, 44);
    const y = panel.y + panel.height - height - 5;
    const titleY = panel.y + 2;
    const under = titleY + SHORT.title;
    const count = Math.max(1, Math.floor((y - under) / LINE));
    return {
      title: { x, y: titleY, width: inner, height: SHORT.title },
      titleOver: false,
      titleLines: 2,
      words: { x, y: under, width: inner, height: Math.min(count * LINE, y - under) },
      wordLines: count,
      back,
      commit: { x, y, width, height },
    };
  }
  const wordsY = twoLines ? underY : top + 19;
  const lines = Math.max(1, Math.floor((commitY - 2 - wordsY) / LINE));
  return {
    title: { x, y: top - 2, width: inner, height: twoLines ? PHONE_BACK.height : 20 },
    titleOver: twoLines,
    titleLines: twoLines ? 2 : 1,
    words: { x, y: wordsY, width: twoLines ? width : inner, height: lines * LINE },
    wordLines: lines,
    back,
    commit: { x, y: commitY, width, height: commit },
  };
}
