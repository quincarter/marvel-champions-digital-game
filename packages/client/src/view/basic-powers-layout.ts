/**
 * Where the basic powers go when a layout gives them a rect of their own (`BoardLayout.basics`), and where the action
 * bar puts Undo and End turn once they have left it. Pure geometry; `scenes/board/basic-powers.ts` and
 * `scenes/board/action-bar.ts` draw it.
 */

import type { BoardLayout, Rect } from "./layout.js";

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

/** A place in the block: a power's, or the name plate's, which takes one like any other. */
type Slot = PowerBurst | "name";
type SlotCell = Omit<PowerCell, "key"> & { readonly key: Slot };
type Slots = Omit<BasicPowersLayout, "cells" | "plate"> & { readonly cells: readonly SlotCell[] };

export interface BasicPowersLayout {
  readonly cells: readonly PowerCell[];
  /** Where an ally standing in is named, ahead of its numbers; absent for the identity's own. */
  readonly plate?: Rect;
  /** The Change form button: under the bursts, or the last of the row. */
  readonly flip: Rect;
  /** One row of controls, Change form among them: too low for a button under the bursts. */
  readonly row: boolean;
}

/** An area lower than this holds one row of buttons. */
const ROW_UNDER = 72;
const ROW_GAP = 5;
const ROW_MAX_WIDTH = 84;

export const isPowerRow = (area: Rect): boolean => area.height < ROW_UNDER;

/** The width at which a low table's row holds all three numbers and Change form, each as large as a side shows them. */
export const ROW_SAYS_STATS = 231;

/**
 * Whether the powers on the ground say the hero's stats, so his side need not: of rows, only a low table's wide one does,
 * and not while a question may have its place (`asking`).
 */
export const powersSayStats = (
  { basics, lowTable }: Pick<BoardLayout, "basics" | "lowTable">,
  asking = false,
): boolean =>
  basics !== undefined && (!isPowerRow(basics) || (lowTable === true && basics.width >= ROW_SAYS_STATS && !asking));

/** DEF, which is never pressed, is left to the hero's card, unless the row speaks for his side (`forSide`). */
function powerRow(area: Rect, powers: readonly Slot[], forSide: boolean): Slots {
  const shown = forSide ? powers : powers.filter((key) => key !== "defend");
  const count = shown.length + 1;
  const width = Math.min(ROW_MAX_WIDTH, Math.floor((area.width - ROW_GAP * (count - 1)) / count));
  const at = (index: number): Rect => ({
    x: area.x + index * (width + ROW_GAP),
    y: area.y + 4,
    width,
    height: area.height - 8,
  });
  return {
    row: true,
    flip: at(shown.length),
    cells: shown.map((key, index): SlotCell => {
      const rect = at(index);
      const cx = rect.x + width / 2;
      const radius = Math.min(rect.height - WORD_HEIGHT - 2, width - 8) / 2;
      return {
        key,
        rect,
        burst: { cx, cy: rect.y + 1 + radius, radius },
        word: { x: cx, y: rect.y + rect.height - WORD_HEIGHT / 2 - 1, width: width - 4 },
      };
    }),
  };
}

/** Room for the Change form button's focus ring under the words. */
const GAP = 8;
const CELL_GAP = 6;
const WORD_HEIGHT = 14;
const CELL_MAX_WIDTH = 74;
const BURST_MAX = 60;
const MIN_CELL_HEIGHT = 44;
const FLIP_MAX_WIDTH = 220;
/** Change form beside the powers, where the area is wide enough. */
const FLIP_BESIDE = { width: 112, height: 44, gap: 14 } as const;
/** How far the controls stand off the screen's edge and foot, as far as there is room. */
const INSET = 12;

/**
 * `forSide`: a row says every stat, for a hero whose own side does not (`powersSayStats`). `named`: the numbers are an
 * ally's, so a name plate takes the first place.
 */
export function basicPowersLayout(
  area: Rect,
  powers: readonly PowerBurst[],
  forSide = false,
  named = false,
): BasicPowersLayout {
  const all = slotLayout(area, named ? ["name", ...powers] : powers, forSide);
  const plate = all.cells.find((cell) => cell.key === "name")?.rect;
  const cells = all.cells.filter((cell): cell is PowerCell => cell.key !== "name");
  return { cells, flip: all.flip, row: all.row, ...(plate ? { plate } : {}) };
}

