/**
 * The Core Set V2 wording of a card's rules text for the card search (issue #1655). The search reads it beside the
 * original wording whichever style the settings show, so a card is found by the words on either printing.
 */
import type { AnyCard } from "@mc/content";
import { printedFaceCodeOf, type CardFace } from "../art/art-source.js";
import type { CardLanguage } from "../art/card-language.js";
import { coreV2WordingOfScan } from "../art/core-v2-text.js";

/** The V2 rules text of the card's front and back in `lang`; none for a card the English search reads no rules of. */
export function coreV2WordingsOf(card: AnyCard, lang: CardLanguage): readonly string[] {
  if (!("text" in card)) return [];
  const faces: readonly CardFace[] = [
    { kind: "front" },
    ...("flipSide" in card && card.flipSide ? [{ kind: "flipSide" } as const] : []),
  ];
  const stems = new Set(faces.map((face) => printedFaceCodeOf(card, face)).filter((stem) => stem !== null));
  return [...stems].map((stem) => coreV2WordingOfScan(stem, lang)).filter((text) => text !== null);
}
