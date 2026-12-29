/**
 * A player card as a search document for the search worker (`view/deck-search.ts`): its name and subtitle first, then
 * its traits, type, aspect and pack, then its rules text as the weakest field. The deck builder's and Decks' card searches use it,
 * so a card is found the same way on both screens. With the card language Spanish, its Spanish traits, type, aspect,
 * pack and rules text join the English ones at the same strength (issue #1655). The wording of a card's V2-style scan
 * counts as its rules text too.
 */
import type { AnyCard } from "@mc/content";
import { v2WordingsOf } from "./v2-wording.js";
import type { SearchDocument } from "./deck-search.js";
import { spanishPackNameOf, type SpanishWords } from "./spanish-search.js";

/** A card's current rules text as plain words: "[thwart]" reads "thwart", "S.H.I.E.L.D._Agent" reads "S.H.I.E.L.D. Agent". */
export function plainRulesTextOf(card: AnyCard): string {
  if (!("text" in card) || !card.text) return "";
  const text = card.text as unknown;
  const current = typeof text === "string" ? text : ((text as { readonly current?: string }).current ?? "");
  return plainText(current);
}

const plainText = (text: string): string => text.replace(/[[\]]/g, " ").replace(/_/g, " ").replace(/\s+/g, " ").trim();

/** `localName` is the card's name in the player's card language when it differs (`view/card-names.ts`): searchable as a name too. */
export function cardSearchDocumentOf(
  card: AnyCard,
  packName?: string,
  localName?: string | null,
  spanish?: SpanishWords,
): SearchDocument {
  const subtitle = "subtitle" in card && typeof card.subtitle === "string" ? card.subtitle : null;
  const traits = "traits" in card ? (card.traits as readonly string[]) : [];
  const aspect = "aspect" in card && typeof card.aspect === "string" ? card.aspect : null;
  const rules = plainRulesTextOf(card);
  const spanishPack = spanish && packName ? spanishPackNameOf(packName) : null;
  return {
    id: card.id as string,
    primary: [card.name, ...(localName && localName !== card.name ? [localName] : []), ...(subtitle ? [subtitle] : [])],
    secondary: [
      ...traits,
      card.type.replace(/_/g, " "),
      ...(aspect ? [aspect] : []),
      ...(packName ? [packName] : []),
      ...(spanishPack ? [spanishPack] : []),
      ...(spanish ? [...spanish.traits, ...spanish.type, ...spanish.aspect] : []),
    ],
    notes: [
      ...(rules ? [rules] : []),
      ...v2WordingsOf(card, "en").map(plainText),
      ...(spanish ? [...spanish.text, ...v2WordingsOf(card, "es")] : []),
    ],
  };
}
