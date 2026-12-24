/**
 * The cards a card's printed text names (issue #1679: "put the Safehouse support into play" gave no way to read
 * Safehouse), so Inspect can offer each as a chip. Read generically from the card data: the printed names matched in
 * the English text, case-sensitive and longest first. It reads no rule, and no card is listed by hand.
 *
 * Precision before recall: a name that is also a trait, a keyword, an identity, an ability's title or part of a longer
 * phrase is left out unless the words around it (or, for an identity's name, a shared encounter set) say it is a card.
 */
import type { AnyCard } from "@mc/content";
import { defaultFaceFor, type CardFace } from "../art/art-source.js";
import { currentEncounterSets } from "../content/pool.js";

/**
 * A card some printed text names: the face that carries the name, and the name as matched. A villain side's name
 * ("Typhoid Mary" on the Bloody Mary villain) gives the villain, so `name` may differ from `card.name`.
 */
export interface NamedCard {
  readonly card: AnyCard;
  /** The name is its back side's (`flipSide`), so that side is the one to label and open. */
  readonly back: boolean;
  readonly name: string;
}

/** The type word a sentence puts after a card's name ("the Safehouse support"). */
const TYPE_NOUN =
  /^\s+(side scheme|support|upgrade|ally|environment|attachment|event|minion|villain|resource|treachery|obligation)\b/;

interface NameIndex {
  /** Every card by a printed name it can be named by. */
  readonly byName: ReadonlyMap<string, readonly AnyCard[]>;
  /** Names that are also a trait or a keyword: a card only where the sentence says "the X <type>". */
  readonly generic: ReadonlySet<string>;
  /** Heroes' and alter-egos' names: another card of that name is meant only by its own set, or by its type. */
  readonly identities: ReadonlySet<string>;
  /** Encounter set names: a list of sets names the set, not the card of the same name. */
  readonly setNames: ReadonlySet<string>;
  /** Every name, identities' included (they block the shorter names inside them), longest first. */
  readonly pattern: RegExp;
}

const indexes = new WeakMap<object, NameIndex>();

const escaped = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Every name a card goes by on its faces (a villain's sides, a double-sided card's back). */
function namesOf(card: AnyCard): readonly string[] {
  return [
    card.name,
    ...("flipSide" in card && card.flipSide ? [card.flipSide.name] : []),
    ...(card.type === "villain" ? card.sides.map((side) => side.name) : []),
  ];
}

/** Every `traits` entry and keyword name anywhere on a card, upper-cased. */
function wordsOfGame(value: unknown, into: Set<string>): void {
  if (!value || typeof value !== "object") return;
  for (const [key, entry] of Object.entries(value)) {
    if (key === "traits" && Array.isArray(entry)) for (const trait of entry) into.add(String(trait).toUpperCase());
    else if (key === "keywords" && Array.isArray(entry))
      for (const keyword of entry as readonly { readonly name?: unknown }[]) {
        if (typeof keyword.name === "string") into.add(keyword.name.toUpperCase());
      }
    else wordsOfGame(entry, into);
  }
}

function indexOf(cards: ReadonlyMap<string, AnyCard>): NameIndex {
  const cached = indexes.get(cards);
  if (cached) return cached;
  const byName = new Map<string, AnyCard[]>();
  const identities = new Set<string>();
  const words = new Set<string>();
  for (const card of cards.values()) {
    wordsOfGame(card, words);
    if (card.type === "hero_identity") {
      identities.add(card.name);
      identities.add(card.hero.faceName);
      identities.add(card.alterEgo.faceName);
      for (const form of card.additionalHeroForms ?? []) identities.add(form.faceName);
      continue;
    }
    for (const name of new Set(namesOf(card))) {
      const list = byName.get(name);
      if (list) list.push(card);
      else byName.set(name, [card]);
    }
  }
  const all = [...new Set([...byName.keys(), ...identities])].filter(Boolean).sort((a, b) => b.length - a.length);
  const generic = new Set([...byName.keys()].filter((name) => words.has(name.toUpperCase())));
  const index: NameIndex = {
    byName,
    generic,
    identities,
    // Loaded packs' sets included: the index is per pool, and a pack change makes a new one.
    setNames: new Set(currentEncounterSets().map((set) => set.name)),
    // Not inside a longer word, nor the last letter of an initialism ("A.I.M." names no card "M").
    pattern: new RegExp(`(?<![A-Za-z0-9]|[A-Za-z]\\.)(?:${all.map(escaped).join("|") || "(?!)"})(?![A-Za-z0-9])`, "g"),
  };
  indexes.set(cards, index);
  return index;
}

