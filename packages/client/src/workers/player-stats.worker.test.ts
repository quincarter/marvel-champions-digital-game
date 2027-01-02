import { afterAll, beforeAll, beforeEach, expect, test, vi } from "vitest";
import type { StatsRequest, StatsResponse } from "../view/player-stats-client.js";

const names = vi.hoisted(() => ({ load: vi.fn<(lang: string) => Promise<boolean>>() }));
vi.mock("../view/card-names.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../view/card-names.js")>()),
  loadCardNames: names.load,
}));

const answers: StatsResponse[] = [];
const self = {
  onmessage: null as ((event: { data: StatsRequest }) => Promise<void>) | null,
  postMessage: (message: StatsResponse) => answers.push(message),
};

beforeAll(async () => {
  vi.stubGlobal("self", self);
  // The worker pulls in the whole card pool, which is slow to load under a full run.
  await import("./player-stats.worker.js");
}, 60_000);
afterAll(() => vi.unstubAllGlobals());
beforeEach(() => {
  answers.length = 0;
});

test("the worker words nothing until the screen language's card names are in (#1827)", async () => {
  let arrive: (loaded: boolean) => void = () => {};
  names.load.mockImplementationOnce(() => new Promise((resolve) => (arrive = resolve)));
  const done = self.onmessage!({ data: { saves: [], lang: "es" } });
  await Promise.resolve();
  expect(names.load).toHaveBeenCalledWith("es");
  expect(answers).toEqual([]);
  arrive(true);
  await done;
  expect(answers).toHaveLength(1);
  expect(answers[0]).toHaveProperty("stats");
});

test("a fold that throws is answered as failed, so the client can work it out itself", async () => {
  vi.spyOn(console, "warn").mockImplementation(() => undefined);
  await expect(self.onmessage!({ data: { saves: null as never } })).resolves.toBeUndefined();
  expect(answers).toEqual([{ failed: true }]);
});

test("an insights request with the precons there are is answered with every deck's record too (#1827)", async () => {
  await self.onmessage!({ data: { saves: [], kind: "insights" } });
  await self.onmessage!({ data: { saves: [], kind: "insights", precons: ["pre"] } });
  expect(answers[0]).not.toHaveProperty("results");
  expect(answers[1]).toMatchObject({ insights: { decks: {} }, results: { decks: [] } });
});

test("a history request is answered with that deck's history alone (#1827)", async () => {
  const history = { key: "custom:d1", assigned: {}, carried: {}, keep: false, now: null, from: [] };
  await self.onmessage!({ data: { saves: [], history } });
  expect(answers).toMatchObject([{ history: { started: false, versions: [] } }]);
});
