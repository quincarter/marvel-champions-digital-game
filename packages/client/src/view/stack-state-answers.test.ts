import { describe, expect, it } from "vitest";
import type { InstanceId } from "@mc/engine";
import { StackState } from "./stack-state.js";

const ids = ["a", "b", "c"] as unknown as InstanceId[];
const [a, b, c] = ids as [InstanceId, InstanceId, InstanceId];
const made = () => new StackState(() => {});

describe("a question about something on a covered card", () => {
  it("brings the holder forward once, and lets the player turn the group after", () => {
    const stacks = made();
    expect(stacks.frontOf("schemes", ids, null)).toBe(0);
    stacks.answersAt("schemes", c, "x");
    expect(stacks.frontOf("schemes", ids, null)).toBe(2);
    stacks.bring("schemes", a, 0);
    stacks.answersAt("schemes", c, "x");
    expect(stacks.frontOf("schemes", ids, null)).toBe(0);
  });

  it("brings it forward again once that question has gone and the same cards are asked about", () => {
    const stacks = made();
    stacks.asks(["x"], "p1");
    stacks.answersAt("schemes", b, "x");
    stacks.bring("schemes", a, 0);
    stacks.asks(null, "p1");
    stacks.asks(["x"], "p1");
    expect(stacks.asked).toEqual(["x"]);
    stacks.answersAt("schemes", b, "x");
    expect(stacks.frontOf("schemes", ids, null)).toBe(1);
  });
});
