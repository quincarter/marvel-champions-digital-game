/**
 * The pool the deck screens build against, as the pool worker takes it (`view/pool-protocol.ts`'s `PoolSpec`) and as the
 * main-thread fallback reads it (`PoolSource`). The Decks screen browses `currentPool()`; the deck builder in a
 * campaign's deck edit builds against `campaignPool()`, the open run's own pack copies on top.
 */
import { openRunPacksNow } from "../campaign/run-packs.js";
import { loadedPacks } from "../packs/pack-registry.js";
import type { PoolSource } from "../view/pool-host.js";
import type { PoolSpec } from "../view/pool-protocol.js";
import { campaignPool } from "./campaign-pool.js";
import { currentDeps, currentPool, currentPoolKey } from "./pool.js";

/** What the worker builds its pool from; the key is `currentPoolKey()` (and the run's packs in a campaign). */
export function poolSpecOf(campaign: boolean): PoolSpec {
  const loaded = loadedPacks();
  if (!campaign) return { key: currentPoolKey(), loaded, run: null };
  const run = openRunPacksNow();
  return {
    key: `${currentPoolKey()}|run:${run.map((pack) => `${pack.id}@${pack.version}`).join(",")}`,
    loaded,
    run,
  };
}

/** The same pool as cards, for the synchronous fallback. */
export const poolSourceOf = (campaign: () => boolean): PoolSource => ({
  cards: () => (campaign() ? campaignPool() : currentPool()),
  deps: currentDeps,
});
