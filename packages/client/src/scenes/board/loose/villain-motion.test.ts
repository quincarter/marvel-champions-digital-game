import { describe, expect, it, vi } from "vitest";
import { DEFEND_WORD_AT, DEFEND_WORD_MS, LUNGE_HIT_MS, planVillainMotion } from "../../../view/loose-villain-motion.js";
import { VillainMotion } from "./villain-motion.js";

vi.mock("phaser", () => ({ default: { Scenes: { Events: { UPDATE: "update", SHUTDOWN: "shutdown" } } } }));
vi.mock("../../../art/card-art.js", () => ({ cardArt: () => null, drawArt: () => null }));
vi.mock("../../../ui/rex.js", () => ({ setMask: () => undefined }));
vi.mock("../../../ui/card-frame.js", () => ({ fillCardShape: () => {}, strokeCardShape: () => {} }));
vi.mock("../../../ui/theme.js", () => ({ cssOf: () => "", textStyle: () => ({}) }));
vi.mock("../../../ui/widgets.js", () => ({ fitText: () => {} }));
vi.mock("../selection.js", () => ({ focusKey: () => "" }));
vi.mock("../context.js", () => ({ pileKey: () => "" }));

const scene = { time: { now: 1000 }, events: { on: () => {}, once: () => {}, off: () => {} }, input: {} };

// What follows a lunge (the defender's turn) waits for what is left of it, whatever the speed of the steps.
describe("the time left of a lunge the table is held for", () => {
  it("counts down to the strike and is nothing after", () => {
    const motion = new VillainMotion(scene as never);
    const plan = planVillainMotion({
      activation: { enemy: "villain" as never, target: "hero" as never, tone: "damage" },
      floats: [],
      dealt: [],
      opening: false,
      still: false,
    })!;
    expect(motion.strikeRemaining).toBe(0);
    motion.land(plan, { model: null, game: null });
    expect(motion.strikeRemaining).toBe(LUNGE_HIT_MS);
    scene.time.now += 150;
    expect(motion.strikeRemaining).toBe(LUNGE_HIT_MS - 150);
    scene.time.now += LUNGE_HIT_MS;
    expect(motion.strikeRemaining).toBe(0);
  });
});

describe("a spell waiting for the status it puts on", () => {
  const status = () =>
    planVillainMotion({
      activation: null,
      floats: [{ instanceId: "hero" as never, text: "CONFUSED", tone: "status" } as never],
      dealt: [],
      opening: false,
      still: false,
    })!;
  const quiet = () => planVillainMotion({ activation: null, floats: [], dealt: [], opening: true, still: false })!;
  const tints = (motion: VillainMotion) => motion.lastPlan!.acts.flatMap((act) => ("tint" in act ? [act.tint] : []));

  it.each([
    ["tints the status of the step after next", 1, [7]],
    ["is forgotten after two steps with none", 2, []],
  ])("%s", (_case, quietSteps, tinted) => {
    const motion = new VillainMotion(scene as never);
    motion.awaitSpell(7);
    for (let step = 0; step < quietSteps; step++) motion.land(quiet(), { model: null, game: null });
    motion.land(status(), { model: null, game: null });
    expect(tints(motion)).toEqual(tinted);
  });
});

describe('what is left of a "Defends!" being read', () => {
  it.each([
    ["counts down until the word is gone", false, DEFEND_WORD_AT + DEFEND_WORD_MS],
    ["holds nothing back under reduced motion", true, 0],
  ])("%s", (_case, still, expected) => {
    const motion = new VillainMotion(scene as never);
    const plan = planVillainMotion({
      activation: null,
      floats: [],
      dealt: [],
      opening: false,
      still,
      defense: { defender: "hero" as never, enemy: "villain" as never },
    })!;
    motion.land(plan, { model: null, game: null });
    expect(motion.wordRemaining).toBe(expected);
    scene.time.now += DEFEND_WORD_AT + DEFEND_WORD_MS;
    expect(motion.wordRemaining).toBe(0);
  });
});
