/**
 * The Tinkerer sheet (#1558) as the plain model `mc-tinkerer-sheet` takes, worded from `SeatsState.tinkerer`: the hero and
 * aspects Random rolled under the Tinkerer setting when it could seat nothing (no deck: Create deck, Import deck; a deck
 * the filters hide or that can't take the seat: Use this deck or Edit deck), or the deck built or imported for the seat
 * that can't take it (Edit deck). Reroll is always offered, and a Reroll that found nothing else says so.
 */
import { artLanguageNow } from "../../art/art-source.js";
import type { TinkererSheetModel } from "../../components/seats/seats.types.js";
import { currentCardsById } from "../../content/pool.js";
import { t } from "../../i18n/translate.js";
import { aspectStampsOf } from "../../view/aspect-stamp.js";
import { localHeroName } from "../../view/deck-names.js";
import { cardDisplayName } from "../../view/hero-names.js";
import { aspectLabelOf } from "../../view/seat-slots.js";
import { cardStampOf } from "../../view/seats-panel-model.js";
import type { TinkererSheetState } from "./seats-state.js";

function messageOf(sheet: TinkererSheetState, hero: string, aspects: string): string {
  const deck = sheet.deckName ?? "";
  switch (sheet.kind) {
    case "none":
      return t("seats.tinkerer.noDeck", { hero, aspects });
    case "owned":
      return sheet.reason
        ? t("seats.tinkerer.owned", { hero, aspects, deck, reason: sheet.reason })
        : t("seats.tinkerer.ownedHidden", { hero, aspects, deck });
    case "arrived":
      return t("seats.tinkerer.arrived", { deck, reason: sheet.reason ?? "" });
  }
}

function choicesOf(sheet: TinkererSheetState): TinkererSheetModel["choices"] {
  const reroll = { choice: "reroll", label: t("seats.tinkerer.reroll") } as const;
  const edit = { choice: "edit", label: t("seats.tinkerer.edit") } as const;
  switch (sheet.kind) {
    case "none":
      return [
        { choice: "create", label: t("seats.tinkerer.create") },
        { choice: "import", label: t("seats.tinkerer.import") },
        reroll,
      ];
    case "owned":
      return [sheet.usable ? { choice: "use", label: t("seats.tinkerer.use") } : edit, reroll];
    case "arrived":
      // A legal deck kept out by the table (its hero at another seat) is not mended by editing it.
      return sheet.usable ? [reroll] : [edit, reroll];
  }
}

export function tinkererSheetOf(sheet: TinkererSheetState | null): TinkererSheetModel | null {
  if (sheet === null) return null;
  const lang = artLanguageNow();
  const card = currentCardsById().get(sheet.identityCardId);
  const hero = localHeroName(sheet.identityCardId, card ? cardDisplayName(card) : sheet.identityCardId, lang);
  return {
    title: t("seats.tinkerer.title"),
    message: messageOf(sheet, hero, aspectLabelOf(sheet.aspects, lang)),
    note: sheet.onlyRoll ? t("seats.tinkerer.onlyRoll") : null,
    stamps: aspectStampsOf(sheet.aspects, lang).map(cardStampOf),
    choices: choicesOf(sheet),
    backLabel: t("common.back"),
  };
}
