import type { AnyCard, MainSchemeCard } from "@mc/content";
import type { CardLanguage } from "../art/card-language.js";
import { artLanguageNow, printedFaceCodeOf } from "../art/art-source.js";
import { localizedNameOf } from "./card-names.js";
import { localizedFaceOf } from "./card-text.js";

/** The name a card prints, in `lang`: the player's card language by default. */
export const cardNameOf = (card: AnyCard, lang: CardLanguage = artLanguageNow()): string =>
  localizedNameOf(card.id as string, lang) ?? localizedFaceOf(card.id as string, lang)?.n ?? card.name;

/**
 * The name one stage of a main scheme prints, in `lang` where the card text table has that stage's own scan ("La gran
 * fuga"). Every stage shares one card id, so the id's own entry names only the first. Some scans are named without
 * the side's letter (Klaw's stage 2: 01117) where the table has one entry a side (01117b).
 */
export function mainSchemeStageName(card: MainSchemeCard, stageIndex: number, lang: CardLanguage): string {
  const code = printedFaceCodeOf(card, { kind: "mainSchemeStage", stageIndex, side: "B" });
  const name = card.stages[stageIndex]?.name ?? card.name;
  const own = localizedFaceOf(code, lang) ?? (code === null ? null : localizedFaceOf(`${code}b`, lang));
  return own?.n ?? (name === card.name ? cardNameOf(card, lang) : name);
}

/** The name of the card that won the game (`GameRecord.wonBy`), in `lang`: a main scheme by the stage that won. */
export function cardWinName(card: AnyCard, stageIndex?: number, lang: CardLanguage = artLanguageNow()): string {
  if (card.type === "main_scheme" && stageIndex !== undefined) return mainSchemeStageName(card, stageIndex, lang);
  return cardNameOf(card, lang);
}
