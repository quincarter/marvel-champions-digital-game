/**
 * Where the yellow box that asks beside the asking card stands (#659, `asked-box.ts`): on the layout's prompt box
 * above the hand, or across the foot of a phone. It keeps that box's bottom and right edges, is wide enough to read,
 * grows upward with what it says and past its cap scrolls inside. Pure.
 */

import { hit } from "../tokens.js";
import type { PromptRect, Rect } from "./layout.js";

/** The least a box beside the hand is wide: an answer in words beside a picture of the card. */
const LEAST_WIDE = 400;
/** The most of the screen's height the box takes, so the table it asks about stays in view. */
const SHARE_WIDE = 0.64;
const SHARE_FOOT = 0.62;
/** Under this height (a phone held sideways) the box takes all but the title bar, with its buttons beside its title. */
export const SHORT_HEIGHT = 480;
const SHARE_SHORT = 0.9;
/** The same for a pick among the cards of the table, which are its answers. */
const SHARE_PICK = 0.44;
const EDGE = 8;
/** The asking card's picture, in the box beside it and in a question asked on the table: large enough to know it by. */
export const ASKER_SIZE = { wide: { width: 84, height: 118 }, foot: { width: 56, height: 78 } } as const;
export const ASKED_PAD = 10;
export const ASKED_GAP = 6;
/** The least a button at the foot is wide before the row becomes two. */
const LEAST_BUTTON = 104;

export interface AskedAnchor {
  /** The layout's own prompt box, or a phone's foot. */
  readonly corner: PromptRect;
  readonly foot: boolean;
  /** The foot of the title bar: the box never reaches over it. */
  readonly top: number;
  /** What the layout wants read while the box is up (`BoardLayout.questionKeepClear`): the box stands left of it. */
  readonly keepClear?: Rect | null;
  /** How high a hero's forms may stand over the table's sides (`highestOverDrawn`). */
  readonly formsTop?: number;
}

const sameRect = (a: Rect | null | undefined, b: Rect | null | undefined): boolean =>
  a === b || (!!a && !!b && a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height);

/** Whether the table still stands as it did when the box was drawn. */
export const sameAnchor = (a: AskedAnchor, b: AskedAnchor): boolean =>
  a.foot === b.foot &&
  a.top === b.top &&
  a.formsTop === b.formsTop &&
  sameRect(a.corner, b.corner) &&
  sameRect(a.keepClear, b.keepClear);

export interface AskedFrame {
  readonly x: number;
  readonly width: number;
  readonly bottom: number;
  readonly maxHeight: number;
  readonly picture: { readonly width: number; readonly height: number };
  /** The picture stands in a column of its own, with the words and the answers beside it. */
  readonly column: boolean;
  /** A screen with little height (`SHORT_HEIGHT`). */
  readonly short: boolean;
}

export function askedFrame(anchor: AskedAnchor, viewport: { width: number; height: number }): AskedFrame {
  const { corner, foot, top, keepClear } = anchor;
  const short = viewport.height < SHORT_HEIGHT;
  const bottom = Math.min(viewport.height, corner.y + corner.height);
  const width = foot ? corner.width : Math.max(corner.width, Math.min(viewport.width - EDGE * 2, LEAST_WIDE));
  let x = foot
    ? corner.x
    : Math.max(Math.min(EDGE, corner.x), Math.min(corner.x + corner.width, viewport.width) - width);
  const share = Math.round(viewport.height * (short ? SHARE_SHORT : foot ? SHARE_FOOT : SHARE_WIDE));
  const maxHeight = Math.min(bottom - top - EDGE, share);
  const covered =
    !!keepClear &&
    x < keepClear.x + keepClear.width &&
    x + width > keepClear.x &&
    keepClear.y + keepClear.height > bottom - maxHeight;
  if (covered) x = Math.max(EDGE, keepClear.x - EDGE - width);
  return { x, width, bottom, maxHeight, picture: foot ? ASKER_SIZE.foot : ASKER_SIZE.wide, column: !foot, short };
}

/**
 * Where a wide table's pick among its own cards is asked with the asking card pictured: the prompt box, standing clear
 * of what the layout keeps to be read as the box beside a card does, and the height it may grow to.
 */
export function pickCorner(
  anchor: AskedAnchor,
  viewport: { width: number; height: number },
): { corner: PromptRect; cap: number } {
  const { x, width, bottom, maxHeight } = askedFrame(anchor, viewport);
  const cap = Math.min(maxHeight, Math.round(viewport.height * SHARE_PICK));
  const height = Math.min(anchor.corner.height, cap);
  return { corner: { ...anchor.corner, x, y: bottom - height, width, height }, cap };
}

/**
 * Which end of a scrolled box the keys and a pad bring in with the stop `key`, before that stop's own row: what stands
 * over the first answer and under the last is no stop, and is read this way. The asking card's picture (`asker`)
 * stands at the head.
 */
export function endShownWith(route: readonly string[], key: string, asker: string): "top" | "end" | null {
  if (key === asker) return "top";
  const answers = route.filter((stop) => stop !== asker);
  if (key === answers.at(-1)) return "end";
  return key === answers[0] ? "top" : null;
}

/** The buttons at the foot of the box, `count` of them, in one row or two; `height` is what they take. */
export function askedFoot(x: number, width: number, count: number): { rects: Rect[]; height: number } {
  if (count === 0) return { rects: [], height: 0 };
  const inner = width - ASKED_PAD * 2;
  const columns = Math.max(1, Math.min(count, Math.floor((inner + ASKED_GAP) / (LEAST_BUTTON + ASKED_GAP))));
  const rows = Math.ceil(count / columns);
  const rects = Array.from({ length: count }, (_, index) => {
    const row = Math.floor(index / columns);
    // A last row with fewer buttons shares the whole width among them.
    const inRow = Math.min(columns, count - row * columns);
    const each = (inner - ASKED_GAP * (inRow - 1)) / inRow;
    return {
      x: x + ASKED_PAD + (index % columns) * (each + ASKED_GAP),
      y: row * (hit.target + ASKED_GAP),
      width: each,
      height: hit.target,
    };
  });
  return { rects, height: rows * hit.target + (rows - 1) * ASKED_GAP };
}

/** The box as tall as `content` and `foot` need, within its cap, and the part of it that scrolls. */
export function askedBoxRect(frame: AskedFrame, content: number, foot: number): { rect: Rect; scroll: Rect } {
  const around = ASKED_PAD * 2 + (foot > 0 ? foot + ASKED_GAP : 0);
  const height = Math.min(frame.maxHeight, Math.ceil(content) + around);
  const rect = { x: frame.x, y: frame.bottom - height, width: frame.width, height };
  return { rect, scroll: { x: rect.x, y: rect.y + ASKED_PAD, width: rect.width, height: height - around } };
}
