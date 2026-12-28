/**
 * Where every part of a mode's prompt box sits (`BoardLayout.prompt`), as a pure function of the box and what the open
 * mode has to say: the title, its lines of words, an X stepper, the choices, the progress count and the buttons.
 *
 * The box is at least its own height and keeps its bottom edge: a mode with more to show grows upward. Its buttons are
 * at the bottom right and the progress at the bottom left, or on a row of its own when both do not fit. A box as wide
 * as a row (`ROW_WIDTH`) stands its words and its progress and buttons side by side, so it stays short.
 */

import { hit } from "../tokens.js";
import type { PromptRect, Rect } from "./layout.js";

const PAD = 12;
const EDGE = 8;
const GAP = 8;
const LINE_GAP = 4;
const STEP = 56;
const STEP_VALUE = 84;
/** The stepper's buttons and the least its value may be, where the progress count shares its row. */
const SHARED_STEP = hit.target;
const SHARED_VALUE = 36;
/** From this width the box is a row: the words on the left, the progress and the buttons on the right. */
const ROW_WIDTH = 600;

export interface PromptBoxParts {
  /** The title's drawn height. */
  readonly title: number;
  /** Each line of words' drawn height, top down. */
  readonly lines: readonly number[];
  readonly stepper?: boolean;
  /** The choices: how many, the least width one may have, and the height of the note under each (0: none). */
  readonly options?: { readonly count: number; readonly minWidth: number; readonly note: number };
  /** The width the progress count and its pips need; 0 or left out: none. */
  readonly progress?: number;
  /** The wanted width of each button at the foot, left to right. */
  readonly buttons: readonly number[];
}

export interface PromptBoxLayout {
  readonly rect: Rect;
  readonly title: Rect;
  readonly lines: readonly Rect[];
  readonly stepper: { readonly less: Rect; readonly value: Rect; readonly more: Rect } | null;
  readonly options: readonly Rect[];
  readonly notes: readonly Rect[];
  readonly progress: Rect | null;
  readonly buttons: readonly Rect[];
}

const sum = (widths: readonly number[]): number =>
  widths.reduce((total, width) => total + width, 0) + GAP * Math.max(0, widths.length - 1);

/** What the progress and the buttons take beside the words of a row, the space before them included. */
const rowSide = (width: number, progress: number, buttons: readonly number[]): number => {
  if (width < ROW_WIDTH) return 0;
  const side = sum([...(progress > 0 ? [progress] : []), ...buttons]);
  return side > 0 ? side + PAD : 0;
};

/** The width the title, the lines and the choices of a box this wide are wrapped to. */
export const promptWordsWidth = (width: number, progress: number, buttons: readonly number[]): number =>
  width - PAD * 2 - rowSide(width, progress, buttons);

/**
 * The box a question moves to when `height`, what it needs in `box`, is more than it has: as wide as the box may
 * spread (`PromptRect.reach`), on the same bottom edge and only as tall as its words. Null when the box stays. Only for
 * a question that does not use the hand (a choice, a target), which the wider box lies over.
 */
export function spreadBox(box: PromptRect, height: number): Rect | null {
  const { reach } = box;
  if (reach === undefined || reach >= box.x || height <= box.height) return null;
  return { x: reach, y: box.y + box.height, width: box.x + box.width - reach, height: 0 };
}

