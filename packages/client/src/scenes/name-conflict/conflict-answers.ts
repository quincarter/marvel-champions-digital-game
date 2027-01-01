/**
 * What the player has answered on the "Cards that can't be played" sheet, and the picker's state: which clash is being
 * replaced, the legal cards best first and the one chosen. The sheet decides nothing about the deck itself: every answer is
 * handed back (`onChange`) and the caller applies it as the game (or the campaign roster) is built; the player's saved deck is
 * never modified. The legal replacements are the view model's (`view/replacement-candidates.ts`), from the engine's deck rules.
 */
import type { AnyCard, Deck, HeroIdentityCard } from "@mc/content";
import { unscriptedCards, type TableRules } from "@mc/engine";
import { currentCardsById, currentDeps, currentPool } from "../../content/pool.js";
import { unlocks } from "../../progression/progression.js";
import {
  applyDeckSwaps,
  nameConflictsOf,
  type DeckSwap,
  type KeptConflict,
  type NameConflict,
} from "../../view/name-conflicts.js";
import {
  recommendedReplacementOf,
  replacementCandidatesOf,
  type ReplacementCandidate,
} from "../../view/replacement-candidates.js";

export interface NameConflictSheetData {
  /** The scene that asked: its pointer input is off while this is up. */
  readonly from: string;
  /** The seated decks as the player saved them, in seat order. Never modified. */
  readonly decks: readonly Deck[];
  /** Replacements already made for this table (applied before the conflicts are listed). */
  readonly swaps: readonly DeckSwap[];
  readonly kept: readonly KeptConflict[];
  readonly tableRules: TableRules | undefined;
  /** "Play" or "Sign": what Continue does. */
  readonly continueLabel: string;
  /** After every answer: the caller keeps these and applies them as the game is built. */
  readonly onChange: (swaps: readonly DeckSwap[], kept: readonly KeptConflict[]) => void;
  /** Every card answered and Continue pressed. */
  readonly onContinue: () => void;
}

export type Status = "pending" | "replaced" | "kept";

export interface Entry {
  readonly conflict: NameConflict;
}

/** The picker's own state: which entry is being replaced, the legal cards best first and the one selected. */
export interface Picker {
  readonly entry: Entry;
  readonly candidates: readonly ReplacementCandidate[];
  selected: string | null;
}

export class ConflictAnswers {
  readonly #data: NameConflictSheetData;
  #swaps: DeckSwap[];
  #kept: KeptConflict[];
  readonly entries: Entry[];
  picker: Picker | null = null;
  readonly #cache = new Map<string, readonly ReplacementCandidate[]>();

