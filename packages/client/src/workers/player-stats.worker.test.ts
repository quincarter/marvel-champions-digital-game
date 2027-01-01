import { expect, test, vi } from "vitest";
import { loadCardNames } from "../view/card-names.js";
import type { StatsRequest, StatsResponse } from "../view/player-stats-client.js";

vi.mock("../view/card-names.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../view/card-names.js")>();
  return { ...actual, loadCardNames: vi.fn(async () => true) };
});

test("the worker brings in the screen language's card names before it words the deck rows (#1827)", async () => {
  const answers: StatsResponse[] = [];
  const self = {
    onmessage: null as ((event: { data: StatsRequest }) => Promise<void>) | null,
    postMessage: (message: StatsResponse) => answers.push(message),
  };
  vi.stubGlobal("self", self);
  await import("./player-stats.worker.js");
  await self.onmessage!({ data: { saves: [], lang: "es" } });
  expect(loadCardNames).toHaveBeenCalledWith("es");
  expect(answers).toHaveLength(1);
  vi.unstubAllGlobals();
});
