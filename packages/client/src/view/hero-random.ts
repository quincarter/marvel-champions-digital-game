/**
 * Take your seats' Random hero (issue #911), modelled on scenario select's Random (`view/scenario-random.ts`, #762).
 * The scene hands in only the decks the roster would let the player take right now, so everything the roster already
 * decides (the filters and search, the installed packs, the scripted-only pool, a hero not ready, a hero already at the
 * table, an illegal or locked deck) is applied before this runs; this module only chooses. It picks a hero first, so a
 * hero with many saved decks is no likelier than one with a single precon, then one of that hero's decks, a
 * preconstructed one when it has one. `random` returns a number in [0, 1), like `Math.random`. The Tinkerer setting (#1558)
 * rolls a hero and an aspect combination instead (`tinkererRoll`).
 */
import type { RandomHeroFrom } from "../settings.js";
import type { DeckOption } from "./deck-list-model.js";
import { isCommunityDeckId } from "./community-deck-id.js";
import { deckListGroupOf } from "./deck-list-open.js";
import { heroSourceMatches, type RosterFilter } from "./roster-filter.js";

export type RandomSource = () => number;

/**
 * Does the deck pass the hero chips (aspect, source, and "playable now" against `blockedBy`)? One rule for the shelves,
 * Recommended and Random.
 */
export function heroPassesChips(deck: DeckOption["deck"], filter: RosterFilter, blockedBy: string | null): boolean {
  if (filter.aspect && !deck.aspects.includes(filter.aspect)) return false;
  if (!heroSourceMatches(deck, filter.source)) return false;
  if (filter.playableOnly && blockedBy !== null) return false;
  return true;
}

/**
 * The decks the player could take at the active seat right now, each with whether the roster's chips and search show
 * it: legal and not from a not-ready pack (`seatable`), not blocked (`blockedBy`: seated at another seat, locked, the
 * seat maximum), and for Recommended (`recommended`, the default) a tested community deck only while the list is
 * narrowed to TESTED (a hero's many community decks would otherwise crowd out its precon). Random passes false: it
 * picks a hero first, so community decks cannot crowd it, and it must see the tested decks the Built chip shows
 * (code review, #916). Recommended and Random both read this one list.
 */
export function takeableHeroesOf(
  deckOptions: readonly DeckOption[],
  blockedBy: (deckId: string) => string | null,
  filter: RosterFilter,
  ranking: ReadonlyMap<string, number> | null,
  recommended = true,
): readonly { readonly option: DeckOption; readonly shown: boolean }[] {
  return deckOptions
    .filter((option) => option.seatable && blockedBy(option.deck.id as string) === null)
    .filter((option) => !recommended || filter.source === "tested" || !isCommunityDeckId(option.deck.id as string))
    .map((option) => ({
      option,
      shown: heroPassesChips(option.deck, filter, null) && (ranking === null || ranking.has(option.deck.id as string)),
    }));
}

/**
 * True while the search text has no ranking of its own yet: the worker has not answered for it, so `ranking` is null
 * or still the previous text's (`rankedFor`, the text the ranking answers). Random then offers nothing rather than a
 * hero the text may not match (code review, #916).
 */
export function searchPending(filter: RosterFilter, rankedFor: string | null): boolean {
  return filter.text.trim() !== "" && rankedFor !== filter.text;
}

/**
 * What Random may seat: the takeable decks the roster shows, minus the active seat's own hero so a press always changes
 * it. None while a search is pending (`searchPending`). `from` (the Random hero setting, #1135) narrows to preconstructed
 * decks or to the rest (built, imported, community); "any" leaves the roster's decks as they are.
 */
