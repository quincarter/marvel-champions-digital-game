import type { InstanceId } from "@mc/engine";
import { describe, expect, test } from "vitest";
import { steppedListOf } from "./siblings.js";

const ids = (...names: string[]) => names as InstanceId[];
const id = (name: string) => name as InstanceId;

describe("steppedListOf (#1498)", () => {
  test("a hand row that changed under the sheet is stepped as it is now", () => {
    expect(steppedListOf(ids("a", "b", "c"), ids("a", "c", "e", "f"), id("a"))).toEqual(["a", "c", "e", "f"]);
  });

  test("a pile or tucked cards keep the list they opened with", () => {
    expect(steppedListOf(ids("a", "b"), null, id("a"))).toEqual(["a", "b"]);
  });

  test("the shown card that left the hand keeps its place, so the sheet steps on to the cards still in hand", () => {
    expect(steppedListOf(ids("a", "b", "c"), ids("a", "c"), id("b"))).toEqual(["a", "b", "c"]);
    expect(steppedListOf(ids("a", "b", "c"), ids("a"), id("c"))).toEqual(["a", "c"]);
  });

  test("once stepped off it, the card that left drops out of the list", () => {
    const kept = steppedListOf(ids("a", "b", "c"), ids("a", "c"), id("b"));
    expect(steppedListOf(kept, ids("a", "c"), id("c"))).toEqual(["a", "c"]);
  });
});
