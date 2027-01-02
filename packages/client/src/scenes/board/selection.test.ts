import type { InstanceId } from "@mc/engine";
import { describe, expect, test } from "vitest";
import {
  answersOnTable,
  focusKey,
  identityNotesIn,
  sharedEdge,
  tapAnswersFor,
  targetingSourceOf,
  type Selection,
} from "./selection.js";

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

describe("sharedEdge", () => {
  test("a card that can be aimed at is gold on the looser tables, and red on the classic one", () => {
    const on = (looseCards: boolean, id: InstanceId) =>
      sharedEdge({ looseCards, controller: { selection: targeting(stone) } }, id);
    expect(on(true, stone)).toBe("aimed");
    expect(on(false, stone)).toBe("selected");
    expect(on(true, hero)).toBe("unavailable");
  });
});

describe("answersOnTable", () => {
  test("only a question answered by pressing a card on the table takes one", () => {
    expect(answersOnTable(targeting(stone), stone)).toBe(true);
    expect(answersOnTable(targeting(hero), stone)).toBe(false);
    // These leave every card as it is, yet their answers are a player or the bar's buttons.
    for (const kind of ["idle", "choosingController", "choosingForm", "choosingCostSelection", "choosingCostHelp"])
      expect(answersOnTable({ kind } as unknown as Selection, stone)).toBe(false);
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

test("targetingSourceOf names the character aiming, and nobody while nothing is aimed", () => {
  const attack = { kind: "targeting", action: { action: { kind: "basicAttack", instanceId: hero }, targets: [stone] } };
  expect(targetingSourceOf(attack as unknown as Selection)).toBe(hero);
  expect(targetingSourceOf({ kind: "idle" })).toBeNull();
});
