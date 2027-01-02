/**
 * An option label in the app language (issue #1560). The card scripts and the engine word every "choose one" option in
 * English (they are the rules data); this swaps the label for its Spanish at display time, from
 * `i18n/option-labels-es.ts`: an exact label first, then a run-time template ("Resolve Rhino's boost cards first"),
 * whose card names are put in Spanish too. Anything without a Spanish entry shows in English, as before.
 */
import type { GameState } from "@mc/engine";
import type { CardLanguage } from "../art/card-language.js";
import { es } from "../i18n/es.js";
import { languageNow, t, type MessageKey } from "../i18n/translate.js";
import { OPTION_LABEL_TEMPLATES_ES, OPTION_LABELS_ES } from "../i18n/option-labels-es.js";
import { localizedNameOf } from "./card-names.js";
import { localizedFaceOf } from "./card-text.js";
import { cardWord, namingCardsAsWords } from "./log-words.js";

/** A counter type's Spanish word, the game log's own ("toon" → "dibujo animado"), or null when it has none. */
function counterWordEs(type: string): string | null {
  const key = `logLine.counterType.${type}`;
  return Object.hasOwn(es, key) ? t(key as MessageKey, undefined, "es") : null;
}

/** A card's Spanish name by its English one, or null when it has none (the English stays). */
export type CardNameIn = (english: string) => string | null;

interface CompiledTemplate {
  readonly key: string;
  readonly pattern: RegExp;
  readonly names: readonly string[];
  readonly target: string;
}

const NUMBER_PLACEHOLDERS: ReadonlySet<string> = new Set(["n", "k", "x"]);

/** The placeholder names in a template, in order: "{card} (under {card2})" → ["card", "card2"]. */
export const placeholdersOf = (template: string): string[] => [...template.matchAll(/\{(\w+)\}/g)].map((m) => m[1]!);

function compile(template: string, target: string): CompiledTemplate {
  const names = placeholdersOf(template);
  const pieces = template.split(/\{\w+\}/).map((piece) => piece.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  let source = pieces[0]!;
  names.forEach((name, index) => {
    source += (NUMBER_PLACEHOLDERS.has(name) ? "(\\d+)" : "(.+?)") + pieces[index + 1]!;
  });
  return { key: template, pattern: new RegExp(`^${source}$`, "s"), names, target };
}

/** Resource words a `{resource…}` placeholder holds ("1 physical, 2 mental"), in Spanish. */
const RESOURCE_WORDS_ES: Readonly<Record<string, string>> = {
  physical: "Físico",
  mental: "Mental",
  energy: "Energía",
  wild: "Universal",
};
const resourcesEs = (text: string): string =>
  text.replace(/\b(physical|mental|energy|wild)\b/g, (word) => RESOURCE_WORDS_ES[word] ?? word);

let compiledEs: readonly CompiledTemplate[] | null = null;
const templatesEs = (): readonly CompiledTemplate[] =>
  (compiledEs ??= Object.entries(OPTION_LABEL_TEMPLATES_ES).map(([en, es]) => compile(en, es)));

/** The English template `label` was built from, or null: for the catalog's coverage check. */
export const templateOf = (label: string): string | null =>
  templatesEs().find(({ pattern }) => pattern.test(label))?.key ?? null;

/** Whether the Spanish catalog has `label`, as an exact label or through a template. */
export const hasSpanishOptionLabel = (label: string): boolean =>
  Object.hasOwn(OPTION_LABELS_ES, label) || templateOf(label) !== null;

/**
 * `label` in `lang`, or the English when that language has no entry for it. `cardNameIn` puts a template's card names
 * in the language (`cardNameResolverOf`); without one they stay as the engine wrote them.
 */
export function localizedOptionLabel(
  label: string,
  lang: CardLanguage = languageNow(),
  cardNameIn?: CardNameIn,
): string {
  if (lang !== "es") return label;
  const exact = OPTION_LABELS_ES[label];
  if (exact !== undefined) return exact;
  for (const { pattern, names, target } of templatesEs()) {
    const match = pattern.exec(label);
    if (!match) continue;
    const values = new Map(names.map((name, index) => [name, match[index + 1]!]));
    // A counter type the Spanish catalog lacks keeps the whole label English, rather than a Spanish sentence around an
    // engine id ("Quita 3 contadores de toon").
    const counter = values.get("counter");
    if (counter !== undefined && counterWordEs(counter) === null) return label;
    return target.replace(/\{(\w+)\}/g, (whole, name: string) => {
      const value = values.get(name);
      if (value === undefined) return whole;
      if (name.startsWith("card")) return cardNameIn?.(value) ?? value;
      if (name === "counter") return counterWordEs(value)!;
      return name.startsWith("resource") ? resourcesEs(value) : value;
    });
  }
  return label;
}

/**
 * A label the choice sheet shows: its first line is the option, any further lines are notes the client added under it
 * (`aosOptionLabelOf`). Only the first line is looked up.
 */
export function localizedShownLabel(
  shown: string,
  lang: CardLanguage = languageNow(),
  cardNameIn?: CardNameIn,
): string {
  const cut = shown.indexOf("\n");
  if (cut < 0) return localizedOptionLabel(shown, lang, cardNameIn);
  return `${localizedOptionLabel(shown.slice(0, cut), lang, cardNameIn)}${shown.slice(cut)}`;
}

/**
 * A card's English label ("Spider-Man (Otto Octavius)") with its title in `lang`, read by the card's own id, so a title
 * two cards share is never another card's. The qualifier stays as printed (`localizedLabelOf` does the same for decks).
 */
export function cardLabelIn(
  card: { readonly id: unknown; readonly name: string } | undefined,
  label: string,
  lang: CardLanguage = languageNow(),
): string {
  if (!card || lang === "en" || !label.startsWith(card.name)) return label;
  const local = localizedNameOf(card.id as string, lang) ?? localizedFaceOf(card.id as string, lang)?.n;
  return local ? local + label.slice(card.name.length) : label;
}

/**
 * Card names in `lang` for the cards of this game, by their English name: the Spanish card-name table where it has the
 * card, else the Spanish card text's name. A name two cards share takes the first card that has a Spanish one. Worded
 * for a log line (`namingCardsAsWords`), a card is named by `cardWord` instead, so the line names it (and links it) in
 * the language it is read in, once that language's names are loaded (#1573 review).
 */
export function cardNameResolverOf(
  state: GameState | null | undefined,
  lang: CardLanguage = languageNow(),
): CardNameIn {
  let byName: Map<string, string> | null = null;
  return (english) => {
    if (!state || lang === "en") return null;
    if (namingCardsAsWords()) {
      const card = Object.values(state.cardPool).find((c) => c.name === english);
      return card ? cardWord(card.id as string, english) : null;
    }
    if (!byName) {
      byName = new Map();
      for (const card of Object.values(state.cardPool)) {
        if (byName.has(card.name)) continue;
        const id = card.id as string;
        const local = localizedNameOf(id, lang) ?? localizedFaceOf(id, lang)?.n;
        if (local) byName.set(card.name, local);
      }
    }
    return byName.get(english) ?? null;
  };
}
