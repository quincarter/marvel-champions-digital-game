/**
 * A character's name inside a sentence of the table's own (a Team-Up's "needs Gambit and Rogue"): the Spanish printed
 * one in Spanish. A `teamUp` keyword names characters by their English titles and everything that matches keeps those;
 * this is only for what is shown.
 */
import type { AnyCard } from "@mc/content";
import { POOL_CARDS } from "../content/pool-cards.js";
import { languageNow } from "../i18n/translate.js";
import { localizedFaceOf } from "./card-text.js";

let titled: ReadonlyMap<string, readonly string[]> | null = null;

/** Character card ids by title (an ally's name, an identity's hero face): the titles the text table translates. */
function idsTitled(name: string): readonly string[] {
  if (!titled) {
    const map = new Map<string, string[]>();
    const add = (title: string, card: AnyCard): void => {
      map.set(title, [...(map.get(title) ?? []), card.id as string]);
    };
    for (const card of POOL_CARDS) {
      if (card.type === "ally") add(card.name, card);
      else if (card.type === "hero_identity") add(card.hero.faceName, card);
    }
    titled = map;
  }
  return titled.get(name) ?? [];
}

/**
 * `name` as the language that is on prints it, else as given: a subtitle or alter-ego name ("Miles Morales") is a
 * person's own and stays, and so does the second half of a "Black Panther/Shuri" name.
 */
export function shownCharacterName(name: string): string {
  const lang = languageNow();
  if (lang === "en") return name;
  const [title = name, ...rest] = name.split("/");
  for (const id of idsTitled(title)) {
    const local = localizedFaceOf(id, lang)?.n;
    if (local !== undefined) return [local, ...rest].join("/");
  }
  return name;
}
