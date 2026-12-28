import type { InstanceId } from "@mc/engine";
import { expect, it, vi } from "vitest";
import { StackState } from "./stack-state.js";

const ids = (...names: string[]): InstanceId[] => names as InstanceId[];
const [a, b, c] = ids("a", "b", "c") as [InstanceId, InstanceId, InstanceId];

it("keeps the card in front as others come and go, and takes the next one once it leaves", () => {
  const state = new StackState(() => {});
  expect(state.frontOf("ally", [a, b, c], null)).toBe(0);
  state.bring("ally", b, 1);
  expect(state.frontOf("ally", ids("new", "a", "b", "c"), null)).toBe(2);
  expect(state.frontOf("ally", [a, c], null)).toBe(1);
  expect(state.frontOf("ally", [a], null)).toBe(0);
});

it("brings a card forward as focus comes to it, and lets a swipe move on from there", () => {
  const state = new StackState(() => {});
  expect(state.frontOf("upgrade", [a, b, c], c)).toBe(2);
  state.bring("upgrade", b, 1);
  expect(state.frontOf("upgrade", [a, b, c], c)).toBe(1);
});

it("asks for a redraw only when another card comes forward", () => {
  const redraw = vi.fn();
  const state = new StackState(redraw);
  state.bring("enemies", a, 0);
  state.bring("enemies", a, 0);
  expect(redraw).toHaveBeenCalledTimes(1);
});
