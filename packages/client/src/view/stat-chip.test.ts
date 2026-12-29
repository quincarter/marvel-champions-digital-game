import { expect, test } from "vitest";
import { chipWidth, statMarks } from "./stat-chip.js";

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
