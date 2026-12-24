/**
 * Gets the card name index (`view/named-cards-index.ts`, issue #1679) from the card-pool worker, once per pool, so
 * building it never costs the main thread. The worker ends soon after its answer. Where there is no worker, or it
 * fails, the index is built here.
 */
import type { AnyCard } from "@mc/content";
import { currentPoolKey } from "../content/pool.js";
import { loadedPacks } from "../packs/pack-registry.js";
import type { PackRuntime } from "../packs/pack-runtime.js";
import { DeckSearchClient, spawnDeckSearchWorker, type SearchWorkerFactory } from "./deck-search-client.js";
import { nameIndexDataOf } from "./named-cards-index.js";
import { hasNameIndex, setNameIndex } from "./named-cards.js";

export class NameIndexClient {
  readonly #client: DeckSearchClient;
  /** Who waits for each pool's index. */
  readonly #waiting = new WeakMap<object, Set<() => void>>();

  constructor(factory: SearchWorkerFactory = spawnDeckSearchWorker) {
    this.#client = new DeckSearchClient(factory);
  }

  /**
   * Whether the index of `cards` is here; if not, it is asked for and `onReady` runs once it is. `packs` are those of
   * the game on the table, whose cards `cards` holds beside the installed ones.
   */
  ready(cards: ReadonlyMap<string, AnyCard>, packs: readonly PackRuntime[] = [], onReady?: () => void): boolean {
    if (hasNameIndex(cards)) return true;
    const waiting = this.#waiting.get(cards);
    if (waiting) {
      if (onReady) waiting.add(onReady);
      return false;
    }
    const mine = new Set<() => void>(onReady ? [onReady] : []);
    this.#waiting.set(cards, mine);
    let asking = true;
    const here = (): void => {
      this.#waiting.delete(cards);
      // Answered before this returns (no worker): the caller reads it at once.
      if (!asking) for (const told of mine) told();
    };
    const run = packs.length > 0 ? packs : null;
    this.#client.setPoolSpec({
      key: `${currentPoolKey()}|game:${packs.map((pack) => `${pack.id}@${pack.version}`).join(",")}`,
      loaded: loadedPacks(),
      run,
    });
    this.#client.askPool(
      "nameIndex",
      {},
      () => nameIndexDataOf(cards.values()),
      (data) => {
        setNameIndex(cards, data);
        here();
      },
      () => this.#waiting.delete(cards),
    );
    asking = false;
    return hasNameIndex(cards);
  }
}

let app: NameIndexClient | null = null;

/** The app's one client. */
export const nameIndexClient = (): NameIndexClient => (app ??= new NameIndexClient());
