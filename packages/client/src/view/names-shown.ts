/**
 * A card's name as a notice shows it (`ability-refusal.ts`, `threat-block.ts`): in Spanish when the card language is
 * Spanish and the table's text has the card's printed name.
 */
import type { GameState, InstanceId } from "@mc/engine";
import { artLanguageNow } from "../art/art-source.js";
import { localizedFaceOf } from "./card-text.js";
import { cardName as englishCardName } from "./names.js";

/**
 * A card's name as this notice shows it: in Spanish when the card language is Spanish and the table's text has the card's
 * printed name, and the card reads as that printed name (a facedown card, a flipped side or an identity form keeps the
 * name the table shows), else as `cardName` gives it. Display only: nothing matches on it.
 */
export function cardName(state: GameState, id: InstanceId): string {
  const shown = englishCardName(state, id);
  const card = state.instances[id] ? state.cardPool[state.instances[id]!.cardId as string] : undefined;
  if (!card || card.name !== shown) return shown;
  return localizedFaceOf(card.id as string, artLanguageNow())?.n ?? shown;
}
