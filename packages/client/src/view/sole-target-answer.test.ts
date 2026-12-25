import { describe, expect, test } from "vitest";
import type { ChoiceId, ChoicePrompt, FrameId, InstanceId, PendingChoice, PlayerId } from "@mc/engine";
import {
  SoleTargetMemory,
  decideSoleTargetAnswer,
  sameCopyAnswerOf,
  soleMandatoryTargetOf,
  type SoleTargetSituation,
} from "./sole-target-answer.js";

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

describe("SoleTargetMemory", () => {
  test("an answered choice is remembered", () => {
    const memory = new SoleTargetMemory();
    memory.remember("c12", 5);
    expect(memory.has("c12")).toBe(true);
    expect(memory.has("c13")).toBe(false);
  });

  test("an id reused after Undo rewinds past the answer is a new choice", () => {
    const memory = new SoleTargetMemory();
    memory.remember("c12", 5);
    memory.rewoundTo(3);
    expect(memory.has("c12")).toBe(false);
  });

  test("a rewind that stays after the answer keeps it", () => {
    const memory = new SoleTargetMemory();
    memory.remember("c12", 5);
    memory.rewoundTo(6);
    expect(memory.has("c12")).toBe(true);
  });

  test("Undo landing on the same question keeps it answered, so the sheet opens instead of a loop", () => {
    const memory = new SoleTargetMemory();
    memory.remember("c12", 5);
    memory.rewoundTo(5);
    expect(memory.has("c12")).toBe(true);
  });
});

describe("decideSoleTargetAnswer", () => {
  const idle: SoleTargetSituation = {
    leaving: false,
    villainPhaseOpen: false,
    replay: false,
    busy: false,
    local: true,
    remembered: false,
  };
  const decide = (over: Partial<SoleTargetSituation>) => decideSoleTargetAnswer(choiceOf({}), { ...idle, ...over });

  test("an idle local sole target is answered", () => {
    expect(decide({})).toEqual({ kind: "answer", optionId: "minion-1" });
  });

  test("nothing is sent while the board is being left or replaying", () => {
    expect(decide({ leaving: true })).toEqual({ kind: "hold" });
    expect(decide({ replay: true })).toEqual({ kind: "hold" });
  });

  test("the open villain-phase walkthrough leaves the choice to the sheet", () => {
    expect(decide({ villainPhaseOpen: true })).toEqual({ kind: "manual" });
  });

  test("a busy store waits and does not answer", () => {
    expect(decide({ busy: true })).toEqual({ kind: "wait" });
  });

  test("a remembered (answered or refused) choice opens the sheet", () => {
    expect(decide({ remembered: true })).toEqual({ kind: "manual" });
  });

  test("a known answer (the Merc's talked, Q50) is sent for a local choice, with the villain phase open too", () => {
    const talk = choiceOf({
      prompt: { kind: "reportFact", fact: "talkedThisPhase", answer: "yesNo" },
      options: [option("yes"), option("no")],
    });
    expect(decideSoleTargetAnswer(talk, { ...idle, knownAnswer: "yes" })).toEqual({ kind: "answer", optionId: "yes" });
    expect(decideSoleTargetAnswer(talk, { ...idle, knownAnswer: "yes", villainPhaseOpen: true })).toEqual({
      kind: "answer",
      optionId: "yes",
    });
    expect(decideSoleTargetAnswer(talk, { ...idle, knownAnswer: "yes", local: false })).toEqual({ kind: "manual" });
    expect(decideSoleTargetAnswer(talk, { ...idle, knownAnswer: null })).toEqual({ kind: "manual" });
  });

  test("a choice that is not a sole target is never waited on", () => {
    const two = choiceOf({ options: [option("a"), option("b")] });
    expect(decideSoleTargetAnswer(two, { ...idle, busy: true })).toEqual({ kind: "manual" });
    expect(decide({ local: false, busy: true })).toEqual({ kind: "manual" });
  });
});

describe("a search that finds only copies of one card (#1677)", () => {
  const copies = (overrides: Partial<PendingChoice> = {}, sameCopies = true) =>
    choiceOf({
      prompt: { kind: "chooseCards", slot: "besieger", ...(sameCopies ? { sameCopies: true as const } : {}) },
      options: [option("a"), option("b"), option("c")],
      ...overrides,
    });
  const situation: SoleTargetSituation = {
    leaving: false,
    replay: false,
    villainPhaseOpen: true,
    busy: false,
    local: true,
    remembered: false,
  };

  test("is answered with the first copy, also while the villain phase is on show", () => {
    expect(decideSoleTargetAnswer(copies(), situation)).toEqual({ kind: "answer", optionId: "a" });
  });

  test("is asked when the cards differ, when another seat searches, or when more or fewer than one may be taken", () => {
    expect(sameCopyAnswerOf(copies({}, false), true)).toBeNull();
    expect(sameCopyAnswerOf(copies(), false)).toBeNull();
    expect(sameCopyAnswerOf(copies({ minSelections: 0 }), true)).toBeNull();
    expect(sameCopyAnswerOf(copies({ maxSelections: 2 }), true)).toBeNull();
  });
});
