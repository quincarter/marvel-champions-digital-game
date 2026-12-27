import { describe, expect, it } from "vitest";
import { pressOverMotion } from "./press.js";

const run = (intent: Parameters<typeof pressOverMotion>[0], focus: string | null = null, keyHeld = false) => {
  const done: string[] = [];
  pressOverMotion(
    intent,
    { focus, keyHeld },
    { openPause: () => done.push("pause"), finish: () => done.push("finish") },
  );
  return done;
};

describe("a press while the table moves", () => {
  it("opens Pause before it finishes, so a finished closing cannot take the press with it", () => {
    expect(run("pause")).toEqual(["pause", "finish"]);
    expect(run("cancel")).toEqual(["pause", "finish"]);
  });

  it("only finishes for any other press, and for a held key does not even that", () => {
    expect(run("activate")).toEqual(["finish"]);
    expect(run("cancel", "menu")).toEqual(["finish"]);
    expect(run("next", null, true)).toEqual([]);
  });
});
