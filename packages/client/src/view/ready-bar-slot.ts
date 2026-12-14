/**
 * Where the ready check prompt stands during a game (#1490): over the Board's own chrome, never over a card. The Board
 * leaves a slot each time it lays out (`scenes/board.ts`); `scenes/room-ready-toast.ts` draws its one-line bar there.
 *
 *  - A phone or a tablet held upright: the tab row under the title bar (Threat / Enemies / Me / Team), full width and
 *    44 px tall, so its buttons are real touch targets. The title bar and its Menu stay.
 *  - A long table (tablet across, desktop) and a phone held sideways: the title bar's own middle, from the round chip to
 *    where the right-hand buttons begin, over the phase toggle, the step label and the log's line.
 */
import type { FormFactor, Rect } from "./layout.js";

/** The round chip's right edge in the title bar plus its gap: where the bar's middle begins (`scenes/board/chrome.ts`). */
export const READY_BAR_LEFT = 70;
const BAR_INSET = 3;

/** The slot for a layout, or null when there is nowhere clear to put it. `ticker` is where the log's line is drawn. */
export function readyBarRect(formFactor: FormFactor, tabs: Rect | null, ticker: Rect | null): Rect | null {
  if ((formFactor === "phone" || formFactor === "tabletPortrait") && tabs) return { ...tabs };
  if (!ticker || formFactor === "phone" || formFactor === "tabletPortrait") return null;
  const right = ticker.x + ticker.width;
  const width = right - READY_BAR_LEFT;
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
