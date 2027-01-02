import { describe, expect, test, vi } from "vitest";
import { loadCardNames } from "./card-names.js";
import { loadPlayerStats, type StatsWorkerLike } from "./player-stats-client.js";
import type { PlayerStats } from "./player-stats-model.js";

vi.mock("./card-names.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./card-names.js")>();
  return { ...actual, loadCardNames: vi.fn(actual.loadCardNames) };
});

const ANSWER: PlayerStats = {
  header: { record: "1–0", rate: "100% win rate", played: "1 game played", streak: "", fraction: 1 },
  sections: [],
  overview: { tiles: [], note: null },
  heroCards: [],
  allCards: null,
  aspects: [],
  recordGames: {},
  decks: [],
  matchups: null,
  filter: {},
  filterOptions: { heroes: [], villains: [], difficulties: [] },
};

function fakeWorker(reply: "answer" | "error" | "failed"): StatsWorkerLike & { terminated: boolean } {
  const worker = {
    terminated: false,
    onmessage: null as StatsWorkerLike["onmessage"],
    onerror: null as StatsWorkerLike["onerror"],
    postMessage() {
      queueMicrotask(() => {
        if (reply === "error") return worker.onerror?.({});
        worker.onmessage?.({ data: reply === "answer" ? { stats: ANSWER } : { failed: true } });
      });
    },
    terminate() {
      worker.terminated = true;
    },
  };
  return worker;
}

// The first fold done here loads the whole card pool: over the default 5 s when the machine is busy.
describe("loadPlayerStats", { timeout: 30_000 }, () => {
  test("the worker's answer is used, and the worker is ended once it answers", async () => {
    const worker = fakeWorker("answer");
    await expect(loadPlayerStats([], () => worker)).resolves.toBe(ANSWER);
    expect(worker.terminated).toBe(true);
  });

  test("a failed worker is ended and the stats are worked out here instead", async () => {
    const worker = fakeWorker("error");
    const stats = await loadPlayerStats([], () => worker);
    expect(worker.terminated).toBe(true);
    expect(stats.header.rate).toBe("No games yet");
  });

  test("a worker that answers it failed is ended and the stats are worked out here", async () => {
    const worker = fakeWorker("failed");
    const stats = await loadPlayerStats([], () => worker);
    expect(worker.terminated).toBe(true);
    expect(stats.header.rate).toBe("No games yet");
  });

  test("a fold that fails here too is a failure the page can show, not an endless wait", async () => {
    const worker = fakeWorker("failed");
    await expect(loadPlayerStats(null as never, () => worker)).rejects.toThrow();
    await expect(loadPlayerStats(null as never, () => null)).rejects.toThrow();
  });

  test("with no worker at all, the stats are worked out here", async () => {
    vi.mocked(loadCardNames).mockClear();
    const stats = await loadPlayerStats([], () => null);
    expect(stats.sections.map((s) => s.id)).toEqual(["overview"]);
    // The card names of the screen's language are in before the deck rows are worded (#1827).
    expect(loadCardNames).toHaveBeenCalledWith("en");
  });
});

describe("loadDeckInsights", () => {
  test("with no worker, the insights are worked out here", async () => {
    const { loadDeckInsights } = await import("./player-stats-client.js");
    await expect(loadDeckInsights([], () => null)).resolves.toEqual({
      heroes: {},
      decks: {},
      villains: {},
      together: {},
    });
  });
});

describe("loadDeckCounts", () => {
  test("gives the insights and every deck's record, from the worker or worked out here", async () => {
    const { loadDeckCounts } = await import("./player-stats-client.js");
    const game = {
      ...{ id: "g", status: "won", round: 3, createdAt: 1, updatedAt: 2 },
      config: { scenarioId: "rhino", difficulty: "standard", players: [{ deck: [], deckId: "pre" }] },
    } as never;
    const here = await loadDeckCounts([game], ["pre"], () => null);
    expect(here.results.decks).toMatchObject([{ key: { kind: "starter", starterDeckId: "pre" }, wins: 1 }]);
    const asked: unknown[] = [];
    const worker = fakeWorker("answer");
    worker.postMessage = (request) => {
      asked.push(request.precons);
      queueMicrotask(() => worker.onmessage?.({ data: { insights: here.insights, results: here.results } }));
    };
    await expect(loadDeckCounts([game], ["pre"], () => worker)).resolves.toEqual(here);
    expect(asked).toEqual([["pre"]]);
  });
});

describe("main-thread fallback names", () => {
  const PACK = {
    id: "sample",
    cards: [
      {
        id: "x.sample.hero",
        type: "hero_identity",
        name: "Sample",
        hero: { faceName: "S" },
        alterEgo: { faceName: "s" },
      },
    ],
    decks: [{ id: "x.sample.deck", name: "Sample Deck", identityCardId: "x.sample.hero", aspects: ["justice"] }],
  };
  const customGame = {
    id: "g",
    schema: 1,
    config: {
      scenarioId: "rhino",
      difficulty: "standard",
      players: [{ starterDeckId: "x.sample.deck" }],
      seed: 1,
      packs: [PACK],
    },
    createdAt: 1,
    updatedAt: 2,
    status: "won",
    round: 3,
    commandCount: 5,
    outcome: { result: "win", reason: "villainDefeated" },
    campaignId: null,
    campaignNodeId: null,
  } as never;

  test("a null worker factory and a failing worker both resolve a custom precon seat", async () => {
    const { loadDeckInsights } = await import("./player-stats-client.js");
    const viaNull = await loadPlayerStats([customGame], () => null);
    const viaError = await loadPlayerStats([customGame], () => fakeWorker("error"));
    expect(viaError).toEqual(viaNull);
    expect(viaNull.decks.map((d) => d.name)).toContain("Sample Deck");
    const insightsNull = await loadDeckInsights([customGame], () => null);
    const insightsError = await loadDeckInsights([customGame], () => fakeWorker("error"));
    expect(insightsError).toEqual(insightsNull);
    expect(Object.keys(insightsNull.heroes)).toContain("x.sample.hero");
  });
});