export function randomHeroCandidatesOf(
  deckOptions: readonly DeckOption[],
  blockedBy: (deckId: string) => string | null,
  filter: RosterFilter,
  ranking: ReadonlyMap<string, number> | null,
  ownIdentityCardId: string | undefined,
  rankedFor: string | null = null,
  from: RandomHeroFrom = "any",
): readonly RandomHeroCandidate[] {
  if (searchPending(filter, rankedFor)) return [];
  return takeableHeroesOf(deckOptions, blockedBy, filter, ranking, false)
    .filter(({ shown, option }) => shown && (option.deck.identityCardId as string) !== ownIdentityCardId)
    .filter(({ option }) => randomHeroFromAllows(from, option))
    .map(({ option }) => ({
      deckId: option.deck.id as string,
      identityCardId: option.deck.identityCardId as string,
      precon: option.deck.source.kind === "precon",
      aspects: option.deck.aspects,
    }));
}

/**
 * Does the Random hero setting let this deck in? "build" is the Decks screen's Your decks list, by the same rule that fills
 * it. "tinkerer" (#1558) rolls a hero and an aspect combination over every deck the roster offers (`tinkererRoll`).
 */
function randomHeroFromAllows(from: RandomHeroFrom, option: DeckOption): boolean {
  const precon = option.deck.source.kind === "precon";
  if (from === "any" || from === "tinkerer") return true;
  if (from === "build") return deckListGroupOf(precon, isCommunityDeckId(option.deck.id as string)) === "build";
  return precon === (from === "precon");
}

export interface RandomHeroCandidate {
  readonly deckId: string;
  /** The hero's identity card: decks sharing it are one hero. */
  readonly identityCardId: string;
  /** A preconstructed deck: the one Random seats when its hero has one. */
  readonly precon: boolean;
  /** The deck's chosen aspects, which the Tinkerer matches against the combination it rolled. */
  readonly aspects: readonly string[];
}

const pickOne = <T>(items: readonly T[], random: RandomSource): T | null =>
  items.length === 0 ? null : (items[Math.min(items.length - 1, Math.floor(random() * items.length))] ?? null);

/**
 * The deck id Random seats: a random hero of the candidates, then that hero's precon (else any of its decks).
 * Null when there are none.
 */
export function randomHeroDeck(candidates: readonly RandomHeroCandidate[], random: RandomSource): string | null {
  const byHero = new Map<string, RandomHeroCandidate[]>();
  for (const candidate of candidates) {
    const decks = byHero.get(candidate.identityCardId);
    if (decks) decks.push(candidate);
    else byHero.set(candidate.identityCardId, [candidate]);
  }
  const decks = pickOne([...byHero.values()], random);
  if (!decks) return null;
  const precons = decks.filter((deck) => deck.precon);
  return pickOne(precons.length > 0 ? precons : decks, random)?.deckId ?? null;
}

// ---- Tinkerer (#1558) -------------------------------------------------------------------------------------------------

/**
 * `count` different aspects drawn from `choosable`, with `required` (the roster's aspect chip) always among them, in
 * `choosable`'s order. Null when no legal combination exists: the identity chooses more aspects than there are, or the
 * required one cannot be chosen.
 */
export function tinkererAspects<A extends string>(
  count: number,
  choosable: readonly A[],
  required: A | null,
  random: RandomSource,
): readonly A[] | null {
  if (count < 1 || count > choosable.length) return null;
  if (required !== null && !choosable.includes(required)) return null;
  const chosen = new Set<A>(required === null ? [] : [required]);
  const bag = choosable.filter((aspect) => !chosen.has(aspect));
  while (chosen.size < count) {
    const at = Math.min(bag.length - 1, Math.floor(random() * bag.length));
    chosen.add(bag.splice(at, 1)[0]!);
  }
  return choosable.filter((aspect) => chosen.has(aspect));
}

/**
 * Every legal combination of `count` different aspects from `choosable` with `required` among them, each in `choosable`'s
 * order. Empty when there is none. Five aspects at most, so ten combinations at most.
 */
export function tinkererCombos<A extends string>(
  count: number,
  choosable: readonly A[],
  required: A | null,
): readonly (readonly A[])[] {
  if (count < 1 || count > choosable.length) return [];
  const combos: A[][] = [];
  const walk = (from: number, picked: readonly A[]): void => {
    if (picked.length === count) {
      if (required === null || picked.includes(required)) combos.push([...picked]);
      return;
    }
    for (let at = from; at < choosable.length; at += 1) walk(at + 1, [...picked, choosable[at]!]);
  };
  walk(0, []);
  return combos;
}

