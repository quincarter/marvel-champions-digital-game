import { describe, expect, it } from "vitest";
import { cancelSeats, shutTeam, TEAM_STOP, type CancelDeps } from "../seats-cancel.js";
import { SeatsState } from "../seats-state.js";

const deps = (st: SeatsState, focused: string | null, calls: string[]): CancelDeps => ({
  st,
  focused,
  areas: { filters: [], entry: null, list: ["hero:a"] },
  rebuild: () => calls.push("rebuild"),
  jumpToFilters: () => calls.push("jump"),
  drillOut: () => calls.push("drill"),
  back: () => calls.push("back"),
});

describe("shutting the team bubble", () => {
  it("hands focus on one of its stops to the toggle, for the scene to apply once the new stops are in", () => {
    for (const focused of ["team-toggle", "seat:1", "seat-clear:deck-a", "seat-details-toggle", "clear-seat"]) {
      const st = new SeatsState();
      st.teamOpen = true;
      shutTeam(st, focused);
      expect([st.teamOpen, st.pendingFocus], focused).toEqual([false, "team-toggle"]);
    }
  });

  it("leaves focus alone when it was elsewhere (a hero tile, or nothing for a pointer)", () => {
    for (const focused of ["hero:a", "hero-search", null]) {
      const st = new SeatsState();
      st.teamOpen = true;
      shutTeam(st, focused);
      expect([st.teamOpen, st.pendingFocus], String(focused)).toEqual([false, null]);
    }
  });

  it("names exactly the stops inside the bubble", () => {
    expect(
      ["team-toggle", "seat:3", "seat-clear:x", "seat-details-toggle", "clear-seat"].every((k) => TEAM_STOP.test(k)),
    ).toBe(true);
    expect(["hero:seat:1", "back", "hero-clear"].some((k) => TEAM_STOP.test(k))).toBe(false);
  });
});

describe("B on Take your seats", () => {
  it("shuts the open bubble first, leaving focus to land on its toggle, and does not leave the screen", () => {
    const st = new SeatsState();
    st.teamOpen = true;
    const calls: string[] = [];
    cancelSeats(deps(st, "seat:0", calls));
    expect(calls).toEqual(["rebuild"]);
    expect(st.pendingFocus).toBe("team-toggle");
  });

  it("backs out from the shut bubble, and goes from the list to the filters before that", () => {
    const st = new SeatsState();
    const calls: string[] = [];
    cancelSeats(deps(st, "team-toggle", calls));
    cancelSeats(deps(st, "hero:a", calls));
    expect(calls).toEqual(["back", "jump"]);
  });
});

describe("B with the Tinkerer sheet up (#1558)", () => {
  it("shuts the sheet and stays on the screen", () => {
    const st = new SeatsState();
    st.tinkerer = { kind: "none", identityCardId: "storm", aspects: ["protection"] };
    const calls: string[] = [];
    cancelSeats(deps(st, "tinkerer-reroll", calls));
    expect(calls).toEqual(["rebuild"]);
    expect(st.tinkerer).toBeNull();
  });
});
