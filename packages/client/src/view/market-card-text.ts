/**
 * A Market card's words in the player's language (#1134): its name, its one-line shelf blurb and its "EVENT · THWART"
 * kind label. English comes from the Market view model (`campaign-market-model.ts`, which reads the card data); Spanish
 * from the card text table (`card-text.ts`, MarvelCDB's Spanish site), shown only where it translates this card's own
 * English printing, the way Inspect does. Until the table arrives, or for a card it lacks, the English shows.
 */
import type { AnyCard } from "@mc/content";
import { artLanguageNow } from "../art/art-source.js";
import { BASE_CARD_LANGUAGE, type CardLanguage } from "../art/card-language.js";
import { cardTextDisplayEs } from "./card-text-display.js";
import { localizedFaceOf, textFingerprint } from "./card-text.js";
import { cardTypeWordOf } from "./card-type-word.js";

export interface MarketCardWords {
  readonly name: string;
  readonly detail: string;
  readonly kindLabel: string;
}

const printingOf = (card: AnyCard): { readonly printed: string; readonly current: string } | null => {
  const text = (card as { readonly text?: { readonly printed?: string; readonly current?: string } }).text;
  return text ? { printed: text.printed ?? "", current: text.current ?? "" } : null;
};

/** The Spanish blurb's price sentence ("Coste en créditos: 1."): the price tag shows it already. */
const PRICE_SENTENCE_ES = /^coste en créditos:?\s*\d+\.?\s*/i;
/** "Acción de Héroe (intervención): …": the trait the first ability names, as the English "Hero Action (thwart)". */
const ABILITY_TRAIT_ES = /^(?:acción|interrupción|respuesta) de héroes?\s*\(([^)]+)\)/i;

/** A card's name in `lang` where the card text table has it, else `english` as the data prints it. */
export const cardNameIn = (cardId: string, english: string, lang: CardLanguage = artLanguageNow()): string =>
  localizedFaceOf(cardId, lang)?.n ?? english;

/** The card's name in `lang` (always, where the table has it), and its text where it matches this printing. */
export function marketCardWordsIn(
  card: AnyCard | undefined,
  english: MarketCardWords,
  lang: CardLanguage = artLanguageNow(),
): MarketCardWords {
  if (!card || lang === BASE_CARD_LANGUAGE) return english;
  const entry = localizedFaceOf(card.id as string, lang);
  if (!entry) return english;
  const name = entry.n ?? english.name;
  const printing = printingOf(card);
  // Errata keeps the English current text (Inspect's rule): the Spanish translates the printing, not the correction.
  const ownText =
    entry.t !== undefined &&
    printing !== null &&
    (printing.printed === "" || printing.printed === printing.current) &&
    entry.e === textFingerprint(printing.printed || printing.current);
  if (!ownText || lang !== "es") return { ...english, name };
  const detail = cardTextDisplayEs(entry.t!.replace(PRICE_SENTENCE_ES, "").trim());
  const type = cardTypeWordOf(card.type, lang).toLocaleUpperCase(lang);
  const trait = ABILITY_TRAIT_ES.exec(detail)?.[1];
  return { name, detail, kindLabel: trait ? `${type} · ${trait.toLocaleUpperCase(lang)}` : type };
}