function slotLayout(area: Rect, powers: readonly Slot[], forSide: boolean): Slots {
  if (isPowerRow(area)) return powerRow(area, powers, forSide);
  const count = Math.max(1, powers.length);
  const across = count * CELL_MAX_WIDTH + (count - 1) * CELL_GAP;
  const beside = area.width >= across + FLIP_BESIDE.gap + FLIP_BESIDE.width + INSET * 2;
  const flipHeight = beside ? FLIP_BESIDE.height : Math.max(32, Math.min(40, Math.round(area.height * 0.38)));
  const under = beside ? 0 : flipHeight + GAP;
  const foot = Math.max(0, Math.min(INSET, area.height - under - MIN_CELL_HEIGHT));
  const cellHeight = Math.min(area.height - under - foot, BURST_MAX + WORD_HEIGHT + 2);
  const left = Math.max(6, Math.min(INSET, (area.width - across) / 2));
  const cellWidth = Math.min(CELL_MAX_WIDTH, Math.floor((area.width - left - CELL_GAP * (count - 1)) / count));
  const size = Math.max(0, Math.min(cellHeight - WORD_HEIGHT, cellWidth - 4, BURST_MAX));
  const top = area.y + area.height - foot - under - cellHeight;
  const cells = powers.map((key, index): SlotCell => {
    const rect: Rect = {
      x: area.x + left + index * (cellWidth + CELL_GAP),
      y: top,
      width: cellWidth,
      height: cellHeight,
    };
    const cx = rect.x + rect.width / 2;
    return {
      key,
      rect,
      burst: { cx, cy: rect.y + (cellHeight - WORD_HEIGHT) / 2, radius: size / 2 },
      word: { x: cx, y: rect.y + cellHeight - WORD_HEIGHT / 2, width: rect.width },
    };
  });
  const flip: Rect = beside
    ? {
        x: area.x + left + across + FLIP_BESIDE.gap,
        y: top + (cellHeight - flipHeight) / 2,
        width: FLIP_BESIDE.width,
        height: flipHeight,
      }
    : {
        x: area.x + left,
        y: area.y + area.height - foot - flipHeight,
        width: Math.min(area.width - left * 2, FLIP_MAX_WIDTH),
        height: flipHeight,
      };
  return { cells, row: false, flip };
}

export interface CommitBarLayout {
  readonly undo: Rect | null;
  readonly endTurn: Rect;
}

const BAR_PAD = 8;
/** The most a button takes of a wide bar, and how far it then stands off the bar's right end and foot. */
const BUTTON_MAX = { width: 250, height: 54 } as const;
const OFF_THE_EDGE = 16;

/**
 * Undo and End turn alone in the bar, along its foot (what is above them is the advisory line's). `asking` is a
 * seated guest's "Ask host to undo", which needs more room than "Undo".
 */
export function commitBarLayout(bar: Rect, undo: "none" | "undo" | "asking"): CommitBarLayout {
  const height = Math.min(BUTTON_MAX.height, bar.height - BAR_PAD);
  const y = bar.y + bar.height - height - Math.min(OFF_THE_EDGE, (bar.height - height) / 2);
  const undoWidth =
    undo === "none"
      ? 0
      : undo === "asking"
        ? Math.min(150, Math.round(bar.width * 0.4))
        : Math.max(64, Math.min(100, Math.round(bar.width * 0.24)));
  const taken = undoWidth === 0 ? 0 : undoWidth + BAR_PAD;
  const room = bar.width - BAR_PAD * 2 - taken;
  const width = Math.min(BUTTON_MAX.width, room);
  const x = bar.x + bar.width - width - (width < room ? Math.min(OFF_THE_EDGE, BAR_PAD + room - width) : BAR_PAD);
  return {
    undo: undoWidth === 0 ? null : { x: x - taken, y, width: undoWidth, height },
    endTurn: { x, y, width, height },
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
