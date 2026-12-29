/**
 * Which shape the Inspect overlay takes, and the few numbers the page's CSS cannot know: the picture box's proportions
 * (they follow the scan) and whether the "Rules & state" panel is only its action strip. Everything else about Inspect's
 * layout is CSS in `views/inspect/mc-inspect-page` (docs/phase4-screen-gaps.md section 3 "W8"; D08, P14, T06).
 *
 * **Two shapes, chosen by form factor alone, not by a width threshold.** D08's pair, a paper card beside an ink "Rules &
 * state" panel, is the desktop and tablet shape in both orientations; only a true phone (`formFactorFor` under 768px
 * wide) gets P14's bottom sheet. Owner feedback, 2026-09-18: tablet portrait (768x1024) must read like the desktop pair.
 */
import type { InspectCard } from "../settings.js";
import { formFactorFor } from "./layout.js";

export type InspectMode = "panels" | "sheet";

/** The shape for a viewport: the sheet for a phone, the pair for everything else. */
export function inspectModeOf(viewport: { readonly width: number; readonly height: number }): InspectMode {
  return formFactorFor(viewport.width, viewport.height) === "phone" ? "sheet" : "panels";
}

/** P14's own 116x164 thumbnail. */
export const SHEET_THUMB = { width: 116, height: 164 } as const;

/** What the picture box's height over its width should be: the scan's own proportions for a landscape one. */
export interface ScanSize {
  readonly width: number;
  readonly height: number;
}

const isLandscape = (scan: ScanSize | null): scan is ScanSize =>
  scan !== null && scan.width > 0 && scan.height > 0 && scan.width > scan.height;

/**
 * The card panel's picture box: a landscape scan (a main scheme, a villain stage) gets a band as tall as the card. An
 * upright one takes whatever height the words leave on every screen, so its box is only said to be no wider than tall.
 */
export function panelArtAspect(scan: ScanSize | null): number {
  return isLandscape(scan) ? scan.height / scan.width : 1;
}

/**
 * The thumbnail box for a scan of `source` pixels: the portrait box as is, but a landscape scan gets a box only as tall
 * as the card, so the art is not letterboxed in bands of empty parchment. `null` (the scan has not loaded yet, or there
 * is none) keeps the portrait box.
 */
export function thumbSizeFor(source: ScanSize | null): ScanSize {
  if (!isLandscape(source)) return SHEET_THUMB;
  return {
    width: SHEET_THUMB.width,
    height: Math.min(SHEET_THUMB.height, Math.round((SHEET_THUMB.width * source.height) / source.width)),
  };
}

/** Portrait phone (taller than wide): the sheet stacks a full-width scan over the text. Landscape keeps the thumbnail beside it. */
export function sheetStacked(
  viewport: { readonly width: number; readonly height: number },
  inspectCard: InspectCard = "large",
): boolean {
  return inspectCard === "large" && viewport.width < viewport.height;
}

/** The sheet's picture box, height over width: a stacked sheet follows the scan, a side-by-side one the thumbnail. */
export function sheetArtAspect(scan: ScanSize | null, stacked: boolean): number {
  if (stacked)
    return scan && scan.width > 0 && scan.height > 0
      ? scan.height / scan.width
      : SHEET_THUMB.height / SHEET_THUMB.width;
  const thumb = thumbSizeFor(scan);
  return thumb.height / thumb.width;
}

/**
 * What the "Rules & state" panel is when the card has nothing to put in it (a printed card in the Civil War builder: no
 * game behind it, so no verdict, timing, notes or history). With a choice open the panel is only the choice buttons, so
 * it drops its heading and shrinks to a strip at the card's foot. With no choice either it keeps the full panel, which
 * says it has nothing to add: a panel that came and went card by card read as a missing side (the owner, 2026-10-24).
 * Anything in it, or a card in a game, keeps the full panel.
 */
export type RulesPanelMode = "full" | "compact";
export function rulesPanelMode(sectionCount: number, historyCount: number, choiceOpen: boolean): RulesPanelMode {
  if (sectionCount > 0 || historyCount > 0) return "full";
  return choiceOpen ? "compact" : "full";
}
