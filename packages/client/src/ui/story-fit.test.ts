import { describe, expect, test } from "vitest";
import { cutToFit } from "./story-fit.js";

const under = (length: number) => (text: string) => text.length <= length;

describe("a line cut to its bubble", () => {
  test("is left whole where it fits", () => {
    expect(cutToFit("Target located.", under(40))).toBe("Target located.");
  });

  test("ends on a whole word with an ellipsis", () => {
    expect(cutToFit("Target located: threat level maximum. Surrender.", under(30))).toBe(
      "Target located: threat level…",
    );
  });

  test("keeps a word at least", () => {
    expect(cutToFit("Surrender now", under(2))).toBe("Surrender…");
  });
});
