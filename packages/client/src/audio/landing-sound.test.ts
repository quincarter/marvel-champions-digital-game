import { beforeEach, expect, it, vi } from "vitest";
import { animationSoundCueMs } from "../view/animation-sounds.js";
import { landingSound } from "./landing-sound.js";

const stop = vi.fn();
const playAnimationSound = vi.fn((_sound: string) => stop);
vi.mock("../session.js", () => ({ appSession: () => ({ music: { playAnimationSound } }) }));
beforeEach(() => vi.clearAllMocks());

const LANDS = animationSoundCueMs("villain-panel") + 40;

it("starts once, as long before the stop as its own moment is into it", () => {
  const sound = landingSound("villain-panel", LANDS);
  sound.at(39);
  expect(playAnimationSound).not.toHaveBeenCalled();
  sound.at(40);
  sound.at(60);
  expect(playAnimationSound.mock.calls).toEqual([["villain-panel"]]);
});

it("is cut short by a movement ended on its way, and rings out after one that got there", () => {
  const cut = landingSound("villain-panel", LANDS);
  cut.at(60);
  cut.end();
  expect(stop).toHaveBeenCalledOnce();
  const whole = landingSound("villain-panel", LANDS);
  whole.at(60);
  whole.at(LANDS);
  whole.end();
  expect(stop).toHaveBeenCalledOnce();
});
