import { beforeEach, describe, expect, test } from "vitest";
import { AskedRing } from "./asked-ring.js";
import type { ChoiceFocusTarget } from "./choice-focus.js";
import { INLINE_ARM_MS } from "./villain-walkthrough.js";

const card: ChoiceFocusTarget = { kind: "option", optionId: "a" };

describe("the ring of a question asked on the table", () => {
  let ring: AskedRing;
  beforeEach(() => {
    ring = new AskedRing();
  });

  test("the second of two quick presses does not answer the question the first one raised", () => {
    ring.place(1000);
    expect(ring.press(1000 + INLINE_ARM_MS - 1)).toBe("none");
    expect(ring.placed, "held off, it changes nothing").toBe(true);
    expect(ring.press(1000 + INLINE_ARM_MS)).toBe("stop");
  });

  test("a stop the player went to takes a press at once", () => {
    ring.place(1000);
    ring.stepped();
    expect(ring.placed).toBe(false);
    expect(ring.press(1000)).toBe("stop");
  });

  test("the wait starts again once what covered the question has gone", () => {
    ring.place(0);
    // A controller picked up by the very press that uncovered it is no exception.
    ring.pickedUp();
    ring.uncovered(true, 5000);
    expect(ring.press(5001)).toBe("none");
  });

  test("so it does on a stop the player went to, for a controller alone", () => {
    ring.stepped();
    ring.uncovered(false, 5000);
    expect(ring.press(5001)).toBe("stop");
    ring.uncovered(true, 5000);
    expect(ring.press(5001)).toBe("none");
  });

  test("the press that picks a controller up means what it does with nothing in focus", () => {
    ring.place(1000);
    ring.pickedUp();
    expect(ring.press(1000)).toBe("unfocused");
  });

  test("after a look at the table the ring is where the player had it, and a doubled A on Back is not for it", () => {
    ring.stepped();
    ring.peeked(card);
    ring.place(1000);
    ring.peeked(null);
    expect(ring.press(2000), "Back").toBe("stop");
    expect(ring.back(true, 2000)).toEqual(card);
    expect(ring.press(2001)).toBe("none");
    expect(ring.press(2000 + INLINE_ARM_MS)).toBe("stop");
  });

  test("a doubled A on Back is held off with no stop to go back to as well", () => {
    ring.peeked(null);
    expect(ring.back(true, 2000)).toBeNull();
    // Drawn again with nothing in focus: still held off.
    ring.back(true, 2100);
    ring.place(null);
    expect(ring.press(2001)).toBe("none");
  });

  test("so is a doubled Enter on Back, while the Peek key and a click leave Enter free", () => {
    ring.peeked(card);
    ring.pressedBack();
    ring.back(false, 2000);
    expect(ring.press(2001)).toBe("none");
    ring.reset();
    ring.peeked(card);
    ring.back(false, 2000);
    expect(ring.press(2001)).toBe("stop");
  });

  test("a place the question chose is not the player's to go back to", () => {
    ring.place(0);
    ring.peeked(card);
    expect(ring.back(true, 1000)).toBeNull();
  });
});
