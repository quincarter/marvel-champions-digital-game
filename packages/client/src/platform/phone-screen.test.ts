import { expect, test } from "vitest";
import { onPhone } from "./phone-screen.js";

test("a phone is one however it is held; an iPad mini and a small laptop screen are not", () => {
  expect(onPhone({ width: 412, height: 924, finger: true })).toBe(true);
  expect(onPhone({ width: 924, height: 412, finger: true })).toBe(true);
  expect(onPhone({ width: 744, height: 1133, finger: true })).toBe(false);
  expect(onPhone({ width: 960, height: 540, finger: false })).toBe(false);
});
