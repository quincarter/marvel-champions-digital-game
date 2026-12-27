import type { InstanceId } from "@mc/engine";
import { describe, expect, test } from "vitest";
import { focusKey, identityNotesIn, tapAnswersFor, type Selection } from "./selection.js";

const [stone, hero] = ["stone", "hero"] as InstanceId[] as [InstanceId, InstanceId];
const targeting = (...targets: InstanceId[]): Selection =>
  ({ kind: "targeting", action: { targets } }) as unknown as Selection;

describe("a tap on a card pictured over its host (issue #1655)", () => {
  test("opens the card itself with no mode open", () => {
    expect(tapAnswersFor({ kind: "idle" }, stone, hero)).toBe(stone);
  });

  test("aims at the host when only the host is a target", () => {
    expect(tapAnswersFor(targeting(hero), stone, hero)).toBe(hero);
  });

  test("picks the hero's player when a player is asked for", () => {
    expect(tapAnswersFor({ kind: "choosingController" } as Selection, stone, hero)).toBe(hero);
  });

  test("aims at the card when it is a target, or when neither is", () => {
    expect(tapAnswersFor(targeting(stone, hero), stone, hero)).toBe(stone);
    expect(tapAnswersFor(targeting(), stone, hero)).toBe(stone);
  });
});

describe("identityNotesIn", () => {
  it('finds the identity behind the key its "+N" is stored under', () => {
    const instanceId = "c7" as InstanceId;
    const stored = [focusKey({ kind: "handSort" }), focusKey({ kind: "identityNotes", instanceId })];
    expect(identityNotesIn(stored)).toBe(instanceId);
    expect(identityNotesIn([focusKey({ kind: "handSort" })])).toBeNull();
  });
});
