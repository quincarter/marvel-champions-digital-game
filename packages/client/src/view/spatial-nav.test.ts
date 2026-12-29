/**
 * Spatial focus movement (issue #206): an arrow press goes to what is drawn that way, not to the next stop in the
 * route. The layouts below are the shapes the real screens have: a row of chips, a grid of cards, a side panel.
 */

import { describe, expect, test } from "vitest";
import type { Rect } from "./layout.js";
import { pageStep, reachStep, spatialPick, spatialStep, type PageStop } from "./spatial-nav.js";

const rect = (x: number, y: number, width = 100, height = 40): Rect => ({ x, y, width, height });

/** Two rows of three, 20px apart, then a tall panel to the right of both rows. */
const GRID: ReadonlyMap<string, Rect> = new Map([
  ["a1", rect(0, 0)],
  ["a2", rect(120, 0)],
  ["a3", rect(240, 0)],
  ["b1", rect(0, 60)],
  ["b2", rect(120, 60)],
  ["b3", rect(240, 60)],
  ["panel", rect(400, 0, 200, 100)],
]);
const ORDER = [...GRID.keys()];
const step = (from: string | null, direction: "up" | "down" | "left" | "right") =>
  spatialStep(ORDER, (key) => GRID.get(key), from, direction);

describe("spatialStep", () => {
  test("Right moves along the row, not to the next stop in the route", () => {
    expect(step("a1", "right")).toBe("a2");
    expect(step("b1", "right")).toBe("b2");
  });

  test("Down and Up move between rows in the same column", () => {
    expect(step("a2", "down")).toBe("b2");
    expect(step("b3", "up")).toBe("a3");
  });

  test("Right from the end of a row reaches the panel beside it", () => {
    expect(step("a3", "right")).toBe("panel");
    expect(step("b3", "right")).toBe("panel");
  });

  test("Left from the panel lands on the nearest card in its rows", () => {
    expect(step("panel", "left")).toBe("a3");
  });

  test("a press with nothing that way keeps focus where it is (no wrap)", () => {
    expect(step("a1", "left")).toBe("a1");
    expect(step("a1", "up")).toBe("a1");
    expect(step("panel", "right")).toBe("panel");
  });

  test("with nothing focused, any arrow focuses the route's first stop", () => {
    expect(step(null, "down")).toBe("a1");
  });

  test("a focused key whose rect is gone falls back to the first stop", () => {
    expect(spatialStep(["x", "y"], (key) => (key === "y" ? rect(0, 0) : undefined), "x", "right")).toBe("x");
  });

  test("an empty route has nothing to focus", () => {
    expect(spatialStep([], () => undefined, null, "right")).toBeNull();
  });
});

describe("spatialPick", () => {
  test("prefers a stop in the same row over a nearer one a row away", () => {
    const from = rect(0, 0);
    const sameRowFar = { key: "far", rect: rect(300, 0) };
    const nextRowNear = { key: "near", rect: rect(110, 50) };
    expect(spatialPick([nextRowNear, sameRowFar], from, "right")).toBe("far");
  });

  // The Board's action bar: End turn is taller than Thwart, so its centre sits lower, but it is not below Thwart.
  test("ignores a stop far across that is barely ahead", () => {
    expect(spatialPick([{ key: "endTurn", rect: rect(960, 0, 180, 54) }], rect(280, 4, 275, 44), "down")).toBeNull();
  });

  test("ignores stops behind the pressed direction", () => {
    expect(spatialPick([{ key: "left", rect: rect(-200, 0) }], rect(0, 0), "right")).toBeNull();
  });

  test("two stops at the same spot go to the earlier one in the route", () => {
    const twin = rect(200, 0);
    expect(
      spatialPick(
        [
          { key: "first", rect: twin },
          { key: "second", rect: twin },
        ],
        rect(0, 0),
        "right",
      ),
    ).toBe("first");
  });

  // A Close in the corner over a card grid: the cone finds nothing, so only `reachAcross` goes on to the nearest card.
  test("reachAcross takes the nearest stop strictly that way when the cone is empty", () => {
    const close = rect(1100, 0, 100, 40);
    const cards = [
      { key: "a", rect: rect(0, 60, 150, 200) },
      { key: "b", rect: rect(160, 60, 150, 200) },
    ];
    const rects = new Map([["close", close], ...cards.map((c) => [c.key, c.rect] as const)]);
    const order = ["close", "a", "b"];
    expect(spatialStep(order, (k) => rects.get(k), "close", "down")).toBe("close");
    expect(spatialStep(order, (k) => rects.get(k), "close", "down", true)).toBe("b");
    // Nothing that way at all: still stays put.
    expect(spatialStep(order, (k) => rects.get(k), "b", "right", true)).toBe("close");
    expect(spatialStep(order, (k) => rects.get(k), "close", "up", true)).toBe("close");
  });
});

