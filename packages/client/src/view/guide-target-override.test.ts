import { expect, test } from "vitest";
import { cardId } from "@mc/content";
import type { LessonStep } from "./lesson-model.js";
import { suggestedTarget, targetOverrideFor, targetQuestionOverrideFor } from "./guide-target-override.js";

const BOMBER = cardId("01110");
const step: LessonStep = {
  id: "attack-bomber",
  anchor: { kind: "action", id: "attack" },
  copy: { title: "T", body: "B", pickTarget: { code: BOMBER, doThis: "Pick Hydra Bomber" } },
  mode: "await",
};

test("rings the suggested target while it is one of the candidates, and nothing otherwise", () => {
  expect(targetOverrideFor(step, "i68", ["i1", "i68"])).toEqual({
    anchor: { kind: "card", code: BOMBER },
    doThis: "Pick Hydra Bomber",
  });
  expect(targetOverrideFor(step, "i68", null)).toBeNull();
  expect(targetOverrideFor(step, "i68", ["i1"])).toBeNull();
  expect(targetOverrideFor(step, null, ["i1"])).toBeNull();
});

test("suggests the Bomber to Spider-Man, whom the step names, and not to an ally who wouldn't set off his support", () => {
  expect(suggestedTarget("i68", { named: "i1", aiming: "i1" })).toBe("i68");
  expect(suggestedTarget("i68", { named: "i1", aiming: "i9" })).toBeNull();
  expect(suggestedTarget("i68", null)).toBe("i68");
});

test("says to confirm the target while the game asks for it, not to use the card again", () => {
  const room: LessonStep = { ...step, copy: { title: "T", body: "B", doThis: "Use it", confirmTarget: "Confirm it" } };
  expect(targetQuestionOverrideFor(room, "chooseTarget")).toEqual({ doThis: "Confirm it" });
  expect(targetQuestionOverrideFor(room, "chooseTriggers")).toBeNull();
  expect(targetQuestionOverrideFor(room, null)).toBeNull();
  expect(targetQuestionOverrideFor(step, "chooseTarget")).toBeNull();
});
