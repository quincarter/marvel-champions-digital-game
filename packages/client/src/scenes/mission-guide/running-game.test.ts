import { describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ config: {} as object, game: null as object | null }));
vi.mock("../../session.js", () => ({ appSession: () => ({ store: { state } }) }));

import { missionDifferencesIn } from "./page-model.js";
import { missionGuideNow, runningScenario } from "./running-game.js";

/** The guide's points for The Getaway on its own, with this in the game's config. */
const pointsOf = (over: object): string[] => {
  state.config = { scenarioId: "the-getaway", players: [{}], ...over };
  return missionDifferencesIn(missionGuideNow()!).map((point) => point.id);
};

describe("the Mission guide over a running game", () => {
  it("tells a Competitive team about the leader it fights, which is the other team's (MC56 p. 14)", () => {
    const team = (leaderScenarioId: string) => ({ leaderScenarioId, playerCount: 1 });
    const faced = (over: object, activePlayerId: string): string => {
      state.config = {
        scenarioId: "registration-iron-man",
        players: [{}, {}],
        competitive: { teams: [team("registration-iron-man"), team("resistance-captain-america")] },
        ...over,
      };
      state.game = {
        step: { phase: "player", kind: "turn", activePlayerId },
        teams: [
          { teamId: "a", side: "registration", playerIds: ["p1"] },
          { teamId: "b", side: "resistance", playerIds: ["p2"] },
        ],
      };
      const { scenarioId } = missionGuideNow()!;
      expect(runningScenario()?.id).toBe(scenarioId);
      state.game = null;
      return scenarioId;
    };
    expect(faced({ localSeats: ["p1"] }, "p2")).toBe("resistance-captain-america");
    expect(faced({ localSeats: ["p2"] }, "p1")).toBe("registration-iron-man");
    // One device with both teams: the team whose turn it is.
    expect(faced({}, "p1")).toBe("resistance-captain-america");
    expect(faced({}, "p2")).toBe("registration-iron-man");
  });

  it("tells how the villain fights, the default one included, which the config leaves out", () => {
    expect(pointsOf({ villainSetId: "bullseye" })).toEqual(["getaway-chase", "getaway-speed", "getaway-bullseye"]);
    expect(pointsOf({})).toEqual(["getaway-chase", "getaway-speed", "getaway-hammerhead"]);
  });
});
