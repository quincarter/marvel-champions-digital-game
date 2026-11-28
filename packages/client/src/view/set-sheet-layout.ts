/**
 * The "cards in this set" sheet's geometry (Set cards, and the sectioned sheet of `set-cards-layout.ts`): a pure
 * function from the viewport and the card count to rectangles. No Phaser, no state.
 */
import { hit } from "../tokens.js";
import type { Rect } from "./layout.js";

/** A zero, negative or non-finite factor means Standard. */
function safeScale(cardScale: number): number {
  return Number.isFinite(cardScale) && cardScale > 0 ? cardScale : 1;
}

/** The "cards in this set" sheet: a panel over a dimmed screen, a header with Close, a scrolling grid, a footer with the pick button. */
export interface SetSheetLayout {
  readonly panel: Rect;
  readonly header: Rect;
  readonly close: Rect;
  readonly body: Rect;
  readonly footer: Rect;
  readonly action: Rect;
  readonly columns: number;
  /** Card cells in content space (from `body.y`, unscrolled). The image box is the cell minus its caption. */
  readonly cells: readonly Rect[];
  readonly imageHeight: number;
  readonly contentHeight: number;
}

/** Under each card: its name (up to two lines) and its type line. */
const SHEET_CAPTION = 46;

export function setSheetLayout(
  viewport: { width: number; height: number },
  count: number,
  cardScale = 1,
): SetSheetLayout {
  const scale = safeScale(cardScale);
  const margin = viewport.width < 520 ? 8 : 24;
  const width = Math.min(viewport.width - margin * 2, 760);
  const maxHeight = Math.min(viewport.height - margin * 2, 640);
  const headerHeight = 60;
  const footerHeight = 68;
  const bodyWidth = width - 24;
  const gap = 10;
  // Standard keeps at least two columns; a larger card size may go to one so a card is never squeezed below its minimum.
  const columns = Math.max(scale > 1 ? 1 : 2, Math.min(5, Math.floor((bodyWidth + gap) / (104 * scale + gap))));
  const cellW = (bodyWidth - (columns - 1) * gap) / columns;
  const imageHeight = Math.round(cellW * 1.4);
  const cellH = imageHeight + SHEET_CAPTION;
  const rows = Math.ceil(count / columns);
  const contentHeight = rows === 0 ? 0 : rows * cellH + (rows - 1) * gap;
  // The panel is as tall as its cards need (a set of five does not get a screenful of empty parchment), up to the screen.
  const height = Math.min(maxHeight, headerHeight + contentHeight + 4 + footerHeight + 8);
  const panel: Rect = {
    x: Math.round((viewport.width - width) / 2),
    y: Math.round((viewport.height - height) / 2),
    width,
    height,
  };
  const header: Rect = { x: panel.x, y: panel.y, width, height: headerHeight };
  const close: Rect = { x: panel.x + width - 12 - 96, y: panel.y + 8, width: 96, height: hit.target };
  const footer: Rect = { x: panel.x, y: panel.y + height - footerHeight, width, height: footerHeight };
  const action: Rect = { x: panel.x + 12, y: footer.y + 8, width: width - 24, height: hit.primary };
  const body: Rect = {
    x: panel.x + 12,
    y: header.y + header.height,
    width: bodyWidth,
    height: footer.y - (header.y + header.height) - 4,
  };
  const cells = Array.from({ length: count }, (_, i) => ({
    x: body.x + (i % columns) * (cellW + gap),
    y: body.y + Math.floor(i / columns) * (cellH + gap),
    width: cellW,
    height: cellH,
  }));
  return { panel, header, close, body, footer, action, columns, cells, imageHeight, contentHeight };
}
