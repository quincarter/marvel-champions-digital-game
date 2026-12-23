import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { POOL_CARDS, POOL_DEPS } from "../content/pool.js";
import { DeckSearchClient, type SearchWorkerLike } from "./deck-search-client.js";
import type { DeckSearchRequest } from "./deck-search.js";
import { PoolHost } from "./pool-host.js";
import { PoolClient, rankingBlob, type PoolContext } from "./pool-client.js";
import type { BuilderArgs, PoolMessage } from "./pool-protocol.js";
import { POOL_VERSION } from "../content/pool.js";
import { resetSpanishSearchForTest } from "./spanish-search.js";
import { browsablePool, DEFAULT_POOL_SORT, identityOptions, newDeck } from "./deck-builder-model.js";

const context: PoolContext = {
  spec: () => ({ key: "base", loaded: [], run: null }),
  source: () => ({ cards: () => POOL_CARDS, deps: () => POOL_DEPS }),
};
const hero = identityOptions(POOL_CARDS).find((c) => c.name === "Spider-Man")!;
const deck = { ...newDeck(hero, POOL_CARDS, "d1", POOL_VERSION, "2026-01-01"), aspects: ["justice" as const] };

const builderArgs = (over: Partial<BuilderArgs> = {}): BuilderArgs => ({
  identityId: hero.id as string,
  deck,
  filter: {},
  sort: DEFAULT_POOL_SORT,
  packs: [],
  held: [],
  hideSignature: false,
  searched: false,
  ranking: null,
  removed: null,
  prohibited: null,
  ...over,
});

