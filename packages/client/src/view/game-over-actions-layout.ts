/**
 * Where Game Over's buttons go: the rematch actions (one to three of them: "Play again", "New random scenario",
 * "Same seed, same hands") and "Back to title". Both stacks hang from the bottom of the screen, so a button is never
 * off it, and say how far the content above them reaches into them (`overflow`) so the scene can give that room back
 * (the phone shrinks its art window by that much; the wide screen shortens its buttons to the touch floor first).
 */
import { hit } from "../tokens.js";
import type { Rect } from "./layout.js";

export interface GameOverActionsLayout {
  /** One rect per rematch action, in the actions' own order. */
  readonly actions: readonly Rect[];
  readonly back: Rect;
  /** Where the one-line status text ("Couldn't find this campaign run") sits: just above the buttons (tall) or under the table panel (wide). */
  readonly status: { readonly x: number; readonly y: number };
  /** How far the content above reaches below the first button's top; 0 when everything fits. */
  readonly overflow: number;
}

const WIDE_GAP = 10;
const WIDE_TIGHT_GAP = 6;

export interface WideActionsInput {
  readonly sideX: number;
  readonly sideWidth: number;
  /** The bottom of the table panel above the buttons. */
  readonly tableBottom: number;
  readonly bodyBottom: number;
  readonly actions: number;
  /**
   * The last action is a way back ("Back to villains", #1521): when the column runs into the table panel (a phone held
   * sideways), it shares Back to title's row, so the column is no taller than it was without it.
   */
  readonly lastIsBack?: boolean;
}

/** Desktop and tablet landscape: a column down the right side, the table panel above it. */
export function wideActionsLayout(input: WideActionsInput): GameOverActionsLayout {
  const column = wideColumn(input);
  if (column.overflow === 0 || !input.lastIsBack || input.actions < 1) return column;
  // Short of room: the way back and Back to title side by side on the last row.
  const paired = wideColumn({ ...input, actions: input.actions - 1 });
  const half = (input.sideWidth - WIDE_TIGHT_GAP) / 2;
  const row = paired.back;
  return {
    ...paired,
    actions: [...paired.actions, { ...row, width: half }],
    back: { ...row, x: row.x + half + WIDE_TIGHT_GAP, width: half },
  };
}

function wideColumn(input: WideActionsInput): GameOverActionsLayout {
  const { sideX, sideWidth, tableBottom, bodyBottom, actions } = input;
  const room = bodyBottom - (tableBottom + 14);
  const roomy = hit.primary * actions + hit.target + WIDE_GAP * actions;
  // Primary-height buttons while they fit; the touch floor and a tighter gap when they do not.
  const tight = roomy > room;
  const height = tight ? hit.target : hit.primary;
  const gap = tight ? WIDE_TIGHT_GAP : WIDE_GAP;
  const stack = (height + gap) * actions + hit.target;
  const top = bodyBottom - stack;
  const rects: Rect[] = [];
  let y = top;
  for (let i = 0; i < actions; i++) {
    rects.push({ x: sideX, y, width: sideWidth, height });
    y += height + gap;
  }
  return {
    actions: rects,
    back: { x: sideX, y, width: sideWidth, height: hit.target },
    status: { x: sideX, y: tableBottom + 4 },
    overflow: Math.max(0, tableBottom + 14 - top),
  };
}

export interface TallActionsInput {
  readonly pad: number;
  readonly column: number;
  readonly width: number;
  readonly height: number;
  /** The bottom of the content above the buttons, plus the room its status line needs. */
  readonly top: number;
  readonly actions: number;
}

const TALL_GAP = 7;
const TALL_BOTTOM = 20;

/** Phone and portrait tablet: the primary action full width, every other one (and Back to title) two to a row beneath it. */
export function tallActionsLayout(input: TallActionsInput): GameOverActionsLayout {
  const { pad, column, height, top, actions } = input;
  const quiet = Math.max(0, actions - 1) + 1;
  const rows = Math.ceil(quiet / 2);
  const hasPrimary = actions > 0;
  const stackHeight = (hasPrimary ? hit.primary + 8 : 0) + rows * hit.target + (rows - 1) * TALL_GAP;
  const startY = height - TALL_BOTTOM - stackHeight;
  const half = (column - TALL_GAP) / 2;
  const cell = (index: number): Rect => ({
    x: pad + (index % 2) * (half + TALL_GAP),
    y: startY + (hasPrimary ? hit.primary + 8 : 0) + Math.floor(index / 2) * (hit.target + TALL_GAP),
    width: half,
    height: hit.target,
  });
  const rects: Rect[] = [];
  if (actions > 0) rects.push({ x: pad, y: startY, width: column, height: hit.primary });
  for (let i = 0; i < actions - 1; i++) rects.push(cell(i));
  return {
    actions: rects,
    back: cell(Math.max(0, actions - 1)),
    status: { x: pad, y: startY - 18 },
    overflow: Math.max(0, top - startY),
  };
}

/** The top of the highest button in a stack. */
export function firstTopOf(layout: GameOverActionsLayout): number {
  return Math.min(layout.back.y, ...layout.actions.map((rect) => rect.y));
}

/**
 * The least gap left between the table panel's bottom edge and the first button: a row is given up only when a button
 * would really cover it, not when the column merely eats into the layout's roomier 14px gap.
 */
const TABLE_CLEAR = 4;

/**
 * How many of the wide layout's table rows still show when the buttons run up into the table: the rows whose panel
 * (each row's bottom plus the panel's 8px foot) ends clear of the first button. 0 drops the table, heading and all, since
 * a heading over no heroes says nothing. `rowBottoms` are the rows' bottoms in order, `buttonsTop` the first button's top.
 */
export function tableRowsShown(rowBottoms: readonly number[], buttonsTop: number): number {
  let shown = 0;
  while (shown < rowBottoms.length && rowBottoms[shown]! + 8 + TABLE_CLEAR <= buttonsTop) shown++;
  return shown;
}

/** The beats panel ("How it went" / "Where it went wrong"): the heading block, one row per beat, the provenance footer. */
const BEATS_HEAD = 60;
const BEATS_FOOT = 40;
const BEATS_MIN_ROW = 26;
const BEATS_ROW_GAP = 12;
const BEATS_MIN = 100;

/**
 * The panel is as tall as what it holds, never taller than `available`: with one line it is a short strip and the
 * leader's picture shows below it, rather than a black box that is mostly empty. `rowHeights` are the wrapped text
 * heights of the beats that will be drawn, in order; an empty list is the one-line "nothing stood out" strip.
 */
export function beatsPanelHeight(rowHeights: readonly number[], available: number): number {
  const rows =
    rowHeights.length === 0
      ? BEATS_MIN_ROW + BEATS_ROW_GAP
      : rowHeights.reduce((sum, h) => sum + Math.max(BEATS_MIN_ROW, h) + BEATS_ROW_GAP, 0);
  return Math.min(Math.max(0, available), Math.max(BEATS_MIN, BEATS_HEAD + rows + BEATS_FOOT));
}
