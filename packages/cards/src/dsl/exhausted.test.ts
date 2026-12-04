/**
 * Issue #1166: `on.exhausted(who, { byYou })`, "after [you] exhaust X", a response to `cardExhausted`. Community pack
 * `brainstorm-dh`, Brainstorm. The engine's `exhausted-response.test.ts` drives it through an exhaust cost, a basic
 * recovery and an exhaust effect.
 */

import { describe, expect, it } from "vitest";
import { after, on, response } from "./abilities.js";
import { draw } from "./effects.js";
import { validateDefinition } from "./validate.js";

describe("issue #1166 `on.exhausted`", () => {
  it("Brainstorm's shape: after you exhaust Valeria Richards (this identity)", () => {
    const definition = response(after.exhausted("self", { byYou: true }), draw(1));
    expect(validateDefinition(definition)).toEqual([]);
    expect(definition.trigger).toMatchObject({
      kind: "response",
      on: { on: "cardExhausted", selfIs: "target", playerIs: "controller" },
    });
  });

  it("without byYou, anyone's exhaust (no player scope)", () => {
    expect(on.exhausted("self")).toEqual({ on: "cardExhausted", selfIs: "target" });
  });
});
