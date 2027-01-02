/** `moveDamage` (#1827): the DSL wrapper of the engine effect, its `bind` and its refusals. */

import type { EffectSpec } from "@mc/engine";
import { describe, expect, it } from "vitest";
import { exhaustCardsCost, heroAction } from "./abilities.js";
import { andThen, attack, chooseOne, chooseTarget, dealDamage, draw, ifThen, moveDamage, option } from "./effects.js";
import { validateDefinition } from "./validate.js";
import {
  chosen,
  controllerOf,
  each,
  eachPlayer,
  engagedPlayerOf,
  identityOf,
  query,
  self,
  theVillain,
  varAtLeast,
  varOf,
  you,
  yourIdentity,
} from "./values.js";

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
    // After a "then" too.
    expect(validateDefinition(heroAction(draw(1), andThen(moveDamage(self, self, { amount: 1 }))))).toEqual([
      "moveDamage: the damage is moved from a character to that same character",
    ]);
  });

  it("refuses a move written as the cost, an option's and an attack's included", () => {
    const problem = "costEffects: a move of damage cannot be a cost; write it as part of the effect";
    const moving = moveDamage(yourIdentity, theVillain, { amount: 2 });
    expect(validateDefinition(heroAction({ costEffects: 1 }, moving, draw(1)))).toEqual([problem]);
    expect(validateDefinition(heroAction({ costEffects: 1 }, draw(1), moving))).toEqual([]);
    const attacking = attack(2, theVillain, { moveDamageFrom: yourIdentity });
    expect(validateDefinition(heroAction({ label: "attack", costEffects: 1 }, attacking, draw(1)))).toEqual([problem]);
    const choosing = (...effects: EffectSpec[]) =>
      validateDefinition(heroAction(chooseOne(option("Move", effects, { costEffects: 1 }), option("Draw", [draw(1)]))));
    expect(choosing(moving, draw(1))).toEqual([problem]);
    expect(choosing(draw(1), moving)).toEqual([]);
  });

  it("leaves the older checks as they were: an installed pack's attack after a 'then' still loads", () => {
    expect(validateDefinition(heroAction(draw(1), andThen(attack(2, theVillain))))).toEqual([]);
  });

  it("refuses a move to an enemy in an (attack) ability, whose attack moves it; one to a friendly character is fine", () => {
    const problem =
      "moveDamage: damage an (attack) ability moves to an enemy is its attack's; use attack(n, enemy, { moveDamageFrom })";
    const attackWith = (...effects: EffectSpec[]) => validateDefinition(heroAction({ label: "attack" }, ...effects));
    expect(attackWith(moveDamage(yourIdentity, theVillain, { amount: 2 }))).toEqual([problem]);
    const chosenMove = moveDamage(yourIdentity, chosen("to"), { amount: 2 });
    expect(attackWith(chooseTarget("to", query("character")), chosenMove)).toEqual([problem]);
    expect(attackWith(dealDamage(1, theVillain), chooseTarget("to", query("ally")), chosenMove)).toEqual([]);
    // "Exhaust an ally you control → deal 2 damage to the villain and move 1 damage from your hero to that ally."
    const payingWith = (category: "ally" | "character") =>
      validateDefinition(
        heroAction(
          { label: "attack", cost: exhaustCardsCost(query(category), { slot: "to" }) },
          dealDamage(2, theVillain),
          chosenMove,
        ),
      );
    expect(payingWith("ally")).toEqual([]);
    expect(payingWith("character")).toEqual([problem]);
    expect(attackWith(attack(2, theVillain, { moveDamageFrom: yourIdentity }))).toEqual([]);
  });

  it("refuses each(...) for either end of an attack that moves its damage", () => {
    const several = [
      "attack: with moveDamageFrom, damage moves from one character to one enemy; choose one of each with chooseTarget",
    ];
    const attackOn = (target: Parameters<typeof attack>[1], moveDamageFrom: Parameters<typeof attack>[1]) =>
      validateDefinition(heroAction({ label: "attack" }, attack(1, target, { moveDamageFrom })));
    expect(attackOn(each(query("enemy")), yourIdentity)).toEqual(several);
    expect(attackOn(theVillain, each(query("ally")))).toEqual(several);
    const two = chooseTarget("two", query("ally"), { count: 2 });
    const fromTwo = attack(1, theVillain, { moveDamageFrom: chosen("two") });
    expect(validateDefinition(heroAction({ label: "attack" }, two, fromTwo))).toEqual(several);
  });

  it("refuses the identity of several players: a move has one of each", () => {
    const from = (player: Parameters<typeof identityOf>[0]) =>
      validateDefinition(heroAction({}, moveDamage(identityOf(player), theVillain, { amount: 1 })));
    expect(from(you)).toEqual([]);
    const several = ["moveDamage: damage moves from one character to one other; choose one of each with chooseTarget"];
    expect(from(eachPlayer)).toEqual(several);
    // The players of several cards, too.
    expect(from(controllerOf(each(query("ally"))))).toEqual(several);
    expect(from(engagedPlayerOf(each(query("minion"))))).toEqual(several);
    expect(from(controllerOf(self))).toEqual([]);
    const ofChosen = (count: number) =>
      validateDefinition(
        heroAction(
          chooseTarget("ally", query("ally"), { count }),
          moveDamage(identityOf(controllerOf(chosen("ally"))), theVillain, { amount: 1 }),
        ),
      );
    expect(ofChosen(2)).toEqual(several);
    expect(ofChosen(1)).toEqual([]);
  });

  it("refuses an end that names several characters: a move has one of each", () => {
    const several = ["moveDamage: damage moves from one character to one other; choose one of each with chooseTarget"];
    expect(validateDefinition(heroAction(moveDamage(yourIdentity, each(query("enemy")))))).toEqual(several);
    expect(validateDefinition(heroAction(moveDamage(each(query("ally")), theVillain)))).toEqual(several);
    const moving = moveDamage(chosen("from"), theVillain, { amount: 1 });
    const choosing = (count: number) => chooseTarget("from", query("ally"), { count });
    expect(validateDefinition(heroAction(choosing(2), moving))).toEqual(several);
    expect(validateDefinition(heroAction(choosing(1), moving))).toEqual([]);
    const paying = (max: number) => exhaustCardsCost(query("ally"), { slot: "from", max });
    expect(validateDefinition(heroAction({ cost: paying(2) }, moving))).toEqual(several);
    expect(validateDefinition(heroAction({ cost: paying(1) }, moving))).toEqual([]);
  });
});
