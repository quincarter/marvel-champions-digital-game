/** The state digest a replay file keeps: what is in it decides whether an older file still matches (#1655). */
import type { GameState } from "@mc/engine";
import { expect, test } from "vitest";
import { replayChecksum } from "./replay-file.js";

const withFrame = (frame: object) => replayChecksum({ round: 1, stack: [frame] } as unknown as GameState);

test("the card kept only for the log to name leaves the digest as files written before it have it", () => {
  const old = { kind: "event", preventAllTargets: ["i1"] };
  expect(withFrame({ ...old, preventAllBy: ["i2"] })).toBe(withFrame(old));
  expect(withFrame({ ...old, preventAllTargets: ["i3"] })).not.toBe(withFrame(old));
});

test("the mark that a search's options are copies of one card leaves the digest as it was (#1677)", () => {
  const withPrompt = (prompt: object) => replayChecksum({ pendingChoice: { prompt } } as unknown as GameState);
  const old = { kind: "chooseCards", slot: "found" };
  expect(withPrompt({ ...old, sameCopies: true })).toBe(withPrompt(old));
  expect(withPrompt({ ...old, ownHand: true })).not.toBe(withPrompt(old));
});

const prompted = (prompt: object, more: object = {}) =>
  replayChecksum({ ...more, pendingChoice: { prompt } } as unknown as GameState);

test.each([
  ["a pick from hand's purpose", { kind: "chooseCards", slot: "discard" }, { purpose: "discard" }],
  ["a discard's purpose", { kind: "chooseTarget", slot: "discard", abilityId: null }, { purpose: "discard" }],
  [
    "a discard from the player's own hand",
    { kind: "chooseTarget", slot: "discard", abilityId: null },
    { ownHand: true },
  ],
  ["a pick from hand that pays a cost", { kind: "chooseCards", slot: "discard", purpose: "discard" }, { cost: true }],
  [
    "a discard that pays a cost",
    { kind: "chooseTarget", slot: "discard", abilityId: null },
    { purpose: "discard", cost: true },
  ],
  [
    "the fewest cards a cost takes",
    { kind: "chooseCostCards", slot: "discard", mode: "discardFromHand" },
    { atLeast: 2 },
  ],
])("%s leaves the digest as files written before it have it (#659)", (_name, old, added) => {
  expect(prompted({ ...old, ...added })).toBe(prompted(old));
});

test("the same key names anywhere else still change the digest (#659)", () => {
  const prompt = { kind: "chooseTarget", slot: "x", abilityId: null };
  const rules = (effect: object) => prompted(prompt, { stack: [{ kind: "effects", effects: [effect] }] });
  expect(rules({ kind: "if", atLeast: 2 })).not.toBe(rules({ kind: "if", atLeast: 1 }));
  expect(rules({ kind: "chooseCards", purpose: "discard" })).not.toBe(rules({ kind: "chooseCards" }));
  // A field of another kind of prompt is not this one's to drop.
  expect(prompted({ ...prompt, atLeast: 2 })).not.toBe(prompted(prompt));
  expect(prompted({ kind: "chooseCards", slot: "x", ownHand: true })).not.toBe(
    prompted({ kind: "chooseCards", slot: "x" }),
  );
});
