/**
 * The room deck picker's decks: read from this device's storage, drawn at once from what is known, and judged in the
 * pool worker (the picker only chooses; whether a deck may be seated is the engine's verdict on each `DeckOption`). The
 * worker holds the loaded packs, so a deck with a custom pack's cards is judged there like the rest.
 */
import { currentDeckLifts } from "../../packs/deck-availability.js";
import type { Deck } from "@mc/content";
import { currentDeps, currentPool, currentPoolKey, POOL_VERSION } from "../../content/pool.js";
import { appSession, deckStorage } from "../../session.js";
import { importedDeckNote, importMarvelCdbDeck } from "../../platform/marvelcdb-import.js";
import type { ImportEnv } from "../../view/deck-import-model.js";
import { cachedDeckOption, primeDeckOption, type DeckOption } from "../../view/deck-list-model.js";
import { DeckSearchClient } from "../../view/deck-search-client.js";
import { PoolClient, type PoolTransport } from "../../view/pool-client.js";
import type { PoolCancel } from "../../view/pool-channel.js";
import { poolSourceOf, poolSpecOf } from "../../content/pool-spec.js";
import { seatableDecksOf, seatableOptionsNow } from "../../view/seatable-decks.js";

export class PickerDecks {
  /** null until the first read of storage. */
  options: readonly DeckOption[] | null = null;
  #decks: readonly Deck[] = [];
  readonly #transport: PoolTransport & { destroy(): void };
  readonly #checker: PoolClient;
  readonly #alive: () => boolean;
  /** Called when the options changed (a read, or the worker's verdicts). */
  readonly #changed: () => void;
  /** Bumped by every read of the decks: what was asked before it is about a list that is gone. */
  #generation = 0;
  /** The decks being judged now, so a refresh does not ask about one twice. */
  readonly #asked = new Set<Deck>();
  readonly #cancels = new Set<PoolCancel>();

  constructor(
    alive: () => boolean,
    changed: () => void,
    transport: PoolTransport & { destroy(): void } = new DeckSearchClient(),
  ) {
    this.#transport = transport;
    this.#checker = new PoolClient(
      transport,
      { spec: () => poolSpecOf(false), source: () => poolSourceOf(() => false) },
      () => undefined,
    );
    this.#alive = alive;
    this.#changed = changed;
  }

  /** Reads the device's decks again; the caller redraws. */
  async reload(): Promise<void> {
    const decks = await deckStorage().list();
    if (!this.#alive()) return;
    // What was asked of the worker about the old list is about decks that may be gone: it is cancelled, and never published.
    this.#generation += 1;
    this.#cancelAsked();
    // Drawn at once from what is known: each deck's status (judged against the rules) comes from a worker, after.
    this.#decks = seatableDecksOf(decks, POOL_VERSION);
    this.options = seatableOptionsNow(this.#decks, currentPool(), POOL_VERSION, currentDeps());
  }

  has(id: string): boolean {
    return this.options?.some((option) => (option.deck.id as string) === id) ?? false;
  }

  #cancelAsked(): void {
    for (const cancel of this.#cancels) cancel();
    this.#cancels.clear();
    this.#asked.clear();
  }

  /**
   * Judges the decks whose status is not known yet, and says `changed` once when the answers arrive. Eligibility is only
   * ever published from a verdict that is current: one that comes back after the list was read again, or after the pool
   * changed (a pack installed or removed), is dropped and the question is asked again against the pool as it is now.
   * A deck already being judged is not asked about twice.
   */
  askStatuses(): void {
    const pool = currentPool();
    const deps = currentDeps();
    const lifts = currentDeckLifts();
    const revision = currentPoolKey();
    const unchecked = this.#decks.filter(
      (deck) => !this.#asked.has(deck) && cachedDeckOption(deck, pool, POOL_VERSION, deps) === null,
    );
    if (unchecked.length === 0) return;
    const generation = this.#generation;
    for (const deck of unchecked) this.#asked.add(deck);
    let settled = false;
    let cancel: PoolCancel = () => undefined;
    cancel = this.#checker.ask(
      "verdicts",
      () => ({ decks: unchecked }),
      (verdicts) => {
        settled = true;
        this.#cancels.delete(cancel);
        for (const deck of unchecked) this.#asked.delete(deck);
        if (!this.#alive()) return;
        if (generation !== this.#generation || revision !== currentPoolKey()) {
          // Outdated: not published, not primed. Ask again for what the picker shows now.
          this.askStatuses();
          return;
        }
        unchecked.forEach((deck, at) => primeDeckOption(deck, pool, POOL_VERSION, deps, verdicts[at]!, lifts));
        this.options = seatableOptionsNow(this.#decks, pool, POOL_VERSION, deps);
        this.#changed();
      },
      () => {
        // It could not be judged: those decks stay "checking" (not seatable) rather than being guessed.
        settled = true;
        this.#cancels.delete(cancel);
        for (const deck of unchecked) this.#asked.delete(deck);
      },
    );
    if (!settled) this.#cancels.add(cancel);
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
    this.#cancelAsked();
    this.#checker.destroy();
    this.#transport.destroy();
  }
}

/** Whether the app plays with reduced motion (the details panel does not slide in). */
export const reducedMotion = (): boolean => appSession().settings.reducedMotion;
