/**
 * The index the card names in a text are looked up in (`view/named-cards.ts`, issue #1679), as plain data: the card-pool
 * worker builds it from its own copy of the pool (`view/pool-host.ts`) and the main thread only receives it.
 */
import type { AnyCard } from "@mc/content";

export interface NameIndexData {
  /** The ids of every card by a printed name it can be named by. */
  readonly byName: readonly (readonly [name: string, ids: readonly string[]])[];
  /** Names that are also a trait or a keyword: a card only where the sentence says "the X <type>". */
  readonly generic: readonly string[];
  /** Heroes' and alter-egos' names: another card of that name is meant only by its own set, or by its type. */
  readonly identities: readonly string[];
}

/** Every name a card goes by on its faces (a villain's sides, a double-sided card's back). */
export function namesOf(card: AnyCard): readonly string[] {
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

/** The name index of `cards`. */
export function nameIndexDataOf(cards: Iterable<AnyCard>): NameIndexData {
  const byName = new Map<string, string[]>();
  const identities = new Set<string>();
  const words = new Set<string>();
  for (const card of cards) {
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
      if (list) list.push(card.id);
      else byName.set(name, [card.id]);
    }
  }
  return {
    byName: [...byName],
    generic: [...byName.keys()].filter((name) => words.has(name.toUpperCase())),
    identities: [...identities],
  };
}
