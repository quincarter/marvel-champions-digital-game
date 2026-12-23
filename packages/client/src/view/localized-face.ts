/**
 * Which entry of a language's text table a printed face may show, and what of it: the one rule Inspect
 * (`inspect-model.ts`), and the card search that has to find what Inspect shows (`spanish-search.ts`), both read.
 */
import type { AnyCard } from "@mc/content";
import { printedFaceCodeOf, type CardFace } from "../art/art-source.js";
import type { CardLanguage } from "../art/card-language.js";
import { localizedFaceOf, textFingerprint, type LocalizedFace } from "./card-text.js";

/** What the face reads in English. */
export interface EnglishFace {
  readonly text: { readonly printed: string; readonly current: string };
  readonly flavor: string | null;
}

export interface LocalizedFaceText {
  /** The entry the face's name comes from. */
  readonly named: LocalizedFace;
  /** The rules text as the table has it, or null where the face keeps its English. */
  readonly text: string | null;
  readonly flavor: string | null;
}

/** What `card`'s `face` shows from `lang`'s table, or null when the table has no entry for it. */
export function localizedFaceTextOf(
  card: AnyCard,
  face: CardFace,
  english: EnglishFace,
  lang: CardLanguage,
): LocalizedFaceText | null {
  // The face's scan names its MarvelCDB code, mostly: Vision's Intangible scans as 26002a where MarvelCDB says 26002,
  // so the code without its letter is tried too, then the card's own id.
  const stem = printedFaceCodeOf(card, face);
  if (stem === null) return null;
  const codes = [...new Set([stem, stem.replace(/a$/, ""), card.id as string])];
  // The rules text and flavor show only where they translate this face's own English: MarvelCDB's English for the code
  // must fingerprint the same as the data's printing (`e`; or, for a face with no rules text, its flavor, `g`). Core's
  // main schemes name their scans crossed, so a code can belong to the other side.
  const { printed, current } = english.text;
  const ownFace = (entry: LocalizedFace): boolean =>
    entry.e !== undefined
      ? entry.e === textFingerprint(printed || current)
      : entry.g !== undefined && english.flavor !== null && entry.g === textFingerprint(english.flavor);
  const entries = codes.map((code) => localizedFaceOf(code, lang));
  const matched = entries.find((entry) => entry !== null && ownFace(entry)) ?? null;
  const named = matched ?? entries[0] ?? entries[1] ?? null;
  if (!named) return null;
  // A face with errata keeps the English current text and its errata diff (Marked for Death 04028: MarvelCDB's Spanish
  // translates the printing, not the correction).
  const errata = printed !== "" && printed !== current;
  return { named, text: errata ? null : (matched?.t ?? null), flavor: matched?.f ?? null };
}
