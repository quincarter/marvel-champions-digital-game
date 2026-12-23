import { describe, expect, test } from "vitest";
import type { AnyCard } from "@mc/content";
import type { DeckWorkerResponse, SearchDocument } from "./deck-search.js";
import type { PoolHost } from "./pool-host.js";
import type { DocumentSpec, PoolSpec } from "./pool-protocol.js";
import { SearchWorkerCore, type PoolSide } from "./search-worker-core.js";

const card = (id: string): AnyCard => ({ id, name: id, type: "event" }) as unknown as AnyCard;

interface Deferred<T> {
  readonly promise: Promise<T>;
  resolve(value: T): void;
  reject(error: unknown): void;
}
function deferred<T>(): Deferred<T> {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

const spec = (version: string, lang = "en"): DocumentSpec => ({ version, lang, packNames: [] });
const docOf = (id: string): SearchDocument => ({ id, primary: [id] });
const flush = async (): Promise<void> => {
  for (let i = 0; i < 20; i++) await Promise.resolve();
};

/** A worker over a fake pool whose document builds are finished by the test (a slow names table). */
function setup() {
  const posted: DeckWorkerResponse[] = [];
  const builds = new Map<string, Deferred<readonly SearchDocument[]>>();
  const built: { version: string; cards: readonly AnyCard[] }[] = [];
  const pool = {
    cards: [card("c1")] as readonly AnyCard[],
    setBlob: () => undefined,
    run: (op: string) => ({ ran: op }),
  };
  const side: PoolSide = {
    pool: pool as unknown as PoolHost,
    setSpec: (poolSpec: PoolSpec) => {
      pool.cards = poolSpec.key === "pool-2" ? [card("c2")] : [card("c1")];
    },
    buildDocuments: async (documentSpec, cards) => {
      built.push({ version: documentSpec.version, cards });
      const d = deferred<readonly SearchDocument[]>();
      builds.set(documentSpec.version, d);
      return { documents: await d.promise, complete: !documentSpec.version.startsWith("partial") };
    },
  };
  const core = new SearchWorkerCore(
    (message) => posted.push(message),
    async () => side,
  );
  const ranked = (requestId: number): string[] | undefined => {
    const reply = posted.find((m) => "requestId" in m && m.requestId === requestId) as
      | { ranked?: { id: string }[] }
      | undefined;
    return reply?.ranked?.map((r) => r.id);
  };
  return { core, posted, builds, built, ranked, pool };
}

describe("the deck-search worker's handling of documents", () => {
  test("a slow build for an older spec can never overwrite a newer one", async () => {
    const { core, builds, ranked } = setup();
    core.receive({ type: "docs-spec", spec: spec("es-1", "es") });
    core.receive({ type: "docs-spec", spec: spec("en-2", "en") });
    core.receive({ type: "query", requestId: 1, query: "newer" });
    await flush();
    // The newer finishes first, the older (waiting on a Spanish names table) finishes after.
    builds.get("en-2")!.resolve([docOf("newer-doc")]);
    await flush();
    builds.get("es-1")!.resolve([docOf("older-doc")]);
    await flush();
    core.receive({ type: "query", requestId: 2, query: "older" });
    core.receive({ type: "query", requestId: 3, query: "newer" });
    await flush();
    expect(ranked(1)).toEqual(["newer-doc"]);
    expect(ranked(2)).toEqual([]);
    expect(ranked(3)).toEqual(["newer-doc"]);
  });

  test("a query waits for the newest build, including one that overtakes the build it first waited on", async () => {
    const { core, builds, ranked, posted } = setup();
    core.receive({ type: "docs-spec", spec: spec("a") });
    core.receive({ type: "query", requestId: 1, query: "b-doc" });
    await flush();
    core.receive({ type: "docs-spec", spec: spec("b") });
    await flush();
    builds.get("a")!.resolve([docOf("a-doc")]);
    await flush();
    expect(posted).toHaveLength(0);
    builds.get("b")!.resolve([docOf("b-doc")]);
    await flush();
    expect(ranked(1)).toEqual(["b-doc"]);
  });

  test("documents are built from the pool as it was when the spec arrived, not as it is when the build resumes", async () => {
    const { core, built, builds, pool } = setup();
    core.receive({ type: "pool-spec", spec: { key: "pool-1", loaded: [], run: null } });
    core.receive({ type: "docs-spec", spec: spec("v1") });
    core.receive({ type: "pool-spec", spec: { key: "pool-2", loaded: [], run: null } });
    core.receive({ type: "docs-spec", spec: spec("v2") });
    await flush();
    expect(built.map((b) => [b.version, b.cards.map((c) => c.id)])).toEqual([
      ["v1", ["c1"]],
      ["v2", ["c2"]],
    ]);
    builds.get("v1")!.resolve([docOf("c1")]);
    builds.get("v2")!.resolve([docOf("c2")]);
    await flush();
    expect(pool.cards.map((c) => c.id)).toEqual(["c2"]);
  });

  test("a pool request is answered while the documents are still waiting on the names", async () => {
    const { core, posted } = setup();
    core.receive({ type: "docs-spec", spec: spec("slow", "es") });
    core.receive({ type: "pool", requestId: 7, op: "deckState", args: {} as never });
    await flush();
    expect(posted).toEqual([{ requestId: 7, pool: { ran: "deckState" }, failed: false }]);
  });

  test("a pool request that needs the tables waits for them alone, and is answered even if they fail", async () => {
    for (const load of ["ok", "fail"] as const) {
      const tables = deferred<boolean>();
      const posted: DeckWorkerResponse[] = [];
      const side: PoolSide = {
        pool: { run: (op: string) => ({ ran: op }) } as unknown as PoolHost,
        setSpec: () => undefined,
        buildDocuments: async () => ({ documents: [], complete: true }),
        tablesFor: (args) => ((args as { filter?: unknown }).filter ? tables.promise : null),
      };
      const core = new SearchWorkerCore(
        (message) => posted.push(message),
        async () => side,
      );
      core.receive({ type: "pool", requestId: 1, op: "decksPool", args: { filter: { lang: "es" } } as never });
      core.receive({ type: "pool", requestId: 2, op: "deckState", args: {} as never });
      await flush();
      expect(posted).toEqual([{ requestId: 2, pool: { ran: "deckState" }, failed: false }]);
      if (load === "ok") tables.resolve(true);
      else tables.reject(new Error("offline"));
      await flush();
      expect(posted[1]).toEqual({ requestId: 1, pool: { ran: "decksPool" }, failed: false });
    }
  });

  test("a request that waited for its tables is not answered from a pool that came meanwhile", async () => {
    const tables = deferred<boolean>();
    const posted: DeckWorkerResponse[] = [];
    const side: PoolSide = {
      pool: { run: (op: string) => ({ ran: op }) } as unknown as PoolHost,
      setSpec: () => undefined,
      buildDocuments: async () => ({ documents: [], complete: true }),
      tablesFor: () => tables.promise,
    };
    const core = new SearchWorkerCore(
      (message) => posted.push(message),
      async () => side,
    );
    core.receive({ type: "pool", requestId: 1, op: "decksPool", args: { filter: { lang: "es" } } as never });
    await flush();
    core.receive({ type: "pool-spec", spec: {} as never });
    tables.resolve(true);
    await flush();
    expect(posted).toEqual([{ requestId: 1, pool: null, failed: true }]);
  });

  test("documents made without a table that did not load are built again for the next query", async () => {
    const { core, builds, built, ranked } = setup();
    core.receive({ type: "docs-spec", spec: spec("partial-es", "es") });
    await flush();
    builds.get("partial-es")!.resolve([docOf("english")]);
    await flush();
    core.receive({ type: "query", requestId: 1, query: "vengador" });
    await flush();
    expect(built).toHaveLength(2);
    builds.get("partial-es")!.resolve([docOf("vengador")]);
    await flush();
    expect(ranked(1)).toEqual(["vengador"]);
  });

  test("documents that cannot be built answer a query as failed, so the client searches itself", async () => {
    const { core, builds, posted } = setup();
    core.receive({ type: "docs-spec", spec: spec("bad") });
    core.receive({ type: "query", requestId: 1, query: "x" });
    await flush();
    builds.get("bad")!.reject(new Error("names"));
    await flush();
    expect(posted).toEqual([{ requestId: 1, ranked: [], failed: true }]);
  });
});
