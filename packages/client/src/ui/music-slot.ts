/**
 * The top-bar slots screens leave for the music button (#191, `scenes/music-button.ts`), by scene key: just left of the
 * Report button's (`ui/report-slot.ts`). The button draws in the slot of the topmost running screen that has one, by
 * the same rule as the Report button (`view/report-button.ts`).
 */
import type { Rect } from "../view/layout.js";

const slots = new Map<string, Rect>();
/** Where a screen's own button left of the dark mode toggle begins, for the "Now playing" pill to open from. */
const pillEdges = new Map<string, number>();
/** Where a screen's bar asks something with buttons now, which the "Now playing" notice opens below. */
const asking = new Map<string, Rect>();
let shown: Rect | null = null;

export function setAskingStrip(sceneKey: string, rect: Rect | null): void {
  if (rect) asking.set(sceneKey, rect);
  else asking.delete(sceneKey);
}

/** The bar question of the screen whose slot the button is drawn in (`slotKey`), or null. */
export const askingStripOf = (slotKey: string | undefined): Rect | null =>
  slotKey === undefined ? null : (asking.get(slotKey) ?? null);

export function setMusicSlot(sceneKey: string, rect: Rect | null, pillEdge?: number): void {
  if (rect && pillEdge !== undefined) pillEdges.set(sceneKey, pillEdge);
  else pillEdges.delete(sceneKey);
  if (rect) slots.set(sceneKey, rect);
  else slots.delete(sceneKey);
}

/** The `pillEdge` given with the slot the button is drawn in, if any. */
export function pillEdgeOf(slot: Rect): number | undefined {
  const [key] = [...slots].find(([, rect]) => rect.x === slot.x && rect.y === slot.y) ?? [];
  return key === undefined ? undefined : pillEdges.get(key);
}

export function musicSlots(): ReadonlyMap<string, Rect> {
  return slots;
}

/** Where the music button is drawn now, or null while it is hidden: the music player opens from it. */
export function shownMusicButton(): Rect | null {
  return shown;
}

export function setShownMusicButton(rect: Rect | null): void {
  shown = rect;
}

/**
 * Where a table's focus route stops for the button, as the table draws: the slot it has just set, or null where it left
 * none. Not where the button is drawn: it follows a frame later, so after a change of layout it is still in its old
 * place. Only a replay's bar, which hides the row (`view/report-button.ts`), goes by a drawn button.
 */
export function musicStopOf(sceneKey: string, replay: boolean): Rect | null {
  return replay ? shown : (slots.get(sceneKey) ?? null);
}

let shownLanguage: Rect | null = null;

/** Where the card language button, which follows these slots too, is drawn now, or null while it is hidden. */
export function shownLanguageButton(): Rect | null {
  return shownLanguage;
}

export function setShownLanguageButton(rect: Rect | null): void {
  shownLanguage = rect;
}
