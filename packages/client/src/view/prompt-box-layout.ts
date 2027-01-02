/**
 * Where every part of a mode's prompt box sits (`BoardLayout.prompt`), as a pure function of the box and what the open
 * mode has to say: the title, its lines of words, an X stepper, the choices, the progress count and the buttons.
 *
 * The box is at least its own height and keeps its bottom edge: a mode with more to show grows upward. Its buttons are
 * at the bottom right and the progress at the bottom left, or on a row of its own when both do not fit. A box as wide
 * as a row (`ROW_WIDTH`) stands its words and its progress and buttons side by side, so it stays short. With `beside`
 * they stand at the right of the title and the lines instead, in a low box as wide as a phone, over whatever rows the
 * mode adds.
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
/** A compact box's edge, and the height of a count on a row of its own, which nothing presses. */
const COMPACT_EDGE = 4;
const COUNT_ROW = 28;
/** The least a single choice keeps where the mode's own row stands beside it. */
const CHOICE_WITH_STRIP = 180;
/** The least width of a choice that stands beside the count, and of a button wide enough to take its own row. */
const CHOICE_BESIDE = 96;
const STACK_FROM = 200;
/** From this width the box is a row: the words on the left, the progress and the buttons on the right. */
export const ROW_WIDTH = 600;

export interface PromptBoxParts {
  /** The title's drawn height. */
  readonly title: number;
  /** Each line of words' drawn height, top down. */
  readonly lines: readonly number[];
  readonly stepper?: boolean;
  /** How tall a row of the mode's own over the stepper (a payment's cards) is across the width it gets. */
  readonly strip?: (width: number) => number;
  /**
   * The width that row would like. With it, a box with its buttons `beside` stands the row beside its stepper, or its
   * one choice, rather than over them: a phone has no height for both.
   */
  readonly stripWanted?: number;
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
  /** The picture's height, where the words beside it may not take as much: the box grows to hold it. */
  readonly leadHeight?: number;
  /** What the count and the buttons can do with, taken before the count gets a row of its own. */
  readonly least?: { readonly progress: number; readonly buttons: readonly number[] };
  /**
   * A box that may not grow closes up: less room round its parts and a lower count row. With `title` the count, `progress`
   * wide, stands beside the title instead.
   */
  readonly compact?: { readonly title?: boolean };
}

export interface PromptBoxLayout {
  readonly rect: Rect;
  readonly title: Rect;
  readonly lines: readonly Rect[];
  readonly stepper: { readonly less: Rect; readonly value: Rect; readonly more: Rect } | null;
  readonly strip: Rect | null;
  readonly options: readonly Rect[];
  readonly notes: readonly Rect[];
  readonly progress: Rect | null;
  readonly buttons: readonly Rect[];
  /** The count and the buttons took their least widths (`PromptBoxParts.least`). */
  readonly tight: boolean;
}

const sum = (widths: readonly number[]): number =>
  widths.reduce((total, width) => total + width, 0) + GAP * Math.max(0, widths.length - 1);

/** What the progress and the buttons take beside the words of a row, the space before them included. */
const rowSide = (width: number, progress: number, buttons: readonly number[]): number => {
  if (width < ROW_WIDTH) return 0;
  const side = sum([...(progress > 0 ? [progress] : []), ...buttons]);
  return side > 0 ? side + PAD : 0;
};

/**
 * The width the title and the lines of a box this wide are wrapped to: all of it, or what a row's count and buttons, or
 * the buttons `beside` the words, leave. `lead` is the room a small picture takes at their left.
 */
export const promptWordsWidth = (
  width: number,
  progress: number,
  buttons: readonly number[],
  { beside = false, lead = 0 }: { readonly beside?: boolean; readonly lead?: number } = {},
): number => {
  const side = !beside ? rowSide(width, progress, buttons) : buttons.length > 0 ? sum(buttons) + PAD : 0;
  return width - PAD * 2 - lead - side;
};

/**
 * `spreadBox` for a question drawn again while it stands: one that has spread stays spread, so a shorter or later answer
 * never moves it back under the pointer.
 */
export const spreadHeld = (box: PromptRect, height: number, spread: boolean): Rect | null =>
  spreadBox(box, spread ? Infinity : height);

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

/** What a row `height` tall under the words adds to a box. */
export const stripRowOf = (height: number): number => (height > 0 ? height + GAP : 0);

