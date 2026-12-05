/**
 * The DSL builders for three engine primitives a custom-content hero needs before any base card uses them (Agile X,
 * "the last card you played this round", a per-player blank), and `ENGINE_ONLY_DSL_EXAMPLES`, the definitions the mod
 * SDK walks with the base registry so a pack using them is not refused (docs/custom-content-packs.md §6, §11.2).
 */

import { describe, expect, it } from "vitest";
import { trait } from "@mc/content";
import type { AbilityDefinition } from "@mc/engine";
import {
  activatesBeforeVillain,
  agile,
  boostIconsCount,
  cannotBeAttachedUnlessInPlay,
  cannotHaveStatus,
  constant,
  doubleStat,
  ignoreBoostAbilities,
  minDamageTaken,
  multiplyStat,
  on,
  resourcesGeneratedAsWild,
  setAsideDestination,
  special,
  spendWithKeyword,
  statCannotExceed,
  tagged,
  upgradesCannotBeRemoved,
  VILLAIN_OR_VILLAINOUS,
} from "./abilities.js";
import {
  attack,
  attacksDealAdditionalDamageUntil,
  cancelBoostedActivation,
  blankTextBoxForPlayers,
  blankTextBoxUntil,
  cards,
  doubleNextCardSpent,
  draw,
  enemyActivates,
  findCard,
  loseKeywordUntil,
  loseTraitUntil,
  moveCards,
  putIntoPlayFacedown,
  replaceNextVillainPhaseWithPlayerPhase,
  resolveOneTagged,
  resolveTagged,
  scenarioArea,
  selectCards,
  topOfDeck,
} from "./effects.js";
import { ENGINE_ONLY_DSL_EXAMPLES, engineOnlyDslProblems } from "./engine-only-features.js";
import { validateDefinition } from "./validate.js";
// #1199, #1200.
import { useAtkInsteadOfThw } from "./effects.js";
// #1171.
import { increaseAmount } from "./effects.js";
import { encounterDeckCount, scenarioDeckCountOf } from "./values.js";
// #1216, #1219.
import { discardFacedownBoostCards } from "./effects.js";
import { boostCardsOf } from "./values.js";
// #1217, #1218.
import { yourIdentity } from "./values.js";
// #1221.
import { dealDamage, thwartAScheme } from "./effects.js";
// #1230.
import { eventPaidAmount } from "./values.js";
// #1208.
import { addCounters, afterThatCardPlayed } from "./effects.js";
import { eventTarget } from "./values.js";
// Campaign obligations kept in the villain's area (#1198).
import { defeatedWithoutThreat } from "./abilities.js";
import { putIntoPlay } from "./effects.js";
import {
  chosen,
  each,
  hasTaggedAbility,
  lastPlayedThisRound,
  paidWithOnlyKeyword,
  query,
  self,
  statOf,
  taggedAbilitiesOn,
  thatPlayer,
  you,
  YOUR_IDENTITY,
} from "./values.js";

