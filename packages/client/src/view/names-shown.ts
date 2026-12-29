/**
 * A card's name as a notice shows it (`ability-refusal.ts`, `threat-block.ts`): in Spanish when the card language is
 * Spanish and the table's text has the card's printed name.
 */
import type { GameState, InstanceId } from "@mc/engine";
import { languageNow } from "../i18n/translate.js";
import { cardWord, namingCardsAsWords } from "./log-words.js";
import { localizedFaceOf } from "./card-text.js";
import { localHeroName } from "./deck-names.js";
import { cardDisplayName } from "./hero-names.js";
import { cardName as englishCardName } from "./names.js";

/**
 * A card's name as this notice shows it: in Spanish when the card language is Spanish and the table's text has the card's
 * printed name, and the card reads as that printed name (a facedown card, a flipped side or an identity form keeps the
 * name the table shows), else as `cardName` gives it. Display only: nothing matches on it.
 */
export function cardName(state: GameState, id: InstanceId): string {
  return nameShown(state, id, englishCardName(state, id));
}

/** `cardName` over a name read another way: `shown` is what the table calls the card in English. */
export function nameShown(state: GameState, id: InstanceId, shown: string): string {
  const card = state.instances[id] ? state.cardPool[state.instances[id]!.cardId as string] : undefined;
  if (!card) return shown;
  // Worded for a log line: named when the line is drawn, in the language and with the names of that moment.
  if (namingCardsAsWords()) return card.name === shown ? cardWord(card.id as string, shown) : shown;
  // A hero who shares a name reads "Black Panther (T'Challa)": the name is translated, the alter ego kept.
  if (card.type === "hero_identity" && shown === cardDisplayName(card))
    return localHeroName(card.id as string, shown, languageNow());
  if (card.name !== shown) return shown;
  return localizedFaceOf(card.id as string, languageNow())?.n ?? shown;
}