/** A worker that answers only when told to, so a test can reply out of order. */
class FakeWorker implements SearchWorkerLike {
  onmessage: SearchWorkerLike["onmessage"] = null;
  onerror: SearchWorkerLike["onerror"] = null;
  terminated = false;
  readonly sent: DeckSearchRequest[] = [];
  readonly #host = new PoolHost(context.source());
  postMessage(message: DeckSearchRequest): void {
    this.sent.push(message);
    if (message.type === "blob") this.#host.setBlob(message.name, message.value, message.id);
  }
  reply(requestId: number): void {
    const asked = this.sent.find(
      (m): m is Extract<PoolMessage, { type: "pool" }> => m.type === "pool" && m.requestId === requestId,
    )!;
    this.onmessage?.({
      data: { requestId, pool: this.#host.run(asked.op, asked.args as never), failed: false },
    });
  }
  fail(requestId: number): void {
    this.onmessage?.({ data: { requestId, pool: null, failed: true } });
  }
  terminate(): void {
    this.terminated = true;
  }
}

let workers: FakeWorker[] = [];
const factory = (): FakeWorker => {
  const w = new FakeWorker();
  workers.push(w);
  return w;
};
const kinds = (w: FakeWorker): string[] => w.sent.map((m) => m.type);

beforeEach(() => {
  workers = [];
  vi.useFakeTimers();
});
afterEach(() => vi.useRealTimers());

describe("PoolHost", () => {
  test("the builder list is the ids browsablePool gives, with the deck's verdict and stats", () => {
    const host = new PoolHost(context.source());
    const answer = host.run("builder", builderArgs());
    const expected = browsablePool(POOL_CARDS, hero, deck.aspects, {}, DEFAULT_POOL_SORT, [], new Set()).map(
      (c) => c.id as string,
    );
    expect(answer.ids).toEqual(expected);
  });

  test("a ranking blob narrows the list to the matches", () => {
    const host = new PoolHost(context.source());
    const all = host.run("builder", builderArgs()).ids;
    host.setBlob("ranking", [[all[0]!, 90]], 1);
    expect(host.run("builder", builderArgs({ ranking: 1 })).ids).toEqual([all[0]]);
  });

  test("refusals answer add and remove for each card asked", () => {
    const host = new PoolHost(context.source());
    const id = deck.cards[0]!.cardId as string;
    const out = host.run("refusals", {
      identityId: hero.id as string,
      deck,
      rules: { signature: "standard", copyLimits: false },
      ids: [id],
    });
    // A signature card stays at its set count under the standard rule: neither step is allowed.
    expect(out[id]![0]).not.toBeNull();
    expect(out[id]![1]).not.toBeNull();
  });
});

describe("PoolClient", () => {
  test("with no worker the answer is fresh before read returns", () => {
    const client = new PoolClient(new DeckSearchClient(() => null), context, () => undefined);
    const read = client.read("builder", "builder", () => builderArgs());
    expect(read.fresh).toBe(true);
    expect(read.value?.ids.length).toBeGreaterThan(0);
  });

  test("keeps showing the last answer while a newer question is out, and tells the screen when it lands", () => {
    const changed = vi.fn();
    const client = new PoolClient(new DeckSearchClient(factory), context, changed);
    const first = client.read("builder", "builder", () => builderArgs());
    expect(first).toEqual({ value: null, fresh: false, failed: false });
    workers[0]!.reply(1);
    expect(changed).toHaveBeenCalledTimes(1);
    const shown = client.read("builder", "builder", () => builderArgs());
    expect(shown.fresh).toBe(true);
    // A new filter: the old list is still what is read, until the answer comes.
    const next = client.read("builder", "builder", () => builderArgs({ filter: { type: "event" } }));
    expect(next.fresh).toBe(false);
    expect(next.value).toBe(shown.value);
    workers[0]!.reply(2);
    expect(client.read("builder", "builder", () => builderArgs({ filter: { type: "event" } })).fresh).toBe(true);
  });

  test("asks an unchanged question once and drops an older answer that arrives after a newer one", () => {
    const changed = vi.fn();
    const client = new PoolClient(new DeckSearchClient(factory), context, changed);
    client.read("builder", "builder", () => builderArgs());
    client.read("builder", "builder", () => builderArgs());
    client.read("builder", "builder", () => builderArgs({ filter: { type: "event" } }));
    const asked = workers[0]!.sent.filter((m) => m.type === "pool");
    expect(asked).toHaveLength(2);
    workers[0]!.reply(2);
    workers[0]!.reply(1);
    expect(changed).toHaveBeenCalledTimes(1);
    const now = client.read("builder", "builder", () => builderArgs({ filter: { type: "event" } }));
    expect(now.fresh).toBe(true);
  });

  test("sends the pool spec and a blob once, and again to a worker that starts after an idle end", () => {
    const search = new DeckSearchClient(factory, 100);
    const client = new PoolClient(search, context, () => undefined);
    const ranking = rankingBlob(new Map([["x", 1]]));
    const ask = (type?: "event"): void =>
      void client.read("builder", "builder", (blob) =>
        builderArgs({ ranking: blob("ranking", ranking), filter: type ? { type } : {} }),
      );
    ask();
    client.ask(
      "verdicts",
      () => ({ decks: [] }),
      () => undefined,
    );
    expect(kinds(workers[0]!).filter((k) => k === "pool-spec" || k === "blob")).toEqual(["pool-spec", "blob"]);
    workers[0]!.reply(1);
    workers[0]!.reply(2);
    vi.advanceTimersByTime(200);
    expect(workers[0]!.terminated).toBe(true);
    ask("event");
    // A new worker holds nothing, so it is told the pool and the blob again.
    expect(kinds(workers[1]!).filter((k) => k === "pool-spec" || k === "blob")).toEqual(["pool-spec", "blob"]);
  });

  test("a worker that cannot answer leaves the question to the fallback", () => {
    const client = new PoolClient(new DeckSearchClient(factory), context, () => undefined);
    client.read("builder", "builder", () => builderArgs());
    workers[0]!.fail(1);
    expect(client.read("builder", "builder", () => builderArgs()).fresh).toBe(true);
  });
});

describe("a question the Spanish tables answer", () => {
  test("waits for them on this thread when the worker crashes, and is never answered without them", async () => {
    vi.useRealTimers();
    resetSpanishSearchForTest();
    const changed = vi.fn();
    const client = new PoolClient(new DeckSearchClient(factory), context, changed);
    const args = builderArgs({
      searched: true,
      filter: { lang: "es", clauses: [{ field: "type", op: ":", values: ["aliado"] }] },
    });
    const read = () => client.read("builder", "builder", () => args);
    read();
    workers[0]!.onerror?.({} as never);
    expect(read()).toMatchObject({ value: null, fresh: false, failed: false });
    await vi.waitFor(() => expect(changed).toHaveBeenCalled(), { timeout: 20_000 });
    expect(read().fresh).toBe(true);
    expect(read().value!.ids).toContain("01002");
  }, 30_000);
});
