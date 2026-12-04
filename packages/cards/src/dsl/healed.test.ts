/**
 * Issue #1165: `on.healed(who, { atLeast })`, "after X heals N or more damage", a response to `healDamage` reading the
 * damage actually healed. Community pack `the-thing-dh`, Ever-Lovin' Blue-Eyed Thing. The engine's
 * `healed-response.test.ts` drives it through a basic recovery and a heal effect.
 */

import { describe, expect, it } from "vitest";
import { after, on, response } from "./abilities.js";
import { giveTough } from "./effects.js";
import { validateDefinition } from "./validate.js";
import { YOUR_IDENTITY, yourIdentity } from "./values.js";

describe("issue #1165 `on.healed`", () => {
  it("Ever-Lovin' Blue-Eyed Thing's shape: after you heal 4 or more from your identity, give it a tough status card", () => {
    const definition = response(after.healed(YOUR_IDENTITY, { atLeast: 4, byYou: true }), giveTough(yourIdentity));
    expect(validateDefinition(definition)).toEqual([]);
    expect(definition.trigger).toMatchObject({
      kind: "response",
      on: {
        on: "healDamage",
        targetIs: { categories: ["identity"], controller: "you" },
        requireResults: { amount: 4 },
        playerIs: "controller",
      },
    });
  });

  it("without byYou, anyone's healing (no player scope)", () => {
    expect(on.healed(YOUR_IDENTITY, { atLeast: 4 })).not.toHaveProperty("playerIs");
  });

  it("with no amount, any healing at all (1 or more)", () => {
    expect(on.healed("self")).toEqual({ on: "healDamage", selfIs: "target", requireResults: { amount: 1 } });
  });
});
