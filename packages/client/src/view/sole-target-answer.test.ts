import { describe, expect, test } from "vitest";
import type { ChoiceId, ChoicePrompt, FrameId, InstanceId, PendingChoice, PlayerId } from "@mc/engine";
import { soleMandatoryTargetOf } from "./sole-target-answer.js";

const option = (id: string) => ({
  optionId: id,
  label: id,
  ref: { kind: "card" as const, instanceId: id as InstanceId },
});

function choiceOf(overrides: Partial<PendingChoice> & { readonly prompt?: ChoicePrompt }): PendingChoice {
  return {
    choiceId: "c1" as ChoiceId,
    playerId: "p1" as PlayerId,
    prompt: { kind: "chooseTarget", slot: "target", abilityId: null },
    minSelections: 1,
    maxSelections: 1,
    options: [option("minion-1")],
    frameId: "f1" as FrameId,
    ordered: false,
    soleDecider: false,
    authority: "player",
    ...overrides,
  } as PendingChoice;
}

describe("soleMandatoryTargetOf", () => {
  test("one mandatory target is picked", () => {
    expect(soleMandatoryTargetOf(choiceOf({}), true)).toBe("minion-1");
  });

  test("one target but optional (a may or up-to pick) is asked", () => {
    expect(soleMandatoryTargetOf(choiceOf({ minSelections: 0 }), true)).toBeNull();
  });

  test("two targets are asked", () => {
    expect(soleMandatoryTargetOf(choiceOf({ options: [option("a"), option("b")] }), true)).toBeNull();
  });

  test("another seat's decision is not answered here", () => {
    expect(soleMandatoryTargetOf(choiceOf({}), false)).toBeNull();
  });

  test("a search is asked", () => {
    const search = choiceOf({ prompt: { kind: "chooseCards", slot: "found" } });
    expect(soleMandatoryTargetOf(search, true)).toBeNull();
  });

  test("a payment's discard, a damage split and an order are asked", () => {
    const slot = (name: string) => choiceOf({ prompt: { kind: "chooseTarget", slot: name, abilityId: null } });
    expect(soleMandatoryTargetOf(slot("discard"), true)).toBeNull();
    expect(soleMandatoryTargetOf(slot("assignDamage"), true)).toBeNull();
    expect(soleMandatoryTargetOf(choiceOf({ ordered: true }), true)).toBeNull();
  });

  test("a decision made for the encounter side is left to the villain phase", () => {
    expect(soleMandatoryTargetOf(choiceOf({ authority: "firstPlayerTargets" }), true)).toBeNull();
  });
});

describe("soleMandatoryTargetOf right after a play", () => {
  // The owner's call (2026-12-02, #1135): answered even while Back out would show; Undo still takes it back.
  test("a mandatory single target is picked even when the play could still be backed out", () => {
    expect(soleMandatoryTargetOf(choiceOf({}), true)).toBe("minion-1");
  });
});
