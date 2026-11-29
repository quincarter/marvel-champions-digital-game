/** The words of the Civil War "cards in this set" sheet, in the player's language (the presenter's, not the element's). */
import { artLanguageNow } from "../art/art-source.js";
import type { CardLanguage } from "../art/card-language.js";
import { t, tPlural } from "../i18n/translate.js";
import type { SetSheetView } from "./civil-war-builder-art.js";

/** What the sheet says, already translated: its intro, its two buttons and the caption under each card. */
export interface CivilSheetCopy {
  readonly intro: string;
  /** "Add this set" or "Remove this set", by whether the set is chosen. */
  readonly action: string;
  readonly close: string;
  /** Under each card (the sheet's own order): "x2 · Minion", the copy count only past one. */
  readonly captions: readonly string[];
}

const TYPE_KEYS = {
  minion: "setSheet.type.minion",
  side_scheme: "setSheet.type.sideScheme",
  attachment: "setSheet.type.attachment",
  treachery: "setSheet.type.treachery",
  environment: "setSheet.type.environment",
  obligation: "setSheet.type.obligation",
  ally: "setSheet.type.ally",
} as const;

/** A card type as the sheet words it; a type with no word of its own reads as its key, as the English sheet has. */
export function setSheetTypeWord(type: string, lang: CardLanguage = artLanguageNow()): string {
  const key = TYPE_KEYS[type as keyof typeof TYPE_KEYS];
  return key ? t(key, undefined, lang) : type;
}

/** The sheet's translated copy, reusing Set up the table's "Add this set" / "Remove this set" and the shared Close. */
export function civilSheetCopyOf(
  sheet: SetSheetView,
  picked: boolean,
  lang: CardLanguage = artLanguageNow(),
): CivilSheetCopy {
  const different = sheet.cards.length;
  return {
    intro:
      sheet.totalCards === 1 && different === 1
        ? t("setSheet.introOnly", undefined, lang)
        : t(
            "setSheet.intro",
            {
              cards: tPlural("tableSetup.cardsN", sheet.totalCards, undefined, lang),
              different: tPlural("setSheet.different", different, undefined, lang),
            },
            lang,
          ),
    action: t(picked ? "tableSetup.removeSet" : "tableSetup.addSet", undefined, lang),
    close: t("common.close", undefined, lang),
    captions: sheet.cards.map(
      (card) => `${card.copies > 1 ? `x${card.copies} · ` : ""}${setSheetTypeWord(card.type, lang)}`,
    ),
  };
}
