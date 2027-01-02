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

  test("the wait starts again when a press of A uncovers the question, wherever its ring is", () => {
    ring.place(0);
    // A controller picked up by that very press is no exception.
    ring.pickedUp();
    ring.uncovered(4900, 5000);
    expect(ring.press(5001)).toBe("none");
    ring.stepped();
    ring.uncovered(4900, 5000);
    expect(ring.justBack(5001), "B is free").toBe(false);
    expect(ring.press(5001)).toBe("none");
  });

  test("B out of a card just read leaves A free to pick it", () => {
    ring.stepped();
    ring.uncovered(1000, 5000);
    expect(ring.press(5001)).toBe("stop");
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
    ring.pressedBack(2000);
    expect(ring.back(2000)).toEqual(card);
    expect(ring.press(2001)).toBe("none");
    expect(ring.press(2000 + INLINE_ARM_MS)).toBe("stop");
  });

  test("a doubled A on Back is held off with no stop to go back to as well", () => {
    ring.peeked(null);
    ring.pressedBack(2000);
    expect(ring.back(2000)).toBeNull();
    // Drawn again with nothing in focus: still held off.
    ring.back(2100);
    ring.place(null);
    expect(ring.press(2001)).toBe("none");
  });

  test("so is a doubled Enter on Back, while the Peek key and a click leave Enter free", () => {
    ring.peeked(card);
    ring.pressedBack(2000);
    ring.back(2000);
    expect(ring.press(2001)).toBe("none");
    ring.reset();
    ring.peeked(card);
    ring.back(2000);
    expect(ring.press(2001)).toBe("stop");
  });

  test("a doubled B on the banner goes back, and does no more", () => {
    ring.peeked(card);
    ring.pressedBack(2000);
    ring.back(2000);
    ring.place(2000);
    expect(ring.justBack(2001)).toBe(true);
    expect(ring.justBack(2000 + INLINE_ARM_MS)).toBe(false);
  });

  test("the banner drawn again as the log beside it shuts does not forget the press", () => {
    ring.peeked(card);
    ring.pressedBack(2000);
    ring.peeked(null);
    ring.back(2050);
    expect(ring.justBack(2051)).toBe(true);
    // One that only shut the log is not what ends the look later.
    ring.reset();
    ring.peeked(card);
    ring.pressedBack(2000);
    ring.peeked(null);
    ring.back(9000);
    expect(ring.justBack(9001)).toBe(false);
  });

  test("a place the question chose is not the player's to go back to", () => {
    ring.place(0);
    ring.peeked(card);
    expect(ring.back(1000)).toBeNull();
  });
});
