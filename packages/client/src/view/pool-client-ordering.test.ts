import { describe, expect, test, vi } from "vitest";
import type { Deck } from "@mc/content";
import { POOL_CARDS, POOL_DEPS, POOL_VERSION } from "../content/pool.js";
import { DeckSearchClient, type SearchWorkerLike } from "./deck-search-client.js";
import type { DeckSearchRequest } from "./deck-search.js";
import { identityOptions, newDeck } from "./deck-builder-model.js";
import { verdictOf } from "./deck-list-model.js";
import type { PoolCancel } from "./pool-channel.js";
import { PoolClient, rankingBlob, type PoolContext, type PoolTransport } from "./pool-client.js";
import type { BlobName, PoolAnswer, PoolArgs, PoolOpName, PoolSpec } from "./pool-protocol.js";

const deckOf = (name: string): Deck => ({ id: name, name, cards: [], aspects: [] }) as unknown as Deck;
const stateOf = (marker: string) => ({ validation: { ok: true }, stats: { marker } }) as never;

interface Sent {
  readonly op: PoolOpName;
  readonly args: unknown;
  readonly local: () => unknown;
  readonly done: (answer: never) => void;
  readonly fail: (error: unknown) => void;
  cancelled: boolean;
}

/** A transport that answers only when told to, in any order, and delivers answers even after a cancel (a late reply). */
class ManualTransport implements PoolTransport {
  usesWorker = true;
  readonly sent: Sent[] = [];
  readonly #blobIds = new Map<unknown, number>();
  buildsDocuments = () => true;
  setPoolSpec(_spec: PoolSpec): void {}
  setBlob(_name: BlobName, value: unknown): number {
    let id = this.#blobIds.get(value);
    if (!id) this.#blobIds.set(value, (id = this.#blobIds.size + 1));
    return id;
  }
  askPool<K extends PoolOpName>(
    op: K,
    args: PoolArgs<K>,
    local: () => PoolAnswer<K>,
    done: (answer: PoolAnswer<K>) => void,
    fail: (error: unknown) => void,
  ): PoolCancel {
    const entry: Sent = { op, args, local, done: done as never, fail, cancelled: false };
    this.sent.push(entry);
    return () => {
      entry.cancelled = true;
    };
  }
}

function setup(over: Partial<PoolContext> = {}) {
  const transport = new ManualTransport();
  const changed = vi.fn();
  const context: PoolContext = {
    spec: () => ({ key: "pool-1", loaded: [], run: null }),
    source: () => ({ cards: () => POOL_CARDS, deps: () => POOL_DEPS }),
    ...over,
  };
  return { transport, changed, client: new PoolClient(transport, context, changed) };
}
const stateRead = (client: PoolClient, deck: Deck, context?: (a: { deck: Deck }) => string) =>
  client.read("deck", "deckState", () => ({ deck }), context);

describe("PoolClient keeps what is wanted apart from what is held and what is on its way", () => {
  test("A, B, A: B's late answer never replaces A", () => {
    const { transport, changed, client } = setup();
    stateRead(client, deckOf("A"));
    transport.sent[0]!.done(stateOf("a"));
    changed.mockClear();
    stateRead(client, deckOf("B"));
    expect(transport.sent).toHaveLength(2);
    const back = stateRead(client, deckOf("A"));
    // Back to the held answer: fresh, no new question, and B is cancelled.
    expect(back.fresh).toBe(true);
    expect(transport.sent).toHaveLength(2);
    expect(transport.sent[1]!.cancelled).toBe(true);
    transport.sent[1]!.done(stateOf("b"));
    expect(stateRead(client, deckOf("A")).value).toEqual(stateOf("a"));
    expect(changed).not.toHaveBeenCalled();
  });

  test("A pending, B pending, A pending: the first A's reply is not the third's", () => {
    const { transport, changed, client } = setup();
    stateRead(client, deckOf("A"));
    stateRead(client, deckOf("B"));
    stateRead(client, deckOf("A"));
    expect(transport.sent).toHaveLength(3);
    transport.sent[0]!.done(stateOf("first-a"));
    transport.sent[1]!.done(stateOf("b"));
    expect(stateRead(client, deckOf("A")).value).toBeNull();
    expect(changed).not.toHaveBeenCalled();
    transport.sent[2]!.done(stateOf("third-a"));
    expect(stateRead(client, deckOf("A"))).toEqual({ value: stateOf("third-a"), fresh: true, failed: false });
    expect(changed).toHaveBeenCalledTimes(1);
  });

  test("an answer for another context is never returned; one for the same context is, marked not fresh", () => {
    const { transport, client } = setup();
    const hero = (a: { deck: Deck }) => (a.deck as unknown as { name: string }).name.split("/")[0]!;
    stateRead(client, deckOf("spider/1"), hero);
    transport.sent[0]!.done(stateOf("spider"));
    const same = stateRead(client, deckOf("spider/2"), hero);
    expect(same.value).toEqual(stateOf("spider"));
    expect(same.fresh).toBe(false);
    const other = stateRead(client, deckOf("cap/1"), hero);
    expect(other.value).toBeNull();
    expect(other.fresh).toBe(false);
  });

  test("a pack removed while a question is out makes it a new question, and the old answer is dropped", () => {
    let key = "pool-1";
    const { transport, client } = setup({ spec: () => ({ key, loaded: [], run: null }) });
    stateRead(client, deckOf("A"));
    key = "pool-2";
    const next = stateRead(client, deckOf("A"));
    expect(transport.sent).toHaveLength(2);
    expect(next.fresh).toBe(false);
    transport.sent[0]!.done(stateOf("old-pool"));
    expect(stateRead(client, deckOf("A")).value).toBeNull();
    transport.sent[1]!.done(stateOf("new-pool"));
    expect(stateRead(client, deckOf("A")).value).toEqual(stateOf("new-pool"));
  });

  test("cancel drops what was on its way, and a question that fails says so until it changes", () => {
    const { transport, changed, client } = setup();
    stateRead(client, deckOf("A"));
    client.cancel("deck");
    transport.sent[0]!.done(stateOf("late"));
    expect(changed).not.toHaveBeenCalled();
    stateRead(client, deckOf("B"));
    transport.sent[1]!.fail(new Error("no"));
    expect(stateRead(client, deckOf("B")).failed).toBe(true);
    // Failed stays failed for this question (no loop of asks) and clears when the question changes.
    expect(transport.sent).toHaveLength(2);
    stateRead(client, deckOf("C"));
    expect(transport.sent).toHaveLength(3);
  });
});

