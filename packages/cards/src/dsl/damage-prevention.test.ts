/**
 * Issue #1170: `preventsAttackDamageAtMost(n, { while })` (The Maker, community pack `brainstorm-dh`), and issue #1180:
 * `on.damagePrevented({ to, source, atLeast })` (The Iron Mage, `infamous-iron-man-aqt`). The engine's
 * `damage-prevented-total.test.ts` drives both.
 */

import { describe, expect, it } from "vitest";
import { constant, on, preventsAttackDamageAtMost, response } from "./abilities.js";
import { draw } from "./effects.js";
import { validateDefinition } from "./validate.js";
import { eventAmount, hasStatus, query, self, YOUR_IDENTITY } from "./values.js";

describe("issue #1170 `preventsAttackDamageAtMost`", () => {
  it("The Maker's shape: 3 or less from an attack, while he has a tough status card, on this card by default", () => {
    const definition = constant(preventsAttackDamageAtMost(3, { while: hasStatus(self, "tough") }));
    expect(validateDefinition(definition)).toEqual([]);
    expect(definition.trigger).toMatchObject({
      kind: "constant",
      rules: [
        {
          kind: "preventAttackDamageAtMost",
          target: { self: true },
          amount: 3,
          while: { kind: "hasStatus", status: "tough" },
        },
      ],
    });
  });
});

describe("issue #1180 `on.damagePrevented`", () => {
  it("The Iron Mage's shape: damage prevented on your identity, X the amount", () => {
    const definition = response(on.damagePrevented({ to: YOUR_IDENTITY }), draw(eventAmount));
    expect(validateDefinition(definition)).toEqual([]);
    expect(definition.trigger).toMatchObject({
      kind: "response",
      on: { on: "damageTotalPrevented", targetIs: { categories: ["identity"], controller: "you" } },
    });
  });

  it("the source and amount filters", () => {
    expect(on.damagePrevented({ to: "self", source: query("enemy"), atLeast: 2 })).toEqual({
      on: "damageTotalPrevented",
      selfIs: "target",
      sourceIs: { categories: ["enemy"] },
      eventAtLeast: { amount: 2 },
    });
    expect(on.damagePrevented()).toEqual({ on: "damageTotalPrevented" });
  });
});
