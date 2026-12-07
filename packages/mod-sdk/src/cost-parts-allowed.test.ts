import {
  additionalCostToPlay,
  costIf,
  discardRandomFromHandCost,
  eachPlayerCost,
  eitherCost,
  exhaustThis,
  giveStatusCost,
  giveStatusesCost,
  youHaveTrait,
  yourIdentity,
} from "@mc/cards";
import type { AbilityCost } from "@mc/engine";
import { tinyPack } from "./fixtures/load.js";
import { validatePack, type PackInput } from "./validate.js";

// The cost parts #1217 and #1218 added (a status card given, each player discarding from hand) pass pack validation on
// every path the engine settles them on (#1235).
const give = giveStatusCost(yourIdentity, "confused");
const giveMany = giveStatusesCost(yourIdentity, ["tough", "stunned"]);
const each = eachPlayerCost({ discardFromHand: 1 });
const heroes = eachPlayerCost({ discardFromHand: 2, heroesOnly: true });
const random = discardRandomFromHandCost(1);
const ID = "x.tiny-pack.02.test-rally-action";

/** The ability's own problems with the tiny pack's event ability replaced (its card retyped when asked). */
async function issuesWith(definition: unknown, cardType?: string): Promise<string> {
  const pack = await tinyPack();
  const cards = structuredClone(pack.cards) as any[];
  if (cardType) cards[1].type = cardType;
  const input = { ...pack, cards, abilities: { ...pack.abilities, [ID]: definition } } as unknown as PackInput;
  // The tiny pack's card stats and `requires` list are not rewritten to match, so only the ability's path is read.
  return validatePack(input)
    .filter((issue) => issue.path === `abilities/${ID}`)
    .map((issue) => `${issue.path}: ${issue.message}`)
    .join("\n");
}

const onPlay = { on: "cardBeingPlayed", playerIs: "controller" } as const;
const action = (cost: AbilityCost) => ({ trigger: { kind: "action" }, cost, effects: [] });
const windowed = (kind: "interrupt" | "response", cost: AbilityCost) => ({
  trigger: { kind, forced: false, on: onPlay },
  cost,
  effects: [],
});
const reduction = (cost: AbilityCost) => ({
  trigger: { kind: "interrupt", forced: false, on: onPlay },
  playCostReduction: { amount: 1, fromHand: true },
  cost,
  effects: [],
});
const formChange = (cost: AbilityCost) => ({
  trigger: { kind: "constant", rules: [{ kind: "formChangeCost", player: { kind: "controller" }, cost }] },
  effects: [],
});
const attackCost = (cost: AbilityCost) => ({
  trigger: { kind: "constant", rules: [{ kind: "additionalAttackCost", target: { name: "Grim Reaper" }, cost }] },
  effects: [],
});
const basicPower = (cost: AbilityCost) => ({
  trigger: { kind: "constant", basicPowerCosts: [{ power: "attack", cost }] },
  effects: [],
});
const ETERNAL = "Eternal" as Parameters<typeof youHaveTrait>[0];

describe("a status card given as a cost (#1235)", () => {
  it("is allowed on an action, interrupt, response and resource ability and an event's additional cost to play", async () => {
    for (const cost of [give, giveMany]) {
      expect(await issuesWith(action(cost))).toBe("");
      for (const kind of ["interrupt", "response"] as const) expect(await issuesWith(windowed(kind, cost))).toBe("");
      expect(await issuesWith({ trigger: { kind: "resource" }, cost, generates: { wild: 1 }, effects: [] })).toBe("");
      expect(await issuesWith(additionalCostToPlay(cost))).toBe("");
    }
  });

  it("is allowed as the additional cost to play of an ally, support or upgrade", async () => {
    for (const type of ["ally", "support", "upgrade"]) {
      for (const cost of [give, giveMany, eitherCost(exhaustThis, give), costIf(youHaveTrait(ETERNAL), {}, give)])
        expect(await issuesWith(additionalCostToPlay(cost), type)).toBe("");
    }
  });

  it("is allowed in a form-change cost, an additional attack cost, a basic power's additional cost and a play cost reduction's cost", async () => {
    for (const cost of [give, giveMany]) {
      for (const definition of [formChange(cost), attackCost(cost), basicPower(cost), reduction(cost)])
        expect(await issuesWith(definition)).toBe("");
    }
  });
});

