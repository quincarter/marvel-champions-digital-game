/**
 * The Spanish lettering of the campaign boxes' own comic beats (`stories/*.ts`: the captions, speech lines, narration
 * fallbacks and sound effects the comic reader and the issue opener draw, and the villain's stage splash), looked up
 * by the English text itself. A box told over the rulebook's own lettered pages has no lettering of ours and so no
 * entry here.
 *
 * Keyed by the English string rather than by position so editing or reordering beats can never pair a line with the
 * wrong translation; `comic-text-es.test.ts` fails when a beat's string has no Spanish (an edit) or an entry matches no
 * beat (a stale one). A string with no entry reads in English, never blank. One module per box, in `comic-es/`.
 *
 * A hero speaker takes the official Spanish card name of its identity (`HERO_NAMES_ES`, which the test checks against
 * the generated name table, so no lazy table load is needed at read time), keeping a printed qualifier ("Spiderman
 * (Miles Morales)"). The supporting voices ("npc") are in `NPC_NAMES_ES`, from the Spanish card data where a card
 * prints one.
 */
import { artLanguageNow } from "../art/art-source.js";
import type { CardLanguage } from "../art/card-language.js";
import { COMIC_ES_GMW } from "./comic-es/gmw.js";
import { COMIC_ES_MTS } from "./comic-es/mts.js";
import { COMIC_ES_SM } from "./comic-es/sm.js";
import { COMIC_ES_MOJO } from "./comic-es/mojo.js";
import { COMIC_ES_FNE } from "./comic-es/fne.js";
import { COMIC_ES_SHADOWLAND } from "./comic-es/shadowland.js";
import { COMIC_ES_AOA } from "./comic-es/aoa.js";
import { COMIC_ES_AOS } from "./comic-es/aos.js";
import { COMIC_ES_TRORS } from "./comic-es/trors.js";
import { COMIC_ES_MUT_GEN } from "./comic-es/mut_gen.js";
import { COMIC_ES_NEXT_EVOL } from "./comic-es/next_evol.js";
import type { StorySpeaker } from "./story.js";

/** Every box's module by `Campaign.id`, for the coverage test and the lookup. */
export const COMIC_TEXT_ES_BY_BOX: Readonly<Record<string, Readonly<Record<string, string>>>> = {
  trors: COMIC_ES_TRORS,
  shadowland: COMIC_ES_SHADOWLAND,
  fne: COMIC_ES_FNE,
  mojo: COMIC_ES_MOJO,
  sm: COMIC_ES_SM,
  mts: COMIC_ES_MTS,
  gmw: COMIC_ES_GMW,
  aoa: COMIC_ES_AOA,
  aos: COMIC_ES_AOS,
  mut_gen: COMIC_ES_MUT_GEN,
  next_evol: COMIC_ES_NEXT_EVOL,
};

const COMIC_TEXT_ES: ReadonlyMap<string, string> = new Map(
  Object.values(COMIC_TEXT_ES_BY_BOX).flatMap((box) => Object.entries(box)),
);

/**
 * A hero identity's Spanish card name where it differs from the English one (the generated `content/card-names-es.ts`,
 * which `comic-text-es.test.ts` compares this with); a hero not listed prints the same name in Spanish.
 */
export const HERO_NAMES_ES: Readonly<Record<string, string>> = {
  "04001a": "Ojo de Halcón",
  "04031a": "Spiderwoman",
  "16029a": "Mapache Cohete",
  "27030a": "Spiderman",
  "32001a": "Coloso",
  "32030a": "Gatasombra",
  "37001a": "Gambito",
  "38001a": "Pícara",
  "40037a": "Dominó",
  "50034a": "Nick Furia",
  "60037a": "Eco",
};

/** A supporting voice's English name to the name the Spanish cards print (Mojo's Major Domo prints as "Mayor Domo"). */
export const NPC_NAMES_ES: Readonly<Record<string, string>> = {
  Drax: "Drax",
  Gamora: "Gamora",
  "Star-Lord": "Star-Lord",
  "Major Domo": "Mayor Domo",
  Mojo: "Mojo",
  Longshot: "Longshot",
};

/** A caption, line, narration fallback or sound effect in `lang`: its Spanish, else the English as given. */
export function comicTextIn(english: string, lang: CardLanguage = artLanguageNow()): string {
  return lang === "en" ? english : (COMIC_TEXT_ES.get(english) ?? english);
}

/** A speaker with its name in `lang`: a hero's Spanish card name (alter-ego qualifier kept), a voice's from the table. */
export function comicSpeakerIn(speaker: StorySpeaker, lang: CardLanguage = artLanguageNow()): StorySpeaker {
  if (lang === "en") return speaker;
  if (speaker.kind === "npc") return { ...speaker, name: NPC_NAMES_ES[speaker.name] ?? speaker.name };
  if (speaker.kind !== "hero") return speaker;
  const local = HERO_NAMES_ES[speaker.identityId];
  if (!local) return speaker;
  const qualifier = /\(([^)]*)\)\s*$/.exec(speaker.name)?.[1];
  return { ...speaker, name: qualifier ? `${local} (${qualifier})` : local };
}
