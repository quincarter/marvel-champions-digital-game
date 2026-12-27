/**
 * Where the basic powers go when a layout gives them a rect of their own (`BoardLayout.basics`), and where the action
 * bar puts Undo and End turn once they have left it. Pure geometry; `scenes/board/action-bar.ts` draws it.
 */

import type { Rect } from "./layout.js";

/** DEF is shown, never pressed: it has no control, only the number. */
export type PowerBurst = "thwart" | "attack" | "recover" | "defend";

export interface PowerCell {
  readonly key: PowerBurst;
  /** The whole control: the starburst and the word under it. */
  readonly rect: Rect;
  readonly burst: { readonly cx: number; readonly cy: number; readonly radius: number };
  /** The word's centre line. */
  readonly word: { readonly x: number; readonly y: number; readonly width: number };
}

export interface BasicPowersLayout {
  readonly cells: readonly PowerCell[];
  /** The Change form button, under the bursts. */
  readonly flip: Rect;
}

const GAP = 4;
const CELL_GAP = 6;
const WORD_HEIGHT = 14;
const CELL_MAX_WIDTH = 74;
/** Under this width a fourth burst would crowd the three that are pressed. */
const CELL_MIN_WIDTH = 54;
const BURST_MAX = 56;
const FLIP_MAX_WIDTH = 220;

export function basicPowersLayout(area: Rect, powers: readonly PowerBurst[]): BasicPowersLayout {
  const fitted = Math.floor((area.width + CELL_GAP) / (CELL_MIN_WIDTH + CELL_GAP));
  const shown = powers.length > fitted ? powers.filter((key) => key !== "defend") : powers;
  const flipHeight = Math.max(32, Math.min(40, Math.round(area.height * 0.38)));
  const cellHeight = area.height - flipHeight - GAP;
  const count = Math.max(1, shown.length);
  const cellWidth = Math.min(CELL_MAX_WIDTH, Math.floor((area.width - CELL_GAP * (count - 1)) / count));
  const size = Math.max(0, Math.min(cellHeight - WORD_HEIGHT, cellWidth - 4, BURST_MAX));
  const cells = shown.map((key, index): PowerCell => {
    const rect: Rect = { x: area.x + index * (cellWidth + CELL_GAP), y: area.y, width: cellWidth, height: cellHeight };
    const cx = rect.x + rect.width / 2;
    return {
      key,
      rect,
      burst: { cx, cy: rect.y + (cellHeight - WORD_HEIGHT) / 2, radius: size / 2 },
      word: { x: cx, y: rect.y + cellHeight - WORD_HEIGHT / 2, width: rect.width },
    };
  });
  return {
    cells,
    flip: {
      x: area.x,
      y: area.y + area.height - flipHeight,
      width: Math.min(area.width, FLIP_MAX_WIDTH),
      height: flipHeight,
    },
  };
}

export interface CommitBarLayout {
  readonly undo: Rect | null;
  readonly endTurn: Rect;
}

const BAR_PAD = 8;
const BUTTON_MAX_HEIGHT = 64;

/**
 * Undo and End turn alone in the bar, along its foot (what is above them is the advisory line's). `asking` is a
 * seated guest's "Ask host to undo", which needs more room than "Undo".
 */
export function commitBarLayout(bar: Rect, undo: "none" | "undo" | "asking"): CommitBarLayout {
  const height = Math.min(BUTTON_MAX_HEIGHT, bar.height - BAR_PAD);
  const y = bar.y + bar.height - height - BAR_PAD / 2;
  const undoWidth =
    undo === "none"
      ? 0
      : undo === "asking"
        ? Math.min(150, Math.round(bar.width * 0.4))
        : Math.max(64, Math.min(100, Math.round(bar.width * 0.24)));
  const taken = undoWidth === 0 ? 0 : undoWidth + BAR_PAD;
  return {
    undo: undoWidth === 0 ? null : { x: bar.x + BAR_PAD, y, width: undoWidth, height },
    endTurn: { x: bar.x + BAR_PAD + taken, y, width: bar.width - BAR_PAD * 2 - taken, height },
  };
}

/** The points of a comic starburst around (`cx`, `cy`), first point straight up. */
export function burstPoints(cx: number, cy: number, radius: number): { readonly x: number; readonly y: number }[] {
  const points = 10;
  const inner = 0.78;
  return Array.from({ length: points * 2 }, (_unused, index) => {
    const reach = index % 2 === 0 ? radius : radius * inner;
    const angle = -Math.PI / 2 + (index * Math.PI) / points;
    return { x: cx + Math.cos(angle) * reach, y: cy + Math.sin(angle) * reach };
  });
}
