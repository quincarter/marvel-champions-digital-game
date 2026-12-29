/**
 * The V2 wording of a card's rules text for the card search (issue #1655). The search reads it beside the
 * original wording whichever style the settings show, so a card is found by the words on either printing.
 */
import type { AnyCard } from "@mc/content";
import { printedFaceCodeOf, type CardFace } from "../art/art-source.js";
import type { CardLanguage } from "../art/card-language.js";
import { v2WordingOfScan } from "../art/v2-text.js";
import { plainSpanish } from "./spanish-search.js";

/** The Spanish wordings as plain words, by the wording: a search reads every card's for each question. */
const plainWords = new Map<string, string>();

function plainOnce(text: string): string {
  let plain = plainWords.get(text);
  if (plain === undefined) plainWords.set(text, (plain = plainSpanish(text)));
  return plain;
}

/**
 * The V2 rules text of the card's front and back in `lang`: none for a card the English search reads no rules of, and none
 * until that language's words are in (`view/search-tables.ts` loads them).
 */
export function v2WordingsOf(card: AnyCard, lang: CardLanguage): readonly string[] {
  if (!("text" in card)) return [];
  const faces: readonly CardFace[] = [
    { kind: "front" },
    ...("flipSide" in card && card.flipSide ? [{ kind: "flipSide" } as const] : []),
  ];
  const stems = new Set(faces.map((face) => printedFaceCodeOf(card, face)).filter((stem) => stem !== null));
  const words = [...stems].map((stem) => v2WordingOfScan(stem, lang)).filter((text) => text !== null);
  return lang === "es" ? words.map(plainOnce) : words;
}
