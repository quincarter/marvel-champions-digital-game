import type { InstanceId } from "@mc/engine";
import { describe, expect, it, vi } from "vitest";
import type { BoardModel } from "../../../view/board-model.js";
import {
  DEFEND_WORD_AT,
  DEFEND_WORD_MS,
  LUNGE_HIT_MS,
  planVillainMotion,
  type VillainMotionPlan,
} from "../../../view/loose-villain-motion.js";
import { VillainMotion } from "./villain-motion.js";

vi.mock("phaser", () => ({
  default: { Scenes: { Events: { UPDATE: "update", SHUTDOWN: "shutdown" } }, Math: { Vector2: class {} } },
}));
vi.mock("../../../art/card-art.js", () => ({ cardArt: () => null, drawArt: () => null }));
vi.mock("../../../ui/rex.js", () => ({ setMask: () => undefined }));
vi.mock("../../../ui/card-frame.js", () => ({ fillCardShape: () => {}, strokeCardShape: () => {} }));
vi.mock("../../../ui/theme.js", () => ({ cssOf: () => "", textStyle: () => ({}) }));
vi.mock("../../../ui/widgets.js", () => ({ fitText: () => {} }));
vi.mock("../selection.js", () => ({ focusKey: () => "" }));
vi.mock("../context.js", () => ({ pileKey: () => "" }));
vi.mock("../character-panel.js", () => ({ TILT_ANGLE: 0, TILT_FIT: 1, TILT_SHADE: 0 }));
vi.mock("./character-card-flight.js", () => ({ characterCardFlight: () => null }));

const lunge: VillainMotionPlan = planVillainMotion({
  activation: { enemy: "rhino" as InstanceId, target: "hero" as InstanceId, tone: "damage" },
  floats: [],
  dealt: [],
  opening: false,
  still: false,
})!;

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

describe("the villain's motion on a table that goes away", () => {
  it("is dropped whole, with no hold left and no draw asked for", () => {
    const motion = new VillainMotion(scene as never);
    const redraw = vi.fn();
    motion.redraw = redraw;
    motion.land(lunge, { model: null, game: null });
    expect(motion.strikeRemaining).toBe(LUNGE_HIT_MS);
    motion.stop();
    expect([motion.running, motion.strikeRemaining, motion.readRemaining]).toEqual([false, 0, 0]);
    expect(redraw).not.toHaveBeenCalled();
  });
});

describe("a step shown again after its blow removed a card", () => {
  const rect = { x: 1, y: 2, width: 30, height: 40 };
  const table = (ids: readonly string[]) =>
    ({ hitRects: new Map(ids.map((id) => [id, rect])), focusRects: new Map() }) as never;
  const landing = (seat: string) => ({ model: { perspectiveId: seat } as unknown as BoardModel, game: null });
  const shownAgain = (between: (motion: VillainMotion) => void, seat = "p1") => {
    const motion = new VillainMotion(scene as never);
    motion.render(table(["rhino", "hero"]), null, rect);
    motion.land(lunge, landing("p1"));
    motion.render(table(["rhino"]), null, rect);
    // The press on "Show that again" ends what still moved.
    motion.finish();
    between(motion);
    motion.land(lunge, landing(seat));
    return [...motion.lastPlaces.keys()];
  };

  it("goes from where the step's cards lay", () => {
    expect(shownAgain(() => {})).toEqual(["rhino", "hero"]);
  });

  it("forgets them over a new layout, a stop or another seat", () => {
    expect(shownAgain((motion) => motion.forget())).toEqual(["rhino"]);
    expect(shownAgain((motion) => motion.stop())).toEqual(["rhino"]);
    expect(shownAgain(() => {}, "p2")).toEqual(["rhino"]);
  });
});