  constructor(data: NameConflictSheetData) {
    this.#data = data;
    this.#swaps = [...data.swaps];
    this.#kept = [...data.kept];
    // Cards come from the pool the app runs now (installed packs included), so a custom or mod card clashes too (#1135).
    // The list is taken from the decks as they stand, so every card that still clashes shows, including the ones the
    // player already kept on an earlier visit; a card already replaced is gone from its deck and is not listed.
    this.entries = nameConflictsOf(this.#effectiveSeats(), currentCardsById(), data.tableRules).map((conflict) => ({
      conflict,
    }));
  }

  get continueLabel(): string {
    return this.#data.continueLabel;
  }

  /** The seats with every replacement made so far applied. */
  #effectiveSeats(): { readonly deck: Deck }[] {
    return this.#data.decks.map((deck) => ({ deck: applyDeckSwaps(deck, this.#swaps) }));
  }

  statusOf(entry: Entry): Status {
    const { deckId, cardId } = entry.conflict;
    if (this.#swaps.some((s) => s.deckId === deckId && s.from === cardId)) return "replaced";
    if (this.#kept.some((k) => k.deckId === deckId && k.cardId === cardId)) return "kept";
    return "pending";
  }

  allAnswered(): boolean {
    return this.entries.every((entry) => this.statusOf(entry) !== "pending");
  }

  replacementNameOf(entry: Entry): string {
    const swap = this.#swaps.find((s) => s.deckId === entry.conflict.deckId && s.from === entry.conflict.cardId);
    return swap ? (currentCardsById().get(swap.to)?.name ?? swap.to) : "";
  }

  #changed(): void {
    this.#cache.clear();
    this.#data.onChange([...this.#swaps], [...this.#kept]);
  }

  keep(entry: Entry): void {
    const { deckId, cardId } = entry.conflict;
    this.#swaps = this.#swaps.filter((s) => !(s.deckId === deckId && s.from === cardId));
    if (!this.#kept.some((k) => k.deckId === deckId && k.cardId === cardId)) this.#kept.push({ deckId, cardId });
    this.#changed();
  }

  /** A hero's own card is replaceable only when a Team-Up card qualifies (RRG 1.8 p. 50); any other card always is. */
  canReplace(entry: Entry): boolean {
    return !entry.conflict.identitySpecific || this.#candidatesFor(entry).length > 0;
  }

  openPicker(entry: Entry): void {
    if (!this.canReplace(entry)) return;
    const candidates = this.#candidatesFor(entry);
    this.picker = { entry, candidates, selected: recommendedReplacementOf(candidates) as string | null };
  }

  closePicker(): void {
    this.picker = null;
  }

  select(cardId: string): boolean {
    if (!this.picker || this.picker.selected === cardId) return false;
    this.picker.selected = cardId;
    return true;
  }

  confirm(): void {
    const picker = this.picker;
    if (!picker?.selected) return;
    const { deckId, cardId } = picker.entry.conflict;
    this.#swaps = this.#swaps.filter((s) => !(s.deckId === deckId && s.from === cardId));
    this.#swaps.push({ deckId, from: cardId, to: picker.selected });
    this.#kept = this.#kept.filter((k) => !(k.deckId === deckId && k.cardId === cardId));
    this.picker = null;
    this.#changed();
  }

  /** Who can replace this row's card, best first; computed once per answer. */
  #candidatesFor(entry: Entry): readonly ReplacementCandidate[] {
    const key = `${entry.conflict.deckId}|${entry.conflict.cardId}`;
    let found = this.#cache.get(key);
    if (!found) {
      found = this.#compute(entry);
      this.#cache.set(key, found);
    }
    return found;
  }

  #compute(entry: Entry): readonly ReplacementCandidate[] {
    const { conflict } = entry;
    const base = this.#data.decks.find((deck) => (deck.id as string) === conflict.deckId);
    if (!base) return [];
    // The deck as it stands without this card's own replacement, so choosing again swaps from the original card.
    const others = this.#swaps.filter((s) => !(s.deckId === conflict.deckId && s.from === conflict.cardId));
    const deck = applyDeckSwaps(base, others);
    const seatedDecks = this.#effectiveSeats().map((seat) => seat.deck);
    const heroes = seatedDecks
      .map((d) => currentCardsById().get(d.identityCardId as string))
      .filter((card): card is HeroIdentityCard => card?.type === "hero_identity");
    const identity = currentCardsById().get(deck.identityCardId as string);
    if (identity?.type !== "hero_identity") return [];
    const unscripted = new Map<string, boolean>();
    const playable = (card: AnyCard): boolean => {
      let known = unscripted.get(card.id as string);
      if (known === undefined) {
        known = unscriptedCards(
          { identityCardId: identity.id, aspects: deck.aspects, cards: [{ cardId: card.id, quantity: 1 }] },
          currentPool(),
          currentDeps(),
        ).includes(card.id);
        unscripted.set(card.id as string, known);
      }
      return !known;
    };
    return replacementCandidatesOf({
      deck,
      fromCardId: conflict.cardId,
      seatedHeroes: heroes,
      identity,
      pool: currentPool(),
      ...(this.#data.tableRules ? { tableRules: this.#data.tableRules } : {}),
      // The packs the player has open: with everything unlocked (`?unlock=all`) this is every card.
      isUnlocked: (card) => unlocks().waveLock(card.cycleId as string | undefined) === null,
      isPlayable: playable,
    });
  }
}
