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

/**
 * The English rules texts of the face that prints `abilityId`: the card itself or one of its faces (hero, alter-ego, …),
 * whichever lists the ability. Empty when no face lists it.
 */
function ownFaceTextsOf(card: AnyCard, abilityId: string): string[] {
  const holders: unknown[] = [
    card,
    ...Object.values(card).filter((v) => v && typeof v === "object" && !Array.isArray(v)),
  ];
  const face = holders.find((holder) => {
    const abilities = (holder as { abilities?: unknown }).abilities;
    return Array.isArray(abilities) && abilities.some((ref) => (ref as { id?: unknown } | null)?.id === abilityId);
  }) as { text?: { printed?: unknown; current?: unknown } } | undefined;
  const text = face?.text;
  if (!text || typeof text !== "object") return [];
  return [...new Set([text.printed, text.current])].filter((v): v is string => typeof v === "string" && v !== "");
}

/**
 * The printed ability `abilityId` (labelled `label` in English) named in `lang`, or null when the card text has no
 * name for it there (English, a table not loaded yet, a face it lacks, headings that do not line up). Only the ability's
 * own face is read, English against that face's Spanish (its code is the ability id's head, "44001b"): a face with no
 * Spanish text keeps the English rather than borrowing the other side's headings (#1574 review).
 */
export function localizedAbilityName(
  card: AnyCard | undefined,
  abilityId: string,
  label: string,
  lang: CardLanguage,
): string | null {
  if (!card || lang === "en") return null;
  const entry = localizedFaceOf(abilityId.split(".")[0]!, lang);
  if (!entry?.t) return null;
  const english = ownFaceTextsOf(card, abilityId);
  // The printing this Spanish translates first; then the face's other printing (data and MarvelCDB's English can
  // differ in a word, which leaves the headings in the same places).
  const ordered = [
    ...english.filter((text) => entry.e === textFingerprint(text)),
    ...english.filter((text) => entry.e !== textFingerprint(text)),
  ];
  for (const text of ordered) {
    const name = headingIn(text, entry.t, label);
    if (name !== null) return name;
  }
  return null;
}
