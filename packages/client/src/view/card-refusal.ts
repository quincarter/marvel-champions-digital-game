/**
 * A press on a hand card that cannot be played, on the new tables: the card hops and a line says why
 * (`scenes/board/refusal-note.ts`). The words are the engine's own reason, never a judgement made here.
 */
import { languageNow, t } from "../i18n/translate.js";
import { basicRefusalWords } from "./basic-refusal-words.js";
import { rectsOverlap, type BoardLayout, type Rect } from "./layout.js";
import { bezier } from "./setup-timeline.js";

export const REFUSAL = { hopMs: 320, rise: 18, top: 0.4, noteMs: 4000 } as const;

/** How far up the card is, `ms` into its hop. */
export function hopOffset(ms: number): number {
  const t = ms / REFUSAL.hopMs;
  if (t <= 0 || t >= 1) return 0;
  const easeOut = (share: number): number => bezier(0, 0, 0.58, 1, share);
  return t < REFUSAL.top
    ? -REFUSAL.rise * easeOut(t / REFUSAL.top)
    : -REFUSAL.rise * (1 - easeOut((t - REFUSAL.top) / (1 - REFUSAL.top)));
}

/**
 * The line: the card that bars it where one does, else the engine's sentence in the app's language, and the hand tag's
 * word where there is no translation of it.
 */
export function refusalWords(message: string, tag: string | null, barredBy: string | null): string {
  if (barredBy) return t("inspect.attackBarredBy", { card: barredBy });
  const words = basicRefusalWords(message);
  const line = languageNow() !== "en" && words === message && tag ? tag : words;
  return `${line.charAt(0).toUpperCase()}${line.slice(1).replace(/\.$/, "")}.`;
}

/**
 * Where the line's box goes: in the bottom right corner (along the foot on a small screen), moved off whatever control
 * it would lie on there: to the left of it where that is free, else above it. Never over the action buttons, the hand
 * or `drawn` (the hand's cards as they stand, which rise over their zone, and the piles).
 */
export function refusalNoteRect(
  { viewport, zones, basics, smallScreen }: BoardLayout,
  height: number,
  drawn: readonly Rect[] = [],
): Rect {
  const width = smallScreen ? viewport.width - 16 : Math.min(420, viewport.width * 0.36);
  const x = smallScreen ? viewport.x + 8 : viewport.x + viewport.width - width - 12;
  const keep = [zones.actionBar, zones.hand, basics, ...drawn].filter((rect): rect is Rect => !!rect);
  const top = zones.chrome.y + zones.chrome.height + 4;
  const on = (box: Rect): Rect[] => keep.filter((rect) => rectsOverlap(box, rect));
  let box = { x, y: viewport.y + viewport.height - height - 8, width, height };
  for (let hit = on(box); hit.length > 0 && box.y > top; hit = on(box)) {
    const left = { ...box, x: Math.min(...hit.map((rect) => rect.x)) - width - 8 };
    if (!smallScreen && left.x >= viewport.x + 8 && on(left).length === 0) return left;
    box = { ...box, y: Math.max(top, Math.min(...hit.map((rect) => rect.y)) - height - 8) };
  }
  return box;
}
