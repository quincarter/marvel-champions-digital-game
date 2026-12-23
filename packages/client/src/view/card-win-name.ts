import type { AnyCard } from "@mc/content";
import type { CardLanguage } from "../art/card-language.js";
import { artLanguageNow } from "../art/art-source.js";
import { localizedNameOf } from "./card-names.js";
import { localizedFaceOf } from "./card-text.js";

/**
 * The name of the card that won the game (`GameRecord.wonBy`), as the game log names it: a main scheme by the stage
 * that won, a card's own printed name in the card language. A later stage's name has no translation, so it stays as
 * printed.
 */
export function cardWinName(card: AnyCard, stageIndex?: number, lang: CardLanguage = artLanguageNow()): string {
  const stage = card.type === "main_scheme" && stageIndex !== undefined ? card.stages[stageIndex]?.name : undefined;
  if (stage !== undefined && stage !== card.name) return stage;
  const id = card.id as string;
  return localizedNameOf(id, lang) ?? localizedFaceOf(id, lang)?.n ?? card.name;
}
