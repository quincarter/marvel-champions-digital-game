import type { InstanceId } from "@mc/engine";
import { describe, expect, test } from "vitest";
import type { FocusTarget } from "./focus.js";
import { QuestionRing } from "./question-ring.js";
import { INLINE_ARM_MS } from "./villain-walkthrough.js";

const card = (id: string): FocusTarget => ({ kind: "card", instanceId: id as InstanceId });
const at = (focus: FocusTarget | null, resting: string | null = null) => ({
  focus,
  resting: resting as InstanceId | null,
});

describe("the ring around a question of the table's own", () => {
  test("goes back to where it was, however often the player moved it meanwhile", () => {
    const ring = new QuestionRing();
    expect(ring.follow(false, at(card("hand")), 0)).toBeNull();
    expect(ring.follow(true, at(card("hand")), 0)).toBeNull();
    ring.stepped();
    expect(ring.follow(true, at(card("enemy")), 0)).toBeNull();
    expect(ring.follow(false, at(card("enemy")), 0)?.focus).toEqual(card("hand"));
    expect(ring.takeReturned()).toBe(true);
    expect(ring.takeReturned()).toBe(false);
    // Drawn once more before the command is answered; then the card is gone, and the ring stays on the enemy.
    expect(ring.follow(false, at(card("hand")), 0)).toBeNull();
    expect(ring.otherwise).toEqual(card("enemy"));
    ring.stepped();
    expect(ring.otherwise).toBeNull();
  });

  test("gives a hand card back still lying in the fan", () => {
    const ring = new QuestionRing();
    ring.follow(true, at(card("hand"), "hand"), 0);
    expect(ring.follow(false, at(card("pay"), "pay"), 0)).toEqual(at(card("hand"), "hand"));
  });

  test("a second quick press is not for the stop it was given back to", () => {
    const ring = new QuestionRing();
    ring.follow(true, at(card("attack")), 0);
    ring.follow(false, at(card("enemy")), 1000);
    expect(ring.swallows(card("attack"), 1000 + INLINE_ARM_MS - 1)).toBe(true);
    expect(ring.swallows(card("attack"), 1000 + INLINE_ARM_MS)).toBe(false);
    expect(ring.swallows(card("enemy"), 1000)).toBe(false);
    expect(ring.swallows(card("attack"), 1001, true), "nor is a doubled Enter").toBe(true);
    ring.stepped();
    expect(ring.swallows(card("attack"), 1000)).toBe(false);
  });

  test("the wait starts again once a question over the table is answered", () => {
    const ring = new QuestionRing();
    ring.uncovered(0);
    expect(ring.swallows(card("hand"), 1)).toBe(false);
    ring.moved(card("hand"), 0);
    ring.uncovered(5000);
    expect(ring.swallows(card("hand"), 5001)).toBe(true);
    expect(ring.swallows(card("other"), 5001)).toBe(false);
  });

  test("after B out of a question, A or Enter starts it again at once", () => {
    const ring = new QuestionRing();
    ring.follow(true, { focus: card("attack"), resting: null }, 0);
    ring.backingOut();
    expect(ring.follow(false, { focus: card("enemy"), resting: null }, 1000)?.focus).toEqual(card("attack"));
    expect(ring.swallows(card("attack"), 1001)).toBe(false);
    expect(ring.swallows(card("attack"), 1001, true)).toBe(false);
  });

  test("a key is free to answer a question at once", () => {
    const ring = new QuestionRing();
    ring.moved(card("answer"), 0);
    expect(ring.swallows(card("answer"), 1)).toBe(true);
    expect(ring.swallows(card("answer"), 1, true)).toBe(false);
  });

  test("a ring that never moved takes the next press at once", () => {
    const ring = new QuestionRing();
    ring.follow(true, at(card("hand")), 0);
    ring.follow(false, at(card("hand")), 0);
    expect(ring.swallows(card("hand"), 0)).toBe(false);
    expect(ring.takeReturned()).toBe(false);
  });

  test("a new turn owes nothing to a question the last one left open", () => {
    const ring = new QuestionRing();
    ring.follow(true, at(card("old")), 0);
    ring.reset();
    expect(ring.follow(false, at(card("first")), 0)).toBeNull();
  });
});
