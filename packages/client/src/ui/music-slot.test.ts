import { afterEach, expect, it } from "vitest";
import {
  askingStripOf,
  musicStopOf,
  pillEdgeOf,
  setAskingStrip,
  setMusicSlot,
  setShownMusicButton,
} from "./music-slot.js";

const slot = { x: 900, y: 4, width: 40, height: 30 };

afterEach(() => {
  setMusicSlot("Board", null);
  setAskingStrip("Board", null);
  setShownMusicButton(null);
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

const drawn = { ...slot, x: 932 };

it("stops a table's focus at the slot it has just set, not where the last layout's button is still drawn", () => {
  setShownMusicButton(drawn);
  expect(musicStopOf("Board", false)).toEqual(drawn);
  setMusicSlot("Board", slot);
  expect(musicStopOf("Board", false)).toEqual(slot);
});

it("stops a replay's focus only at a drawn button", () => {
  setMusicSlot("Board", slot);
  expect(musicStopOf("Board", true)).toBeNull();
  setShownMusicButton(drawn);
  expect(musicStopOf("Board", true)).toEqual(drawn);
});
