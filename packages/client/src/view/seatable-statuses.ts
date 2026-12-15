/**
 * The seat options of Take your seats and Set up the table, judged in the pool worker (owner rule: non-rendering work goes
 * in workers). A deck whose status is known (cached, or primed by an earlier answer, Decks' among them) carries it; any other
 * is the "Checking…" stand-in until the worker's verdicts arrive, and `changed` then redraws once. Only the decks a screen
 * cannot wait for (the ones seated now, at most a table's worth) are judged here at once, as Decks judges its selected deck.
 *
 * A verdict is published only for the pool it was asked about: one that comes back after a pack was installed or removed is
 * dropped, and the decks are asked about again for the pool as it is now (unless a newer request already covers them).
 * Whether a deck may be seated is always the engine's verdict (`DeckOption`).
 */
import { currentDeckLifts } from "../packs/deck-availability.js";
import type { Deck } from "@mc/content";
import { currentDeps, currentPool, currentPoolKey, POOL_VERSION } from "../content/pool.js";
import { poolSourceOf, poolSpecOf } from "../content/pool-spec.js";
import {
  cachedDeckOption,
  deckOptionOf,
  primeDeckOption,
  type DeckOption,
  type DeckVerdict,
} from "./deck-list-model.js";
import { DeckSearchClient } from "./deck-search-client.js";
import { PoolClient, type PoolTransport } from "./pool-client.js";
import type { PoolCancel } from "./pool-channel.js";
import { seatableDecksOf, seatableOptionsNow } from "./seatable-decks.js";
import { t } from "../i18n/translate.js";

/** A deck whose check threw: never seatable, and says why. */
const uncheckable = (): DeckVerdict => {
  const reason = t("seats.deckCheckFailed");
  return {
    identityName: null,
    legal: false,
    problems: [],
    unscripted: [],
    poolChanged: false,
    seatable: false,
    blockedReason: reason,
    warning: null,
  };
};

/**
 * Judges one deck here, never throwing: a deck whose check throws (a malformed saved deck) is primed as not seatable, so
 * the screen still draws and the player can seat another deck in its place.
 */
function judgeHere(deck: Deck, pool: ReturnType<typeof currentPool>, deps: ReturnType<typeof currentDeps>): void {
  try {
    deckOptionOf(deck, pool, POOL_VERSION, deps);
  } catch (error) {
    console.error("[mc] a deck could not be checked:", error);
    primeDeckOption(deck, pool, POOL_VERSION, deps, uncheckable());
  }
}

/** At most this many decks a screen needs now are judged on the main thread rather than waiting for the worker. */
export const JUDGED_HERE_MAX = 4;

export class SeatableStatuses {
  readonly #transport: PoolTransport & { destroy(): void };
  readonly #checker: PoolClient;
  readonly #alive: () => boolean;
  readonly #changed: () => void;
  /**
   * The decks being judged now, each with the pool revision it was asked about, so a redraw does not ask about one twice
   * for the same pool, while a redraw after a pack came or went asks again for the new pool at once.
   */
  readonly #asked = new Map<Deck, string>();
  readonly #cancels = new Set<PoolCancel>();
  /** Set while asking: a fallback (no worker) answers before `ask` returns, and that answer is read by the same call. */
  #asking = false;
  #destroyed = false;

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

  /**
   * Every deck a seat can take (precons, `saved`, the tested community decks), each with its status if known. The decks
   * named in `now` are judged here when unknown; the rest are asked of the worker, once each.
   */
  optionsOf(saved: readonly Deck[], now: ReadonlySet<string> = new Set()): readonly DeckOption[] {
    const pool = currentPool();
    const deps = currentDeps();
    const decks = seatableDecksOf(saved, POOL_VERSION);
    let here = 0;
    for (const deck of decks) {
      if (here >= JUDGED_HERE_MAX || !now.has(deck.id as string)) continue;
      if (cachedDeckOption(deck, pool, POOL_VERSION, deps) !== null) continue;
      judgeHere(deck, pool, deps);
      here += 1;
    }
    this.#ask(decks);
    return seatableOptionsNow(decks, pool, POOL_VERSION, deps);
  }

  #ask(decks: readonly Deck[]): void {
    if (this.#destroyed) return;
    const pool = currentPool();
    const deps = currentDeps();
    const lifts = currentDeckLifts();
    const revision = currentPoolKey();
    const unchecked = decks.filter(
      (deck) => this.#asked.get(deck) !== revision && cachedDeckOption(deck, pool, POOL_VERSION, deps) === null,
    );
    if (unchecked.length === 0) return;
    for (const deck of unchecked) this.#asked.set(deck, revision);
    let settled = false;
    let cancel: PoolCancel = () => undefined;
    const release = (): void => {
      settled = true;
      this.#cancels.delete(cancel);
      // Only this request's claims: a newer request for the same decks against a newer pool keeps its own.
      for (const deck of unchecked) if (this.#asked.get(deck) === revision) this.#asked.delete(deck);
    };
    this.#asking = true;
    try {
      cancel = this.#checker.ask(
        "verdicts",
        () => ({ decks: unchecked }),
        (verdicts) => {
          release();
          if (this.#destroyed) return;
          // Outdated (a pack came or went while it was out): not primed. Ask again of the pool as it is now (decks a newer
          // request already covers are skipped), so its answer redraws the screen without waiting for another redraw.
          if (revision !== currentPoolKey()) {
            if (this.#alive()) this.#ask(unchecked);
            return;
          }
          unchecked.forEach((deck, at) => primeDeckOption(deck, pool, POOL_VERSION, deps, verdicts[at]!, lifts));
          if (!this.#asking && this.#alive()) this.#changed();
        },
        // The batch could not be judged at all: the pool channel already falls back to this thread after a worker failure, so
        // this comes only when that check itself threw, on some deck. Each deck is judged on its own here, and one whose check
        // throws is primed as not seatable ("could not be checked"), so "Checking…" never outlives the request and one bad
        // deck never strands the others. A pool that changed since is asked about again instead.
        () => {
          release();
          if (this.#destroyed) return;
          if (revision !== currentPoolKey()) {
            if (this.#alive()) this.#ask(unchecked);
            return;
          }
          for (const deck of unchecked) judgeHere(deck, pool, deps);
          if (!this.#asking && this.#alive()) this.#changed();
        },
      );
    } finally {
      this.#asking = false;
    }
    if (!settled) this.#cancels.add(cancel);
  }

  destroy(): void {
    this.#destroyed = true;
    for (const cancel of this.#cancels) cancel();
    this.#cancels.clear();
    this.#asked.clear();
    this.#checker.destroy();
    this.#transport.destroy();
  }
}
