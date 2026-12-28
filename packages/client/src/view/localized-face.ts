/**
 * What a printed face says: its English rules text and flavor, and which entry of a language's text table it may show
 * instead. Inspect (`inspect-model.ts`) and the card search that has to find what Inspect shows (`spanish-search.ts`)
 * both read it from here.
 */
import type { AnyCard } from "@mc/content";
import { printedFaceCodeOf, type CardFace } from "../art/art-source.js";
import type { CardLanguage } from "../art/card-language.js";
import { localizedFaceOf, textFingerprint, type LocalizedFace } from "./card-text.js";

/** What the face reads in English. */
export interface EnglishFace {
  readonly text: { readonly printed: string; readonly current: string };
  readonly flavor: string | null;
}

export interface LocalizedFaceText {
  /** The entry the face's name comes from. */
  readonly named: LocalizedFace;
  /** The rules text as the table has it, or null where the face keeps its English. */
  readonly text: string | null;
  readonly flavor: string | null;
}

/**
 * The hero face a `CardFace` names: `card.hero` for `{ kind: "hero" }` or anything else, or `additionalHeroForms[i
 * - 1]` for `{ kind: "heroForm", index: i }` — Spectrum's energy/density/mass forms and Ant-Man/Wasp's Giant form
 * (docs/phase7-wave2.md §3.2, docs/phase7-wave4.md §5). Falls back to `card.hero` for an out-of-range index rather
 * than throwing, the same defensive default `art-source.ts`'s own `localRefFor`/`imageRefFor` use.
 */
export function heroFaceOf(card: Extract<AnyCard, { readonly type: "hero_identity" }>, face: CardFace) {
  if (face.kind === "heroForm") return card.additionalHeroForms?.[face.index - 1] ?? card.hero;
  return card.hero;
}

/** Every card kind's text, since the schema keeps it in a different place per kind. */
export function textOf(
  card: AnyCard,
  face: CardFace = { kind: "front" },
): { readonly printed: string; readonly current: string } {
  // Checked before the generic `"text" in card` branch below: a flip-side face (MC27 p. 22's Enhanced S.H.I.E.L.D.
  // Tech, Criminal Enterprise → State of Madness) still has its own top-level `text`, so that branch would
  // otherwise always win and this face's own printed text would never be reachable.
  if (face.kind === "flipSide" && "flipSide" in card && card.flipSide) return card.flipSide.text;
  if ("text" in card) return card.text;
  if (card.type === "hero_identity") return face.kind === "alterEgo" ? card.alterEgo.text : heroFaceOf(card, face).text;
  if (card.type === "villain") {
    const side = face.kind === "villainStage" ? (card.sides[face.sideIndex] ?? card.sides[0]) : card.sides[0];
    const stage = face.kind === "villainStage" ? (side.stages[face.stageIndex] ?? side.stages[0]) : side.stages[0];
    return stage.text;
  }
  if (card.type === "main_scheme") {
    const stage = face.kind === "mainSchemeStage" ? (card.stages[face.stageIndex] ?? card.stages[0]) : card.stages[0];
    return face.kind === "mainSchemeStage" && face.side === "A" ? stage.aSide.text : stage.text;
  }
  return { printed: "", current: "" };
}

export function flavorOf(card: AnyCard, face: CardFace): string | null {
  if (card.type === "hero_identity") {
    return (face.kind === "alterEgo" ? card.alterEgo.flavor : heroFaceOf(card, face).flavor) ?? null;
  }
  return "flavor" in card && card.flavor ? card.flavor : null;
}

/** What `card`'s `face` shows from `lang`'s table, or null when the table has no entry for it. */
export function localizedFaceTextOf(
  card: AnyCard,
  face: CardFace,
  lang: CardLanguage,
  english: EnglishFace = { text: textOf(card, face), flavor: flavorOf(card, face) },
): LocalizedFaceText | null {
  // The face's scan names its MarvelCDB code, mostly: Vision's Intangible scans as 26002a where MarvelCDB says 26002,
  // so the code without its letter is tried too, then the card's own id.
  const stem = printedFaceCodeOf(card, face);
  if (stem === null) return null;
  const codes = [...new Set([stem, stem.replace(/a$/, ""), card.id as string])];
  // The rules text and flavor show only where they translate this face's own English: MarvelCDB's English for the code
  // must fingerprint the same as the data's printing (`e`; or, for a face with no rules text, its flavor, `g`). Core's
  // main schemes name their scans crossed, and others name one with no letter (21075), so both
  // sides' codes are tried last.
  const { printed, current } = english.text;
  const ownFace = (entry: LocalizedFace): boolean =>
    entry.e !== undefined
      ? entry.e === textFingerprint(printed || current)
      : entry.g !== undefined && english.flavor !== null && entry.g === textFingerprint(english.flavor);
  const entryOf = (code: string) => localizedFaceOf(code, lang);
  const base = stem.replace(/[ab]$/, "");
  const sides = [`${base}a`, `${base}b`];
  const matched = [...codes, ...sides].map(entryOf).find((entry) => entry !== null && ownFace(entry)) ?? null;
  // A main scheme's sides share a name, and a later stage never takes the card's own, which is the first stage's.
  const names =
    face.kind === "mainSchemeStage"
      ? [stem, ...sides, ...(face.stageIndex === 0 ? [card.id as string] : [])]
      : codes.slice(0, 2);
  const named = matched ?? names.map(entryOf).find((entry) => entry !== null) ?? null;
  if (!named) return null;
  // A face with errata keeps the English current text and its errata diff (Marked for Death 04028: MarvelCDB's Spanish
  // translates the printing, not the correction).
  const errata = printed !== "" && printed !== current;
  return { named, text: errata ? null : (matched?.t ?? null), flavor: matched?.f ?? null };
}