describe("a fanned hand", () => {
  /** Three cards of a fan lying over each other on an arc, under a scheme and over a button. */
  const FAN: ReadonlyMap<string, Rect> = new Map([
    ["left", rect(443, 681, 152, 212)],
    ["middle", rect(515, 712, 165, 221)],
    ["right", rect(599, 709, 156, 215)],
    ["scheme", rect(495, 56, 450, 104)],
    ["button", rect(500, 960, 300, 40)],
  ]);
  const go = (from: string, direction: "up" | "down" | "left" | "right") =>
    spatialStep([...FAN.keys()], (key) => FAN.get(key), from, direction);

  test("Left and Right walk it, and Up and Down leave it however the arc lifts a card", () => {
    expect([go("left", "right"), go("middle", "right"), go("right", "left")]).toEqual(["middle", "right", "middle"]);
    for (const card of ["left", "middle", "right"]) {
      expect(go(card, "up")).toBe("scheme");
      expect(go(card, "down")).toBe("button");
    }
  });
});

describe("pageStep", () => {
  // Settings scrolled by 200: the tabs at 60 to 100, the page seen from 100 to 400, two rows gone behind the tabs.
  const seenThrough = rect(0, 100, 1000, 300);
  const tab = (x: number) => ({ rect: rect(x, 60), inPage: false, view: null });
  const row = (box: Rect, view: Rect | null = seenThrough) => ({ rect: box, inPage: true, view });
  const stepIn =
    (stops: ReadonlyMap<string, PageStop>) => (from: string, direction: "up" | "down" | "left" | "right") =>
      pageStep([...stops.keys()], (key) => stops.get(key), from, direction);
  const step = stepIn(
    new Map([
      ["tab:a", tab(0)],
      ["tab:b", tab(500)],
      ["gone", row(rect(0, 0, 1000, 30))],
      ["behind", row(rect(0, 40, 1000, 55))],
      ["fit", row(rect(600, 125))],
      ["large", row(rect(700, 125))],
      ["switch", row(rect(0, 190, 1000, 60))],
      ["far:1", row(rect(600, 900))],
      ["far:2", row(rect(700, 900))],
    ]),
  );

  test("Up goes to the row hidden behind the tabs, not to the tab that touches the page", () => {
    expect(step("fit", "up")).toBe("behind");
    expect(step("behind", "up")).toBe("gone");
    expect(step("switch", "down")).toBe("far:1");
    expect(step("far:2", "down")).toBeNull();
  });

  // The Display tab on a 4K screen: a choice of seven across the whole width, under choices at the right.
  test.each([
    ["scrolling", seenThrough],
    ["fitting its window", null],
  ])("a full-width line under right-hand ones misses none of them, on a page %s", (_name, view) => {
    const display = stepIn(
      new Map([
        ["tab:a", tab(0)],
        ["frame:60", row(rect(600, 120), view)],
        ["frame:120", row(rect(800, 120), view)],
        ["mode:off", row(rect(600, 200), view)],
        ["couch:off", row(rect(0, 280), view)],
        ["couch:300", row(rect(900, 280), view)],
      ]),
    );
    expect(display("couch:off", "up")).toBe("mode:off");
    expect(display("mode:off", "up")).toBe("frame:60");
    expect(display("couch:300", "up")).toBe("mode:off");
    expect(display("frame:120", "down")).toBe("mode:off");
  });

  // Two tiles at the left, a choice at the right under them, then a switch across the page.
  test("Down from a left-hand tile takes the choice under it, not the full-width switch in its column", () => {
    const tiles = stepIn(
      new Map([
        ["tile:a", row(rect(0, 120, 240, 160))],
        ["tile:b", row(rect(250, 120, 240, 160))],
        ["choice", row(rect(600, 300))],
        ["switch", row(rect(0, 360, 1000, 60))],
      ]),
    );
    expect(tiles("tile:a", "down")).toBe("choice");
    expect(tiles("switch", "up")).toBe("choice");
  });

  test("Left and Right end with the line, and a row hidden behind the tabs is not beside them", () => {
    expect(step("fit", "right")).toBe("large");
    expect(step("fit", "left")).toBeNull();
    expect(step("tab:a", "right")).toBe("tab:b");
    expect(step("tab:b", "right")).toBeNull();
  });

  test("an option scrolled out of sight still steps along its own row", () => {
    expect(step("far:1", "right")).toBe("far:2");
    expect(step("far:1", "left")).toBeNull();
  });
});

