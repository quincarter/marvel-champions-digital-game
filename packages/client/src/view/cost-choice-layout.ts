/**
 * Where the "Remove how many X counters?" bar (`scenes/board/cost-choice-bar.ts`) puts its question, its count buttons
 * and Cancel, in the bar's own coordinates. Plain numbers so the no-overlap promise is unit tested at every width.
 *
 * Wide: the question on the left, one row of counts, Cancel on the right. When the counts would not fit beside the
 * question at their minimum width (We Are Groot's four growth counters on a 320 px phone, issue #856 review), the
 * question moves to its own line above them, and counts that still do not fit in one row wrap onto more rows; the bar
 * grows to hold them. A count is never narrower than `MIN_COUNT_WIDTH` and never reaches into Cancel.
 */

import { hit } from "../tokens.js";

export const MIN_COUNT_WIDTH = 40;
export const MAX_COUNT_WIDTH = 56;
export const COUNT_GAP = 6;
/** The question's own line, when it sits above the counts. */
export const QUESTION_ROW = 30;

export interface BarBox {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export interface CostCountsLayout {
  /** The bar's whole height: its rows (`rowHeight` each, less in a short hand area) and a stacked question's line. */
  readonly height: number;
  /** The question: beside the counts (vertically centred on the first row) or on its own line above them. */
  readonly question: BarBox & { readonly stacked: boolean };
  readonly counts: readonly BarBox[];
  readonly cancel: BarBox;
}

export interface CostStepperLayout {
  /** The bar's whole height: its rows (`rowHeight` each, less in a short hand area) and a stacked question's line. */
  readonly height: number;
  /** The question: beside the controls when there is room, else on its own line above them. */
  readonly question: BarBox & { readonly stacked: boolean };
  readonly minus: BarBox;
  readonly value: BarBox;
  readonly plus: BarBox;
  /** The quick numbers: after + where the bar has the width, else on a row of their own under the controls. */
  readonly quick: readonly BarBox[];
  readonly confirm: BarBox;
  readonly cancel: BarBox;
}

/** The width of the stepper's own controls: − and +, the number, Confirm, and the four with the gaps between them. */
const STEPPER = { step: 44, valueWidth: 56, confirmWidth: 72, least: 44 + 56 + 44 + 72 + COUNT_GAP * 3 } as const;
/** A quick number in the row, and its gap. */
const QUICK_CELL = STEPPER.step + COUNT_GAP;
/** The narrowest the question gets beside the controls, on two lines. */
const LEAST_QUESTION = 90;
/** What it is left while there are still two quick numbers: its letters stay a size to read. */
const FAIR_QUESTION = 130;

/** What the − value + Confirm … Cancel row leaves the question and the quick numbers. */
const besideSteps = (barWidth: number): number =>
  barWidth - cancelWidthOf(barWidth) - 10 - COUNT_GAP - STEPPER.least - 12;

/**
 * How many quick numbers to offer, up to `most`: fewer where a second row of them would push the hand off the screen
 * (`maxHeight`) and some still fit in the one row (an iPhone SE held sideways). Fewer than two say too little.
 */
export function quickCountThatFits(barWidth: number, rowHeight: number, most: number, maxHeight: number): number {
  if (rowHeight * 2 <= maxHeight) return most;
  const inRow = (question: number): number => Math.floor((besideSteps(barWidth) - question) / QUICK_CELL);
  return inRow(LEAST_QUESTION) >= 2 ? Math.min(most, Math.max(2, inRow(FAIR_QUESTION))) : most;
}

/**
 * The − value + (quick numbers) Confirm … Cancel stepper a long list of counts becomes, the question beside or above.
 * The quick numbers join the row where they leave the question 220 px, or `LEAST_QUESTION` where a second row would
 * pass `maxHeight`, what the hand area spares beside a row of cards. `hardMax`: the whole hand area (`tightRows`).
 */
export function costStepperLayout(
  barWidth: number,
  rowHeight: number,
  quickCount = 0,
  maxHeight = Number.POSITIVE_INFINITY,
  hardMax = Number.POSITIVE_INFINITY,
): CostStepperLayout {
  const cancelWidth = cancelWidthOf(barWidth);
  const cancelX = barWidth - cancelWidth - 10;
  const { step, valueWidth, confirmWidth, least } = STEPPER;
  const quickRoom = quickCount * QUICK_CELL;
  const besideAll = besideSteps(barWidth) - quickRoom;
  const inRow = besideAll >= 220 || (besideAll >= LEAST_QUESTION && rowHeight * 2 > maxHeight);
  const controls = least + (inRow ? quickRoom : 0);
  const besideWidth = cancelX - COUNT_GAP - controls - 12;
  const beside = besideWidth >= LEAST_QUESTION;
  const rows = quickCount > 0 && !inRow ? 2 : 1;
  const { question, row, inset } = tightRows(rows, rowHeight, beside ? 0 : QUESTION_ROW, hardMax);
  const left = beside ? 12 + Math.min(besideWidth, 220) + 4 : Math.max(6, cancelX - COUNT_GAP - controls);
  const box = (x: number, width: number): BarBox => ({ x, y: question + inset, width, height: row - inset * 2 });
  const afterPlus = left + 2 * step + valueWidth + COUNT_GAP * 3;
  const under = Math.min(MAX_COUNT_WIDTH, (barWidth - 20 - COUNT_GAP * (quickCount - 1)) / Math.max(1, quickCount));
  const quick = Array.from({ length: quickCount }, (_, i): BarBox =>
    inRow
      ? box(afterPlus + i * (step + COUNT_GAP), step)
      : { ...box(10 + i * (under + COUNT_GAP), under), y: question + row + inset },
  );
  return {
    height: question + row * rows,
    question: beside
      ? { x: 12, y: 0, width: Math.min(besideWidth, 220), height: row, stacked: false }
      : stackedQuestion(barWidth, question),
    minus: box(left, step),
    value: box(left + step + COUNT_GAP, valueWidth),
    plus: box(left + step + valueWidth + COUNT_GAP * 2, step),
    quick,
    confirm: box(afterPlus + (inRow ? quickRoom : 0), confirmWidth),
    cancel: box(cancelX, cancelWidth),
  };
}

const cancelWidthOf = (barWidth: number): number => Math.max(64, Math.min(110, barWidth * 0.12));

const clamp = (value: number, low: number, high: number): number => Math.min(high, Math.max(low, value));

/**
 * `rows` of buttons under a question line `question` high (0 when it stands beside them), in `hardMax`: the whole hand
 * area, with the action bar drawn right under it. A bar that would run past it (a 320x568 phone's 120 px, two rows)
 * tightens rather than slide under: first the question line, down to `MIN_QUESTION_ROW`, then the space around each
 * button (`inset`), never a button below `hit.target`.
 */
function tightRows(
  rows: number,
  rowHeight: number,
  question: number,
  hardMax: number,
): { readonly question: number; readonly row: number; readonly inset: number } {
  const line = question === 0 ? 0 : clamp(hardMax - rows * rowHeight, MIN_QUESTION_ROW, question);
  const row = clamp(Math.floor((hardMax - line) / rows), MIN_GRID_ROW, rowHeight);
  return { question: line, row, inset: Math.min(4, Math.floor((row - hit.target) / 2)) };
}

/** The question on its own line of `height` above the buttons, across the bar. */
const stackedQuestion = (barWidth: number, height: number): BarBox & { readonly stacked: boolean } => {
  const y = height < QUESTION_ROW ? 2 : 4;
  return { x: 12, y, width: barWidth - 24, height: height - y, stacked: true };
};

/** `count` buttons on a bar `barWidth` wide whose single row is `rowHeight` tall. `hardMax`: see `tightRows`. */
export function costCountsLayout(
  barWidth: number,
  rowHeight: number,
  count: number,
  hardMax = Number.POSITIVE_INFINITY,
): CostCountsLayout {
  const n = Math.max(1, count);
  const cancelWidth = cancelWidthOf(barWidth);
  const cancelX = barWidth - cancelWidth - 10;
  const need = (columns: number, width: number): number => columns * width + COUNT_GAP * (columns - 1);

  // Beside the counts the question takes up to 380 px (42% of the bar), giving way to the counts down to a branch
  // title's 220 px / 28%; only when the counts still do not fit at that does it stack on its own line.
  const leastTitle = Math.min(220, barWidth * 0.28);
  const mostTitle = Math.max(leastTitle, Math.min(380, barWidth * 0.42));
  const besideTitle = Math.min(mostTitle, cancelX - COUNT_GAP - need(n, MIN_COUNT_WIDTH));
  const fitsBeside = besideTitle >= leastTitle;
  const wideTitle = fitsBeside ? besideTitle : 0;

  const left = fitsBeside ? wideTitle : 10;
  const room = cancelX - COUNT_GAP - left;
  const perRow = Math.max(1, Math.min(n, Math.floor((room + COUNT_GAP) / (MIN_COUNT_WIDTH + COUNT_GAP))));
  const rows = Math.ceil(n / perRow);
  const width = Math.max(MIN_COUNT_WIDTH, Math.min(MAX_COUNT_WIDTH, (room - COUNT_GAP * (perRow - 1)) / perRow));
  const tight = tightRows(rows, rowHeight, fitsBeside ? 0 : QUESTION_ROW, hardMax);
  const boxOf = (x: number, line: number, wide: number): BarBox => ({
    x,
    y: tight.question + line * tight.row + tight.inset,
    width: wide,
    height: tight.row - tight.inset * 2,
  });
  const counts = Array.from({ length: n }, (_, i): BarBox =>
    boxOf(left + (i % perRow) * (width + COUNT_GAP), Math.floor(i / perRow), width),
  );
  return {
    height: tight.question + rows * tight.row,
    question: fitsBeside
      ? { x: 12, y: 0, width: wideTitle - 16, height: tight.row, stacked: false }
      : stackedQuestion(barWidth, tight.question),
    counts,
    cancel: boxOf(cancelX, 0, cancelWidth),
  };
}

/** A button's label room: its width less the inset `McButton` keeps either side of the label. */
export const BRANCH_LABEL_INSET = 24;
/** The narrowest grid cell a wrapped label still reads in (two lines of a phone's label type): more columns stop here. */
export const MIN_WRAP_CELL = 150;
/** The shortest grid row the branch bar tightens to on a short phone: a full `hit.target` button and 1 px each side. */
export const MIN_GRID_ROW = hit.target + 2;
/** The shortest the question line above the grid gets: the bar title's one line (22 px type) and a 2 px top margin. */
export const MIN_QUESTION_ROW = 24;

export interface CostBranchesLayout {
  /** The bar's whole height: one `rowHeight` beside the question, or the question's line and the grid's rows. */
  readonly height: number;
  /** The question: beside the choices, or on its own line above them. */
  readonly question: BarBox & { readonly stacked: boolean };
  readonly options: readonly BarBox[];
  readonly cancel: BarBox;
  /**
   * The grid's cells are still narrower than a label even at two columns (a phone's "spend 3 resources of any type"):
   * the buttons wrap their labels onto a second line, stepping the size down if they must, so none is cut short.
   */
  readonly wrap: boolean;
}

/**
 * Where the "Pick how to pay →" bar puts its question, one button per either/or branch and Cancel (#1608).
 *
 * Wide: the question on the left, the choices side by side, Cancel on the right. When any choice's label, `labelWidths`
 * as drawn, would not fit its share of that row (three branches on a phone: "remove confused from Harpoon" and "remove
 * stunned from Harpoon" were both cut to "REMOV…", alike again), the question moves to its own line and the choices,
 * then Cancel, fill a grid under it: as many columns as still hold every label whole, and never fewer than two, so the
 * bar stays short enough to leave the hand on screen; a label too long even for two columns wraps (`wrap`). The bar
 * grows by the grid's rows, never past `maxHeight` (what the hand area spares
 * beside a row of cards) while more columns, each still `MIN_WRAP_CELL` wide, can keep it inside.
 */
export function costBranchesLayout(
  barWidth: number,
  rowHeight: number,
  labelWidths: readonly number[],
  maxHeight = Number.POSITIVE_INFINITY,
  hardMax = Number.POSITIVE_INFINITY,
): CostBranchesLayout {
  const n = Math.max(1, labelWidths.length);
  const cancelWidth = cancelWidthOf(barWidth);
  const cancelX = barWidth - cancelWidth - 10;
  const titleWidth = Math.min(220, barWidth * 0.28);
  const besideWidth = Math.max(60, (cancelX - COUNT_GAP - titleWidth - COUNT_GAP * (n - 1)) / n);
  const holds = (width: number): boolean => labelWidths.every((label) => label + BRANCH_LABEL_INSET <= width);
  const box = (x: number, y: number, width: number): BarBox => ({ x, y: y + 4, width, height: rowHeight - 8 });
  if (holds(besideWidth)) {
    return {
      height: rowHeight,
      question: { x: 12, y: 0, width: titleWidth - 16, height: rowHeight, stacked: false },
      options: Array.from({ length: n }, (_, i) => box(titleWidth + i * (besideWidth + COUNT_GAP), 0, besideWidth)),
      cancel: box(cancelX, 0, cancelWidth),
      wrap: false,
    };
  }
  // The grid: the choices, then Cancel, left to right and row by row, across the bar less a 10 px margin each side.
  const room = barWidth - 20;
  const cells = n + 1;
  const cellWidth = (columns: number): number => (room - COUNT_GAP * (columns - 1)) / columns;
  let columns = Math.min(cells, 3);
  while (columns > 2 && !holds(cellWidth(columns))) columns -= 1;
  // A short hand area (a phone held sideways, a 768-tall screen, a landscape tablet under a tall villain band) cannot
  // take another row: more columns, their labels wrapped, keep the grid under `maxHeight`, as long as a cell stays wide
  // enough to read a wrapped label. A portrait phone keeps its two columns and lets the grid take the hand area.
  while (
    columns < cells &&
    QUESTION_ROW + Math.ceil(cells / columns) * rowHeight > maxHeight &&
    cellWidth(columns + 1) >= MIN_WRAP_CELL
  ) {
    columns += 1;
  }
  const width = cellWidth(columns);
  const rows = Math.ceil(cells / columns);
  const { question, row: gridRow, inset } = tightRows(rows, rowHeight, QUESTION_ROW, hardMax);
  const at = (i: number): BarBox => ({
    x: 10 + (i % columns) * (width + COUNT_GAP),
    y: question + Math.floor(i / columns) * gridRow + inset,
    width,
    height: gridRow - 2 * inset,
  });
  return {
    height: question + rows * gridRow,
    question: stackedQuestion(barWidth, question),
    options: Array.from({ length: n }, (_, i) => at(i)),
    cancel: at(n),
    wrap: !holds(width),
  };
}