/** The same aspects, in any order. */
export const sameAspects = (a: readonly string[], b: readonly string[]): boolean =>
  a.length === b.length && a.every((aspect) => b.includes(aspect));

/** What the Tinkerer rolled: a hero, a legal aspect combination for it, and the offered decks that play exactly it. */
export interface TinkererRoll<A extends string = string> {
  readonly identityCardId: string;
  readonly aspects: readonly A[];
  /** The candidates of that hero whose chosen aspects are the rolled ones (in any order); empty when the player has none. */
  readonly deckIds: readonly string[];
  /** A reroll that could only give the roll it was told to avoid: nothing else is allowed right now. */
  readonly onlyChoice: boolean;
}

/** A roll a Reroll moves away from: the hero and the aspects it had. */
export interface TinkererAvoid {
  readonly identityCardId: string;
  readonly aspects: readonly string[];
}

/**
 * The Tinkerer's roll (Random hero draws from "Tinkerer", #1558): a hero of the candidates (each hero equally likely, however
 * many decks it has, as Random), then as many different aspects as that identity's deckbuilding asks for (`aspectCountOf`:
 * one by default, Spider-Woman's two, Adam Warlock's four), whether or not the player has a deck for them. The candidates
 * are Random's (`randomHeroCandidatesOf`, so the table, the packs, the search and the source chips already apply) with the
 * aspect chip left to `required`, which every roll then includes. A hero no legal combination fits is never rolled.
 * A Reroll passes the roll it is replacing as `avoid`: that exact hero and aspects are left out while anything else is
 * allowed; when nothing else is, the same roll comes back marked `onlyChoice`.
 */
export function tinkererRoll<A extends string>(
  candidates: readonly RandomHeroCandidate[],
  aspectCountOf: (identityCardId: string) => number,
  choosable: readonly A[],
  required: A | null,
  random: RandomSource,
  avoid: TinkererAvoid | null = null,
): TinkererRoll<A> | null {
  const byHero = new Map<string, RandomHeroCandidate[]>();
  for (const candidate of candidates) {
    const decks = byHero.get(candidate.identityCardId);
    if (decks) decks.push(candidate);
    else byHero.set(candidate.identityCardId, [candidate]);
  }
  const heroes = [...byHero.keys()].filter(
    (hero) => tinkererAspects(aspectCountOf(hero), choosable, required, () => 0) !== null,
  );
  const combosOf = (hero: string): readonly (readonly A[])[] =>
    tinkererCombos(aspectCountOf(hero), choosable, required);
  const avoided = avoid !== null && heroes.includes(avoid.identityCardId) ? avoid : null;
  // The avoided hero stays in the draw only while it has another combination to give.
  const otherCombos = (hero: string): readonly (readonly A[])[] =>
    combosOf(hero).filter(
      (combo) => !avoided || hero !== avoided.identityCardId || !sameAspects(combo, avoided.aspects),
    );
  const pool = avoided ? heroes.filter((hero) => otherCombos(hero).length > 0) : heroes;
  const onlyChoice = avoided !== null && pool.length === 0;
  const identityCardId = onlyChoice ? avoided.identityCardId : pickOne(pool, random);
  if (identityCardId === null) return null;
  const aspects = onlyChoice
    ? combosOf(identityCardId)[0]!
    : avoided?.identityCardId === identityCardId
      ? pickOne(otherCombos(identityCardId), random)!
      : tinkererAspects(aspectCountOf(identityCardId), choosable, required, random)!;
  const deckIds = byHero
    .get(identityCardId)!
    .filter((deck) => sameAspects(deck.aspects, aspects))
    .map((deck) => deck.deckId);
  return { identityCardId, aspects, deckIds, onlyChoice };
}

/** One of the matching decks the Tinkerer seats (a random one when there are several), or null when there are none. */
export function tinkererDeck(deckIds: readonly string[], random: RandomSource): string | null {
  return pickOne(deckIds, random);
}
