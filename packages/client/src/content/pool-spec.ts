/**
 * The pool the deck screens build against, as the pool worker takes it (`view/pool-protocol.ts`'s `PoolSpec`) and as the
 * main-thread fallback reads it (`PoolSource`). The Decks screen browses `currentPool()`; the deck builder in a
 * campaign's deck edit builds against `campaignPool()`, the open run's own pack copies on top.
 */
import { openRunPacksNow } from "../campaign/run-packs.js";
import type { DeckLiftSettings } from "@mc/engine";
import { currentDeckLifts } from "../packs/deck-availability.js";
import { loadedPacks } from "../packs/pack-registry.js";
import type { PoolSource } from "../view/pool-host.js";
import type { PoolSpec } from "../view/pool-protocol.js";
import { campaignPool } from "./campaign-pool.js";
import { currentDeps, currentPool, currentPoolKey } from "./pool.js";

/** What the worker builds its pool from; the key is `currentPoolKey()` (and the run's packs in a campaign). */
export function poolSpecOf(
  campaign: boolean,
  campaignId?: string,
  /** The lifts this question is asked under: absent, the player's own live setting; `null`, none (another player's seat). */
  given?: DeckLiftSettings | null,
): PoolSpec {
  const loaded = loadedPacks();
  const lifts = given === undefined ? currentDeckLifts() : (given ?? undefined);
  const offer =
    lifts || campaignId !== undefined
      ? { ...(lifts ? { lifts } : {}), ...(campaignId !== undefined ? { campaignId } : {}) }
      : undefined;
  // The offer is part of the question: a changed setting or campaign is a new spec.
  const offered = offer ? `|offer:${JSON.stringify(offer)}` : "";
  const withOffer = offer ? { offer } : {};
  if (!campaign)
    return { key: `${currentPoolKey()}${offered}`, poolKey: currentPoolKey(), loaded, run: null, ...withOffer };
  const run = openRunPacksNow();
  const poolKey = `${currentPoolKey()}|run:${run.map((pack) => `${pack.id}@${pack.version}`).join(",")}`;
  return {
    key: `${poolKey}${offered}`,
    poolKey,
    loaded,
    run,
    ...withOffer,
  };
}

/** The same pool as cards, for the synchronous fallback. */
export const poolSourceOf = (campaign: () => boolean): PoolSource => ({
  cards: () => (campaign() ? campaignPool() : currentPool()),
  deps: currentDeps,
});
