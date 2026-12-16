/**
 * The Champions Icons font letter (`fonts/champions-icons.css`) for each card icon the glossary defines (issue #1518),
 * shared by Inspect's Icons section (`card-icons.ts`) and the Rules glossary's entry cards (`rules-reference.ts`).
 * Letters checked against the font's own drawings: a acceleration, f amplify, c crisis, h hazard, b boost, s star,
 * t per player.
 */
import type { GlossaryId } from "@mc/content";

export const ICON_GLYPH_BY_GLOSSARY_ID: Readonly<Partial<Record<GlossaryId, string>>> = {
  acceleration: "a",
  amplify: "f",
  crisisIcon: "c",
  hazardIcon: "h",
  boostIcon: "b",
  starIcon: "s",
  perPlayerIcon: "t",
};

/** The icon letter a glossary entry is drawn with, or null for an entry that names no icon. */
export function iconGlyphOf(glossaryId: string): string | null {
  return ICON_GLYPH_BY_GLOSSARY_ID[glossaryId as GlossaryId] ?? null;
}
