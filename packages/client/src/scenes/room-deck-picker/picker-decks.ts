/**
 * The room deck picker's decks: read from this device's storage, drawn at once from what is known, and judged in the
 * deck worker (the picker only chooses; whether a deck may be seated is the engine's verdict on each `DeckOption`). A deck
 * with a custom pack's cards is judged here, as the Decks screen does: the worker knows the base pool only.
 */
import type { Deck } from "@mc/content";
import { currentDeps, currentPool, POOL_VERSION } from "../../content/pool.js";
import { appSession, deckStorage } from "../../session.js";
import { importedDeckNote, importMarvelCdbDeck } from "../../platform/marvelcdb-import.js";
import { deckUsesCustomCards } from "../../view/custom-content.js";
import type { ImportEnv } from "../../view/deck-import-model.js";
import {
  cachedDeckOption,
  deckOptionOf,
  primeDeckOption,
  verdictOf,
  type DeckOption,
} from "../../view/deck-list-model.js";
import { DeckSearchClient } from "../../view/deck-search-client.js";
import { seatableDecksOf, seatableOptionsNow } from "../../view/seatable-decks.js";

export class PickerDecks {
  /** null until the first read of storage. */
  options: readonly DeckOption[] | null = null;
  #decks: readonly Deck[] = [];
  readonly #checker = new DeckSearchClient();
  readonly #alive: () => boolean;
  /** Called when the options changed (a read, or the worker's verdicts). */
  readonly #changed: () => void;

  constructor(alive: () => boolean, changed: () => void) {
    this.#alive = alive;
    this.#changed = changed;
  }

  /** Reads the device's decks again; the caller redraws. */
  async reload(): Promise<void> {
    const decks = await deckStorage().list();
    if (!this.#alive()) return;
    // Drawn at once from what is known: each deck's status (judged against the rules) comes from a worker, after.
    this.#decks = seatableDecksOf(decks, POOL_VERSION);
    this.options = seatableOptionsNow(this.#decks, currentPool(), POOL_VERSION, currentDeps());
  }

  has(id: string): boolean {
    return this.options?.some((option) => (option.deck.id as string) === id) ?? false;
  }

  /** Judges the decks whose status is not known yet, and says `changed` once when the answers arrive. */
  askStatuses(): void {
    const pool = currentPool();
    const deps = currentDeps();
    const unchecked = this.#decks.filter((deck) => cachedDeckOption(deck, pool, POOL_VERSION, deps) === null);
    if (unchecked.length === 0) return;
    const custom = unchecked.filter(deckUsesCustomCards);
    for (const deck of custom) deckOptionOf(deck, pool, POOL_VERSION, deps);
    const base = unchecked.filter((deck) => !deckUsesCustomCards(deck));
    const done = (): void => {
      if (!this.#alive()) return;
      this.options = seatableOptionsNow(this.#decks, pool, POOL_VERSION, deps);
      this.#changed();
    };
    if (base.length === 0) {
      done();
      return;
    }
    this.#checker.checkDecks(
      base,
      (asked) => asked.map((deck) => verdictOf(deck, pool, POOL_VERSION, deps)),
      (verdicts) => {
        base.forEach((deck, at) => primeDeckOption(deck, pool, POOL_VERSION, deps, verdicts[at]!));
        done();
      },
    );
  }

  /** Fetches the MarvelCDB deck in `text` and saves it on this device. */
  async importFrom(
    text: string,
  ): Promise<
    { readonly ok: true; readonly id: string; readonly note: string } | { readonly ok: false; readonly message: string }
  > {
    const stored = await deckStorage().list();
    const env: ImportEnv = {
      pool: currentPool(),
      poolVersion: POOL_VERSION,
      now: () => new Date().toISOString(),
      newId: () => crypto.randomUUID(),
      existingNames: stored.map((deck) => deck.name),
    };
    const result = await importMarvelCdbDeck(text, env, undefined, false);
    if (!result.ok) return { ok: false, message: result.message };
    await deckStorage().put(result.deck);
    return { ok: true, id: result.deck.id as string, note: importedDeckNote(result.deck.name, result.warnings) };
  }

  destroy(): void {
    this.#checker.destroy();
  }
}

/** Whether the app plays with reduced motion (the details panel does not slide in). */
export const reducedMotion = (): boolean => appSession().settings.reducedMotion;
