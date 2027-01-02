/**
 * Printed traits in Spanish, for the sentences the app words itself ("aliado Vengador"). Keyed by the English trait in
 * upper case, as the card data holds it; a trait with no entry here is shown as the English one, never guessed at.
 * Only traits whose Spanish print is known are listed; extend this as scans confirm more.
 */
import { BASE_CARD_LANGUAGE, type CardLanguage } from "../art/card-language.js";

const TRAITS_ES: Readonly<Record<string, string>> = {
  AVENGER: "Vengador",
  // "ganas el rasgo AÉREO" (Rocket Boots, the Core Set's Spanish print).
  AERIAL: "Aéreo",
  "X-MEN": "X-Men",
  MUTANT: "Mutante",
  GENIUS: "Genio",
  CHAMPION: "Campeón",
  DEFENDER: "Defensor",
  "DORA MILAJE": "Dora Milaje",
  "S.H.I.E.L.D.": "S.H.I.E.L.D.",
  GUARDIAN: "Guardián",
  ELITE: "Élite",
  SPELL: "Hechizo",
  LABOR: "Trabajo",
  GIFT: "Don",
  // "si tu identidad de Héroe es Gigante ... es Diminuto" (Ant-Man's and Wasp's Spanish prints).
  GIANT: "Gigante",
  TINY: "Diminuto",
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
  return lang === "es" ? (TRAITS_ES[trait.trim().toUpperCase()] ?? null) : null;
}
