/**
 * `discard(target, { bind })` and `discardFromHand(n, player, { bind })` ("If no ally was discarded this way", Incited
 * Conflict, community pack Namor): the DSL surface and the validator. The engine's behavior is tested in
 * `packages/engine/src/discard-bind.test.ts`.
 */

import { describe, expect, it } from "vitest";
import { action } from "./abilities.js";
import { discard, discardFromHand, draw, ifThen } from "./effects.js";
import { validateDefinition } from "./validate.js";
import { each, not, query, varAtLeast, varOf } from "./values.js";

// "If no ally was discarded this way", after an ally-only discard: the count (a converted minion is a minion again once
// discarded, so the bound card's type is no test).
const noAlly = not(varAtLeast("gone.count"));

describe("discard bind", () => {
  it("builds the bind on both effects, and only when given", () => {
    expect(discard(each(query("ally")), { bind: "gone" })).toMatchObject({ kind: "discardFromPlay", bind: "gone" });
    expect(discard(each(query("ally")))).not.toHaveProperty("bind");
    expect(discardFromHand(1, undefined, { bind: "gone" })).toMatchObject({ kind: "discardFromHand", bind: "gone" });
    expect(discardFromHand(1)).not.toHaveProperty("bind");
  });

  it("its slot and count are in scope for the effects after it", () => {
    for (const discarding of [
      discard(each(query("ally")), { bind: "gone" }),
      discardFromHand(1, undefined, { bind: "gone" }),
    ])
      expect(validateDefinition(action(discarding, ifThen(noAlly, draw(varOf("gone.count")))))).toEqual([]);
  });

  it("without a bind, reading the slot is refused", () => {
    expect(validateDefinition(action(discard(each(query("ally"))), ifThen(noAlly, draw(1))))).not.toEqual([]);
  });

  it("a defeat with a bind is refused: a defeat binds nothing", () => {
    const defeat = { kind: "discardFromPlay", target: each(query("ally")), defeated: true, bind: "gone" } as const;
    const problems = validateDefinition(action(defeat));
    expect(problems.some((problem) => problem.includes("a defeat binds nothing"))).toBe(true);
    // And the effects after it cannot read the slot.
    expect(validateDefinition(action(defeat, ifThen(noAlly, draw(1)))).length).toBeGreaterThan(problems.length);
  });
});
