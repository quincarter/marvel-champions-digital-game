import { afterEach, expect, it } from "vitest";
import { askingStripOf, pillEdgeOf, setAskingStrip, setMusicSlot } from "./music-slot.js";

const slot = { x: 900, y: 4, width: 40, height: 30 };

afterEach(() => {
  setMusicSlot("Board", null);
  setAskingStrip("Board", null);
});

it("opens the pill left of a screen's own button only while that screen has one", () => {
  setMusicSlot("Board", slot, 700);
  expect(pillEdgeOf({ ...slot })).toBe(700);
  setMusicSlot("Board", slot);
  expect(pillEdgeOf(slot)).toBeUndefined();
});

it("opens the notice clear of a question on the bar the button is in, and of no other screen's", () => {
  setAskingStrip("Board", slot);
  expect(askingStripOf("Board")).toEqual(slot);
  expect(askingStripOf("Decks")).toBeNull();
  expect(askingStripOf(undefined)).toBeNull();
  setAskingStrip("Board", null);
  expect(askingStripOf("Board")).toBeNull();
});