describe("reachStep", () => {
  // A payment's stops over loose cards at 1440x900: the hand's cards in a row, the box's Pay and Cancel above and to
  // the right, the ability's source at the far left of the row and the nothing else: those are a payment's whole route.
  const PAYMENT: ReadonlyMap<string, Rect> = new Map([
    ["i3", rect(453, 794, 70, 98)],
    ["i28", rect(537, 794, 70, 98)],
    ["i18", rect(613, 794, 70, 98)],
    ["i13", rect(689, 794, 70, 98)],
    ["pay", rect(817, 742, 102, 44)],
    ["cancel", rect(928, 742, 102, 44)],
  ]);
  const keys = [...PAYMENT.keys()];
  const at = (key: string) => PAYMENT.get(key);

  test("Up from a card outside the cone still reaches the button above it", () => {
    expect(spatialStep(keys, at, "i18", "up")).toBe("i18");
    expect(reachStep(keys, at, "i18", "up")).toBe("pay");
    expect(reachStep(keys, at, "i28", "up")).toBe("pay");
  });

  test("inside the cone it goes where spatialStep does", () => {
    for (const key of keys) {
      for (const direction of ["up", "down", "left", "right"] as const) {
        const strict = spatialStep(keys, at, key, direction);
        if (strict !== key) expect(reachStep(keys, at, key, direction)).toBe(strict);
      }
    }
  });

  test("a card beside this one, a few pixels lower on the fan's arc, is not Down", () => {
    const fan = new Map([
      ["mid", rect(100, 790, 70, 98)],
      ["edge", rect(400, 802, 70, 98)],
    ]);
    expect(reachStep([...fan.keys()], (key) => fan.get(key), "mid", "down")).toBe("mid");
  });

  test("a button stacked over another, a little to one side, is not Right", () => {
    const column = new Map([
      ["pay", rect(100, 700, 100, 40)],
      ["cancel", rect(105, 760, 100, 40)],
    ]);
    expect(reachStep([...column.keys()], (key) => column.get(key), "pay", "right")).toBe("pay");
    expect(reachStep([...column.keys()], (key) => column.get(key), "pay", "down")).toBe("cancel");
  });

  test("with nothing at all that way, focus stays; with nothing focused, the first stop", () => {
    expect(reachStep(keys, at, "pay", "up")).toBe("pay");
    expect(reachStep(keys, at, null, "up")).toBe("i3");
  });
});
