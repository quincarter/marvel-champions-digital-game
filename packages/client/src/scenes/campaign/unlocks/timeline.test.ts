import { describe, expect, it } from "vitest";
import { UNLOCK_STAGE } from "../../../components/unlock-splash/unlock-splash.types.js";
import { unlockSchedule } from "./timeline.js";

describe("unlockSchedule", () => {
  it("runs the stages in order, each after the one before, ending on done", () => {
    const steps = unlockSchedule({ heroes: 6, scenarios: 5, rewards: 2 });
    expect(steps.map((step) => step.stage)).toEqual([
      UNLOCK_STAGE.cracked,
      UNLOCK_STAGE.open,
      UNLOCK_STAGE.heroes,
      UNLOCK_STAGE.scenarios,
      UNLOCK_STAGE.rewards,
      UNLOCK_STAGE.done,
    ]);
    for (let i = 1; i < steps.length; i++) expect(steps[i]!.at).toBeGreaterThan(steps[i - 1]!.at);
  });

  it("gives a longer shelf more time before the next part starts", () => {
    const few = unlockSchedule({ heroes: 2, scenarios: 1, rewards: 1 });
    const many = unlockSchedule({ heroes: 10, scenarios: 1, rewards: 1 });
    const gap = (steps: ReturnType<typeof unlockSchedule>) => steps[3]!.at - steps[2]!.at;
    expect(gap(many)).toBeGreaterThan(gap(few));
  });

  it("caps a shelf's time, so a long roster does not hold the buttons back for ever", () => {
    const sixteen = unlockSchedule({ heroes: 16, scenarios: 0, rewards: 0 });
    const forty = unlockSchedule({ heroes: 40, scenarios: 0, rewards: 0 });
    expect(forty.at(-1)!.at).toBe(sixteen.at(-1)!.at);
  });

  it("is over within about ten seconds for a large splash", () => {
    expect(unlockSchedule({ heroes: 12, scenarios: 8, rewards: 2 }).at(-1)!.at).toBeLessThan(10_000);
  });
});
