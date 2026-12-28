import { describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ config: {} as object, game: null as object | null }));
vi.mock("../../session.js", () => ({ appSession: () => ({ store: { state } }) }));

import type { RoomState } from "../../live/room-state.js";
import { setSeatContextSource } from "../../view/seat-context.js";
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
    const faced = (over: object, activeTeamId: string): string => {
      state.config = {
        scenarioId: "registration-iron-man",
        players: [{}, {}],
        competitive: { teams: [team("registration-iron-man"), team("resistance-captain-america")] },
        ...over,
      };
      state.game = {
        activeTeamId,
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
    // One device with both teams: the team that is active.
    expect(faced({}, "a")).toBe("resistance-captain-america");
    expect(faced({}, "b")).toBe("registration-iron-man");
    // A host who goes on without the room plays both, whatever seats its config still names.
    expect(faced({ localSeats: ["p1"] }, "b")).toBe("registration-iron-man");
    // A room's guest: its config has no `localSeats`, so its seats are the room's.
    const seat = (id: string, team: string, mine: boolean) => ({ id, team, mine });
    const seats = [seat("s1", "registration", false), seat("s2", "resistance", true)];
    setSeatContextSource(() => ({ role: "guest", seats }) as unknown as RoomState);
    expect(faced({}, "a")).toBe("registration-iron-man");
    setSeatContextSource(null);
  });

  it("says how the game is played, where the book has other rules for it", () => {
    const wayOf = (over: object) => {
      state.config = { scenarioId: "god-of-lies", players: [{}], ...over };
      return missionGuideNow()!.way;
    };
    expect(wayOf({})).toBeUndefined();
    expect(wayOf({ epic: {} })).toBe("epic");
  });

  it("tells how the villain fights, the default one included, which the config leaves out", () => {
    expect(pointsOf({ villainSetId: "bullseye" })).toEqual(["getaway-chase", "getaway-speed", "getaway-bullseye"]);
    expect(pointsOf({})).toEqual(["getaway-chase", "getaway-speed", "getaway-hammerhead"]);
  });
});
