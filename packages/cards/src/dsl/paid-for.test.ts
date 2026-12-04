/**
 * Issue #1175: `on.youPaidFor(query, { using })`, "after you pay for an event using a [energy] resource", a response to
 * `cardPaidFor`. Community pack `namor-ody`, Neptune's Trident. The engine's `card-paid-for.test.ts` drives it.
 */

import { describe, expect, it } from "vitest";
import { after, on, response } from "./abilities.js";
import { draw } from "./effects.js";
import { validateDefinition } from "./validate.js";
import { query } from "./values.js";

describe("issue #1175 `on.youPaidFor`", () => {
  it("Neptune's Trident's shape: after you pay for an event using an [energy] resource", () => {
    const definition = response(after.youPaidFor(query("event"), { using: "energy" }), draw(1));
    expect(validateDefinition(definition)).toEqual([]);
    expect(definition.trigger).toMatchObject({
      kind: "response",
      on: { on: "cardPaidFor", targetIs: { categories: ["event"] }, playerIs: "controller", paidUsing: "energy" },
    });
  });

  it("without `using`, any payment for the card", () => {
    expect(on.youPaidFor(query("event"))).toEqual({
      on: "cardPaidFor",
      targetIs: { categories: ["event"] },
      playerIs: "controller",
    });
  });
});
