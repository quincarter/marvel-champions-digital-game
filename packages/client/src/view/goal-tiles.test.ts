import { describe, expect, it } from "vitest";
import type { EnvironmentPanel } from "./board-model.js";
import { fitsGoalTile } from "./goal-tiles.js";

const env = (over: Partial<EnvironmentPanel> = {}): EnvironmentPanel =>
  ({
    goal: { name: "chime", count: 2, max: 3 },
    counters: [{ name: "chime", count: 2 }],
    attachments: [],
    tuckedCount: 0,
    ...over,
  }) as EnvironmentPanel;

describe("goal tiles by the schemes", () => {
  it("keeps as a card one with no goal, a second count, or cards on it to press", () => {
    expect(fitsGoalTile(env())).toBe(true);
    const { goal: _goal, ...none } = env();
    expect(fitsGoalTile(none as EnvironmentPanel)).toBe(false);
    expect(fitsGoalTile(env({ counters: [{ name: "time", count: 1 }] }))).toBe(false);
    expect(fitsGoalTile(env({ tuckedCount: 1 }))).toBe(false);
    expect(fitsGoalTile(env({ attachments: [{}] as never }))).toBe(false);
  });
});
