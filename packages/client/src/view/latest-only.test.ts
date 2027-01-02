import { expect, test } from "vitest";
import { latestOnly } from "./latest-only.js";

test("only the newest read is the latest", () => {
  const reads = latestOnly();
  const first = reads.next();
  expect(first()).toBe(true);
  const second = reads.next();
  expect([first(), second()]).toEqual([false, true]);
});
