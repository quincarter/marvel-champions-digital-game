import { describe, expect, it } from "vitest";
import { readyCount, readyOfWords, readyWords } from "./ready-count.js";

describe("a group's ready count", () => {
  it("counts the cards that are not exhausted", () => {
    expect(readyCount([{ exhausted: false }, { exhausted: true }, { exhausted: false }])).toBe(2);
    expect(readyCount([])).toBe(0);
  });

  it("is always said with its word", () => {
    expect(readyWords(3)).toBe("3 ready");
    expect(readyOfWords(4, 5)).toBe("4/5 ready");
  });
});
