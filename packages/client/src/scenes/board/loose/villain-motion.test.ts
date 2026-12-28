import type { InstanceId } from "@mc/engine";
import { describe, expect, it, vi } from "vitest";
import { VillainMotion } from "./villain-motion.js";

vi.mock("phaser", () => ({
  default: { Scenes: { Events: { UPDATE: "update", SHUTDOWN: "shutdown" } }, Math: { Vector2: class {} } },
}));
vi.mock("../../../art/card-art.js", () => ({ cardArt: () => ({}), drawArt: () => undefined }));
vi.mock("../../../ui/card-frame.js", () => ({ fillCardShape: () => undefined, strokeCardShape: () => undefined }));
vi.mock("../../../ui/widgets.js", () => ({ fitText: () => undefined }));
vi.mock("../../../ui/theme.js", () => ({ cssOf: () => "", textStyle: () => ({}) }));
vi.mock("../../../ui/rex.js", () => ({ setMask: () => undefined }));
vi.mock("../character-panel.js", () => ({ TILT_ANGLE: 0, TILT_FIT: 1, TILT_SHADE: 0 }));
vi.mock("./character-card-flight.js", () => ({ characterCardFlight: () => null }));

const scene = () =>
  ({
    time: { now: 0 },
    events: { on: () => undefined, once: () => undefined, off: () => undefined },
    input: {},
  }) as unknown as ConstructorParameters<typeof VillainMotion>[0];

const lunge = {
  acts: [
    {
      kind: "lunge" as const,
      card: "rhino" as InstanceId,
      target: "hero" as InstanceId,
      tone: "damage" as const,
      aim: true,
      struck: true,
      start: 0,
      hit: 820,
      end: 1920,
    },
  ],
  cues: [],
  releaseAt: 820,
  endAt: 1920,
  still: false,
};

describe("the villain's motion on a table that goes away", () => {
  it("is dropped whole, with no hold left and no draw asked for", () => {
    const motion = new VillainMotion(scene());
    const redraw = vi.fn();
    motion.redraw = redraw;
    motion.land(lunge, { model: null, game: null });
    expect(motion.strikeRemaining).toBe(820);
    motion.stop();
    expect([motion.running, motion.strikeRemaining, motion.readRemaining]).toEqual([false, 0, 0]);
    expect(redraw).not.toHaveBeenCalled();
  });
});
