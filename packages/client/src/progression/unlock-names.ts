/**
 * A wave's or hero's name in another language: a wave by the official product name (`unlock.name.*`, matched on its
 * English value), a hero by the Spanish card name. Anything else keeps its English name.
 */
import type { CardLanguage } from "../art/card-language.js";
import { en } from "../i18n/en.js";
import { t, type MessageKey } from "../i18n/translate.js";
import { localizedNameOf } from "../view/card-names.js";
import { UNLOCK_HEROES } from "./unlocks.js";

export function unlockNameIn(name: string, lang: CardLanguage): string {
  if (lang === "en") return name;
  const key = (Object.keys(en) as MessageKey[]).find((k) => k.startsWith("unlock.name.") && en[k] === name);
  if (key) return t(key, undefined, lang);
  const hero = UNLOCK_HEROES.find((h) => h.name === name);
  return (hero && localizedNameOf(hero.identityCardId, lang)) || name;
}
