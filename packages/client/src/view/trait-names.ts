/**
 * Printed traits in Spanish, for the sentences the app words itself ("aliado Vengador") and the card search. Keyed by
 * the English trait in upper case, as the card data holds it: the Spanish cards' own words
 * (`content/trait-names-es.ts`, generated), and here only what no official Spanish card translates. A trait in
 * neither is shown as the English one.
 */
import { BASE_CARD_LANGUAGE, type CardLanguage } from "../art/card-language.js";
import { TRAIT_NAMES_ES } from "../content/trait-names-es.js";

const TRAITS_ES: Readonly<Record<string, string>> = {
  // The same in both languages.
  "DORA MILAJE": "Dora Milaje",
  "S.H.I.E.L.D.": "S.H.I.E.L.D.",
  // Traits only community packs print, as their own Spanish cards word them (Human Torch, Gwenpool, Mephisto).
  "FANTASTIC FOUR": "4 Fantásticos",
  FIRE: "Fuego",
  WATER: "Agua",
  PLACE: "Lugar",
  VARIANT: "Variante",
  BARGAIN: "Trato",
};

/** The trait in `lang` when the catalog has it, else null (the caller keeps the English trait). */
export function localizedTraitOf(trait: string, lang: CardLanguage): string | null {
  if (lang === BASE_CARD_LANGUAGE) return null;
  const key = trait.trim().toUpperCase();
  return lang === "es" ? (TRAITS_ES[key] ?? TRAIT_NAMES_ES[key] ?? null) : null;
}
