import { expect, test } from "vitest";
import { cardId } from "@mc/content";
import type { LessonStep } from "./lesson-model.js";
import { targetOverrideFor } from "./guide-target-override.js";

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