export function promptBoxLayout(box: Rect, parts: PromptBoxParts): PromptBoxLayout {
  const beside = parts.beside === true;
  const lead = parts.lead ?? 0;
  const isRow = !beside && box.width >= ROW_WIDTH;
  const full = box.width - PAD * 2;
  const count = parts.options?.count ?? 0;
  const note = parts.options?.note ?? 0;
  const onTitle = parts.compact?.title === true;
  const edge = parts.compact ? COMPACT_EDGE : EDGE;
  let progress = parts.progress ?? 0;
  let wantedButtons = parts.buttons;
  // Beside its buttons a box has only its words: the rows under them run its whole width.
  const inner = beside ? full : promptWordsWidth(box.width, onTitle ? 0 : progress, wantedButtons);
  const crowds = (): boolean =>
    !isRow && !onTitle && progress > 0 && wantedButtons.length > 0 && progress + GAP + sum(wantedButtons) > inner;
  let tight = false;
  if (parts.least && crowds() && parts.least.progress + GAP + sum(parts.least.buttons) <= inner) {
    progress = parts.least.progress;
    wantedButtons = parts.least.buttons;
    tight = true;
  }
  const columns =
    count > 0 ? Math.max(1, Math.min(count, Math.floor((inner + GAP) / (parts.options!.minWidth + GAP)))) : 0;
  const optionRows = columns > 0 ? Math.ceil(count / columns) : 0;
  const optionRow = hit.target + note + (parts.compact ? LINE_GAP : GAP);

  // A long label and the way out that do not fit side by side: the label takes the row above, whole.
  const stacked =
    !isRow && !beside && wantedButtons.length === 2 && wantedButtons[0]! >= STACK_FROM && sum(wantedButtons) > full;
  const footed = stacked ? wantedButtons.slice(1) : wantedButtons;
  const gaps = GAP * Math.max(0, footed.length - 1);
  const wanted = footed.reduce((sum, width) => sum + width, 0);
  const shrink = wanted > 0 ? Math.min(1, (full - gaps) / wanted) : 1;
  const widths = footed.map((width) => Math.floor(width * shrink));
  const buttonsWidth = widths.reduce((sum, width) => sum + width, 0) + gaps;
  const crowded = !isRow && !onTitle && progress > 0 && buttonsWidth > 0 && progress + GAP + buttonsWidth > inner;
  // Where the count would need a row of its own and there is a stepper, it stands beside the stepper instead.
  const shares = crowded && parts.stepper === true && inner >= SHARED_STEP * 2 + SHARED_VALUE + progress + GAP * 3;
  const ownRow = crowded && !shares;
  // Closing up, a single choice stands on the count's own row rather than on one of its own.
  const choiceBeside = parts.compact !== undefined && ownRow && count === 1 && inner - progress - GAP >= CHOICE_BESIDE;
  const countRow = choiceBeside ? hit.target + GAP : parts.compact ? COUNT_ROW : hit.target;
  const foot = parts.buttons.length > 0 || (progress > 0 && !onTitle) ? hit.target : 0;
  const footer = isRow ? 0 : foot + (ownRow ? countRow : 0) + (stacked ? hit.target + GAP : 0);

  const words = parts.lines.reduce((sum, height) => sum + height + LINE_GAP, 0);
  // Beside the stepper, which closes up for it, or else beside the one choice.
  const joins =
    beside && parts.stripWanted !== undefined ? (parts.stepper ? "stepper" : count === 1 ? "choice" : null) : null;
  const stepperWidth = SHARED_STEP * 2 + SHARED_VALUE + GAP * 2;
  const taken = joins === "stepper" ? stepperWidth : CHOICE_WITH_STRIP;
  const stripWidth = joins ? Math.min(parts.stripWanted!, full - taken - GAP) : beside ? full : inner;
  const stripHeight = parts.strip?.(stripWidth) ?? 0;
  const joined = stripHeight > 0 ? joins : null;
  const stripRow = joined ? 0 : stripRowOf(stripHeight);
  /** What a shared row has over the height of what it joins. */
  const taller = joined ? Math.max(0, stripHeight - hit.target) : 0;
  const rows = stripRow + taller + (parts.stepper ? hit.target + GAP : 0) + (choiceBeside ? 0 : optionRows * optionRow);
  const head = edge + Math.max(parts.title + LINE_GAP + words, parts.leadHeight ?? 0) + edge;
  const content = beside
    ? Math.max(head, hit.target + edge * 2) + rows
    : head + rows + (footer > 0 ? (parts.compact ? 0 : LINE_GAP) + footer : 0);
  const height = Math.max(box.height, Math.ceil(content), isRow ? foot + edge * 2 : 0);
  const rect: Rect = { x: box.x, y: box.y + box.height - height, width: box.width, height };

  const left = rect.x + PAD;
  let y = rect.y + edge;
  const row = (size: number, gap: number): Rect => {
    const width = beside ? promptWordsWidth(box.width, 0, widths, { beside, lead }) : inner - lead;
    const placed = { x: left + lead, y, width, height: size };
    y += size + gap;
    return placed;
  };
  const titleRow = row(parts.title, LINE_GAP);
  const title = onTitle ? { ...titleRow, width: inner - progress - GAP } : titleRow;
  const lines = parts.lines.map((size) => row(size, LINE_GAP));

  if (beside) y = rect.y + rect.height - rows;
  // Under the whole picture, where that is taller than the words beside it.
  else y = Math.max(y, rect.y + edge + (parts.leadHeight ?? 0) + (parts.leadHeight ? LINE_GAP : 0));

  const strip: Rect | null =
    stripHeight > 0 ? { x: joined ? left + full - stripWidth : left, y, width: stripWidth, height: stripHeight } : null;
  y += stripRow + taller / 2;

  let stepper: PromptBoxLayout["stepper"] = null;
  const stepperTop = y;
  if (parts.stepper) {
    const step = shares || joined ? SHARED_STEP : STEP;
    const room = joined ? stepperWidth : shares ? inner - progress - GAP : inner;
    const at = (x: number, width: number): Rect => ({ x, y, width, height: hit.target });
    // A narrow box takes the room from the value, not from the two buttons.
    const value = Math.min(STEP_VALUE, room - step * 2 - GAP * 2);
    stepper = {
      less: at(left, step),
      value: at(left + step + GAP, value),
      more: at(left + step + value + GAP * 2, step),
    };
    y += hit.target + GAP + taller / 2;
  }

  const choicesWidth = joined === "choice" ? inner - stripWidth - GAP : inner;
  const optionWidth = columns > 0 ? (choicesWidth - GAP * (columns - 1)) / columns : 0;
  const footerTop = beside ? rect.y + (rect.height - rows - hit.target) / 2 : rect.y + rect.height - edge - hit.target;
  const rowTop = footerTop - (stacked ? hit.target + GAP : 0);
  const options = choiceBeside
    ? [{ x: left + progress + GAP, y: rowTop - countRow, width: inner - progress - GAP, height: hit.target }]
    : Array.from({ length: count }, (_, index) => ({
        x: left + (index % columns) * (optionWidth + GAP),
        y: y + Math.floor(index / columns) * optionRow,
        width: optionWidth,
        height: hit.target,
      }));
  const notes = note > 0 ? options.map((option) => ({ ...option, y: option.y + option.height + 2, height: note })) : [];

  let x = rect.x + rect.width - PAD - buttonsWidth;
  const inFoot = widths.map((width) => {
    const placed = { x, y: footerTop, width, height: hit.target };
    x += width + GAP;
    return placed;
  });
  const buttons = stacked ? [{ x: left, y: rowTop, width: full, height: hit.target }, ...inFoot] : inFoot;
  const progressRect: Rect | null = shares
    ? { x: rect.x + rect.width - PAD - progress, y: stepperTop, width: progress, height: hit.target }
    : onTitle && progress > 0
      ? { x: rect.x + rect.width - PAD - progress, y: titleRow.y, width: progress, height: titleRow.height }
      : progress > 0
        ? {
            x: isRow ? rect.x + rect.width - PAD - sum([progress, ...widths]) : left,
            // Beside the way out, not on the row a long label has taken above it.
            y: ownRow ? rowTop - countRow : footerTop,
            width: isRow || choiceBeside ? progress : ownRow || buttonsWidth === 0 ? inner : inner - buttonsWidth - GAP,
            height: choiceBeside ? hit.target : ownRow ? countRow : hit.target,
          }
        : null;

  return { rect, title, lines, stepper, strip, options, notes, progress: progressRect, buttons, tight };
}

