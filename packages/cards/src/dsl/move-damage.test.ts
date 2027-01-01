/** `moveDamage` (#1827): the DSL wrapper of the engine effect, its `bind` and its refusals. */

import { describe, expect, it } from "vitest";
import { heroAction } from "./abilities.js";
import { chooseTarget, draw, ifThen, moveDamage } from "./effects.js";
import { validateDefinition } from "./validate.js";
import { chosen, each, query, self, theVillain, varAtLeast, varOf, yourIdentity } from "./values.js";

describe("moveDamage", () => {
  it("names both ends as the (attack) move does, and moves all the damage with no amount", () => {
    expect(moveDamage(yourIdentity, theVillain)).toEqual({
      kind: "moveDamage",
      moveDamageFrom: yourIdentity,
      target: theVillain,
    });
  });

  it("its bind reads back the damage moved and what it did", () => {
    const definition = heroAction(
      chooseTarget("from", query("character")),
      moveDamage(chosen("from"), theVillain, { amount: 1, bind: "moved" }),
      ifThen(varAtLeast("moved.amount"), [draw(varOf("moved.dealt.amount"))]),
    );
    expect(validateDefinition(definition)).toEqual([]);
  });

  it("refuses a move from a character to itself (RRG 1.8 'Move', p. 30)", () => {
    expect(validateDefinition(heroAction(moveDamage(self, self, { amount: 1 })))).toEqual([
      "moveDamage: the damage is moved from a character to that same character",
    ]);
  });

  it("refuses an end that names several characters: a move has one of each", () => {
    const several = [
      "moveDamage: damage moves from one character to one other; choose each with chooseTarget, not each(...)",
    ];
    expect(validateDefinition(heroAction(moveDamage(yourIdentity, each(query("enemy")))))).toEqual(several);
    expect(validateDefinition(heroAction(moveDamage(each(query("ally")), theVillain)))).toEqual(several);
  });
});
