import { beforeEach, expect, test, vi } from "vitest";

const h = vi.hoisted(() => ({ state: {} as Record<string, unknown>, withEndedGame: vi.fn(() => ({})) }));
vi.mock("phaser", () => ({ default: {} }));
vi.mock("../session.js", () => ({ appSession: () => ({ store: { state: h.state } }) }));
vi.mock("../content/game-deps.js", () => ({ gameScenarios: () => [] }));
vi.mock("../platform/seat-play.js", () => ({ activeSeat: () => null }));
vi.mock("../progression/progression.js", () => ({
  extras: () => ({ progress: {}, everything: false }),
  refreshUnlocks: () => Promise.resolve(true),
}));
vi.mock("../progression/extras.js", () => ({
  Extras: class {},
  aspectsOfSeat: () => [],
  identityOfSeat: () => null,
  extrasNewsBetween: () => 3,
  withEndedGame: h.withEndedGame,
}));

const { countEndedGame, loggedLoss, rememberLoggedLoss } = await import("./ended-game.js");
const scene = { scene: { get: () => null } } as never;
const finished = () => ({ outcome: { result: "loss" }, instances: {} });

beforeEach(() => {
  h.withEndedGame.mockClear();
  h.state = { game: finished(), config: { scenarioId: "rhino", players: [] } };
});

test("a lost issue shown on the table and again on Game over counts once, with the same news", () => {
  expect(countEndedGame(scene)).toBe(3);
  expect(countEndedGame(scene)).toBe(3);
  expect(h.withEndedGame).toHaveBeenCalledOnce();
  h.state["game"] = finished();
  countEndedGame(scene);
  expect(h.withEndedGame).toHaveBeenCalledTimes(2);
});

test("the logged loss belongs to its own game, not to the next one", () => {
  const loss = { runId: "run-1", nodeId: "n2" };
  rememberLoggedLoss(h.state["game"] as never, loss);
  expect(loggedLoss()).toEqual(loss);
  h.state["game"] = finished();
  expect(loggedLoss()).toBeNull();
});
