/**
 * What the chrome layer (`dom/chrome-layer.ts`) draws: for each of the four shared chrome buttons, where it is now, or
 * null while the screen that is up hides it. The chrome scenes (`scenes/theme-button.ts` and its three siblings) follow
 * the screens' slots every frame and publish here; the layer listens and draws. Nothing here paints.
 */
import type { Rect } from "../view/layout.js";
import { setAskingStrip, setMusicSlot } from "./music-slot.js";
import { setReportSlot } from "./report-slot.js";
import { setThemeSlot } from "./theme-slot.js";

export type ChromeButtonKey = "theme" | "language" | "music" | "report";

export interface ChromeButtonState {
  /** Where the button is drawn, or null while it is hidden (no slot, a pop-up over it, or the Title drawing its own). */
  readonly rect: Rect | null;
  /** Drawn as hovered while its pop-up is open. */
  readonly lit: boolean;
}

const HIDDEN: ChromeButtonState = { rect: null, lit: false };
const states = new Map<ChromeButtonKey, ChromeButtonState>();
const listeners = new Set<() => void>();

const sameRect = (a: Rect | null, b: Rect | null): boolean =>
  a === b || (a !== null && b !== null && a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height);

/** Publishes a button's state; a no-op when it is the state already published. */
export function setChromeButton(key: ChromeButtonKey, state: ChromeButtonState): void {
  const was = chromeButton(key);
  if (sameRect(was.rect, state.rect) && was.lit === state.lit) return;
  states.set(key, state);
  for (const listener of [...listeners]) listener();
}

export function chromeButton(key: ChromeButtonKey): ChromeButtonState {
  return states.get(key) ?? HIDDEN;
}

/** Calls `listener` whenever a button's state changes; returns the function that stops listening. */
export function onChromeChange(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

const quietBars = new Set<string>();
let quiet = false;

/** Whether `sceneKey`'s top bar is a quiet one, whose buttons have no rim. */
export function setQuietBar(sceneKey: string, on: boolean): void {
  if (on) quietBars.add(sceneKey);
  else quietBars.delete(sceneKey);
}

/** `sceneKey` has no top bar any more: its buttons' places go with it, and so does the bar's look. */
export function clearChromeBar(sceneKey: string): void {
  setThemeSlot(sceneKey, null);
  setReportSlot(sceneKey, null);
  setMusicSlot(sceneKey, null);
  setAskingStrip(sceneKey, null);
  setQuietBar(sceneKey, false);
}

/** The buttons stand in `sceneKey`'s bar now (`scenes/report-button.ts` follows it). */
export function setChromeHost(sceneKey: string | null): void {
  const next = sceneKey !== null && quietBars.has(sceneKey);
  if (next === quiet) return;
  quiet = next;
  for (const listener of [...listeners]) listener();
}

export const chromeQuiet = (): boolean => quiet;
