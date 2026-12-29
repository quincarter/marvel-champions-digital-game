/**
 * Where the list view of the villain phase recap (#659) puts things on its sheet: title and close, the Grid | List
 * switch and Full log, the figures, the list, then Auto-advance, Watch again and Start. A sheet that is wide and low (a
 * phone held sideways, the foot of a tablet) puts the facts, the note and the list in a column of their own on the right.
 * Pure over its input.
 */
import { hit } from "../tokens.js";
import type { FormFactor, Rect } from "./layout.js";
import { RECAP_SWITCH_WIDTH } from "./recap-view-switch.js";

export interface RecapListLayoutInput {
  /** The dock's panel, or the whole screen. */
  readonly bounds: Rect;
  readonly formFactor: FormFactor;
  readonly docked: boolean;
  readonly figureCount: number;
  /** The height the facts line takes, measured; 0 with none. */
  readonly factsHeight: number;
  readonly withAgain: boolean;
  /** No Auto-advance toggle: a guest's screen following the host's. */
  readonly followed: boolean;
  /** The height the note above the footer takes, measured; 0 with none. */
  readonly noteHeight: number;
  /** The close control is a wide Expand on a docked sheet, a square cross elsewhere. */
  readonly closeWidth: number;
}

export interface RecapListLayout {
  readonly sheet: Rect;
  readonly title: Rect;
  readonly close: Rect;
  readonly viewSwitch: Rect;
  readonly fullLog: Rect;
  readonly figures: readonly Rect[];
  readonly facts: Rect;
  /** The heavy rule over the list. */
  readonly rule: Rect;
  readonly list: Rect;
  readonly note: Rect;
  /** Zero height for a followed screen. */
  readonly toggle: Rect;
  /** Beside the toggle; zero width where there is no room for a sentence. */
  readonly hint: Rect;
  readonly again?: Rect;
  readonly cta: Rect;
}

const MAX_SHEET = 640;
const MARGIN = 28;
const FIGURE_HEIGHT = 62;
/** The narrowest a figure gets before they take a second row. */
const FIGURE_MIN = 62;
const WIDE_FROM = 620;
const WIDE_BELOW = 520;

