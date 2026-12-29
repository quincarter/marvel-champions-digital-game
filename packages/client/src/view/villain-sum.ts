/**
 * An activation's sum as the step panel draws it (#659): each number in a box of its stat's color, what it is
 * beside or under it, and the result last. The numbers are the breakdown's own (`view/villain-breakdown.ts`).
 */
import type { Rect } from "./layout.js";

export type SumHue = "atk" | "sch" | "def" | "total";

export interface SumBox {
  readonly value: string;
  readonly label: string;
  readonly hue: SumHue;
}

export interface VillainSum {
  readonly boxes: readonly SumBox[];
  /** The signs between them, the last "=". */
  readonly ops: readonly string[];
  /** The same sum in words: a line the boxes stand for where they are drawn, and what is said where they do not fit. */
  readonly words: string;
  /** What the boxes leave out and must still be read under them: threat that went on another scheme than the main one. */
  readonly note?: string;
}

export interface SumLayout {
  /** "under": each label under its box; "beside": after it, on one line or a line each. */
  readonly labels: "under" | "beside";
  readonly boxes: readonly Rect[];
  /** Where each label goes: its middle under a box, its left edge beside one. */
  readonly labelAt: readonly { readonly x: number; readonly y: number }[];
  /** The middle of each sign. */
  readonly ops: readonly { readonly x: number; readonly y: number }[];
  /** The line over the result, in a column. */
  readonly rule?: { readonly x: number; readonly y: number; readonly width: number };
  readonly height: number;
}

/** A line of the labels' type. */
export const SUM_LABEL = 12;
const BOX = 22;
const OP = 16;

/**
 * The boxes in `rect`, `values` and `labels` as wide as they are set: labels under the boxes where the height holds
 * both, else beside them. Null where neither fits, and the sum is said in words.
 */
export function sumLayout(rect: Rect, values: readonly number[], labels: readonly number[]): SumLayout | null {
  const widths = values.map((value) => Math.max(28, Math.ceil(value) + 12));
  const row = (cells: readonly number[]): readonly number[] | null => {
    const total = cells.reduce((sum, width) => sum + width, 0) + OP * (cells.length - 1);
    if (total > rect.width) return null;
    let x = rect.x;
    return cells.map((width) => {
      const at = x;
      x += width + OP;
      return at;
    });
  };
  if (rect.height >= BOX + SUM_LABEL) {
    const cells = widths.map((width, i) => Math.max(width, Math.ceil(labels[i]!)));
    const xs = row(cells);
    if (xs)
      return {
        labels: "under",
        boxes: widths.map((width, i) => ({ x: xs[i]! + (cells[i]! - width) / 2, y: rect.y, width, height: BOX })),
        labelAt: cells.map((width, i) => ({ x: xs[i]! + width / 2, y: rect.y + BOX + SUM_LABEL / 2 })),
        ops: cells.slice(1).map((_, i) => ({ x: xs[i + 1]! - OP / 2, y: rect.y + BOX / 2 })),
        height: BOX + SUM_LABEL,
      };
  }
  const height = Math.min(BOX, rect.height);
  if (height < 18) return null;
  const gap = 4;
  const xs = row(widths.map((width, i) => width + gap + Math.ceil(labels[i]!)));
  if (!xs) return null;
  const mid = rect.y + height / 2;
  return {
    labels: "beside",
    boxes: widths.map((width, i) => ({ x: xs[i]!, y: rect.y, width, height })),
    labelAt: widths.map((width, i) => ({ x: xs[i]! + width + gap, y: mid })),
    ops: widths.slice(1).map((_, i) => ({ x: xs[i + 1]! - OP / 2, y: mid })),
    height,
  };
}

const LINE = 28;
const RULE = 8;

/** The sum added up in a column, a line for each number, for the tall side panel. Null where `rect` is too low for it. */
export function sumColumn(rect: Rect, values: readonly number[], labels: readonly number[]): SumLayout | null {
  const width = Math.max(...values.map((value) => Math.max(32, Math.ceil(value) + 12)));
  const x = rect.x + OP + 2;
  const height = values.length * LINE + RULE;
  if (rect.height < height || x + width + 8 + Math.max(...labels) > rect.x + rect.width) return null;
  const last = values.length - 1;
  const top = (i: number): number => rect.y + i * LINE + (i === last ? RULE : 0);
  return {
    labels: "beside",
    boxes: values.map((_, i) => ({ x, y: top(i), width, height: LINE - 4 })),
    labelAt: values.map((_, i) => ({ x: x + width + 8, y: top(i) + (LINE - 4) / 2 })),
    ops: values.slice(1).map((_, i) => ({ x: rect.x + OP / 2, y: top(i + 1) + (LINE - 4) / 2 })),
    rule: { x: rect.x, y: top(last) - RULE / 2 - 2, width: rect.width },
    height,
  };
}
