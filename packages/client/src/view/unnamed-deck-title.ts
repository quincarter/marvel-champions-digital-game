/** What a deck saved with no name is called: its hero and aspects, in the card language. */
import type { Deck } from "@mc/content";
import { artLanguageNow } from "../art/art-source.js";
import type { CardLanguage } from "../art/card-language.js";
import { CARDS_BY_ID } from "../content/pool.js";
import { aspectName } from "./aspect-stamp.js";
import { localHeroName } from "./deck-names.js";
import { cardDisplayName } from "./hero-names.js";

export function unnamedDeckTitle(
  deck: Pick<Deck, "identityCardId" | "aspects">,
  lang: CardLanguage = artLanguageNow(),
): string {
  const id = deck.identityCardId as string;
  const identity = CARDS_BY_ID.get(id);
  const hero = localHeroName(id, identity ? cardDisplayName(identity) : id, lang);
  return [hero, ...deck.aspects.map((aspect) => aspectName(aspect, lang))].join(" · ");
}
