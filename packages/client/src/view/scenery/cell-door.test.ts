import { describe, expect, it } from "vitest";
import { seedTrorsComposed, type DesignRunStop } from "../../campaign/dev-fixtures.js";
import { battlesOf, clear, find, first, heroForm, play, reveal } from "../battle-story-testing.js";
import { DOOR_MS, doorCard, doorFrame, freedAllies } from "./cell-door.js";
import { oneCommandOn } from "./step.js";

const { battle } = battlesOf<DesignRunStop>("trors", seedTrorsComposed);

describe("the cell door", () => {
  it("opens for Captured by Hydra's ally, freed by the hero who cleared it", async () => {
    const before = reveal(heroForm(await battle("afterIssue2")), "04107").state;
    const scheme = find(before, "04107");
    expect(scheme.tucked).toHaveLength(1);
    const { state, events } = clear(before, "04107");
    const { playerId } = first(before);
    expect(freedAllies(before, state, () => events)).toEqual([
      { instanceId: scheme.tucked[0], schemeId: scheme.instanceId, handOf: playerId, freedBy: playerId },
    ]);
    // The same table again frees nobody, and nor does the capture itself.
    expect(freedAllies(state, state, () => events)).toEqual([]);
    expect(freedAllies(state, before, () => events)).toEqual([]);
  }, 60_000);

  it("opens one for each of Hydra Prison's allies: to its owner's hand, freed by whoever cleared the prison", async () => {
    const before = heroForm(await battle("afterIssue3"));
    const prison = find(before, "04122");
    const { state, events } = clear(before, "04122");
    const freed = freedAllies(before, state, () => events);
    expect(freed.map((each) => each.instanceId)).toEqual(prison.tucked);
    expect(freed.map((each) => each.handOf)).toEqual(prison.tucked.map((id) => before.instances[id]!.ownerId));
    expect(new Set(freed.map((each) => each.handOf)).size).toBe(2);
    expect(freed.map((each) => each.freedBy)).toEqual([first(before).playerId, first(before).playerId]);
    // With nothing to say who did it, the door names nobody rather than the ally's owner.
    expect(freedAllies(before, state, () => []).map((each) => each.freedBy)).toEqual([null, null]);
  }, 60_000);

  it("opens none for a captive discarded with its scheme", async () => {
    const before = reveal(heroForm(await battle("afterIssue2")), "04107").state;
    const scheme = find(before, "04107");
    const { state, events } = play(before, {
      type: "adjust",
      playerId: first(before).playerId,
      adjustment: { kind: "discardFromPlay", instanceId: scheme.instanceId },
    });
    expect(state.villainArea).not.toContain(scheme.instanceId);
    expect(freedAllies(before, state, () => events)).toEqual([]);
  }, 60_000);

  it("names nobody for a prison cleared by hand, whatever was thwarted before", async () => {
    const before = heroForm(await battle("afterIssue3"));
    const prison = find(before, "04122");
    const adjust = (amount: number) =>
      play(before, {
        type: "adjust",
        playerId: first(before).playerId,
        adjustment: { kind: "threat", instanceId: prison.instanceId, amount },
      });
    const { state, events } = adjust(-prison.threat);
    const earlier = clear(before, "04122").events.filter((event) => event.type === "threatRemoved");
    expect(freedAllies(before, state, () => [...earlier, ...events]).map((each) => each.freedBy)).toEqual([null, null]);
  }, 60_000);

  it("shows a freed ally's card only to a device that sees the hand it went to", () => {
    const seesP1 = (playerId: string) => playerId === "p1";
    expect(doorCard("04004", "p1" as never, seesP1)).toBe("04004");
    expect(doorCard("04032", "p2" as never, seesP1)).toBeNull();
  });

  it("plays only for one command on: not for an undo, a resume or a catch-up", () => {
    const state = (version: number, history: unknown[] = []) => ({ version, resumedHistory: history });
    expect(oneCommandOn(4, state(5))).toBe(true);
    expect(oneCommandOn(4, state(3))).toBe(false);
    expect(oneCommandOn(4, state(7))).toBe(false);
    expect(oneCommandOn(4, state(5, [{}]))).toBe(false);
  });

  it("swings from shut to open and fades at the end; under reduced motion it stands open", () => {
    expect(doorFrame(0, false)).toEqual({ open: 0, alpha: 1 });
    // Still standing well after it has swung, long enough to read and to hover.
    expect(doorFrame(1000, false)).toEqual({ open: 1, alpha: 1 });
    expect(doorFrame(DOOR_MS - 250, false)).toEqual({ open: 1, alpha: 1 });
    expect(doorFrame(DOOR_MS, false).alpha).toBeCloseTo(0);
    expect(doorFrame(0, true)).toEqual({ open: 1, alpha: 1 });
  });
});