/**
 * What a box closing up may say, from everything down to only what it must: each step leaves out one more `optional`
 * rank, the lowest first. A line with no rank is in every step, and the order on screen never changes.
 */
export function lineSteps<T extends { readonly optional?: number }>(lines: readonly T[]): T[][] {
  const ranks = [...new Set(lines.flatMap((line) => (line.optional === undefined ? [] : [line.optional])))];
  ranks.sort((a, b) => a - b);
  return [-Infinity, ...ranks].map((dropped) =>
    lines.filter((line) => line.optional === undefined || line.optional > dropped),
  );
}

/** A line past this many wrapped rows reads as a column: it is said short instead. */
const SHORT_PAST_LINES = 4;

/** Whether a line with a short form says it: past a few wrapped rows, or in a box closing up for want of room. */
export const saysShort = (wrappedRows: number, brief: boolean): boolean => brief || wrappedRows > SHORT_PAST_LINES;

/** One way for a box to close up: what it says, how tightly, and where its title sits. */
export interface CloseUpStep<T> {
  readonly lines: readonly T[];
  readonly oneLine: boolean;
  readonly title: boolean;
  /** Lines that have a short form say it. */
  readonly brief: boolean;
}

/**
 * The ways a box too tall for its room closes up, in the order tried: fewer lines; then only the needed ones in their
 * short forms, wrapped and on one line each; and with a count, the same beside the title.
 */
export function closeUpSteps<T extends { readonly optional?: number }>(
  lines: readonly T[],
  counted: boolean,
): CloseUpStep<T>[] {
  const said = lineSteps(lines);
  const needed = said[said.length - 1]!;
  const tight = (title: boolean): CloseUpStep<T>[] => [
    { lines: needed, oneLine: false, title, brief: true },
    { lines: needed, oneLine: true, title, brief: true },
  ];
  return [
    ...said.map((step) => ({ lines: step, oneLine: false, title: false, brief: false })),
    ...tight(false),
    ...(counted ? tight(true) : []),
  ];
}

/** The most pips a payment shows; a dearer or open-ended cost reads as its count alone. */
export const PROMPT_PIPS_MAX = 6;

/** How many pips a cost of `required`, printed as `requiredLabel`, gets: none unless it is a plain small number. */
export const promptPips = (required: number, requiredLabel: string): number =>
  requiredLabel === String(required) && required <= PROMPT_PIPS_MAX ? required : 0;
