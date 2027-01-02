/** The words of a copy's "Keep the record" switch, in the deck builder and in History (#1827). */
import type { Deck } from "@mc/content";
import { t, tPlural } from "../i18n/translate.js";
import { changesFromParent } from "./deck-lineage.js";

type Lang = Parameters<typeof t>[2];

export function keepRecordWords(
  deck: Deck,
  games: number,
  parent: string,
  lang?: Lang,
): { readonly label: string; readonly detail: string } {
  const { cards, printing } = changesFromParent(deck) ?? { cards: 0, printing: false };
  const detail =
    cards > 0
      ? tPlural("deckBuilder.keepRecord.changes", cards, { deck: parent }, lang)
      : t(printing ? "deckBuilder.keepRecord.printing" : "stats.history.copied", { name: parent }, lang);
  return { label: tPlural("deckBuilder.keepRecord", games, {}, lang), detail };
}
