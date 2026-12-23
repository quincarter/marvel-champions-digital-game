/**
 * The words the card search reads in Spanish (issue #1655), when the card language is Spanish: each card's rules and
 * flavor text exactly as Inspect shows them on every printed face, in the original wording and in the Core Set V2 one
 * (whichever the settings show), its traits, keywords, type and aspect translated from the same ones the English search
 * reads (so an identity, which English finds by no trait, has none here either), and the packs' Spanish names.
 *
 * The tables are loaded on demand (`loadSpanishSearch`), so an English player never downloads them. Every thread that
 * matches or builds search documents has its own copy of this module and loads them itself. Until they are in, and if
 * they fail to load, a card has no Spanish words and the search reads the English data.
 */
import type { AnyCard, KeywordInstance } from "@mc/content";
import type { CardFace } from "../art/art-source.js";
import type { CardLanguage } from "../art/card-language.js";
import type { GlossaryTextEs } from "../content/glossary-es.js";
import { t, type MessageKey } from "../i18n/translate.js";
import { cardTextDisplayEs } from "./card-text-display.js";
import { cardTextReady, loadCardText } from "./card-text.js";
import { coreV2WordingsOf } from "./core-v2-wording.js";
import { keywordNameOf } from "./keyword-label.js";
import { localizedFaceTextOf } from "./localized-face.js";
import { localizedTraitOf } from "./trait-names.js";

export interface SpanishWords {
  readonly text: readonly string[];
  readonly flavor: readonly string[];
  readonly traits: readonly string[];
  readonly keywords: readonly string[];
  readonly type: readonly string[];
  readonly aspect: readonly string[];
}

/** The generated and hand-written Spanish tables the words come from, besides the cards' text. */
export interface SpanishTables {
  readonly traits: Readonly<Record<string, string>>;
  readonly glossary: Readonly<Record<string, GlossaryTextEs>>;
  /** Pack names by the English one. */
  readonly sets: Readonly<Record<string, string>>;
}

let tables: SpanishTables | null = null;
let cache = new WeakMap<AnyCard, SpanishWords>();

/** Whether the words of `lang` can be read now. Only Spanish needs tables. */
export const spanishSearchReady = (lang: CardLanguage): boolean =>
  lang !== "es" || (tables !== null && cardTextReady(lang));

/** Brings in the Spanish tables; tests inject their own. */
type TablesImporter = () => Promise<SpanishTables>;
const importTables: TablesImporter = async () => {
  const [traits, glossary, sets] = await Promise.all([
    import("../content/trait-names-es.js"),
    import("../content/glossary-es.js"),
    import("../content/set-names-es.js"),
  ]);
  return { traits: traits.TRAIT_NAMES_ES, glossary: glossary.GLOSSARY_ES, sets: sets.PACK_NAMES_ES };
};

/**
 * Loads what `spanishWordsOf` reads. True once it is all in (at once for any other language), false when an import
 * failed: a failure is not cached, so the next call retries.
 */
export async function loadSpanishSearch(lang: CardLanguage, importer: TablesImporter = importTables): Promise<boolean> {
  if (spanishSearchReady(lang)) return true;
  const [text, loaded] = await Promise.all([
    loadCardText(lang),
    tables ??
      importer().then(
        (all) => all,
        () => null,
      ),
  ]);
  if (loaded) tables = loaded;
  return text && loaded !== null;
}

/** A pack's Spanish name by its English one; null when it has none, or before the tables are in. */
export const spanishPackNameOf = (name: string): string | null =>
  // The names table has the article the pool leaves out: "The Galaxy's Most Wanted".
  tables?.sets[name] ?? tables?.sets[`The ${name}`] ?? null;

/** Test hook: forget the tables and the words made from the tables. */
export function resetSpanishSearchForTest(): void {
  tables = null;
  cache = new WeakMap();
}

/** What one printed face reads in English, which decides what Spanish it may show. */
interface Face {
  readonly face: CardFace;
  readonly text: { readonly printed: string; readonly current: string };
  readonly flavor: string | null;
}

interface Printed {
  readonly text?: { readonly printed: string; readonly current: string };
  readonly flavor?: string | undefined;
}

const faceOf = (face: CardFace, ...records: readonly (Printed | undefined)[]): Face => {
  const first = <K extends keyof Printed>(key: K): Printed[K] | undefined =>
    records.find((r) => r?.[key] !== undefined)?.[key];
  return {
    face,
    text: first("text") ?? { printed: "", current: "" },
    flavor: first("flavor") || null,
  };
};

