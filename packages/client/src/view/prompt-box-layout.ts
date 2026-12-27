/**
 * Where every part of a mode's prompt box sits (`BoardLayout.prompt`), as a pure function of the box and what the open
 * mode has to say: the title, its lines of words, an X stepper, the choices, the progress count and the buttons.
 *
 * The box is at least its own height and keeps its bottom edge: a mode with more to show grows upward. Its buttons are
 * at the bottom right and the progress at the bottom left, or on a row of its own when both do not fit. With `beside`
 * they stand at the right of the title and the lines instead, in a low box as wide as a phone, over whatever rows the
 * mode adds.
 */

import { hit } from "../tokens.js";
import type { Rect } from "./layout.js";

const PAD = 12;
const EDGE = 8;
const GAP = 8;
const LINE_GAP = 4;
const STEP = 56;
const STEP_VALUE = 84;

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
  /** The buttons stand beside the words, which keep clear of them. */
  readonly beside?: boolean;
  /** Room at the left of the words for a small picture of the card asked about. */
  readonly lead?: number;
}

/** The width a box's words have: all of it, or what buttons `buttonsWidth` wide leave beside them. */
export const promptWordsWidth = (width: number, buttonsWidth = 0, lead = 0): number =>
  width - PAD * 2 - lead - (buttonsWidth > 0 ? buttonsWidth + PAD : 0);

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

export function promptBoxLayout(box: Rect, parts: PromptBoxParts): PromptBoxLayout {
  const inner = box.width - PAD * 2;
  const count = parts.options?.count ?? 0;
  const note = parts.options?.note ?? 0;
  const columns =
    count > 0 ? Math.max(1, Math.min(count, Math.floor((inner + GAP) / (parts.options!.minWidth + GAP)))) : 0;
  const optionRows = columns > 0 ? Math.ceil(count / columns) : 0;
  const optionRow = hit.target + note + GAP;
  const beside = parts.beside === true;

  const gaps = GAP * Math.max(0, parts.buttons.length - 1);
  const wanted = parts.buttons.reduce((sum, width) => sum + width, 0);
  const shrink = wanted > 0 ? Math.min(1, (inner - gaps) / wanted) : 1;
  const widths = parts.buttons.map((width) => Math.floor(width * shrink));
  const buttonsWidth = widths.reduce((sum, width) => sum + width, 0) + gaps;
  const progress = parts.progress ?? 0;
  const ownRow = progress > 0 && buttonsWidth > 0 && progress + GAP + buttonsWidth > inner;
  const footer = (parts.buttons.length > 0 || progress > 0 ? hit.target : 0) + (ownRow ? hit.target : 0);

  const words = parts.lines.reduce((sum, height) => sum + height + LINE_GAP, 0);
  const rows = (parts.stepper ? hit.target + GAP : 0) + optionRows * optionRow;
  const head = EDGE + parts.title + LINE_GAP + words + EDGE;
  const content = beside
    ? Math.max(head, hit.target + EDGE * 2) + rows
    : head + rows + (footer > 0 ? LINE_GAP + footer : 0);
  const height = Math.max(box.height, Math.ceil(content));
  const rect: Rect = { x: box.x, y: box.y + box.height - height, width: box.width, height };

  const left = rect.x + PAD;
  const lead = parts.lead ?? 0;
  let y = rect.y + EDGE;
  const row = (size: number, gap: number): Rect => {
    const width = promptWordsWidth(box.width, beside ? buttonsWidth : 0, lead);
    const placed = { x: left + lead, y, width, height: size };
    y += size + gap;
    return placed;
  };
  const title = row(parts.title, LINE_GAP);
  const lines = parts.lines.map((size) => row(size, LINE_GAP));

  if (beside) y = rect.y + rect.height - rows;

  let stepper: PromptBoxLayout["stepper"] = null;
  if (parts.stepper) {
    const at = (x: number, width: number): Rect => ({ x, y, width, height: hit.target });
    // A narrow box takes the room from the value, not from the two buttons.
    const value = Math.min(STEP_VALUE, inner - STEP * 2 - GAP * 2);
    stepper = {
      less: at(left, STEP),
      value: at(left + STEP + GAP, value),
      more: at(left + STEP + value + GAP * 2, STEP),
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

  const footerTop = beside ? rect.y + (rect.height - rows - hit.target) / 2 : rect.y + rect.height - EDGE - hit.target;
  let x = rect.x + rect.width - PAD - buttonsWidth;
  const buttons = widths.map((width) => {
    const placed = { x, y: footerTop, width, height: hit.target };
    x += width + GAP;
    return placed;
  });
  const progressRect: Rect | null =
    progress > 0
      ? {
          x: left,
          y: ownRow ? footerTop - hit.target : footerTop,
          width: ownRow || buttonsWidth === 0 ? inner : inner - buttonsWidth - GAP,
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
