import type { InstanceId } from "@mc/engine";
import { describe, expect, test } from "vitest";
import { steppedListOf } from "./siblings.js";

const ids = (...names: string[]) => names as InstanceId[];

describe("steppedListOf (#1498)", () => {
  test("a hand row that changed under the sheet is stepped as it is now", () => {
    expect(steppedListOf(ids("a", "b", "c"), ids("a", "c", "e", "f"))).toEqual(["a", "c", "e", "f"]);
  });

  test("a pile or tucked cards keep the list they opened with", () => {
    expect(steppedListOf(ids("a", "b"), null)).toEqual(["a", "b"]);
  });
});