describe("engine-only DSL primitives", () => {
  it("agile(X) is an attack damage reduction for undefended villain and villainous attacks only", () => {
    const hero = { categories: ["hero"], controller: "you" } as const;
    expect(agile(2, hero)).toEqual({
      rules: [
        {
          kind: "reduceDamageTaken",
          target: hero,
          amount: 2,
          fromAttack: true,
          onlyAttacker: VILLAIN_OR_VILLAINOUS,
          onlyUndefended: true,
        },
      ],
    });
  });

  it("lastPlayedThisRound reads 'you' by default", () => {
    expect(lastPlayedThisRound(query("event"))).toEqual({
      kind: "lastPlayedThisRound",
      player: you,
      cards: { categories: ["event"] },
    });
  });

  it("blankTextBoxForPlayers is a blankTextBox with forPlayers; without it the blank is everyone's", () => {
    expect(blankTextBoxForPlayers(self, thatPlayer, "endOfPhase")).toEqual({
      kind: "blankTextBox",
      target: self,
      until: "endOfPhase",
      forPlayers: thatPlayer,
    });
    expect(blankTextBoxUntil(self, "endOfPhase")).toEqual({ kind: "blankTextBox", target: self, until: "endOfPhase" });
  });

  it("tagged abilities: a Special with a tag, resolved, counted and matched by that tag", () => {
    expect(tagged("pinkBubble", draw(1)).trigger).toEqual({ kind: "special", tag: "pinkBubble" });
    // A flavor bubble: no effects, still a valid definition.
    expect(validateDefinition(tagged("pinkBubble"))).toEqual([]);
    expect(special(draw(1)).trigger).toEqual({ kind: "special" });
    expect(resolveTagged("purpleBubble")).toEqual({ kind: "resolveSpecials", cards: {}, tag: "purpleBubble" });
    expect(resolveOneTagged("pinkBubble", { cards: query("hero"), of: self, bind: "b" })).toEqual({
      kind: "resolveSpecials",
      cards: { categories: ["hero"] },
      tag: "pinkBubble",
      pick: "one",
      of: self,
      bind: "b",
    });
    expect(taggedAbilitiesOn("pinkBubble", { controller: "you" })).toEqual({
      kind: "taggedAbilities",
      tag: "pinkBubble",
      cards: { controller: "you" },
    });
    expect(taggedAbilitiesOn("purpleBubble")).toEqual({ kind: "taggedAbilities", tag: "purpleBubble" });
    expect(hasTaggedAbility("pinkBubble")).toEqual({ hasTaggedAbility: "pinkBubble" });
  });

  it("the validator refuses an empty tag and a tag on a non-Special resolve", () => {
    const emptyTag: AbilityDefinition = { trigger: { kind: "special", tag: "" }, effects: [] };
    expect(validateDefinition(emptyTag)).toContain("tagged ability: the tag is a non-empty name");
    const wrongKind: AbilityDefinition = {
      trigger: { kind: "action" },
      effects: [{ kind: "resolveSpecials", cards: {}, tag: "x", trigger: "boost" }],
    };
    expect(validateDefinition(wrongKind)).toContain(
      'resolveSpecials: `tag` names tagged abilities, which are `trigger: "special"`',
    );
  });

  it("the extra player phase and the lasting losses", () => {
    expect(replaceNextVillainPhaseWithPlayerPhase()).toEqual({ kind: "replaceNextVillainPhaseWithPlayerPhase" });
    expect(loseKeywordUntil({ name: "guard" }, self, "endOfRound")).toEqual({
      kind: "grantKeywordUntil",
      keyword: { name: "guard" },
      target: self,
      until: "endOfRound",
      loses: true,
    });
    expect(loseTraitUntil(trait("Elite"), self, "endOfRound")).toEqual({
      kind: "grantTraitUntil",
      trait: "ELITE",
      target: self,
      until: "endOfRound",
      loses: true,
    });
  });

  it("cards(ref, filter, { random }) picks that many of the named cards at random; the validator refuses 0", () => {
    const yours = each(query("upgrade", { controller: "you" }));
    expect(cards(yours, undefined, { random: 1 })).toEqual({
      kind: "ref",
      ref: yours,
      random: { kind: "const", value: 1 },
    });
    expect(cards(yours)).toEqual({ kind: "ref", ref: yours });
    const zero: AbilityDefinition = {
      trigger: { kind: "action" },
      effects: [selectCards("x", cards(yours, undefined, { random: 0 }))],
    };
    expect(validateDefinition(zero).join(" ")).toMatch(/ref selector's random count/);
  });

  it("Damnation-style scenario areas: facedown moves, random picks, a set-aside redirect", () => {
    expect(moveCards(topOfDeck(1), { scenarioArea: "Damnation" }, undefined, { facedown: true })).toMatchObject({
      kind: "moveCards",
      to: { scenarioArea: "Damnation" },
      facedown: true,
    });
    expect(scenarioArea("Damnation", undefined, { random: 2 })).toEqual({
      kind: "scenarioArea",
      name: "Damnation",
      random: { kind: "const", value: 2 },
    });
    expect(scenarioArea("Damnation")).toEqual({ kind: "scenarioArea", name: "Damnation" });
    expect(setAsideDestination("Damnation", { facedown: true })).toEqual({
      rules: [{ kind: "setAsideDestination", area: "Damnation", facedown: true }],
    });
    const faceupElsewhere: AbilityDefinition = {
      trigger: { kind: "action" },
      effects: [moveCards(topOfDeck(1), "discard", undefined, { facedown: true })],
    };
    expect(validateDefinition(faceupElsewhere).join(" ")).toMatch(/facedown is only for a \{ scenarioArea \}/);
    const zeroPick: AbilityDefinition = {
      trigger: { kind: "action" },
      effects: [moveCards(scenarioArea("Damnation", undefined, { random: 0 }), "deckShuffle")],
    };
    expect(validateDefinition(zeroPick).join(" ")).toMatch(/scenarioArea selector's random count/);
  });

  it("a stat cap: 'Namor's ATK cannot exceed 4' (#1229), a whole number of 0 or more", () => {
    expect(statCannotExceed({ self: true }, "atk", 4)).toEqual({
      rules: [{ kind: "statCannotExceed", stat: "atk", max: 4, target: { self: true } }],
    });
    expect(validateDefinition(constant(statCannotExceed({ self: true }, "atk", 4)))).toEqual([]);
    for (const max of [-1, 2.5, Number.NaN])
      expect(validateDefinition(constant(statCannotExceed({ self: true }, "thw", max))).join(" ")).toMatch(
        /statCannotExceed thw: the cap must be a whole number of 0 or more/,
      );
  });

  it("stat doubling, a damage floor, wild generation and a facedown minion from the discard pile", () => {
    expect(doubleStat("atk", YOUR_IDENTITY)).toEqual({
      rules: [{ kind: "multiplyStat", stat: "atk", factor: 2, target: YOUR_IDENTITY }],
    });
    expect(validateDefinition(constant(multiplyStat("def", 0, YOUR_IDENTITY))).join(" ")).toMatch(
      /factor must be a number above 0/,
    );
    const lasting: AbilityDefinition = {
      trigger: { kind: "action" },
      effects: [
        {
          kind: "applyRuleUntil",
          rule: { kind: "multiplyStat", stat: "atk", factor: -1, target: YOUR_IDENTITY },
          until: "endOfPhase",
        },
      ],
    };
    expect(validateDefinition(lasting).join(" ")).toMatch(/multiplyStat atk: the factor must be a number above 0/);
    expect(on.cardPutIntoScenarioArea("Damnation", { from: "deck", notFromSelf: true })).toEqual({
      on: "cardPutIntoScenarioArea",
      eventIs: { area: "Damnation", from: "deck" },
      sourceIs: { not: { self: true } },
    });
    expect(enemyActivates(self, { boostCards: self })).toMatchObject({ kind: "enemyActivation", boostCards: self });
    const its = statOf({ kind: "slot", slot: "affected" }, "def");
    expect(minDamageTaken(YOUR_IDENTITY, its)).toEqual({
      rules: [{ kind: "minDamageTakenPerAttack", target: YOUR_IDENTITY, amount: its }],
    });
    expect(resourcesGeneratedAsWild(you)).toEqual({ rules: [{ kind: "resourcesGeneratedAsWild", player: you }] });
    const mystic = { kind: "minion", traits: [trait("MYSTIC")] } as const;
    expect(putIntoPlayFacedown(you, mystic, 2, { from: "discard" })).toEqual({
      kind: "putIntoPlayFacedown",
      player: you,
      as: mystic,
      count: { kind: "const", value: 2 },
      from: "discard",
    });
    expect(putIntoPlayFacedown(you, mystic)).toEqual({ kind: "putIntoPlayFacedown", player: you, as: mystic });
  });

  it("a Boost ability's 'cancel this activation'", () => {
    expect(cancelBoostedActivation()).toEqual({ kind: "cancelBoostedActivation" });
    expect(ENGINE_ONLY_DSL_EXAMPLES["engine-only.boost-cancels-activation"]).toMatchObject({
      trigger: { kind: "boost" },
      effects: [{ kind: "cancelBoostedActivation" }],
    });
  });

  it("the Yondu pack's primitives: attach only in play, removed from a host, next card doubled, held upgrades, find anywhere", () => {
    expect(cannotBeAttachedUnlessInPlay).toEqual({ attachedOnlyWhileInPlay: true });
    expect(ENGINE_ONLY_DSL_EXAMPLES["engine-only.attached-only-in-play"]).toMatchObject({
      trigger: { kind: "constant", attachedOnlyWhileInPlay: true },
    });
    expect(ENGINE_ONLY_DSL_EXAMPLES["engine-only.card-unattached"]).toMatchObject({
      trigger: {
        kind: "response",
        on: { on: "cardUnattached", sourceIs: { name: "Yaka Arrow" }, targetIs: { categories: ["enemy"] } },
      },
      effects: [{ kind: "dealDamage", target: { kind: "eventTarget" } }],
    });
    expect(doubleNextCardSpent()).toEqual({ kind: "doubleNextCardSpent" });
    expect(ENGINE_ONLY_DSL_EXAMPLES["engine-only.double-next-card-spent"]).toMatchObject({
      effects: [{ rule: { kind: "doubleNextCardSpent" }, until: "endOfRound" }],
    });
    expect(upgradesCannotBeRemoved()).toEqual({
      rules: [{ kind: "cannotLeaveHost", target: { categories: ["upgrade"], host: { kind: "self" } } }],
    });
    expect(findCard({ name: "Tahlei" }, "hand", { anywhere: true })).toMatchObject({
      kind: "findCard",
      anywhere: true,
    });
    expect(findCard({ name: "Tahlei" }, "hand")).not.toHaveProperty("anywhere");
  });

  it("the Punisher pack's primitives: Boost abilities ignored, icons multiplied, early minions, status from, attacked by an enemy", () => {
    expect(ignoreBoostAbilities()).toEqual({ rules: [{ kind: "ignoreBoost", only: "abilities" }] });
    expect(ENGINE_ONLY_DSL_EXAMPLES["engine-only.ignore-boost-abilities"]).toMatchObject({
      trigger: {
        kind: "constant",
        rules: [{ kind: "ignoreBoost", only: "abilities", enemy: { self: true }, while: { kind: "attackInProgress" } }],
      },
    });
    expect(boostIconsCount(2)).toEqual({ rules: [{ kind: "boostIconsMultiplied", factor: 2 }] });
    expect(ENGINE_ONLY_DSL_EXAMPLES["engine-only.boost-icons-multiplied"]).toMatchObject({
      trigger: { rules: [{ kind: "boostIconsMultiplied", factor: 2, while: { kind: "attackInProgress" } }] },
    });
    expect(activatesBeforeVillain()).toEqual({ rules: [{ kind: "activatesBeforeVillain", target: { self: true } }] });
    expect(ENGINE_ONLY_DSL_EXAMPLES["engine-only.activates-before-villain"]).toMatchObject({
      trigger: { rules: [{ kind: "activatesBeforeVillain", target: { self: true } }] },
    });
    expect(ENGINE_ONLY_DSL_EXAMPLES["engine-only.cannot-have-status-from"]).toMatchObject({
      trigger: { rules: [{ kind: "cannotHaveStatus", statuses: ["stunned"], from: { categories: ["minion"] } }] },
    });
    expect(cannotHaveStatus(["stunned"], { from: { categories: ["minion"] } })).toEqual({
      rules: [
        { kind: "cannotHaveStatus", target: { self: true }, statuses: ["stunned"], from: { categories: ["minion"] } },
      ],
    });
    expect(on.thisIsAttacked({ by: { categories: ["villain"] } })).toEqual({
      on: "attack",
      selfIs: "target",
      sourceIs: { categories: ["villain"] },
    });
    expect(ENGINE_ONLY_DSL_EXAMPLES["engine-only.attacked-by-enemy-extra-boost"]).toMatchObject({
      trigger: { kind: "interrupt", forced: true, on: { on: "attack", selfIs: "target" } },
      effects: [{ kind: "modifyAttack", extraBoostCards: { kind: "const", value: 1 } }],
    });
  });

  it("attack(..., { ignores: ['guard'] }) is the attack's own guard waiver; absent or empty, nothing is written", () => {
    expect(attack(4, chosen("enemy"), { ignores: ["guard"] })).toEqual({
      kind: "attack",
      target: { kind: "slot", slot: "enemy" },
      amount: { kind: "const", value: 4 },
      ignores: ["guard"],
    });
    expect(attack(4, chosen("enemy"), { ignores: [] })).not.toHaveProperty("ignores");
    expect(attack(4, chosen("enemy"))).not.toHaveProperty("ignores");
    expect(ENGINE_ONLY_DSL_EXAMPLES["engine-only.attack-ignores-guard"]).toMatchObject({
      label: ["attack"],
      effects: [{ kind: "chooseTarget" }, { kind: "attack", ignores: ["guard"] }],
    });
  });

  it("attacksDealAdditionalDamageUntil is applyRuleUntil of the attacksDealExtraDamage rule (the-thing-dh, #1182)", () => {
    expect(
      attacksDealAdditionalDamageUntil(1, { target: query("enemy"), attacker: query("identity") }, "endOfPhase"),
    ).toEqual({
      kind: "applyRuleUntil",
      rule: { kind: "attacksDealExtraDamage", amount: 1, target: query("enemy"), attacker: query("identity") },
      until: "endOfPhase",
    });
    expect(attacksDealAdditionalDamageUntil(2, { target: query("enemy") }, "endOfRound")).toEqual({
      kind: "applyRuleUntil",
      rule: { kind: "attacksDealExtraDamage", amount: 2, target: query("enemy") },
      until: "endOfRound",
    });
  });

  it("spendWithKeyword and paidWithOnlyKeyword are the Focus keyword's cost and predicate (brainstorm-dh, #1169)", () => {
    expect(spendWithKeyword(3, "focus")).toEqual({ resources: 3, resourcesWithKeyword: "focus" });
    expect(paidWithOnlyKeyword("focus")).toEqual({ kind: "paidWithOnlyKeyword", keyword: "focus" });
  });

  it("scenarioDeckCountOf reads the scenario deck's size (#1191)", () => {
    expect(scenarioDeckCountOf("Stabilized Powers")).toEqual({ kind: "scenarioDeckCount", name: "Stabilized Powers" });
  });

  it("discardFacedownBoostCards picks by fewest boost icons (#1216)", () => {
    expect(discardFacedownBoostCards({ kind: "villain" }, 1, { pick: "fewestBoostIcons" })).toEqual({
      kind: "discardFacedownBoostCards",
      from: { kind: "villain" },
      pick: "fewestBoostIcons",
    });
    // A pick replaces the controller's choice.
    expect(
      discardFacedownBoostCards({ kind: "villain" }, 1, { pick: "fewestBoostIcons", choose: true }),
    ).not.toHaveProperty("choose");
  });

  it("wouldGainStatus alreadyHas: a status card given to a character that already has one (#1224)", () => {
    expect(on.wouldGainStatus("self", "tough", { alreadyHas: true })).toEqual({
      on: "statusBeingGiven",
      eventIs: { status: "tough" },
      selfIs: "target",
      alreadyHasStatus: true,
    });
    expect(on.wouldGainStatus("self", "tough")).not.toHaveProperty("alreadyHasStatus");
  });

  it("youPaidFor amountOf and eventPaidAmount: X [mental] resources spent on an upgrade (#1230)", () => {
    expect(on.youPaidFor({ categories: ["upgrade"] }, { amountOf: "mental" })).toEqual({
      on: "cardPaidFor",
      targetIs: { categories: ["upgrade"] },
      playerIs: "controller",
      paidAmountOf: "mental",
    });
    expect(eventPaidAmount("mental")).toEqual({ kind: "eventPaidAmount", type: "mental" });
    expect(ENGINE_ONLY_DSL_EXAMPLES["engine-only.paid-amount-of"]).toMatchObject({
      trigger: { kind: "response", on: { on: "cardPaidFor", paidAmountOf: "mental" } },
    });
    // Read without the pattern naming the type, X would miss a declared wild and count overpaid resources.
    const unread: AbilityDefinition = {
      trigger: { kind: "response", forced: false, on: on.youPaidFor({ categories: ["upgrade"] }, { using: "mental" }) },
      effects: [
        { kind: "addCounters", target: { kind: "self" }, counterType: "item", amount: eventPaidAmount("mental") },
      ],
    };
    expect(validateDefinition(unread)).toContain(
      "definition.effects[0].amount: eventPaidAmount mental needs a cardPaidFor trigger with paidAmountOf mental",
    );
    // Found by walking the tree, whatever the key order of a hand-written value.
    const handWritten = JSON.parse(
      JSON.stringify(unread).replace(
        '{"kind":"eventPaidAmount","type":"mental"}',
        '{"type":"mental","kind":"eventPaidAmount"}',
      ),
    ) as AbilityDefinition;
    expect(JSON.stringify(handWritten)).toContain('{"type":"mental","kind":"eventPaidAmount"}');
    expect(validateDefinition(handWritten)).toContain(
      "definition.effects[0].amount: eventPaidAmount mental needs a cardPaidFor trigger with paidAmountOf mental",
    );
    // Each listener is its own scope: an ability granted inline reads against its own trigger, not the outer one.
    const read = ENGINE_ONLY_DSL_EXAMPLES["engine-only.paid-amount-of"] as AbilityDefinition;
    const grantedInside = (inner: AbilityDefinition): AbilityDefinition => ({
      trigger: read.trigger,
      effects: [{ kind: "addCounters", target: { kind: "self" }, counterType: "x", amount: eventPaidAmount("mental") }],
      cost: { granted: inner } as unknown as NonNullable<AbilityDefinition["cost"]>,
    });
    expect(validateDefinition(grantedInside(unread)).join("\n")).toContain(
      "definition.cost.granted.effects[0].amount: eventPaidAmount mental",
    );
    expect(validateDefinition(grantedInside(read)).filter((p) => p.includes("eventPaidAmount"))).toEqual([]);
  });

  it("boostCardsOf counts an enemy's boost cards, readable in a trigger condition (#1219)", () => {
    expect(boostCardsOf({ kind: "villain" })).toEqual({ kind: "boostCardCount", of: { kind: "villain" } });
    expect(ENGINE_ONLY_DSL_EXAMPLES["engine-only.boost-cards-of"]).toMatchObject({
      trigger: {
        kind: "interrupt",
        forced: true,
        while: { kind: "compare", op: "atLeast", left: { kind: "boostCardCount" }, right: { kind: "const", value: 3 } },
      },
    });
  });

  it("a cost giving several status cards and a hand discard every player makes (#1217, #1218)", () => {
    expect(ENGINE_ONLY_DSL_EXAMPLES["engine-only.give-statuses-cost"]?.cost).toEqual({
      giveStatuses: ["tough", "stunned", "confused"].map((status) => ({ status, to: yourIdentity })),
    });
    expect(ENGINE_ONLY_DSL_EXAMPLES["engine-only.each-player-discard-cost"]?.cost).toEqual({
      eachPlayer: { heroesOnly: true, discardFromHand: 2 },
    });
    expect(validateDefinition({ trigger: { kind: "action" }, cost: { giveStatuses: [] }, effects: [] })).toContain(
      "cost giveStatuses: needs at least one status card to give",
    );
    expect(
      validateDefinition({ trigger: { kind: "action" }, cost: { eachPlayer: { discardFromHand: 0 } }, effects: [] }),
    ).toContain("cost eachPlayer: discardFromHand must be a whole number of at least 1");
  });

  it("dealDamage ifWouldDefeat: the replacement of the defeat the damage would cause (#1221)", () => {
    const replaced = dealDamage(3, { kind: "self" }, { ifWouldDefeat: { instead: [draw(1)], optional: true } });
    expect(replaced).toMatchObject({ ifWouldDefeat: { effects: [draw(1)], optional: true } });
    expect(dealDamage(3, { kind: "self" }, { ifWouldDefeat: { instead: [draw(1)] } })).toEqual({
      kind: "dealDamage",
      target: { kind: "self" },
      amount: { kind: "const", value: 3 },
      ifWouldDefeat: { effects: [draw(1)] },
    });
    expect(dealDamage(3, { kind: "self" })).not.toHaveProperty("ifWouldDefeat");
    // Its effects are validated as the ability's own are: a thwart there needs a (thwart) label.
    expect(
      validateDefinition({
        trigger: { kind: "whenRevealed" },
        effects: [dealDamage(3, { kind: "self" }, { ifWouldDefeat: { instead: [thwartAScheme(1)] } })],
      }),
    ).toContain("a thwart effect belongs to a (thwart)-labeled ability");
    // Only damage to one character carries it: a target that can name several is refused.
    const several = (target: Parameters<typeof dealDamage>[1]) =>
      validateDefinition({
        trigger: { kind: "whenRevealed" },
        effects: [dealDamage(3, target, { ifWouldDefeat: { instead: [draw(1)] } })],
      });
    const refused = "dealDamage ifWouldDefeat: needs a single-character target";
    expect(several(each(query("character")))).toContain(refused);
    expect(several({ kind: "identityOf", player: { kind: "each" } })).toContain(refused);
    expect(several({ kind: "identityOf", player: { kind: "others", of: { kind: "controller" } } })).toContain(refused);
    expect(
      several({
        kind: "identityOf",
        player: { kind: "orElse", first: { kind: "eventPlayer" }, otherwise: { kind: "each" } },
      }),
    ).toContain(refused);
    expect(
      several({
        kind: "identityOf",
        player: { kind: "orElse", first: { kind: "eventPlayer" }, otherwise: { kind: "firstPlayer" } },
      }),
    ).not.toContain(refused);
    expect(several({ kind: "identityOf", player: { kind: "controller" } })).not.toContain(refused);
    expect(several({ kind: "slot", slot: "chosen" })).not.toContain(refused);
  });

  it("encounterDeckCount and useAtkInsteadOfThw (#1199, #1200)", () => {
    expect(encounterDeckCount()).toEqual({ kind: "encounterDeckCount" });
    expect(encounterDeckCount(self)).toEqual({ kind: "encounterDeckCount", of: { kind: "self" } });
    expect(useAtkInsteadOfThw()).toEqual({ kind: "modifyBasicPower", useStat: "atk" });
    expect(on.thwarts(query("hero"), { basic: true, target: { self: true } })).toEqual({
      on: "thwart",
      sourceIs: query("hero"),
      attackKind: "basic",
      targetIs: { self: true },
    });
  });

  it("increaseAmount and fromPlayOf on threatRemoved, damage, wouldHeal and healed (#1171)", () => {
    const basic = { classification: "basic" } as const;
    expect(increaseAmount(1)).toEqual({ kind: "increaseAmount", amount: { kind: "const", value: 1 } });
    expect(on.threatRemoved(undefined, { fromPlayOf: basic })).toEqual({
      on: "removeThreat",
      targetIs: { categories: ["scheme"] },
      fromPlayOf: basic,
    });
    expect(on.damage(query("enemy"), { fromPlayOf: basic })).toMatchObject({ on: "dealDamage", fromPlayOf: basic });
    expect(on.wouldHeal(query("hero"), { fromPlayOf: basic })).toEqual({
      on: "healDamage",
      targetIs: query("hero"),
      fromPlayOf: basic,
    });
    expect(on.healed(query("hero"), { fromPlayOf: basic })).toMatchObject({ on: "healDamage", fromPlayOf: basic });
    expect(on.wouldHeal()).not.toHaveProperty("fromPlayOf");
  });

  it("putIntoPlay villainArea and defeatedWithoutThreat (ff-campaign-cards-dh obligations, #1198)", () => {
    expect(putIntoPlay({ kind: "self" }, { kind: "controller" }, { villainArea: true })).toEqual({
      kind: "putIntoPlay",
      card: { kind: "self" },
      controller: { kind: "controller" },
      villainArea: true,
    });
    expect(putIntoPlay({ kind: "self" })).not.toHaveProperty("villainArea");
    expect(defeatedWithoutThreat()).toEqual({ rules: [{ kind: "defeatedWithoutThreat", target: { self: true } }] });
  });

  it("afterThatCardPlayed: a delayed effect tied to the card paid for (#1208 Magic and Technology)", () => {
    const counter = addCounters("allPurpose", 1, each(query("upgrade", { trait: trait("Tech"), controller: "you" })));
    expect(afterThatCardPlayed(eventTarget, counter)).toEqual({
      kind: "afterThatCardPlayed",
      card: { kind: "eventTarget" },
      effects: [counter],
    });
    expect(ENGINE_ONLY_DSL_EXAMPLES["engine-only.after-that-card-played"]).toMatchObject({
      trigger: { kind: "response", on: { on: "resourcesSpent", targetIs: { categories: ["upgrade", "event"] } } },
      effects: [{ kind: "afterThatCardPlayed", card: { kind: "eventTarget" } }],
    });
    // Its effects are an effect slot: the validator walks them like any delayed effect's.
    expect(validateDefinition({ trigger: { kind: "action" }, effects: [afterThatCardPlayed(self)] })).toEqual([]);
  });

  it("a card a player discards from the villain: cardDiscardedFromPlay by: 'you', from (#1228)", () => {
    // Exactly the pattern `@mc/engine`'s `encounter-action-discarded-by.test.ts` runs (`FROM_THE_VILLAIN`).
    const example = ENGINE_ONLY_DSL_EXAMPLES["engine-only.encounter-card-discarded-by-you"];
    expect(example?.trigger).toMatchObject({ kind: "response", forced: true });
    expect(example?.trigger.kind === "response" ? example.trigger.on : undefined).toEqual({
      on: "cardLeavesPlay",
      targetIs: { categories: ["attachment"] },
      eventIs: { to: ["discard", "encounterDiscard", "separateDiscard", "scenarioDiscard"] },
      discardedByYou: true,
      hostIs: { categories: ["villain"] },
    });
    expect(on.encounterCardDiscardedFromPlay(query("attachment"))).not.toHaveProperty("discardedByYou");
    expect(on.encounterCardDiscardedFromPlay(query("attachment"), { by: "you" })).toMatchObject({
      discardedByYou: true,
    });
    expect(on.cardDiscardedFromPlay()).not.toHaveProperty("hostIs");
  });

  it("every example passes the DSL's validator and there is one per primitive", () => {
    expect(engineOnlyDslProblems()).toEqual([]);
    expect(Object.keys(ENGINE_ONLY_DSL_EXAMPLES).sort()).toEqual([
      "engine-only.activates-before-villain",
      "engine-only.activation-boost-card",
      "engine-only.after-that-card-played",
      "engine-only.agile",
      "engine-only.ally-attack",
      "engine-only.ally-attack-no-consequential",
      "engine-only.ally-basic-power-no-consequential",
      "engine-only.any-counter-cost",
      "engine-only.attached-only-in-play",
      "engine-only.attack-ignores-guard",
      "engine-only.attacked-by-enemy-extra-boost",
      "engine-only.attacks-deal-additional-damage-until",
      "engine-only.basic-power-boost",
      "engine-only.boost-cancels-activation",
      "engine-only.boost-cards-of",
      "engine-only.boost-icons-multiplied",
      "engine-only.cannot-basic-defend",
      "engine-only.cannot-basic-thwart",
      "engine-only.cannot-enter-play-unless-revealed",
      "engine-only.cannot-have-status-from",
      "engine-only.cannot-leave-host",
      "engine-only.cannot-spend-cards",
      "engine-only.card-discarded-from-hand",
      "engine-only.card-spent-from-hand",
      "engine-only.card-unattached",
      "engine-only.cards-readied-at-phase-end",
      "engine-only.change-form-if-changed",
      "engine-only.choose-targets-count-x",
      "engine-only.choose-targets-remove-all",
      "engine-only.choose-x-damage",
      "engine-only.choose-x-deal-damage",
      "engine-only.damage-cost-bind-damaged",
      "engine-only.damage-prevented",
      "engine-only.deck-discard-at",
      "engine-only.defeated-without-threat",
      "engine-only.discard-bind",
      "engine-only.discard-fewest-boost-icons",
      "engine-only.discard-statuses",
      "engine-only.discarded-by-you",
      "engine-only.double-next-card-spent",
      "engine-only.double-stat",
      "engine-only.each-player-discard-cost",
      "engine-only.encounter-card-discarded-by-you",
      "engine-only.encounter-deck-count",
      "engine-only.enemy-attacks-card",
      "engine-only.enemy-attacks-enemy-bind",
      "engine-only.exhausted",
      "engine-only.extra-damage-per-counter",
      "engine-only.extra-player-phase",
      "engine-only.facedown-from-discard",
      "engine-only.facedown-into-area",
      "engine-only.find-anywhere",
      "engine-only.flip-cards-cost",
      "engine-only.focus-in-hand",
      "engine-only.generates-for-ability",
      "engine-only.generates-for-aspect",
      "engine-only.give-statuses-cost",
      "engine-only.hand-resource-for-itself",
      "engine-only.has-tagged",
      "engine-only.healed",
      "engine-only.if-would-defeat-instead",
      "engine-only.ignore-boost-abilities",
      "engine-only.increase-amount-from-play",
      "engine-only.keyword-not-from-self",
      "engine-only.keyword-trait-while-in-play",
      "engine-only.last-played",
      "engine-only.lasting-flip-lock",
      "engine-only.lose-keyword",
      "engine-only.lose-trait",
      "engine-only.min-damage-taken",
      "engine-only.only-ability-removes-threat",
      "engine-only.overdefeated",
      "engine-only.paid-amount-of",
      "engine-only.paid-for",
      "engine-only.paid-only-with-keyword",
      "engine-only.per-player-blank",
      "engine-only.piercing-damage",
      "engine-only.play-if-playable-reduced",
      "engine-only.play-if-you-do",
      "engine-only.played-event-damaged",
      "engine-only.played-event-schemes",
      "engine-only.prevents-attack-damage-at-most",
      "engine-only.put-into-area",
      "engine-only.put-into-villain-area",
      "engine-only.random-from-area",
      "engine-only.random-in-play",
      "engine-only.ranked-by",
      "engine-only.ranked-by-remaining-hp-per-player",
      "engine-only.reduce-damage-from-source",
      "engine-only.reduce-stat",
      "engine-only.reduces-damage-from-source",
      "engine-only.resolve-all-tagged",
      "engine-only.resolve-one-tagged",
      "engine-only.resources-as-wild",
      "engine-only.retarget-enemy-attack",
      "engine-only.scenario-deck-count",
      "engine-only.set-aside-destination",
      "engine-only.shuffle-in-bound-modular-set",
      "engine-only.spend-with-keyword",
      "engine-only.stat-cannot-exceed",
      "engine-only.stat-while-in-play",
      "engine-only.tagged",
      "engine-only.tagged-count",
      "engine-only.targeted",
      "engine-only.use-action-ability",
      "engine-only.use-atk-instead-of-thw",
      "engine-only.would-gain-status-already-has",
      "engine-only.zone-bottom",
    ]);
  });
});
