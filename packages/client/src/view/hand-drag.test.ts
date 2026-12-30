import { describe, expect, test } from "vitest";
import type { InstanceId } from "@mc/engine";
import { heldCardRect, LEAST_PULL_PX, outOfHand, playablePull } from "./hand-drag.js";
import type { TargetingPanel } from "./targeting-panel.js";

const hand = { x: 0, y: 700, width: 1000, height: 200 };
const view = { x: 0, y: 0, width: 1000, height: 900 };
const table = { x: 0, y: 40, width: 1000, height: 660 };

describe("outOfHand", () => {
  test("over the table, once it has come far enough up", () => {
    expect(outOfHand({ x: 500, y: 800 }, { x: 500, y: 400 }, hand, table)).toBe(true);
    expect(outOfHand({ x: 500, y: 800 }, { x: 500, y: 720 }, hand, table)).toBe(false);
  });

  test("not over the bar above the table, nor outside the window", () => {
    const from = { x: 500, y: 800 };
    for (const at of [
      { x: 500, y: 20 },
      { x: 500, y: -30 },
      { x: -5, y: 400 },
      { x: 1004, y: 400 },
    ])
      expect(outOfHand(from, at, hand, table), JSON.stringify(at)).toBe(false);
  });

  test("a lifted card is pressed above the hand's own top: a twitch there plays nothing", () => {
    const from = { x: 500, y: 690 };
    expect(outOfHand(from, { x: 560, y: 690 - LEAST_PULL_PX + 1 }, hand, table)).toBe(false);
    expect(outOfHand(from, { x: 560, y: 690 - LEAST_PULL_PX }, hand, table)).toBe(true);
  });
});

describe("heldCardRect", () => {
  const card = { x: 0, y: 700, width: 140, height: 200 };

  test("a finger does not cover the card", () => {
    const at = { x: 500, y: 500 };
    const rect = heldCardRect(at, card, view, true, false);
    expect(rect.y + rect.height).toBeLessThan(at.y + card.height * 0.1);
    const mouse = heldCardRect(at, card, view, false, false);
    expect(mouse.y + mouse.height / 2).toBe(at.y);
  });

  test("it stays whole on the screen", () => {
    for (const at of [
      { x: 0, y: 0 },
      { x: 1000, y: 900 },
    ]) {
      const { x, y, width, height } = heldCardRect(at, card, view, true, false);
      expect(x).toBeGreaterThanOrEqual(0);
      expect(y).toBeGreaterThanOrEqual(0);
      expect(x + width).toBeLessThanOrEqual(view.width);
      expect(y + height).toBeLessThanOrEqual(view.height);
    }
  });
});

test("a card it can't go on says why, and one it can says what it would do there", () => {
  const panel = {
    options: [{ instanceId: "a", name: "Hawkeye", lines: ["+1 ATK"], warning: "Loses Inspired" }],
    refusals: [{ instanceId: "b", name: "Maria Hill", label: "Already has one" }],
  } as unknown as TargetingPanel;
  const { targets } = playablePull("card" as InstanceId, "Inspired", panel);
  expect(targets.get("a" as InstanceId)).toEqual({
    allowed: true,
    title: "Play on Hawkeye",
    lines: ["+1 ATK", "! Loses Inspired"],
  });
  expect(targets.get("b" as InstanceId)).toEqual({
    allowed: false,
    title: "Can't play on Maria Hill",
    lines: ["Already has one"],
  });
});
