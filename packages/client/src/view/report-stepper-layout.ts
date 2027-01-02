/**
 * Where the decision sheet's number stepper (`view/report-fact-entry.ts`) puts −, the number, + and the quick numbers in
 * `area`, with Confirm right under it: the quick numbers under the steps, with their caption where there is the height,
 * and in the same row where there is not (a phone held sideways, with the asking card's strip over the sheet). Never a
 * button under `hit.target`, nor anything past the area while it is that high.
 */
import { hit } from "../tokens.js";
import type { Rect } from "./layout.js";

const GAP = 6;
/** The caption's line over the quick numbers, with the space around it. */
const CAPTION = 30;
/** The least the number itself keeps between − and + in the one row. */
const LEAST_VALUE = 72;

export interface ReportStepperLayout {
  readonly minus: Rect;
  readonly plus: Rect;
  /** The number's place, between the two. */
  readonly value: Rect;
  /** The top of the caption; null where it gave its line up. */
  readonly captionY: number | null;
  /** The quick numbers drawn, by their `index` in the list: all of them, or as many as the one row holds. */
  readonly picks: readonly { readonly index: number; readonly rect: Rect }[];
}

const perRowOf = (width: number, count: number): number =>
  Math.max(1, Math.min(count, Math.floor((width + GAP) / (hit.target + GAP))));

/** The height that holds the steps, the caption and every one of `count` quick numbers in `width`. */
export function reportStepperHeight(width: number, count: number): number {
  const rows = Math.ceil(count / perRowOf(width, count));
  return hit.primary + CAPTION + rows * hit.target + (rows - 1) * GAP;
}

export function reportStepperLayout(area: Rect, count: number): ReportStepperLayout {
  const perRow = perRowOf(area.width, count);
  const rows = Math.ceil(count / perRow);
  const picksHeight = rows * hit.target + (rows - 1) * GAP;
  const captioned = area.height >= hit.primary + CAPTION + picksHeight;
  if (captioned || area.height >= hit.target + GAP + picksHeight) {
    const side = captioned ? hit.primary : Math.min(hit.primary, area.height - GAP - picksHeight);
    const top = area.y + side + (captioned ? CAPTION : GAP);
    const width = (area.width - GAP * (perRow - 1)) / perRow;
    return {
      ...steps(area, side),
      captionY: captioned ? area.y + side + 10 : null,
      picks: Array.from({ length: count }, (_, index) => ({
        index,
        rect: {
          x: area.x + (index % perRow) * (width + GAP),
          y: top + Math.floor(index / perRow) * (hit.target + GAP),
          width,
          height: hit.target,
        },
      })),
    };
  }
  const side = Math.min(hit.primary, Math.max(hit.target, area.height));
  const cell = hit.target + GAP;
  const shown = Math.max(0, Math.min(count, Math.floor((area.width - side * 2 - LEAST_VALUE) / cell)));
  const left = area.x + area.width - shown * cell;
  return {
    ...steps({ ...area, width: area.width - shown * cell }, side),
    captionY: null,
    // Spread over the list, the largest always among them.
    picks: Array.from({ length: shown }, (_, at) => ({
      index: Math.round(((at + 1) * count) / shown) - 1,
      rect: { x: left + GAP + at * cell, y: area.y, width: hit.target, height: side },
    })),
  };
}

const steps = ({ x, y, width }: Rect, side: number): Pick<ReportStepperLayout, "minus" | "plus" | "value"> => ({
  minus: { x, y, width: side, height: side },
  plus: { x: x + width - side, y, width: side, height: side },
  value: { x: x + side, y, width: width - side * 2, height: side },
});
