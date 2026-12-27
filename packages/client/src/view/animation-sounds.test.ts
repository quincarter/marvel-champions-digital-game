import { describe, expect, test } from "vitest";
import {
  ANIMATION_SOUNDS,
  ANIMATION_SOUND_GAP_MS,
  AnimationSoundTakes,
  animationSoundFiles,
} from "./animation-sounds.js";

describe("the animation sounds' files", () => {
  test("every sound's takes are on disk, and nothing else is", () => {
    const files = Object.keys(import.meta.glob("../audio/sfx/animations/*.mp3")).map((path) =>
      path.replace(/^.*\/(.+)\.mp3$/, "$1"),
    );
    expect(files.sort()).toEqual(ANIMATION_SOUNDS.flatMap(animationSoundFiles).sort());
  });
});

describe("AnimationSoundTakes", () => {
  test("a sound that repeats goes round its takes", () => {
    const takes = new AnimationSoundTakes();
    expect([0, 100, 200, 300].map((now) => takes.next("card-dealt", now))).toEqual([
      "card-dealt-1",
      "card-dealt-2",
      "card-dealt-3",
      "card-dealt-1",
    ]);
  });

  test("the same sound again at once is dropped; a different one, or a later one, plays", () => {
    const takes = new AnimationSoundTakes();
    takes.next("card-dealt", 0);
    expect(takes.next("card-dealt", ANIMATION_SOUND_GAP_MS - 1)).toBeNull();
    expect(takes.next("card-discarded", ANIMATION_SOUND_GAP_MS - 1)).toBe("card-discarded-1");
    expect(takes.next("card-dealt", ANIMATION_SOUND_GAP_MS)).toBe("card-dealt-2");
  });
});
