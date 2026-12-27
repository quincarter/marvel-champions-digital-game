import { expect, test } from "vitest";
import { HeldRoom, panelKey } from "./pending-room.js";
import type { TargetingPanel } from "./targeting-panel.js";

test("room measured while pending is kept for that question, so a shorter answer moves nothing", () => {
  const room = new HeldRoom();
  expect(room.of("a", 60, true)).toBe(60);
  expect(room.of("a", 46, false)).toBe(60);
  // A longer answer than the room kept is shown whole.
  expect(room.of("a", 74, false)).toBe(74);
  // Another question starts from what it measures.
  expect(room.of("b", 30, false)).toBe(30);
  expect(room.of("a", 46, false)).toBe(46);
});

test("no room is held for an outcome that will not come", () => {
  const room = new HeldRoom();
  expect(room.of("a", 60, true)).toBe(60);
  expect(room.of("a", 46, false, true)).toBe(46);
  expect(room.of("a", 46, false)).toBe(46);
});

test("a question that ended leaves no room to the next, even one with the same key", () => {
  const room = new HeldRoom();
  room.of("a", 60, true);
  room.clear();
  expect(room.of("a", 46, false)).toBe(46);
});

test("a source's attack and its ability on the same targets are two questions", () => {
  const panel = (label: string) =>
    ({
      title: "Choose a target",
      source: { instanceId: "hero", label },
      options: [{ instanceId: "enemy" }],
    }) as unknown as TargetingPanel;
  expect(panelKey(panel("Attack"), 1)).not.toBe(panelKey(panel("Repulsor Blast"), 1));
});