export function promptBoxLayout(box: Rect, parts: PromptBoxParts): PromptBoxLayout {
  const isRow = box.width >= ROW_WIDTH;
  const inner = promptWordsWidth(box.width, parts.progress ?? 0, parts.buttons);
  const full = box.width - PAD * 2;
  const count = parts.options?.count ?? 0;
  const note = parts.options?.note ?? 0;
  const columns =
    count > 0 ? Math.max(1, Math.min(count, Math.floor((inner + GAP) / (parts.options!.minWidth + GAP)))) : 0;
  const optionRows = columns > 0 ? Math.ceil(count / columns) : 0;
  const optionRow = hit.target + note + GAP;

  const gaps = GAP * Math.max(0, parts.buttons.length - 1);
  const wanted = parts.buttons.reduce((sum, width) => sum + width, 0);
  const shrink = wanted > 0 ? Math.min(1, (full - gaps) / wanted) : 1;
  const widths = parts.buttons.map((width) => Math.floor(width * shrink));
  const buttonsWidth = widths.reduce((sum, width) => sum + width, 0) + gaps;
  const progress = parts.progress ?? 0;
  const crowded = !isRow && progress > 0 && buttonsWidth > 0 && progress + GAP + buttonsWidth > inner;
  // Where the count would need a row of its own and there is a stepper, it stands beside the stepper instead.
  const shares = crowded && parts.stepper === true && inner >= SHARED_STEP * 2 + SHARED_VALUE + progress + GAP * 3;
  const ownRow = crowded && !shares;
  const foot = parts.buttons.length > 0 || progress > 0 ? hit.target : 0;
  const footer = isRow ? 0 : foot + (ownRow ? hit.target : 0);

  const words = parts.lines.reduce((sum, height) => sum + height + LINE_GAP, 0);
  const content =
    EDGE +
    parts.title +
    LINE_GAP +
    words +
    (parts.stepper ? hit.target + GAP : 0) +
    optionRows * optionRow +
    (footer > 0 ? LINE_GAP + footer : 0) +
    EDGE;
  const height = Math.max(box.height, Math.ceil(content), isRow ? foot + EDGE * 2 : 0);
  const rect: Rect = { x: box.x, y: box.y + box.height - height, width: box.width, height };

  const left = rect.x + PAD;
  let y = rect.y + EDGE;
  const row = (size: number, gap: number): Rect => {
    const placed = { x: left, y, width: inner, height: size };
    y += size + gap;
    return placed;
  };
  const title = row(parts.title, LINE_GAP);
  const lines = parts.lines.map((size) => row(size, LINE_GAP));

  let stepper: PromptBoxLayout["stepper"] = null;
  const stepperTop = y;
  if (parts.stepper) {
    const step = shares ? SHARED_STEP : STEP;
    const room = shares ? inner - progress - GAP : inner;
    const at = (x: number, width: number): Rect => ({ x, y, width, height: hit.target });
    // A narrow box takes the room from the value, not from the two buttons.
    const value = Math.min(STEP_VALUE, room - step * 2 - GAP * 2);
    stepper = {
      less: at(left, step),
      value: at(left + step + GAP, value),
      more: at(left + step + value + GAP * 2, step),
    };
    y += hit.target + GAP;
  }

  const optionWidth = columns > 0 ? (inner - GAP * (columns - 1)) / columns : 0;
  const options = Array.from({ length: count }, (_, index) => ({
    x: left + (index % columns) * (optionWidth + GAP),
    y: y + Math.floor(index / columns) * optionRow,
    width: optionWidth,
    height: hit.target,
  }));
  const notes = note > 0 ? options.map((option) => ({ ...option, y: option.y + option.height + 2, height: note })) : [];

  const footerTop = rect.y + rect.height - EDGE - hit.target;
  let x = rect.x + rect.width - PAD - buttonsWidth;
  const buttons = widths.map((width) => {
    const placed = { x, y: footerTop, width, height: hit.target };
    x += width + GAP;
    return placed;
  });
  const progressRect: Rect | null = shares
    ? { x: rect.x + rect.width - PAD - progress, y: stepperTop, width: progress, height: hit.target }
    : progress > 0
      ? {
          x: isRow ? rect.x + rect.width - PAD - sum([progress, ...widths]) : left,
          y: ownRow ? footerTop - hit.target : footerTop,
          width: isRow ? progress : ownRow || buttonsWidth === 0 ? inner : inner - buttonsWidth - GAP,
          height: hit.target,
        }
      : null;

  return { rect, title, lines, stepper, options, notes, progress: progressRect, buttons };
}

/** The most pips a payment shows; a dearer or open-ended cost reads as its count alone. */
export const PROMPT_PIPS_MAX = 6;

/** How many pips a cost of `required`, printed as `requiredLabel`, gets: none unless it is a plain small number. */
export const promptPips = (required: number, requiredLabel: string): number =>
  requiredLabel === String(required) && required <= PROMPT_PIPS_MAX ? required : 0;