/** Builds the name index of `cards` ahead of the first sheet that asks (about 35 ms, so called when idle). */
export function warmNamedCards(cards: ReadonlyMap<string, AnyCard>): void {
  indexOf(cards);
}

/** Where a sentence starts: the text's or a line's start, or after the punctuation that opens a clause. */
const startsSentence = (before: string): boolean => /(^|[.:!?•→\n]["”]?)\s*["“]?$/.test(before);

/** The sentence around a match, initialisms' dots ignored ("A.I.M. Science" is one sentence). */
function sentenceAround(text: string, start: number, end: number): string {
  const flat = text.replace(/\b([A-Z])\./g, "$1_");
  const from = Math.max(flat.lastIndexOf(". ", start), flat.lastIndexOf("\n", start)) + 1;
  const stops = [flat.indexOf(". ", end), flat.indexOf("\n", end)].filter((at) => at >= 0);
  return flat.slice(from, stops.length > 0 ? Math.min(...stops) : flat.length);
}

const CHARACTERS: ReadonlySet<AnyCard["type"]> = new Set(["villain", "minion", "ally"]);

/** Whether the name at `start` is a card here, judged by the words around it. */
function namesACard(index: NameIndex, text: string, name: string, start: number): boolean {
  const before = text.slice(0, start);
  const after = text.slice(start + name.length);
  // "Corvus Glaive's scheme": the character's, not a card to read. A thing's ("the Bell Tower's text box") is the card.
  if (/^['’](s\b|\s)/.test(after) && index.byName.get(name)!.every((card) => CHARACTERS.has(card.type))) return false;
  // "Finesse — Response:", "[Name]! - Special:": an ability's title. A bulleted "• Arclight — …" is a card in a list.
  if (/^["”]?!?\s*[—–-]\s/.test(after) && !/•\s*$/.test(before)) return false;
  // "The Hunted trait" is the trait, whatever card shares its name.
  if (/^["”]?\s+traits?\b/.test(after)) return false;
  // A product: "the MojoMania scenario pack".
  if (/^\s+scenario pack\b/.test(after)) return false;
  // The "Energy Absorption" ability.
  if (/^!?["”]?\s+[Aa]bility\b/.test(after)) return false;
  if (
    index.setNames.has(name) &&
    // Sets listed in brackets after their own sentence: "Two modular encounter sets. (Enchantress and Frost Giants)."
    (/\bsets?\b\.?\s*\([^)]*$/.test(before) ||
      /\bencounter sets\b|recommended/.test(sentenceAround(text, start, start + name.length)))
  )
    return false;
  if (index.generic.has(name)) return /\b(the|The|copy of)\s+$/.test(before) && TYPE_NOUN.test(after);
  if (!name.includes(" ")) {
    // Part of a longer phrase: "Death Perception", "Goblin Gimmicks", "Symbiotic Strength".
    if (/^\s+[A-Z][a-z]/.test(after)) return false;
    const previous = /([A-Z][A-Za-z'’-]*)\s+$/.exec(before);
    if (previous && !startsSentence(before.slice(0, previous.index))) return false;
    if (/[A-Z][a-z]+ of\s+$/.test(before)) return false;
    // A kind of thing, not the card: "Energy form" ("Dense mass form" names its card), "each SP//dr card".
    if (/^\s+form\b/.test(after)) return false;
    if (/\beach\s+$/.test(before) && /^\s+cards?\b/.test(after)) return false;
    // A verb opening a sentence: "Advance to stage 1B", "Stick your tongue out".
    if (startsSentence(before) && /^\s+(to|your|a|an|the|each|all|any|that|this|\d)\b/.test(after)) return false;
  }
  return true;
}

const setsOf = (card: AnyCard): readonly string[] =>
  "encounterSetIds" in card ? (card.encounterSetIds as readonly string[]) : [];

const sharesSet = (card: AnyCard, other: AnyCard): boolean => setsOf(other).some((id) => setsOf(card).includes(id));

/**
 * How near `other` is to `card` in print: its encounter sets, its product, its cycle, anywhere. The encounter set comes
 * first because one product holds several: a scenario's "Kingpin" is its villain, not the nemesis minion in the box.
 */
function distance(card: AnyCard, other: AnyCard): number {
  if (sharesSet(card, other)) return 0;
  if (other.setCode === card.setCode) return 1;
  return other.cycleId === card.cycleId ? 2 : 3;
}

const typeNamed = (after: string): string | undefined => TYPE_NOUN.exec(after)?.[1]?.replace(" ", "_");

/**
 * The one printing a name means: of the type the sentence says, then the nearest in print, then, between printings as
 * near as each other, one on the table, then the lowest id.
 */
function printingOf(
  card: AnyCard,
  candidates: readonly AnyCard[],
  after: string,
  inPlay: ReadonlySet<string>,
): AnyCard | undefined {
  const noun = typeNamed(after);
  const typed = candidates.filter((other) => other.type === noun);
  const offTable = (other: AnyCard): number => (inPlay.has(other.id) ? 0 : 1);
  return [...(typed.length > 0 ? typed : candidates)].sort(
    (a, b) =>
      distance(card, a) - distance(card, b) || offTable(a) - offTable(b) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0),
  )[0];
}

/**
 * The cards `texts` (the printed text of `card` a player can read) name, one per name, in the order first named.
 * `inPlay` holds the card ids on the table, so that in a game a name opens the printing being played with.
 */
export function namedCardsOf(
  card: AnyCard,
  cards: ReadonlyMap<string, AnyCard>,
  texts: readonly string[],
  inPlay: ReadonlySet<string> = new Set(),
): readonly NamedCard[] {
  const index = indexOf(cards);
  const own = new Set(namesOf(card));
  const found = new Map<string, NamedCard>();
  for (const text of texts) {
    for (const match of text.matchAll(index.pattern)) {
      const name = match[0];
      let candidates = index.byName.get(name);
      if (!candidates || own.has(name) || !namesACard(index, text, name, match.index)) continue;
      const after = text.slice(match.index + name.length);
      if (index.identities.has(name)) {
        const noun = typeNamed(after);
        const typed = candidates.filter((other) => other.type === noun);
        candidates = typed.length > 0 ? typed : candidates.filter((other) => sharesSet(card, other));
      }
      const printing = printingOf(card, candidates, after, inPlay);
      if (!printing || printing.id === card.id) continue;
      // A one-word name found only in another cycle is more likely a word than that card.
      if (!name.includes(" ") && distance(card, printing) === 3 && !TYPE_NOUN.test(after)) continue;
      // One chip a name: a later mention that says its type ("the X environment") settles which printing it is.
      if (found.has(name) && !TYPE_NOUN.test(after)) continue;
      const back = "flipSide" in printing && printing.flipSide?.name === name && printing.name !== name;
      found.set(name, { card: printing, back, name });
    }
  }
  // One chip a card face: a villain named by two of its sides' names ("Norman Osborn", "Green Goblin") is one card.
  const faces = new Set<string>();
  return [...found.values()].filter(({ card: other, back }) => {
    const face = `${other.id}:${back}`;
    return !faces.has(face) && faces.add(face);
  });
}

/**
 * The English printed text of `card` that a sheet opened on `face` lets a player read: that face alone, or every face
 * its side toggle offers (`allSides`: false where there is no toggle, so a hidden reverse or an unreached stage is
 * never read). A villain's and a main scheme's other stages are not read. A villain or main scheme opened as "front",
 * which has no such face, reads the one the sheet shows for it (`defaultFaceFor`).
 */
export function visibleTextsOf(
  card: AnyCard,
  asked: CardFace,
  allSides: boolean,
  lookup: (id: string) => AnyCard | undefined,
): readonly string[] {
  const face =
    asked.kind === "front" && (card.type === "villain" || card.type === "main_scheme") ? defaultFaceFor(card) : asked;
  if (face.kind === "back") return [];
  if (card.type === "hero_identity") {
    const faces = [card.hero, card.alterEgo, ...(card.additionalHeroForms ?? [])];
    const shown =
      face.kind === "alterEgo"
        ? card.alterEgo
        : face.kind === "heroForm" && face.index > 0
          ? (card.additionalHeroForms?.[face.index - 1] ?? card.hero)
          : card.hero;
    return (allSides ? faces : [shown]).map((side) => side.text.current);
  }
  if (card.type === "main_scheme") {
    if (face.kind !== "mainSchemeStage") return [];
    const stage = card.stages[face.stageIndex];
    if (!stage) return [];
    const a = stage.aSide.text.current;
    const b = stage.text.current;
    return allSides ? [a, b] : [face.side === "A" ? a : b];
  }
  if (card.type === "villain") {
    if (face.kind !== "villainStage") return [];
    const sides = allSides ? card.sides : card.sides.slice(face.sideIndex, face.sideIndex + 1);
    return sides.flatMap((side) => side.stages[face.stageIndex]?.text.current ?? []);
  }
  const own = "text" in card ? card.text.current : "";
  const flip = "flipSide" in card && card.flipSide ? card.flipSide.text.current : null;
  if (flip !== null) return allSides ? [own, flip] : [face.kind === "flipSide" ? flip : own];
  const other = allSides && card.otherFaceId !== undefined ? lookup(card.otherFaceId as string) : undefined;
  return other && "text" in other ? [own, other.text.current] : [own];
}
