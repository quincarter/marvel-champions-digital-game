/** What the decks a copy came from are called (issue #1827), in the card language. */
import type { Deck, DeckAncestor, DeckLineage } from "@mc/content";
import { artLanguageNow } from "../art/art-source.js";
import type { CardLanguage } from "../art/card-language.js";
import { t } from "../i18n/translate.js";
import { deckDisplayName, deckNameIn } from "./deck-names.js";
import { unnamedDeckTitle } from "./unnamed-deck-title.js";

/** An ancestor by the name it has `now`, if it is still there, else the one it had then. */
export function ancestorNameOf(
  ancestor: DeckAncestor,
  now: Deck | undefined,
  lang: CardLanguage = artLanguageNow(),
): string {
  const then = ancestor.key.startsWith("starter:")
    ? deckNameIn(ancestor.name, ancestor.identityCardId as string, ancestor.aspects, lang)
    : ancestor.name;
  return (now && deckDisplayName(now, lang).trim()) || then.trim() || unnamedDeckTitle(ancestor, lang);
}

/** Who the games a copy carries on were played with: the deck it came from, or no one deck when there are several. */
export const carriedNameOf = (
  line: DeckLineage,
  deckOf: (key: string) => Deck | undefined,
  lang: CardLanguage = artLanguageNow(),
): string =>
  line.from.length > 1
    ? t("stats.history.earlier", undefined, lang)
    : ancestorNameOf(line.from[0]!, deckOf(line.from[0]!.key), lang);
