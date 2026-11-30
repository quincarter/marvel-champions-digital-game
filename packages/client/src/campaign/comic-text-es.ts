/**
 * The Spanish lettering of the campaign boxes' own comic beats (`stories/*.ts`: the captions, speech lines, narration
 * fallbacks and sound effects the comic reader and the issue opener draw), looked up by the English text itself. A box
 * told over the rulebook's own lettered pages has no lettering of ours and so no entry here.
 *
 * Keyed by the English string rather than by position so editing or reordering beats can never pair a line with the
 * wrong translation; `comic-text-es.test.ts` fails when a beat's string has no Spanish (an edit) or an entry matches no
 * beat (a stale one). A string with no entry reads in English, never blank. One module per box, in `comic-es/`.
 *
 * Speaker names are not typed here for heroes: a hero speaker takes the official Spanish card name of its identity
 * (`view/card-names.ts`), keeping a printed alter-ego qualifier ("Spiderman (Miles Morales)"). The supporting voices
 * ("npc") are in `NPC_NAMES_ES` below, from the Spanish card data where a card prints one.
 */
import { artLanguageNow } from "../art/art-source.js";
import type { CardLanguage } from "../art/card-language.js";
import { localizedNameOf } from "../view/card-names.js";
import { COMIC_ES_GMW } from "./comic-es/gmw.js";
import { COMIC_ES_MTS } from "./comic-es/mts.js";
import { COMIC_ES_SM } from "./comic-es/sm.js";
import { COMIC_ES_MOJO } from "./comic-es/mojo.js";
import { COMIC_ES_FNE } from "./comic-es/fne.js";
import { COMIC_ES_SHADOWLAND } from "./comic-es/shadowland.js";
import { COMIC_ES_TRORS } from "./comic-es/trors.js";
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
};

const COMIC_TEXT_ES: ReadonlyMap<string, string> = new Map(
  Object.values(COMIC_TEXT_ES_BY_BOX).flatMap((box) => Object.entries(box)),
);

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
  const local = localizedNameOf(speaker.identityId, lang);
  if (!local) return speaker;
  const qualifier = /\(([^)]*)\)\s*$/.exec(speaker.name)?.[1];
  return { ...speaker, name: qualifier ? `${local} (${qualifier})` : local };
}
