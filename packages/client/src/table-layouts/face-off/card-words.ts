/** The words of this layout's options, in every language the app has: they live with the layout, so they leave with it. */

import type { CardLanguage } from "../../art/card-language.js";
import type { CharacterCards } from "./face-off-card.js";

export interface CardWords extends Readonly<Record<CharacterCards, string>> {
  readonly heading: string;
  readonly detail: string;
}

export const CARD_WORDS: Readonly<Record<CardLanguage, CardWords>> = {
  en: {
    heading: "Hero and villain cards",
    detail:
      "The whole card on its side, only its edge, or none. A small screen, or the Tablet table density, tucks the card or leaves it out.",
    shown: "Shown",
    tucked: "Tucked",
    hidden: "Hidden",
  },
  es: {
    heading: "Cartas de héroe y villano",
    detail:
      "La carta entera en su lado, solo el borde o ninguna. En una pantalla pequeña, o con la densidad de la mesa en Tableta, asoma o no aparece.",
    shown: "A la vista",
    tucked: "Asomando",
    hidden: "Ocultas",
  },
};
