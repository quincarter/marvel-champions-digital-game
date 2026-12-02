import { describe, expect, test } from "vitest";
import { preventionNoteOf } from "./choice-prevention.js";

describe("preventionNoteOf", () => {
  test("all, some and none each carry words as well as a level", () => {
    expect(preventionNoteOf(3, 3)).toEqual({ level: "all", note: "prevents all 3" });
    expect(preventionNoteOf(2, 3)).toEqual({ level: "some", note: "prevents 2 of 3" });
    expect(preventionNoteOf(0, 3)).toEqual({ level: "none", note: "prevents 0 of 3" });
  });
});
