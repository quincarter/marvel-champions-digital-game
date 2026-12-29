import { describe, expect, test } from "vitest";
import { HAND_SORT, PlayAreaShuffle } from "./play-area-shuffle.js";

describe("the play area's sort slide (#1584)", () => {
  const places = (entries: [string, number][]): Map<string, number> => new Map(entries);

  test("draws every card in its slot until the order steps", () => {
    const shuffle = new PlayAreaShuffle(300);
    shuffle.drawn(places([["a", 10]]), 0);
    expect(shuffle.running(0)).toBe(false);
    expect(shuffle.xFor("a", 200, 50)).toBe(200);
  });

  test("its first draw shows each card where it was, then each slides to its new slot and stops there", () => {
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
    // The first draw comes a frame after the step, and still shows the cards where they were.
    expect(shuffle.xFor("a", 100, 1016)).toBe(0);
    expect(shuffle.xFor("b", 0, 1016)).toBe(100);
    shuffle.drawn(
      places([
        ["a", 0],
        ["b", 100],
      ]),
      1016,
    );
    const mid = shuffle.xFor("a", 100, 1166);
    expect(mid).toBeGreaterThan(50); // eased out: past halfway at half the time
    expect(mid).toBeLessThan(100);
    shuffle.drawn(places([["a", mid]]), 1166);
    expect(shuffle.running(1166)).toBe(true);
    expect(shuffle.xFor("a", 100, 1316)).toBe(100);
    shuffle.drawn(
      places([
        ["a", 100],
        ["b", 0],
      ]),
      1316,
    );
    expect(shuffle.running(1316)).toBe(false);
  });

  test("runs its full time from its first draw, however late that draw comes", () => {
    const shuffle = new PlayAreaShuffle(300);
    shuffle.drawn(places([["a", 0]]), 0);
    shuffle.start(0);
    // A long frame: the first draw comes 200 ms after the step, and still shows the card where it was.
    expect(shuffle.xFor("a", 100, 200)).toBe(0);
    shuffle.drawn(places([["a", 0]]), 200);
    expect(shuffle.xFor("a", 100, 350)).toBeLessThan(100);
    shuffle.drawn(places([["a", 90]]), 350);
    expect(shuffle.running(450)).toBe(true);
    shuffle.drawn(places([["a", 99]]), 450);
    expect(shuffle.running(450)).toBe(true);
    shuffle.drawn(places([["a", 100]]), 500);
    expect(shuffle.running(500)).toBe(false);
  });

  test("records where its first draw put each card on screen, after the row's scroll", () => {
    const shuffle = new PlayAreaShuffle(300);
    shuffle.drawn(places([["a", 500]]), 0, 0);
    shuffle.start(10);
    shuffle.drawn(places([["a", shuffle.xFor("a", 100, 20)]]), 20, 300);
    expect(shuffle.firstDraw.get("a")).toBe(200);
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
    shuffle.drawn(places([["a", 0]]), 16);
    shuffle.drawn(places([["a", 70]]), 100);
    shuffle.start(100);
    expect(shuffle.xFor("a", 0, 116)).toBe(70);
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

describe("the hand's sort (#659)", () => {
  const started = (): PlayAreaShuffle => {
    const shuffle = new PlayAreaShuffle(300);
    shuffle.drawn(new Map([["a", 0]]), 0);
    shuffle.start(0, HAND_SORT);
    shuffle.drawn(new Map([["a", 0]]), 0);
    return shuffle;
  };

  test("lifts a card 26 px as it passes, in 380 ms", () => {
    const shuffle = started();
    expect(shuffle.xFor("a", 200, 190)).toBeCloseTo(100, 0);
    expect(shuffle.liftFor("a", 200, 190)).toBeCloseTo(26, 0);
    expect(shuffle.xFor("a", 200, 380)).toBe(200);
    expect(shuffle.liftFor("a", 200, 380)).toBe(0);
  });

  test("sets a later card off later, by 120 ms at the most, and keeps redrawing until it is in", () => {
    const shuffle = started();
    expect(shuffle.xFor("a", 200, 20, 1)).toBe(0);
    expect(shuffle.xFor("a", 200, 120, 40)).toBe(0);
    expect(shuffle.xFor("a", 200, 500, 40)).toBe(200);
    expect(shuffle.running(500)).toBe(true);
  });

  test("leaves a card that stays put on the table", () => {
    expect(started().liftFor("a", 0, 190)).toBe(0);
  });
});

describe("a fan's cards in a sort", () => {
  test("also move along the arc and lean anew", () => {
    const shuffle = new PlayAreaShuffle();
    const stands = new Map([["a", { y: 500, angle: -8 }]]);
    shuffle.drawn(new Map([["a", 0]]), 0, 0, stands);
    shuffle.start(0, HAND_SORT);
    const to = { y: 480, angle: 8 };
    expect(shuffle.standFor("a", to, 0)).toEqual({ y: 500, angle: -8 });
    shuffle.drawn(new Map([["a", 0]]), 0, 0, stands);
    expect(shuffle.standFor("a", to, HAND_SORT.durationMs / 2).angle).toBeCloseTo(0);
    expect(shuffle.standFor("a", to, HAND_SORT.durationMs)).toEqual(to);
  });
});
