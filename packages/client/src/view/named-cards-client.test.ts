/**
 * Issue #1679: the card names Inspect looks for come from the pool worker, once per pool, and from here without one.
 */
import { describe, expect, test, vi } from "vitest";
import { POOL_CARDS, POOL_DEPS } from "../content/pool.js";
import type { DeckSearchRequest } from "./deck-search.js";
import type { SearchWorkerLike } from "./deck-search-client.js";
import { NameIndexClient } from "./named-cards-client.js";
import { hasNameIndex, namedCardsOf } from "./named-cards.js";
import { PoolHost } from "./pool-host.js";

const freshPool = () => new Map(POOL_CARDS.map((card) => [card.id as string, card]));
const poolOf = (cards: ReturnType<typeof freshPool>) => ({ cards, sets: [], packs: [] });
const host = new PoolHost({ cards: () => POOL_CARDS, deps: () => POOL_DEPS });

/** A worker that holds its answers until told, or breaks. */
function heldWorker() {
  const asked: { readonly requestId: number; readonly op: string }[] = [];
  const worker: SearchWorkerLike = {
    postMessage: (message: DeckSearchRequest) => {
      if (message.type === "pool") asked.push(message);
    },
    onmessage: null,
    onerror: null,
    terminate: vi.fn(),
  };
  const answer = (): void => {
    for (const { requestId } of asked.splice(0))
      // As it crosses between threads: a copy.
      worker.onmessage!({ data: { requestId, pool: structuredClone(host.run("nameIndex", {})), failed: false } });
  };
  return { worker, asked, answer };
}

describe("the card name index", () => {
  test("is asked of the worker once, and each sheet waiting is told when it is in", () => {
    const { worker, asked, answer } = heldWorker();
    const client = new NameIndexClient(() => worker);
    const cards = freshPool();
    const first = vi.fn();
    const second = vi.fn();
    expect(client.ready(poolOf(cards), first)).toBe(false);
    expect(client.ready(poolOf(cards), second)).toBe(false);
    expect(client.ready(poolOf(cards), second)).toBe(false);
    expect(asked.map(({ op }) => op)).toEqual(["nameIndex"]);
    expect(hasNameIndex(cards)).toBe(false);
    answer();
    expect(first).toHaveBeenCalledTimes(1);
    expect(second).toHaveBeenCalledTimes(1);
    expect(client.ready(poolOf(cards))).toBe(true);
    const named = namedCardsOf(cards.get("40191a")!, cards, ["Put the Safehouse support into play."]);
    expect(named.map((found) => found.card.id)).toEqual(["40197"]);
  });

  test("is built here when there is no worker, or it breaks", () => {
    const alone = freshPool();
    const told = vi.fn();
    expect(new NameIndexClient(() => null).ready(poolOf(alone), told)).toBe(true);
    expect(told).not.toHaveBeenCalled();

    const { worker } = heldWorker();
    const cards = freshPool();
    expect(new NameIndexClient(() => worker).ready(poolOf(cards), told)).toBe(false);
    worker.onerror!(new Error("gone"));
    expect(told).toHaveBeenCalledTimes(1);
    expect(hasNameIndex(cards)).toBe(true);
  });
});
