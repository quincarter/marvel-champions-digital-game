/**
 * Reads each seat's planned Cameo ally from this device's saved decks (issue #1655), ahead of the search where it can
 * (`scenes/cameo-game-plans.ts` keeps one a game): storage is async and the sheet never waits for it. A precon seat, a
 * deck this device does not hold and a read that fails simply have no plan, so it works offline and changes nothing
 * about the game.
 */
import type { AnyCard, Deck, DeckId } from "@mc/content";
import { plannedCameoAlly } from "./cameo.js";

/** A seat as a game was configured with it: only a built seat carries the saved deck it played. */
export interface CameoSeat {
  readonly deckId?: string;
  readonly starterDeckId?: string;
}

export interface CameoPlanSource {
  readonly read: (id: DeckId) => Promise<Deck | null>;
  readonly cardsById: () => ReadonlyMap<string, AnyCard>;
  /** A plan arrived: whatever shows the search draws again. */
  readonly arrived: () => void;
}

export class CameoPlans {
  readonly #source: CameoPlanSource;
  readonly #asked = new Set<string>();
  readonly #allies = new Map<string, string>();

  constructor(source: CameoPlanSource) {
    this.#source = source;
  }

  /** Starts reading the decks not asked for yet. */
  load(seats: readonly CameoSeat[]): void {
    for (const { deckId } of seats) {
      if (deckId === undefined || this.#asked.has(deckId)) continue;
      this.#asked.add(deckId);
      void this.#read(deckId);
    }
  }

  /** The planned ally's card id for a deck already read, else null. */
  allyFor(deckId: string | null): string | null {
    return deckId === null ? null : (this.#allies.get(deckId) ?? null);
  }

  async #read(deckId: string): Promise<void> {
    try {
      const deck = await this.#source.read(deckId as DeckId);
      if (!deck || deck.source.kind === "precon") return;
      const ally = plannedCameoAlly(deck, this.#source.cardsById());
      if (!ally) return;
      this.#allies.set(deckId, ally.id as string);
      this.#source.arrived();
    } catch {
      // No plan to show: the search looks as it always does.
    }
  }
}
