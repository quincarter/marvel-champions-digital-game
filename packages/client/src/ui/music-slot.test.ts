import { afterEach, expect, it } from "vitest";
import { pillEdgeOf, setMusicSlot } from "./music-slot.js";

const slot = { x: 900, y: 4, width: 40, height: 30 };

afterEach(() => setMusicSlot("Board", null));

it("opens the pill left of a screen's own button only while that screen has one", () => {
  setMusicSlot("Board", slot, 700);
  expect(pillEdgeOf({ ...slot })).toBe(700);
  setMusicSlot("Board", slot);
  expect(pillEdgeOf(slot)).toBeUndefined();
});
