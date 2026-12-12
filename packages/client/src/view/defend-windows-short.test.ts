import { describe, expect, it } from "vitest";
import { defendWindowsShortLine, reminderNameOf } from "./defend-windows-short.js";

const names = ["Counter-Punch", "Brazen Defense", "Get Behind Me!"];

describe("defendWindowsShortLine (#1424)", () => {
  it("names the card before its text", () => {
    expect(reminderNameOf("Counter-Punch: Response: After your hero defends")).toBe("Counter-Punch");
  });
  it("says the count and every name where they fit", () => {
    expect(defendWindowsShortLine(names, () => true)).toBe(
      "3 cards may answer this: Counter-Punch, Brazen Defense, Get Behind Me!",
    );
  });
  it("uses the singular for one card", () => {
    expect(defendWindowsShortLine([names[0]!], () => true)).toBe("1 card may answer this: Counter-Punch");
  });
  it("drops names from the end, never the count, and says how many are left", () => {
    const line = defendWindowsShortLine(names, (words) => words.length <= 58);
    expect(line).toBe("3 cards may answer this: Counter-Punch, Brazen Defense, +1");
    expect(line.startsWith("3 cards")).toBe(true);
  });
  it("says the count alone, whole, where not even one name fits", () => {
    expect(defendWindowsShortLine(names, () => false)).toBe("3 cards may answer this");
    expect(defendWindowsShortLine([names[0]!], () => false)).toBe("1 card may answer this");
  });
});
