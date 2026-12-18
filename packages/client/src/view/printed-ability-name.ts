/**
 * A printed ability's name in the card language (issue #1560): "Sentido arácnido" for Spider-Man's "Spider-Sense". The
 * engine names an ability by the English heading its card prints (`AbilityReference.label`); the Spanish card text
 * (`content/card-text-es.ts`, loaded only in Spanish) prints each ability as "<name> — <timing>: …" too, so the Spanish
 * name is the heading in the same place on the same face. A face whose Spanish translates a different English printing
 * (its fingerprint `e` differs), or whose headings do not line up one for one, keeps the English name.
 */
import type { AnyCard } from "@mc/content";
import type { CardLanguage } from "../art/card-language.js";
import { localizedFaceOf, textFingerprint } from "./card-text.js";

/** "Spider-Sense — Interrupt: …": a heading, then an em dash, then the timing and its colon. */
const HEADING = /^([^—:\n]{1,60}?) — [^\n:]{1,60}:/;

/** A heading in quotes ("\"Do You Even Lift?\" — Response: …") is named without them. */
const unquoted = (heading: string): string => heading.replace(/^["“«]\s*(.*?)\s*["”»]$/, "$1");

/** The ability names a printed text heads its lines with, in order. */
export const abilityHeadingsOf = (text: string): string[] =>
  text.split("\n").flatMap((line) => {
    const match = HEADING.exec(line.trim());
    return match ? [unquoted(match[1]!.trim())] : [];
  });

/** `label`'s heading in `localized`, by its place among `english`'s headings; null when they do not line up. */
export function headingIn(english: string, localized: string, label: string): string | null {
  const from = abilityHeadingsOf(english);
  const to = abilityHeadingsOf(localized);
  if (from.length === 0 || from.length !== to.length) return null;
  const index = from.indexOf(label);
  return index < 0 ? null : to[index]!;
}

/** Every English rules text printed on the card, on any face: the card's own and each face's (hero, alter-ego, …). */
function englishTextsOf(card: AnyCard): string[] {
  const texts: string[] = [];
  const add = (holder: unknown): void => {
    const text = (holder as { text?: { printed?: unknown; current?: unknown } } | null)?.text;
    if (!text || typeof text !== "object") return;
    for (const value of [text.printed, text.current]) {
      if (typeof value === "string" && value !== "" && !texts.includes(value)) texts.push(value);
    }
  };
  add(card);
  for (const value of Object.values(card)) if (value && typeof value === "object" && !Array.isArray(value)) add(value);
  return texts;
}

/**
 * The printed ability `abilityId` (labelled `label` in English) named in `lang`, or null when the card text has no
 * name for it there (English, a table not loaded yet, a face it lacks, headings that do not line up).
 */
export function localizedAbilityName(
  card: AnyCard | undefined,
  abilityId: string,
  label: string,
  lang: CardLanguage,
): string | null {
  if (!card || lang === "en") return null;
  const face = abilityId.split(".")[0]!;
  const codes = [...new Set([face, card.id as string])];
  const english = englishTextsOf(card);
  const entries = codes.flatMap((code) => {
    const entry = localizedFaceOf(code, lang);
    return entry?.t ? [{ t: entry.t, e: entry.e }] : [];
  });
  // The face whose Spanish translates this very printing first; then any face whose headings line up one for one (the
  // data's printing and MarvelCDB's English can differ in a word, which leaves the names in the same places).
  for (const sameText of [true, false]) {
    for (const entry of entries) {
      for (const text of english) {
        if (sameText && entry.e !== textFingerprint(text)) continue;
        const name = headingIn(text, entry.t, label);
        if (name !== null) return name;
      }
    }
  }
  return null;
}
