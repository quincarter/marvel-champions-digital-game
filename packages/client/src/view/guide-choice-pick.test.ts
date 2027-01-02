import { beforeAll, describe, expect, test } from "vitest";
import type { GameState } from "@mc/engine";
import { EngineSessionCore } from "../engine/session-core.js";
import { TUTORIAL_CONFIG, TUTORIAL_SCRIPT } from "../guide/tutorial-config.js";
import { TUTORIAL_LESSONS } from "../guide/tutorial-lessons.js";
import { guideChoiceOptionId } from "./guide-choice-pick.js";

/** The state before each of the tutorial's own commands. */
const before: GameState[] = [];

beforeAll(async () => {
  const core = new EngineSessionCore();
  let { state } = (await core.start(TUTORIAL_CONFIG)).snapshot;
  for (const command of TUTORIAL_SCRIPT) {
    before.push(state as unknown as GameState);
    const result = core.dispatch(command);
    if (!result.ok) throw new Error(result.error.message);
    state = result.snapshot.state;
  }
});

const pickOf = (stepId: string) => {
  const step = TUTORIAL_LESSONS.flatMap((lesson) => lesson.steps).find(({ id }) => id === stepId);
  if (step?.anchor?.kind !== "choice" || !step.anchor.pick) throw new Error(`${stepId} recommends nothing`);
  return step.anchor.pick;
};

describe("guideChoiceOptionId, on the tutorial's own questions", () => {
  test.each([
    ["spider-sense", 9, "i3:01001a.spider-sense"],
    ["declare-defender", 10, "i4"],
    ["boost-cards", 16, "i3:01001a.spider-sense"],
    ["take-the-hit", 17, "decline"],
    ["play-backflip", 18, "i6:01003.backflip-interrupt"],
    ["encounter-choice", 19, "0"],
    ["interrogation-room", 22, "i27:01063.interrogation-room-response"],
  ])("%s", (stepId, index, optionId) => {
    expect(guideChoiceOptionId(before[index]!, pickOf(stepId))).toBe(optionId);
  });

  test("nothing while another question, or none, is open", () => {
    expect(guideChoiceOptionId(before[9]!, pickOf("declare-defender"))).toBeNull();
    expect(guideChoiceOptionId(before[10]!, pickOf("encounter-choice"))).toBeNull();
    expect(guideChoiceOptionId(before[11]!, pickOf("take-the-hit"))).toBeNull();
  });
});
