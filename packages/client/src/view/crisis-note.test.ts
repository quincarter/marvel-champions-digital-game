import { describe, expect, it } from "vitest";
import { POOL_DEPS } from "../content/pool.js";
import { boardModel } from "./board-model.js";
import { changed, putIntoPlay, startOf } from "./real-state.testing.js";

const notes = (state: Parameters<typeof boardModel>[0]) => {
  const model = boardModel(state, state.players[0]!.playerId, POOL_DEPS);
  return [model.mainScheme, ...model.extraMainSchemes].map((scheme) => scheme.crisisNote);
};

describe("the crisis on a main scheme", () => {
  it("names each side scheme showing the icon, and says nothing without one", async () => {
    const start = await startOf("rhino");
    expect(notes(start)).toEqual([undefined]);
    const { state } = putIntoPlay(start, "01108");
    expect(notes(state)).toEqual(["Crisis: clear Crowd Control first"]);
  }, 60_000);

  it("is said only on the main scheme the glider protects", async () => {
    const start = await startOf("venom-goblin");
    const { state } = putIntoPlay(start, "01108");
    const said = notes(state);
    expect(said.length).toBeGreaterThan(1);
    expect(said.filter(Boolean)).toEqual(["Crisis: clear Crowd Control first"]);
  }, 60_000);

  it("names a source that is not a side scheme", async () => {
    const start = await startOf("rhino");
    const leader = putIntoPlay(start, "27105");
    const villain = leader.state.villains[0]!.instanceId;
    const state = changed(changed(leader.state, leader.id, { attachedTo: villain }), villain, {
      attachments: [leader.id],
    });
    expect(notes(state)).toEqual(["Crisis from Team Leader"]);
  }, 60_000);
});
