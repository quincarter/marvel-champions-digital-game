import { beforeEach, describe, expect, test, vi } from "vitest";
import { DeckSearchClient, type SearchWorkerLike } from "./deck-search-client.js";
import type { DeckSearchRequest, SearchDocument } from "./deck-search.js";
import type { DocumentSpec, PoolSpec } from "./pool-protocol.js";

const spec = (key: string): PoolSpec => ({ key, loaded: [], run: null });
const docsSpec = (version: string, pool: PoolSpec): DocumentSpec => ({ version, lang: "en", packNames: [], pool });

class FakeWorker implements SearchWorkerLike {
  onmessage: SearchWorkerLike["onmessage"] = null;
  onerror: SearchWorkerLike["onerror"] = null;
  terminated = false;
  readonly sent: DeckSearchRequest[] = [];
  postMessage(message: DeckSearchRequest): void {
    this.sent.push(message);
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
beforeEach(() => {
  workers = [];
});

describe("the pool channel", () => {
  test("the pool a document spec is of goes to the worker before the spec, and never inside it", () => {
    const client = new DeckSearchClient(factory);
    client.setDocumentSpec(docsSpec("v1", spec("pool-a")));
    const kinds = workers[0]!.sent.map((m) => m.type);
    expect(kinds.indexOf("pool-spec")).toBeGreaterThan(-1);
    expect(kinds.indexOf("pool-spec")).toBeLessThan(kinds.indexOf("docs-spec"));
    const sentDocs = workers[0]!.sent.find((m) => m.type === "docs-spec") as { spec: DocumentSpec };
    expect(sentDocs.spec.pool).toBeUndefined();
  });

  test("a changed pool with the same card language is a new spec version, and sends the new pool first", () => {
    const client = new DeckSearchClient(factory);
    client.setDocumentSpec(docsSpec("pool-a:en", spec("pool-a")));
    client.setDocumentSpec(docsSpec("pool-b:en", spec("pool-b")));
    const sent = workers[0]!.sent;
    const poolKeys = sent.filter((m) => m.type === "pool-spec").map((m) => (m as { spec: PoolSpec }).spec.key);
    expect(poolKeys).toEqual(["pool-a", "pool-b"]);
    expect(sent.filter((m) => m.type === "docs-spec")).toHaveLength(2);
    // The order the worker sees: pool-b is in before the second documents are built.
    const second = sent.map((m) => m.type);
    expect(second.lastIndexOf("pool-spec")).toBeLessThan(second.lastIndexOf("docs-spec"));
  });

  test("a worker that fails answers a pool request here, and the pending search from the documents the screen gives", () => {
    const client = new DeckSearchClient(factory);
    const docs: readonly SearchDocument[] = [{ id: "a", primary: ["Spider-Man"] }];
    client.setDocumentSpec(docsSpec("v1", spec("k")), () => docs);
    const answers: unknown[] = [];
    client.askPool(
      "deckState",
      { deck: { cards: [] } as never },
      () => ({ local: true }) as never,
      (a) => answers.push(a),
      () => undefined,
    );
    const found = vi.fn();
    client.search("spider", found);
    workers[0]!.onerror?.({});
    expect(answers).toEqual([{ local: true }]);
    expect(found).toHaveBeenCalledWith([expect.objectContaining({ id: "a" })]);
  });

  test("a query the worker could not build documents for is ranked here", () => {
    const client = new DeckSearchClient(factory);
    client.setDocumentSpec(docsSpec("v1", spec("k")), () => [{ id: "b", primary: ["Captain Marvel"] }]);
    const found = vi.fn();
    client.search("captain", found);
    const query = workers[0]!.sent.find((m) => m.type === "query") as { requestId: number };
    workers[0]!.onmessage?.({ data: { requestId: query.requestId, ranked: [], failed: true } });
    expect(found).toHaveBeenCalledWith([expect.objectContaining({ id: "b" })]);
  });
});
