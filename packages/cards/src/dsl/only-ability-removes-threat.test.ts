/**
 * Issue #1168: "Threat can only be removed from this scheme by Brainstorm's 'String Theory' ability."
 * `onlyAbilityRemovesThreat` is `RuleSpec threatCannotBeRemoved.exceptAbility`
 * (`threat-cannot-be-removed-except-ability.test.ts` in the engine drives it).
 */

import { describe, expect, it } from "vitest";
import { onlyAbilityRemovesThreat } from "./abilities.js";

describe("#1168 threat removable only by one named ability", () => {
  it("names the scheme and the ability id", () => {
    expect(onlyAbilityRemovesThreat({ self: true }, "brainstorm.string-theory")).toEqual({
      rules: [{ kind: "threatCannotBeRemoved", target: { self: true }, exceptAbility: "brainstorm.string-theory" }],
    });
  });
});
