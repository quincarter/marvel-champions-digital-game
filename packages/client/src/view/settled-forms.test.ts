import { expect, test } from "vitest";
import { settledForms } from "./settled-forms.js";
import { INLINE_ARM_MS } from "./villain-walkthrough.js";

const at = (x: number) => [{ x, y: 0, width: 100, height: 140 }];

test("forms that move under the player take no press for a moment, and a question opened anew does at once", () => {
  let time = 1000;
  const now = () => time;
  const question = {};
  expect(settledForms(question, at(0), now)()).toBe(true);

  const settled = settledForms(question, at(50), now);
  expect(settled()).toBe(false);
  time += INLINE_ARM_MS - 1;
  // Drawn again where they are, they wait no longer than before.
  const redrawn = settledForms(question, at(50), now);
  expect(redrawn()).toBe(false);
  time += 1;
  expect(settled()).toBe(true);
  expect(redrawn()).toBe(true);

  expect(settledForms({}, at(0), now)()).toBe(true);
});
