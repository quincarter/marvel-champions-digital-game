/**
 * The choice sheet in a docked panel too short for its usual chrome (a phone's collapsed villain phase): what the
 * chrome gives up, so the choices, the instruction and Confirm stay. Pure geometry; `scenes/choice.ts` draws it.
 */
import type { PendingChoice } from "@mc/engine";
import { hit } from "../tokens.js";
import type { Rect } from "./layout.js";

export const COMPACT_INSET = 4;
export const COMPACT_COMMIT_HEIGHT = 48;
export const COMPACT_SOURCE_HEIGHT = hit.target;
/** A tile grows to this where the dock has room to spare. */
export const COMPACT_TILE_MAX_HEIGHT = 72;
/** The least height of a seat's tile: two lines of words. */
export const COMPACT_PLAYER_TILE_HEIGHT = hit.target + 4;
/** The narrowest tile of picture and name; a dock that holds two side by side draws two columns. */
export const COMPACT_TILE_MIN_WIDTH = 160;

/**
 * The least the usual chrome needs to keep the choices in view: title bar, asking card, notes, two rows of choices and
 * Confirm. A shorter dock draws the compact sheet.
 */
export function usualDockHeight(input: {
  readonly stackedSeat: boolean;
  readonly sourceHeight: number;
  readonly options: number;
  /** What a trigger window says above its options (headline, "if you confirm", warning); 0 for any other. */
  readonly contextHeight?: number;
}): number {
  const bar = input.stackedSeat ? 102 : 38;
  const choices = Math.min(input.options, 2) * (hit.target + 4);
  return 16 + bar + (input.contextHeight ?? 0) + input.sourceHeight + 50 + hit.primary + 20 + choices;
}

/**
 * How a docked decision is drawn: as usual; compact; opened as the full sheet (`open`); or, for one no compact sheet can
 * hold that was collapsed again, a button back to the full sheet.
 */
export function dockRoute(input: {
  readonly short: boolean;
  /** Its own layout holds the choices: no tiles can stand in for it. */
  readonly strict: boolean;
  /** Compact tiles could answer it, but would drop words the full sheet says. */
  readonly wordy: boolean;
  /** The full sheet has already come up for this decision. */
  readonly opened: boolean;
}): "usual" | "compact" | "open" | "reopen" {
  if (!input.short) return "usual";
  if (input.strict) return input.opened ? "reopen" : "open";
  return input.wordy && !input.opened ? "open" : "compact";
}

/** Prompts whose options are words or rows that read as tiles of picture and name; the rest have layouts of their own. */
export function fitsCompactTiles(choice: Pick<PendingChoice, "options">): boolean {
  return choice.options.every((option) => option.ref.kind !== "facedownCard" && option.ref.kind !== "cardDefinition");
}

export interface TileGrid {
  /** One rect per option, at scroll 0. */
  readonly slots: readonly Rect[];
  readonly rowOf: readonly number[];
  /** Per visual row, its height and the gap under it: what a scroll region takes. */
  readonly scrollHeights: readonly number[];
  readonly scrolls: boolean;
}

/** `heights.length` tiles over `area`, in `columns`, each row as tall as its tallest tile. */
export function tileGrid(area: Rect, heights: readonly number[], columns: number, gap = 4): TileGrid {
  const rows = Math.ceil(heights.length / columns);
  const rowHeights = Array.from({ length: rows }, (_u, row) =>
    Math.max(...heights.slice(row * columns, (row + 1) * columns)),
  );
  const content = rowHeights.reduce((sum, h) => sum + h, 0) + gap * Math.max(0, rows - 1);
  const scrolls = content > area.height + 0.5;
  const width = (area.width - (scrolls ? 10 : 0) - gap * (columns - 1)) / columns;
  const tops: number[] = [];
  let y = area.y;
  for (const h of rowHeights) {
    tops.push(y);
    y += h + gap;
  }
  return {
    slots: heights.map((_h, i) => {
      const row = Math.floor(i / columns);
      return { x: area.x + (i % columns) * (width + gap), y: tops[row]!, width, height: rowHeights[row]! };
    }),
    rowOf: heights.map((_h, i) => Math.floor(i / columns)),
    scrollHeights: rowHeights.map((h, i) => h + (i < rows - 1 ? gap : 0)),
    scrolls,
  };
}

/** "Max 1 per deck": how many a deck may hold, which no question is about. */
const DECK_LIMIT = /\bm[aá]x(?:imo)?\.? \d+ (?:per deck|por mazo)/gi;

/**
 * The asking card's text for `maxLines`: all of it where it fits. Else, where the engine says what is being done, the
 * paragraph and whole sentences that say so (`actionStem`, "discard"), marked "…" for what went before; else as printed.
 */
export function askingText(
  rulesText: string,
  maxLines: number,
  linesOf: (text: string) => number,
  actionStem: string | null,
): string {
  if (linesOf(rulesText) <= maxLines || actionStem === null) return rulesText;
  const stem = actionStem.toLocaleLowerCase();
  const says = (text: string): boolean => text.replace(DECK_LIMIT, "").toLocaleLowerCase().includes(stem);
  const paragraph = rulesText.split(/\n+/).find(says);
  if (paragraph === undefined) return rulesText;
  if (linesOf(paragraph) <= maxLines) return paragraph;
  const sentences = paragraph.split(/(?<=[.!?])\s+/);
  const asks = sentences.findIndex(says);
  if (asks <= 0) return paragraph;
  // From the sentence that says it, with as many before it as still fit.
  let from = asks;
  const tail = (start: number): string => `${start > 0 ? "… " : ""}${sentences.slice(start).join(" ")}`;
  while (from > 0 && linesOf(tail(from - 1)) <= maxLines) from--;
  return tail(from);
}

/** The first of `variants`, longest first, no taller than `room`; null when not even the last is. */
export function firstThatFits(
  variants: readonly string[],
  heightOf: (text: string) => number,
  room: number,
): number | null {
  const index = variants.findIndex((text) => heightOf(text) <= room);
  return index < 0 ? null : index;
}

/**
 * `askingText` as it is drawn in `maxLines` lines: a text that still runs over is cut at a whole word and ends in an
 * ellipsis, so it is never read as the end of the sentence.
 */
export function cardWords(
  rulesText: string,
  maxLines: number,
  linesOf: (text: string) => number,
  actionStem: string | null,
): string {
  const words = askingText(rulesText, maxLines, linesOf, actionStem);
  if (linesOf(words) <= maxLines) return words;
  const parts = words.split(/(?<=\s)/);
  let kept = parts.length - 1;
  const cut = (): string => `${parts.slice(0, kept).join("").trimEnd()} …`;
  while (kept > 1 && linesOf(cut()) > maxLines) kept--;
  return cut();
}
