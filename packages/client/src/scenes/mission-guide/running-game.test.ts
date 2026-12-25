import { describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ config: {} as object, game: null }));
vi.mock("../../session.js", () => ({ appSession: () => ({ store: { state } }) }));

import { missionDifferencesIn } from "./page-model.js";
import { missionGuideNow } from "./running-game.js";

/** The guide's points for The Getaway on its own, with this in the game's config. */
const pointsOf = (over: object): string[] => {
  state.config = { scenarioId: "the-getaway", players: [{}], ...over };
  return missionDifferencesIn(missionGuideNow()!).map((point) => point.id);
};

describe("the Mission guide over a running game", () => {
  it("tells how the villain fights, the default one included, which the config leaves out", () => {
    expect(pointsOf({ villainSetId: "bullseye" })).toEqual(["getaway-chase", "getaway-speed", "getaway-bullseye"]);
    expect(pointsOf({})).toEqual(["getaway-chase", "getaway-speed", "getaway-hammerhead"]);
  });
});
