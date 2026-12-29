/**
 * Where the ready check prompt stands during a game (#1490): over the Board's own chrome, never a card and never a control
 * the player needs (a zone tab, Chat, Menu, a card). The Board leaves a slot each time it lays out (`scenes/board.ts`);
 * `scenes/room-ready-toast.ts` draws its one-line bar there.
 *
 *  - Wherever the whose-turn row is drawn (every room game while someone has the turn: all sizes): that row's free
 *    band, from its left edge to the Chat button. The row is words only, so the tabs, Chat, the title bar's controls
 *    and the cards all stay in reach. The bar can be put away (its x), and Pause > Room has the count.
 *  - With no such row (the game between turns), the line the log is drawn on: a phone's own row under the title bar, or
 *    the title bar's middle on a wider table. That is the log's one-press shortcut (the log stays on its key and in
 *    Pause), the least a bar can cover when nothing is free.
 */
import type { FormFactor, Rect } from "./layout.js";

/** The round chip's right edge in the title bar plus its gap: where the bar's middle begins (`scenes/board/chrome.ts`). */
export const READY_BAR_LEFT = 70;
const BAR_INSET = 3;
const BAND_INSET = 1;
/** The narrowest bar that still holds a heading, the time and a button. */
const MIN_BAR_WIDTH = 200;

/** The Chat button in the whose-turn row: its words' width, at the touch size, at the row's right end. */
export function turnRowChatRect(row: Rect, rightInset: number, word: string): Rect {
  const width = Math.max(84, word.length * 9 + 24);
  return { x: row.x + row.width - rightInset + 4 - width, y: row.y + 4, width, height: row.height - 8 };
}

/** The whose-turn row less the Chat button (when it has one): the one band of the top chrome with nothing to press. */
export function turnBandFree(row: Rect, chat: Rect | null): Rect {
  const left = row.x + BAND_INSET;
  const right = (chat ? chat.x - 6 : row.x + row.width) - BAND_INSET;
  return { x: left, y: row.y + BAND_INSET, width: right - left, height: row.height - BAND_INSET * 2 };
}

/**
 * The slot for a layout, or null when there is nowhere clear to put it. `turnBand` is the whose-turn row's free band
 * and `ticker` where the log's line is drawn.
 */
export function readyBarRect(formFactor: FormFactor, turnBand: Rect | null, ticker: Rect | null): Rect | null {
  if (turnBand && turnBand.width >= MIN_BAR_WIDTH) return { ...turnBand };
  if (!ticker) return null;
  if (formFactor === "phone") return { ...ticker };
  return titleBarMiddle(ticker);
}

function titleBarMiddle(ticker: Rect): Rect | null {
  const width = ticker.x + ticker.width - READY_BAR_LEFT;
  if (width < 240) return null;
  return { x: READY_BAR_LEFT, y: ticker.y - BAR_INSET, width, height: ticker.height + BAR_INSET * 2 };
}

const slots = new Map<string, Rect>();

export function setReadyBarSlot(sceneKey: string, rect: Rect | null): void {
  if (rect) slots.set(sceneKey, rect);
  else slots.delete(sceneKey);
}

export function readyBarSlot(sceneKey: string): Rect | null {
  return slots.get(sceneKey) ?? null;
}

let showing = false;
const watchers = new Set<() => void>();

/** Whether the ready check's prompt stands in the slot now; a board that tells other news there gives way to it. */
export const readyBarShowing = (): boolean => showing;

export function setReadyBarShowing(on: boolean): void {
  if (on === showing) return;
  showing = on;
  for (const watcher of [...watchers]) watcher();
}

export function onReadyBarShowing(watcher: () => void): () => void {
  watchers.add(watcher);
  return () => void watchers.delete(watcher);
}
