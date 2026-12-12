import { describe, expect, it } from "vitest";
import { defendWindowsShortLine, reminderNameOf } from "./defend-windows-short.js";

const reminders = [
  "Counter-Punch: Response: After your hero defends, deal damage",
  "Brazen Defense: Interrupt: When you defend",
  "Get Behind Me!: Interrupt: When an ally",
];

describe("defendWindowsShortLine (#1424)", () => {
  it("names the card before its text", () => {
    expect(reminderNameOf(reminders[0]!)).toBe("Counter-Punch");
  });
  it("says the count and every name where they fit", () => {
    expect(defendWindowsShortLine(reminders, () => true)).toBe(
      "3 cards answer this: Counter-Punch, Brazen Defense, Get Behind Me!",
    );
  });
  it("uses the singular for one card", () => {
    expect(defendWindowsShortLine([reminders[0]!], () => true)).toBe("1 card answers this: Counter-Punch");
  });
  it("drops names from the end, never the count, and says how many are left", () => {
    const line = defendWindowsShortLine(reminders, (words) => words.length <= 54);
    expect(line).toBe("3 cards answer this: Counter-Punch, Brazen Defense, +1");
    expect(line.startsWith("3 cards")).toBe(true);
  });
  it("says the count alone, whole, where not even one name fits", () => {
    expect(defendWindowsShortLine(reminders, () => false)).toBe("3 cards answer this");
    expect(defendWindowsShortLine([reminders[0]!], () => false)).toBe("1 card answers this");
  });
});
