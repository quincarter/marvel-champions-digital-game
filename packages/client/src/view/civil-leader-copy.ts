/** The words of a Civil War leader card (step 2) in the player's language: the view model's, not the element's. */
import { artLanguageNow } from "../art/art-source.js";
import type { CardLanguage } from "../art/card-language.js";
import { t, tPlural } from "../i18n/translate.js";

/** What a leader card says, complete phrases already translated. */
export interface LeaderCopy {
  /** The Inspect button offered on a leader that is not chosen. */
  readonly choose: string;
  /** "Iron Man set, 10 cards". */
  readonly ownSet: string;
  /** "Always in: Iron Man set, 10 cards". */
  readonly always: string;
  /** Per stage: "Stage I: 4 HP". */
  readonly stageLines: readonly string[];
  /** Per stage: the button under its card, "Read stage I ▸". */
  readonly readLabels: readonly string[];
}

export function leaderCopyOf(
  set: { readonly name: string; readonly cards: number } | null,
  stages: readonly { readonly numeral: string; readonly hp: string }[],
  lang: CardLanguage = artLanguageNow(),
): LeaderCopy {
  const ownSet = set ? tPlural("civilWar.ownSet", set.cards, { set: set.name }, lang) : "";
  return {
    choose: t("civilWar.chooseLeader", undefined, lang),
    ownSet,
    always: ownSet ? t("civilWar.alwaysIn", { set: ownSet }, lang) : "",
    stageLines: stages.map((stage) => t("civilWar.stageHp", { numeral: stage.numeral, hp: stage.hp }, lang)),
    readLabels: stages.map((stage) => t("civilWar.readStage", { numeral: stage.numeral }, lang)),
  };
}