/** Every printed face of `card`, as `view/inspect-model.ts` reads each one (a test holds the two to each other). */
export function searchFacesOf(card: AnyCard): readonly Face[] {
  const own = card as unknown as Printed;
  if (card.type === "hero_identity")
    return [
      faceOf({ kind: "hero" }, card.hero as Printed, own),
      ...(card.additionalHeroForms ?? []).map((form, i) =>
        faceOf({ kind: "heroForm", index: i + 1 }, form as Printed, own),
      ),
      faceOf({ kind: "alterEgo" }, card.alterEgo as Printed, own),
    ];
  if (card.type === "villain")
    return card.sides.flatMap((side, sideIndex) =>
      side.stages.map((stage, stageIndex) =>
        faceOf({ kind: "villainStage", sideIndex, stageIndex }, stage as Printed, own),
      ),
    );
  if (card.type === "main_scheme")
    return card.stages.flatMap((stage, stageIndex) => [
      faceOf({ kind: "mainSchemeStage", stageIndex, side: "A" }, stage.aSide as Printed, stage as Printed, own),
      faceOf({ kind: "mainSchemeStage", stageIndex, side: "B" }, stage as Printed, own),
    ]);
  const flip = "flipSide" in card ? (card.flipSide as Printed | undefined) : undefined;
  return [
    faceOf({ kind: "front" }, own),
    ...(flip ? [faceOf({ kind: "flipSide" }, { ...flip, flavor: flip.flavor ?? own.flavor }, own)] : []),
  ];
}

/** The Spanish rules text and flavor Inspect shows on this face, null where it shows English. */
export function spanishFaceOf(
  card: AnyCard,
  face: Pick<Face, "face" | "text" | "flavor">,
): { readonly text: string | null; readonly flavor: string | null } {
  const shown = localizedFaceTextOf(card, face.face, face, "es");
  return { text: shown?.text ? plainSpanish(shown.text) : null, flavor: shown?.flavor ?? null };
}

const plainSpanish = (text: string): string => cardTextDisplayEs(text).replace(/\s+/g, " ");

const TYPE_WORDS: Readonly<Record<string, readonly (MessageKey | { readonly word: string })[]>> = {
  ally: ["cardType.ally"],
  event: ["cardType.event"],
  upgrade: ["cardType.upgrade"],
  support: ["cardType.support"],
  resource: ["cardType.resource"],
  player_side_scheme: ["cardType.sideScheme"],
  // The Spanish cards' own type words (MarvelCDB `type_name`), for the types the app words nowhere else.
  hero_identity: [{ word: "Héroe" }, { word: "Alter-Ego" }],
  villain: [{ word: "Villano" }],
  leader: [{ word: "Líder" }],
  main_scheme: [{ word: "Plan principal" }],
  side_scheme: [{ word: "Plan secundario" }],
  attachment: [{ word: "Accesorio" }],
  environment: [{ word: "Entorno" }],
  minion: [{ word: "Esbirro" }],
  treachery: [{ word: "Perfidia" }],
  obligation: [{ word: "Obligación" }],
};

const ASPECT_WORDS: Readonly<Record<string, readonly MessageKey[]>> = {
  aggression: ["aspect.aggression"],
  justice: ["aspect.justice"],
  protection: ["aspect.protection"],
  leadership: ["aspect.leadership"],
  pool: ["aspect.pool"],
  basic: ["aspect.basic"],
  hero: ["aspect.hero"],
};

function aspectWordsOf(card: AnyCard): readonly string[] {
  if (!("aspect" in card) || typeof card.aspect !== "string") return [];
  const aspect = card.aspect.startsWith("hero:") ? "hero" : card.aspect;
  const words = (ASPECT_WORDS[aspect] ?? []).map((key) => t(key, undefined, "es"));
  // "Básica" too: a player says it of a card ("una carta básica").
  return aspect === "basic" ? [...words, "Básica"] : words;
}

/** The hand-written Spanish trait and the printed cards' one: either finds the card. */
function traitWordsOf(trait: string): readonly string[] {
  const hand = localizedTraitOf(trait, "es");
  const printed = tables?.traits[trait.toUpperCase()];
  return [...new Set([hand, printed].filter((word): word is string => !!word))];
}

const keywordWordsOf = (keyword: KeywordInstance): readonly string[] => {
  const name = keywordNameOf(keyword);
  const entry = name === null ? undefined : tables?.glossary[name];
  return entry ? [entry.name.replace(/ X$/, "")] : [];
};

const NONE: SpanishWords = { text: [], flavor: [], traits: [], keywords: [], type: [], aspect: [] };

/** `card`'s Spanish words; none until `loadSpanishSearch` has brought the tables in. */
export function spanishWordsOf(card: AnyCard): SpanishWords {
  if (!spanishSearchReady("es")) return NONE;
  let words = cache.get(card);
  if (words) return words;
  const faces = searchFacesOf(card);
  const shown = faces.map((face) => spanishFaceOf(card, face));
  const unique = (list: readonly (string | null)[]): readonly string[] => [
    ...new Set(list.filter((word): word is string => !!word)),
  ];
  words = {
    text: unique([...shown.map((face) => face.text), ...coreV2WordingsOf(card, "es").map(plainSpanish)]),
    flavor: unique(shown.map((face) => face.flavor)),
    traits: unique("traits" in card ? (card.traits as readonly string[]).flatMap(traitWordsOf) : []),
    keywords: unique("keywords" in card ? card.keywords.flatMap(keywordWordsOf) : []),
    type: (TYPE_WORDS[card.type] ?? []).map((word) =>
      typeof word === "string" ? t(word, undefined, "es") : word.word,
    ),
    aspect: aspectWordsOf(card),
  };
  cache.set(card, words);
  return words;
}
