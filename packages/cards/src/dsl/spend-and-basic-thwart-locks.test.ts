/**
 * Issue #1174's builders: `cannotSpendCards` ("You cannot spend cards with a printed [wild] resource", Restrained
 * Wild Side) and `cannotMakeBasicThwarts` / `cannotThwart(..., { basicOnly })` ("Attached character cannot use basic
 * powers", Bound). The engine's `cannot-spend-cards.test.ts` and `cannot-thwart-basic-only.test.ts` drive the data.
 */

import { describe, expect, it } from "vitest";
import { cannotMakeBasicThwarts, cannotSpendCards, cannotThwart, constant } from "./abilities.js";
import { validateDefinition } from "./validate.js";
import { you } from "./values.js";

describe("`cannotSpendCards`", () => {
  it("emits the rule for the player and the cards, and validates", () => {
    expect(cannotSpendCards(you, { printedResource: "wild" })).toEqual({
      rules: [{ kind: "cannotSpendCards", player: { kind: "controller" }, cards: { printedResource: "wild" } }],
    });
    expect(validateDefinition(constant(cannotSpendCards(you, { printedResource: "wild" })))).toEqual([]);
  });
});

describe("`cannotMakeBasicThwarts`", () => {
  it("defaults to the card this one is attached to, basic thwarts only, and validates", () => {
    expect(cannotMakeBasicThwarts()).toEqual({
      rules: [{ kind: "cannotThwart", thwarter: { hostOfSelf: true }, basicOnly: true }],
    });
    expect(validateDefinition(constant(cannotMakeBasicThwarts()))).toEqual([]);
  });

  it("`cannotThwart` takes `basicOnly` too", () => {
    expect(cannotThwart(you, { basicOnly: true }).rules?.[0]).toEqual({
      kind: "cannotThwart",
      player: { kind: "controller" },
      basicOnly: true,
    });
    expect(cannotThwart(you).rules?.[0]).not.toHaveProperty("basicOnly");
  });
});