export function recapListLayout(input: RecapListLayoutInput): RecapListLayout {
  const { bounds, formFactor } = input;
  const phone = formFactor === "phone" || formFactor === "phoneLandscape";
  const wide = bounds.width >= WIDE_FROM && bounds.height < WIDE_BELOW;
  let sheet = bounds;
  if (!input.docked && !phone) {
    const width = Math.min(wide ? bounds.width - MARGIN * 2 : MAX_SHEET, bounds.width - MARGIN * 2);
    const height = bounds.height - MARGIN * 2;
    sheet = { x: bounds.x + (bounds.width - width) / 2, y: bounds.y + MARGIN, width, height };
  }
  const pad = sheet.width < 420 || wide ? 12 : 20;
  const gap = 8;
  const x = sheet.x + pad;
  const bottom = sheet.y + sheet.height - pad;
  const columnWidth = wide ? Math.min(340, Math.round(sheet.width * 0.42)) : sheet.width - pad * 2;
  const right = x + columnWidth;
  let y = sheet.y + pad;

  const close: Rect = { x: right - input.closeWidth, y, width: input.closeWidth, height: hit.target };
  const title: Rect = { x, y, width: columnWidth - input.closeWidth - gap, height: hit.target };
  y += hit.target + gap;

  const switchWidth = Math.min(RECAP_SWITCH_WIDTH, columnWidth - 108);
  const viewSwitch: Rect = { x, y, width: switchWidth, height: hit.target };
  const fullLogWidth = Math.min(130, columnWidth - switchWidth - gap);
  const fullLog: Rect = { x: right - fullLogWidth, y, width: fullLogWidth, height: hit.target };
  y += hit.target + gap;

  const count = input.figureCount;
  const fit = Math.max(1, Math.floor((columnWidth + gap) / (FIGURE_MIN + gap)));
  const rows = Math.ceil(count / fit);
  const cols = rows <= 1 ? Math.max(1, count) : Math.ceil(count / rows);
  const figureWidth = (columnWidth - gap * (cols - 1)) / cols;
  const figureRows = count > 0 ? Math.ceil(count / cols) : 0;
  const footRow: Rect = { x, y: bottom - hit.primary, width: columnWidth, height: hit.primary };
  const toggleHeight = input.followed ? 0 : hit.target;
  const toggleTop = footRow.y - (input.followed ? 0 : gap + toggleHeight);
  // Held sideways a phone is short: the figures give up height before the footer does, two rows of them most of all.
  const spare = figureRows > 0 ? Math.floor((toggleTop - gap - y - gap * (figureRows - 1)) / figureRows) : 0;
  const figureHeight = wide ? Math.min(58, spare) : FIGURE_HEIGHT;
  const figures = Array.from({ length: count }, (_, i): Rect => {
    return {
      x: x + (i % cols) * (figureWidth + gap),
      y: y + Math.floor(i / cols) * (figureHeight + gap),
      width: figureWidth,
      height: figureHeight,
    };
  });
  y += figureRows * (figureHeight + gap);

  // Wide and low, the facts head the list's column: the left one has no height to spare.
  const listLeft = wide ? right + pad : x;
  const listWidth = wide ? sheet.x + sheet.width - pad - listLeft : columnWidth;
  const facts: Rect = { x: listLeft, y: wide ? sheet.y + pad : y, width: listWidth, height: input.factsHeight };
  const factsRoom = input.factsHeight > 0 ? input.factsHeight + gap : 0;
  if (!wide) y += factsRoom;

  const againWidth = Math.min(160, Math.round(columnWidth * 0.38));
  const again: Rect | null = input.withAgain ? { ...footRow, width: againWidth } : null;
  const cta: Rect = again ? { ...footRow, x: x + againWidth + gap, width: columnWidth - againWidth - gap } : footRow;
  const toggle: Rect = {
    x,
    y: toggleTop,
    width: input.followed ? 0 : Math.min(230, columnWidth),
    height: toggleHeight,
  };
  const hintWidth = columnWidth - toggle.width - 12;
  const hint: Rect = {
    x: x + toggle.width + 12,
    y: toggle.y,
    width: !input.followed && input.noteHeight === 0 && hintWidth >= 220 ? hintWidth : 0,
    height: toggle.height,
  };
  const noteRoom = input.noteHeight > 0 ? input.noteHeight + gap : 0;
  // Over the footer, but beside the facts where the footer's column is full up to it.
  const note: Rect = wide
    ? { x: listLeft, y: sheet.y + pad + factsRoom, width: listWidth, height: input.noteHeight }
    : { x, y: toggle.y - noteRoom, width: columnWidth, height: input.noteHeight };
  const footTop = toggle.y - noteRoom - gap;

  const listTop = wide ? sheet.y + pad + factsRoom + noteRoom : y;
  const listBottom = wide ? bottom : footTop;
  const rule: Rect = { x: listLeft, y: listTop, width: listWidth, height: 3 };
  const list: Rect = {
    x: listLeft,
    y: listTop + 5,
    width: listWidth,
    height: Math.max(0, listBottom - listTop - 5),
  };

  return {
    sheet,
    title,
    close,
    viewSwitch,
    fullLog,
    figures,
    facts,
    rule,
    list,
    note,
    toggle,
    hint,
    ...(again ? { again } : {}),
    cta,
  };
}

/**
 * The part of a line the focus ring stops on. A line with boost cards stops above them, so they are a line of their own
 * to the d-pad: they sit left of the line's centre, where no Right would reach them.
 */
export const lineStopRect = (row: Rect, boosts: readonly { readonly rect: Rect }[]): Rect =>
  boosts.length === 0 ? row : { ...row, height: Math.min(...boosts.map((boost) => boost.rect.y)) - row.y };