describe("a request is answered against the pool and blobs it was made with", () => {
  const deck = newDeck(identityOptions(POOL_CARDS)[0]!, POOL_CARDS, "d", POOL_VERSION, "2026-01-01");

  test("a failed verdict after a pack change is still the old pool's verdict", () => {
    let cards = POOL_CARDS;
    const { transport, client } = setup({ source: () => ({ cards: () => cards, deps: () => POOL_DEPS }) });
    const done = vi.fn();
    client.ask("verdicts", () => ({ decks: [deck] }), done);
    cards = [];
    // The worker fails now: the fallback must answer for the pool the question was asked of, not the empty one now current.
    const answer = transport.sent[0]!.local();
    expect(answer).toEqual([verdictOf(deck, POOL_CARDS, POOL_VERSION, POOL_DEPS)]);
  });

  test("a failed ranking is the ranking the request named, not the one that replaced it", () => {
    const { transport, client } = setup();
    const ids = POOL_CARDS.filter((c) => c.type === "event").map((c) => c.id as string);
    const hero = identityOptions(POOL_CARDS)[0]!;
    const rank = (id: string) => rankingBlob(new Map([[id, 1]]));
    const ask = (id: string) =>
      client.ask(
        "builder",
        (blob) => ({
          identityId: hero.id as string,
          deck,
          filter: {},
          sort: { primary: "match" as const, secondary: null },
          packs: [],
          held: [],
          hideSignature: false,
          searched: true,
          ranking: blob("ranking", rank(id)),
          removed: null,
          prohibited: null,
        }),
        () => undefined,
      );
    ask(ids[0]!);
    ask(ids[1]!);
    const first = transport.sent[0]!.local() as { ids: string[] };
    const second = transport.sent[1]!.local() as { ids: string[] };
    expect(first.ids.every((id) => id === ids[0])).toBe(true);
    expect(second.ids.every((id) => id === ids[1])).toBe(true);
  });
});

class FakeWorker implements SearchWorkerLike {
  onmessage: SearchWorkerLike["onmessage"] = null;
  onerror: SearchWorkerLike["onerror"] = null;
  onmessageerror: SearchWorkerLike["onmessageerror"] = null;
  throwOnPool = false;
  readonly sent: DeckSearchRequest[] = [];
  postMessage(message: DeckSearchRequest): void {
    if (this.throwOnPool && message.type === "pool") throw new Error("DataCloneError");
    this.sent.push(message);
  }
  terminate(): void {}
}

describe("every request settles", () => {
  const spec = {
    spec: () => ({ key: "k", loaded: [], run: null }),
    source: () => ({ cards: () => POOL_CARDS, deps: () => POOL_DEPS }),
  };
  const hero = identityOptions(POOL_CARDS)[0]!;
  const deck = newDeck(hero, POOL_CARDS, "d", POOL_VERSION, "2026-01-01");
  const builderArgs = (identityId: string) => ({
    identityId,
    deck,
    filter: {},
    sort: { primary: "match" as const, secondary: null },
    packs: [],
    held: [],
    hideSignature: false,
    searched: false,
    ranking: null,
    removed: null,
    prohibited: null,
  });

  test("a worker crash settles several requests, even when one cannot be answered here either", () => {
    const worker = new FakeWorker();
    const client = new PoolClient(new DeckSearchClient(() => worker), spec, vi.fn());
    const a = client.read("a", "deckState", () => ({ deck }));
    const bad = client.read("bad", "builder", () => builderArgs("not-a-hero"));
    const c = client.read("c", "verdicts", () => ({ decks: [deck] }));
    expect([a.fresh, bad.fresh, c.fresh]).toEqual([false, false, false]);
    worker.onerror?.({});
    expect(client.read("a", "deckState", () => ({ deck })).fresh).toBe(true);
    expect(client.read("c", "verdicts", () => ({ decks: [deck] })).fresh).toBe(true);
    const badAgain = client.read("bad", "builder", () => builderArgs("not-a-hero"));
    expect(badAgain.failed).toBe(true);
    expect(badAgain.fresh).toBe(false);
  });

  test("a message that cannot be cloned is answered here at once", () => {
    const worker = new FakeWorker();
    worker.throwOnPool = true;
    const client = new PoolClient(new DeckSearchClient(() => worker), spec, vi.fn());
    expect(client.read("a", "deckState", () => ({ deck })).fresh).toBe(true);
  });

  test("a message error ends the worker like an error does", () => {
    const worker = new FakeWorker();
    const client = new PoolClient(new DeckSearchClient(() => worker), spec, vi.fn());
    client.read("a", "deckState", () => ({ deck }));
    worker.onmessageerror?.({});
    expect(client.read("a", "deckState", () => ({ deck })).fresh).toBe(true);
  });
});
