/**
 * The icon lines under the card hover popover's enlarged card (issue #1518): what each icon the card prints means and
 * whether it counts right now, read from `cardIconsInGame`. Plain data and the line math; `ui/card-hover-preview.ts`
 * draws it. Purely passive, like the rest of the popover: no line is a control or a hover target, and a doesn't-count
 * line differs from a counts line by its words ("Counts now" / "Doesn't count right now"), never by colour alone.
 */
import { t } from "../i18n/translate.js";
import type { CardIconEntry } from "./card-icons.js";

/** At most this many icon lines; the rest are one "and N more" line. */
export const HOVER_ICON_MAX_LINES = 3;
/** The font size of an icon line, and the glyph column's width in front of its words. */
export const HOVER_ICON_FONT_SIZE = 15;
export const HOVER_ICON_GLYPH_WIDTH = 26;
/** Space above and below the block inside the popover's dark band. */
export const HOVER_ICON_PAD = 7;
/** Gap between two lines. */
export const HOVER_ICON_GAP = 3;
/** A doesn't-count line is drawn a little quieter; its words say so as well. */
export const HOVER_ICON_DIM_ALPHA = 0.8;

export interface HoverIconLine {
  /** The icon's letter in the Champions Icons font, or null for the "and N more" line. */
  readonly glyph: string | null;
  /** "Boost icon ×2. Counts now: …" (the label alone when there is no note). */
  readonly text: string;
  /** False for a line that doesn't count right now (drawn quieter). */
  readonly appliesNow: boolean;
}

/** The lines for a card's icon entries: nothing for none, otherwise up to `max`, then "and N more: Inspect for all". */
export function hoverIconLines(entries: readonly CardIconEntry[], max: number = HOVER_ICON_MAX_LINES): HoverIconLine[] {
  if (entries.length === 0) return [];
  // One extra icon would take as many lines as its "and 1 more" line, so it is shown rather than counted.
  const shown = entries.length <= max ? entries.length : max;
  const lines: HoverIconLine[] = entries.slice(0, shown).map((entry) => ({
    glyph: entry.glyph,
    text: entry.note ? `${entry.label}. ${entry.note}` : entry.label,
    appliesNow: entry.appliesNow !== false,
  }));
  const more = entries.length - shown;
  if (more > 0) lines.push({ glyph: null, text: t("cardIcons.hoverMore", { count: more }), appliesNow: true });
  return lines;
}

/** The block's height for lines drawn `heights` tall: the lines, the gaps between, and the padding. 0 for no lines. */
export function hoverIconsBlockHeight(heights: readonly number[], padTop: number = HOVER_ICON_PAD): number {
  if (heights.length === 0) return 0;
  const sum = heights.reduce((total, h) => total + h, 0);
  return sum + HOVER_ICON_GAP * (heights.length - 1) + padTop + HOVER_ICON_PAD;
}

/** The y offset of each line from the block's top. */
export function hoverIconLineOffsets(heights: readonly number[], padTop: number = HOVER_ICON_PAD): number[] {
  const out: number[] = [];
  let y = padTop;
  for (const h of heights) {
    out.push(y);
    y += h + HOVER_ICON_GAP;
  }
  return out;
}
