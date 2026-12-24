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
import { nameIndexDataOf, namesOf, type NameIndexData } from "./named-cards-index.js";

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
  /^\s+(side scheme|support|upgrade|ally|environment|attachment|event|minion|villain|resource|treachery|obligation|leader)\b/;

interface NameIndex {
  /** Every card by a printed name it can be named by. */
  readonly byName: ReadonlyMap<string, readonly AnyCard[]>;
  /** Names that are also a trait or a keyword: a card only where the sentence says "the X <type>". */
  readonly generic: ReadonlySet<string>;
  /** Heroes' and alter-egos' names: another card of that name is meant only by its own set, or by its type. */
  readonly identities: ReadonlySet<string>;
  /** Encounter set names: a list of sets names the set, not the card of the same name. */
  readonly setNames: ReadonlySet<string>;
  /** Every name, identities' included (they block the shorter names inside them), by first letter, longest first. */
  readonly byLetter: ReadonlyMap<string, readonly string[]>;
}

const indexes = new WeakMap<object, NameIndex>();

/** Whether `cards` has its index already, so a text can be read without building one. */
export const hasNameIndex = (cards: ReadonlyMap<string, AnyCard>): boolean => indexes.has(cards);

/**
 * Keeps the index `data` describes for `cards`: worked out by the pool worker (`view/named-cards-client.ts`), or here.
 * `setNames` are the encounter sets that go with those cards.
 */
export function setNameIndex(
  cards: ReadonlyMap<string, AnyCard>,
  data: NameIndexData,
  setNames: Iterable<string>,
): NameIndex {
  const byName = new Map(
    data.byName.flatMap(([name, ids]) => {
      const found = ids.flatMap((id) => cards.get(id) ?? []);
      return found.length > 0 ? [[name, found] as const] : [];
    }),
  );
  const byLetter = new Map<string, string[]>();
  for (const name of new Set([...byName.keys(), ...data.identities])) {
    if (!name) continue;
    const list = byLetter.get(name[0]!);
    if (list) list.push(name);
    else byLetter.set(name[0]!, [name]);
  }
  for (const list of byLetter.values()) list.sort((a, b) => b.length - a.length);
  const index: NameIndex = {
    byName,
    generic: new Set(data.generic),
    identities: new Set(data.identities),
    setNames: new Set(setNames),
    byLetter,
  };
  indexes.set(cards, index);
  return index;
}

const installedSets = (): readonly string[] => currentEncounterSets().map((set) => set.name);

const WORD = /[A-Za-z0-9]/;

/**
 * Every place `text` holds one of the index's names, the longest where several start together. Not inside a longer
 * word, nor the last letter of an initialism ("A.I.M." names no card "M"). Looked up word by word: one pattern of every
 * name cost the first sheet its compile.
 */
function* namesIn(index: NameIndex, text: string): Generator<{ readonly name: string; readonly start: number }> {
  let at = 0;
  while (at < text.length) {
    const before = text[at - 1] ?? "";
    const opens = !WORD.test(before) && !(before === "." && /[A-Za-z]/.test(text[at - 2] ?? ""));
    const name =
      opens &&
      index.byLetter
        .get(text[at]!)
        ?.find((candidate) => text.startsWith(candidate, at) && !WORD.test(text[at + candidate.length] ?? ""));
    if (name) yield { name, start: at };
    at += name ? name.length : 1;
  }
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

/** The card type a sentence says after the name; a leader (Civil War's) is a villain card. */
function typeNamed(after: string): string | undefined {
  const noun = TYPE_NOUN.exec(after)?.[1];
  return noun === "leader" ? "villain" : noun?.replace(" ", "_");
}

/**
 * The one printing a name means: the card's own other side (each Holding Cell has its own prisoner behind it), else of
 * the type the sentence says, then the nearest in print, then, between printings as near as each other, one on the
 * table, then the lowest id.
 */
function printingOf(
  card: AnyCard,
  candidates: readonly AnyCard[],
  after: string,
  inPlay: ReadonlySet<string>,
): AnyCard | undefined {
  const behind = card.otherFaceId && candidates.find((other) => other.id === card.otherFaceId);
  if (behind) return behind;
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
 * `inPlay` holds the card ids on the table, so that in a game a name opens the printing being played with. The index is
 * the one set for `cards` (`setNameIndex`); without one it is built here, for the installed cards.
 */
export function namedCardsOf(
  card: AnyCard,
  cards: ReadonlyMap<string, AnyCard>,
  texts: readonly string[],
  inPlay: ReadonlySet<string> = new Set(),
): readonly NamedCard[] {
  const index = indexes.get(cards) ?? setNameIndex(cards, nameIndexDataOf(cards.values()), installedSets());
  const own = new Set(namesOf(card));
  const found = new Map<string, NamedCard>();
  for (const text of texts) {
    for (const { name, start } of namesIn(index, text)) {
      let candidates = index.byName.get(name);
      if (!candidates || own.has(name) || !namesACard(index, text, name, start)) continue;
      const after = text.slice(start + name.length);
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
