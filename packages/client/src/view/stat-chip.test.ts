import { expect, test } from "vitest";
import { chipWidth, schemeFirst, statMarks } from "./stat-chip.js";

test("a chip has room for its star and its arrow, which run wider than its letters", () => {
  const plain = { label: "ATK", value: "2" };
  const extra = statMarks({ star: true, bonus: 1 });
  expect(extra).toBe("★▲");
  for (const labelled of [true, false]) {
    const bare = chipWidth(plain, labelled);
    const longer = chipWidth({ ...plain, value: "212" }, labelled);
    const marked = chipWidth({ ...plain, extra }, labelled);
    expect(marked - bare).toBeGreaterThanOrEqual(17);
    expect(marked).toBeGreaterThan(longer);
  }
});

test("a missing stat's dash has room, and one star makes a chip no wider than a digit", () => {
  const width = (value: string, extra?: string) =>
    chipWidth({ label: "SCH", value, ...(extra ? { extra } : {}) }, true);
  expect(width("—")).toBeGreaterThan(width("1") + 4);
  // Two chips of one star each lie side by side on a phone's tile, which keeps its row for the statuses under them.
  expect(width("1", "★")).toBe(width("10"));
});

test("an enemy's scheme is said before its attack, and a hero's stats keep their order", () => {
  const order = (...labels: string[]) => schemeFirst(labels.map((label) => ({ label }))).map(({ label }) => label);
  expect(order("ATK", "SCH")).toEqual(["SCH", "ATK"]);
  expect(order("THW", "ATK", "DEF")).toEqual(["THW", "ATK", "DEF"]);
});
