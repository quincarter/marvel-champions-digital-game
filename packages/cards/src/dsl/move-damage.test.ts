/** `moveDamage` (#1827): the DSL wrapper of the engine effect, its `bind` and its refusals. */

import type { EffectSpec } from "@mc/engine";
import { describe, expect, it } from "vitest";
import { heroAction } from "./abilities.js";
import { attack, chooseTarget, dealDamage, draw, ifThen, moveDamage } from "./effects.js";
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

  it("refuses a move to an enemy in an (attack) ability, whose attack moves it; one to a friendly character is fine", () => {
    const problem =
      "moveDamage: damage an (attack) ability moves to an enemy is its attack's; use attack(n, enemy, { moveDamageFrom })";
    const attackWith = (...effects: EffectSpec[]) => validateDefinition(heroAction({ label: "attack" }, ...effects));
    expect(attackWith(moveDamage(yourIdentity, theVillain, { amount: 2 }))).toEqual([problem]);
    const chosenMove = moveDamage(yourIdentity, chosen("to"), { amount: 2 });
    expect(attackWith(chooseTarget("to", query("character")), chosenMove)).toEqual([problem]);
    expect(attackWith(dealDamage(1, theVillain), chooseTarget("to", query("ally")), chosenMove)).toEqual([]);
    expect(attackWith(attack(2, theVillain, { moveDamageFrom: yourIdentity }))).toEqual([]);
  });

  it("refuses each(...) for either end of an attack that moves its damage", () => {
    const several = [
      "attack: with moveDamageFrom, damage moves from one character to one enemy; choose each with chooseTarget, not each(...)",
    ];
    const attackOn = (target: Parameters<typeof attack>[1], moveDamageFrom: Parameters<typeof attack>[1]) =>
      validateDefinition(heroAction({ label: "attack" }, attack(1, target, { moveDamageFrom })));
    expect(attackOn(each(query("enemy")), yourIdentity)).toEqual(several);
    expect(attackOn(theVillain, each(query("ally")))).toEqual(several);
  });

  it("refuses an end that names several characters: a move has one of each", () => {
    const several = [
      "moveDamage: damage moves from one character to one other; choose each with chooseTarget, not each(...)",
    ];
    expect(validateDefinition(heroAction(moveDamage(yourIdentity, each(query("enemy")))))).toEqual(several);
    expect(validateDefinition(heroAction(moveDamage(each(query("ally")), theVillain)))).toEqual(several);
  });
});
