/**
 * The Tinkerer sheet (#1558) as the plain model `mc-tinkerer-sheet` takes: the hero and aspects Random rolled under the
 * Tinkerer setting when the player has no deck for them, worded, with Create deck, Import deck and Reroll.
 */
import type { CoreAspect } from "@mc/content";
import { artLanguageNow } from "../../art/art-source.js";
import type { TinkererSheetModel } from "../../components/seats/seats.types.js";
import { currentCardsById } from "../../content/pool.js";
import { t } from "../../i18n/translate.js";
import { aspectStampsOf } from "../../view/aspect-stamp.js";
import { localHeroName } from "../../view/deck-names.js";
import { cardDisplayName } from "../../view/hero-names.js";
import { aspectLabelOf } from "../../view/seat-slots.js";
import { cardStampOf } from "../../view/seats-panel-model.js";

export function tinkererSheetOf(
  roll: { readonly identityCardId: string; readonly aspects: readonly CoreAspect[] } | null,
): TinkererSheetModel | null {
  if (roll === null) return null;
  const lang = artLanguageNow();
  const card = currentCardsById().get(roll.identityCardId);
  const hero = localHeroName(roll.identityCardId, card ? cardDisplayName(card) : roll.identityCardId, lang);
  return {
    title: t("seats.tinkerer.title"),
    message: t("seats.tinkerer.noDeck", { hero, aspects: aspectLabelOf(roll.aspects, lang) }),
    stamps: aspectStampsOf(roll.aspects, lang).map(cardStampOf),
    createLabel: t("seats.tinkerer.create"),
    importLabel: t("seats.tinkerer.import"),
    rerollLabel: t("seats.tinkerer.reroll"),
    backLabel: t("common.back"),
  };
}
