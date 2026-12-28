import type { GameState, InstanceId } from "@mc/engine";
import { describe, expect, it } from "vitest";
import { VillainStepMemory } from "./loose-villain-step.js";

const table = (exhausted = false) => ({ instances: { hero: { exhausted } } }) as unknown as GameState;
const hero = "hero" as InstanceId;

/** A phase part way through: two steps told, a defender declared. */
function midPhase() {
  const memory = new VillainStepMemory<string, string>();
  const [first, second, third] = [table(), table(), table()];
  memory.held(first);
  expect(memory.landed("attack", hero)).toBeNull();
  expect(memory.advance(second, null)).toEqual({ before: first, began: first });
  memory.moved("exhausts");
  expect(memory.advance(third, null)).toEqual({ before: second, began: first });
  return memory;
}

describe("what is remembered between the steps of a villain phase", () => {
  it("shows a step again with what moved beside it", () => {
    expect(midPhase().landed("attack", null)).toBe("exhausts");
  });

  it.each([
    ["a replay sought back in the middle of a phase", table()],
    ["a game left in the middle of a phase and another begun", table()],
  ])("carries nothing into %s", (_case, fresh) => {
    const memory = midPhase();
    memory.forget();
    expect(memory.defender).toBeNull();
    // The same plan is a new one, and the phase begins at what is on screen now.
    expect(memory.landed("attack", null)).toBeNull();
    expect(memory.advance(table(), fresh)).toMatchObject({ before: fresh, began: fresh });
  });

  it("goes back to the phase's first table with nothing moving, and reads its steps from there again", () => {
    const memory = midPhase();
    const [start, next] = [table(), table()];
    memory.rewind(start);
    expect(memory.defender).toBeNull();
    expect(memory.advance(start, table())).toBeNull();
    expect(memory.advance(next, null)).toEqual({ before: start, began: start });
  });

  it("has nothing to read where nothing was drawn, or the same table stands", () => {
    const memory = new VillainStepMemory<string, string>();
    const only = table();
    expect(memory.advance(only, null)).toBeNull();
    expect(memory.advance(only, null)).toBeNull();
  });

  it("lets the defender go once a table of the replay shows it exhausted", () => {
    const memory = midPhase();
    memory.caughtUp(table());
    expect(memory.defender).toBe(hero);
    memory.caughtUp(table(true));
    expect(memory.defender).toBeNull();
  });
});
