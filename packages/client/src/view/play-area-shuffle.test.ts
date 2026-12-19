import { describe, expect, test } from "vitest";
import { PlayAreaShuffle } from "./play-area-shuffle.js";

describe("the play area's sort slide (#1584)", () => {
  const places = (entries: [string, number][]): Map<string, number> => new Map(entries);

  test("draws every card in its slot until the order steps", () => {
    const shuffle = new PlayAreaShuffle(300);
    shuffle.drawn(places([["a", 10]]), 0);
    expect(shuffle.running(0)).toBe(false);
    expect(shuffle.xFor("a", 200, 50)).toBe(200);
  });

  test("slides each card from where it was drawn to its new slot, and stops once a draw lands them", () => {
    const shuffle = new PlayAreaShuffle(300);
    shuffle.drawn(
      places([
        ["a", 0],
        ["b", 100],
      ]),
      0,
    );
    shuffle.start(1000);
    expect(shuffle.running(1000)).toBe(true);
    expect(shuffle.xFor("a", 100, 1000)).toBe(0);
    expect(shuffle.xFor("b", 0, 1000)).toBe(100);
    const mid = shuffle.xFor("a", 100, 1150);
    expect(mid).toBeGreaterThan(50); // eased out: past halfway at half the time
    expect(mid).toBeLessThan(100);
    shuffle.drawn(places([["a", mid]]), 1150);
    expect(shuffle.running(1150)).toBe(true);
    expect(shuffle.xFor("a", 100, 1300)).toBe(100);
    shuffle.drawn(
      places([
        ["a", 100],
        ["b", 0],
      ]),
      1300,
    );
    expect(shuffle.running(1300)).toBe(false);
  });

  test("stops asking for redraws soon after its time when nothing draws the play area", () => {
    const shuffle = new PlayAreaShuffle(300);
    shuffle.drawn(places([["a", 0]]), 0);
    shuffle.start(0);
    expect(shuffle.running(350)).toBe(true);
    expect(shuffle.running(500)).toBe(false);
  });

  test("a card new to the row has nowhere to slide from", () => {
    const shuffle = new PlayAreaShuffle(300);
    shuffle.drawn(places([["a", 0]]), 0);
    shuffle.start(0);
    expect(shuffle.xFor("new", 40, 10)).toBe(40);
  });

  test("a second step mid-slide starts from where the cards were last drawn", () => {
    const shuffle = new PlayAreaShuffle(300);
    shuffle.drawn(places([["a", 0]]), 0);
    shuffle.start(0);
    shuffle.drawn(places([["a", 70]]), 100);
    shuffle.start(100);
    expect(shuffle.xFor("a", 0, 100)).toBe(70);
  });

  test("an empty or reset row starts no slide", () => {
    const shuffle = new PlayAreaShuffle(300);
    shuffle.start(0);
    expect(shuffle.running(0)).toBe(false);
    shuffle.drawn(places([["a", 0]]), 0);
    shuffle.reset();
    shuffle.start(0);
    expect(shuffle.running(0)).toBe(false);
  });
});