describe("each player's discard from hand as a cost (#1218, #1235)", () => {
  it("is allowed on a play cost reduction, a form change, an additional attack cost and a basic power, as on an action", async () => {
    for (const cost of [each, heroes]) {
      for (const definition of [action(cost), reduction(cost), formChange(cost), attackCost(cost), basicPower(cost)])
        expect(await issuesWith(definition)).toBe("");
      expect(await issuesWith(additionalCostToPlay(cost), "event")).toBe("");
    }
  });

  it("is allowed as the additional cost to play of an ally, support or upgrade", async () => {
    for (const type of ["ally", "support", "upgrade"]) {
      for (const cost of [each, heroes, eitherCost(exhaustThis, each), costIf(youHaveTrait(ETERNAL), {}, each)])
        expect(await issuesWith(additionalCostToPlay(cost), type)).toBe("");
    }
  });

  it("is allowed beside a discard at random in one cost on a support's action", async () => {
    // The random discard is drawn from what every player's picks leave (`payEachPlayerDiscard`).
    for (const cost of [
      { ...each, ...random },
      { ...each, ...discardRandomFromHandCost(1, { categories: ["ally"] }) },
      { ...each, ...eitherCost(exhaustThis, random) },
      { ...random, ...costIf(youHaveTrait(ETERNAL), each, {}) },
    ])
      expect(await issuesWith(action(cost), "support")).toBe("");
  });
});

// The engine checks a play's hand discards together and refuses outright the random-draw combinations it does not pay
// exactly, so a valid pack must never reach them (#1235; `checkPlayCostRandomDraws` in `@mc/cards`).
describe("a discard at random among the costs of one play (#1235)", () => {
  const filtered = discardRandomFromHandCost(1, { categories: ["ally"] });

  it("is refused on a play cost reduction's cost, in any branch (no-random-draw-on-reduction)", async () => {
    for (const cost of [random, filtered, { ...each, ...random }, eitherCost(exhaustThis, random)])
      expect(await issuesWith(reduction(cost))).toContain("no-random-draw-on-reduction");
  });

  it("is found in a branch nested inside another branch (Codex review of #1290)", async () => {
    const nestedRandom = eitherCost(exhaustThis, costIf(youHaveTrait(ETERNAL), {}, random));
    expect(await issuesWith(reduction(nestedRandom))).toContain("no-random-draw-on-reduction");
    const nestedFiltered = costIf(youHaveTrait(ETERNAL), eitherCost(exhaustThis, { ...each, ...filtered }), {});
    expect(await issuesWith(additionalCostToPlay(nestedFiltered), "ally")).toContain("unfiltered-random-draw-to-play");
    expect(await issuesWith(action(nestedFiltered), "event")).toContain("unfiltered-random-draw-to-play");
  });

  it("is allowed unfiltered in a card's own additional cost to play, beside an each-player discard", async () => {
    for (const type of ["event", "ally", "support", "upgrade"])
      for (const cost of [random, { ...each, ...random }])
        expect(await issuesWith(additionalCostToPlay(cost), type)).toBe("");
  });

  it("is refused filtered in a card's own additional cost to play (unfiltered-random-draw-to-play)", async () => {
    for (const type of ["event", "ally"])
      for (const cost of [filtered, { ...each, ...filtered }])
        expect(await issuesWith(additionalCostToPlay(cost), type)).toContain("unfiltered-random-draw-to-play");
  });

  it("is refused filtered in an event's played ability, and allowed on another card's action", async () => {
    expect(await issuesWith(action({ ...each, ...filtered }), "event")).toContain("unfiltered-random-draw-to-play");
    expect(await issuesWith(action({ ...each, ...random }), "event")).toBe("");
    expect(await issuesWith(action({ ...each, ...filtered }), "support")).toBe("");
  });
});
