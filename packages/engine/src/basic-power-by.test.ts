/**
 * docs/phase7-wave8.md §3.64: `EffectSpec basicPowerBy` and `Predicate canUseBasicPower`. "Choose a player → that
 * player makes a basic attack or thwart with a character they control. That character gets +1 THW and +1 ATK for this
 * use." (Cell Phone, `jubilee` 47019.)
 *
 * Sources: RRG 1.8 "Basic Power" (p. 10); "Attack (Player Ability Type)" (p. 10: "A character must exhaust to use
 * this power"); "Thwart" (p. 44); "Guard" (p. 22); "Crisis Icon" (p. 14); "Stun, Stunned" (p. 41); "Cost" (p. 13);
 * "Initiating Abilities" (p. 24).
 *
 * Synthetic cards, two seats. The stub hero has THW 2, ATK 2; the stub ally THW 1, ATK 2, 3 hit points and 1
 * consequential damage for either power. Player 1 is the active player and controls the phone; player 2 controls the
 * ally, so every power player 2 makes here is made outside their own turn.
 */

import { describe, expect, it } from "vitest";
import type { AbilityDefinition, EngineDeps } from "./abilities.js";
import { basicPowerStatOf } from "./basic-power-uses.js";
import type { Command } from "./commands.js";
import { applyCommand, replay, startSession } from "./engine.js";
import type { GameEvent } from "./events.js";
import type { InstanceId, PlayerId } from "./ids.js";
import { basicPowerTargetStats } from "./resolve/basic-power-by.js";
import { characterProfile, mustInstance, mustPlayer } from "./query.js";
import type { PlayerRef, Predicate } from "./spec.js";
import type { GameState } from "./state.js";
import { depsOf, stubAbility, type StubAbility } from "./testing/abilities.js";
import { driveSession } from "./testing/drive.js";
import { stubAlly, stubMinion, stubResource, stubSideScheme, stubSupport } from "./testing/fixtures.js";
import { ALLY, defaultPick, giveCard } from "./testing/scenario.js";
import {
  copiesOf,
  encounterCardInVillainArea,
  gameAtFirstTurn,
  minionEngagedWith,
  P1,
  P2,
  playerCardIntoPlay,
} from "./testing/wave3.js";
import { TREACHERY } from "./testing/scenario.js";

const def = (definition: AbilityDefinition) => definition;
const POWERS = ["attack", "thwart"] as const;
const each: PlayerRef = { kind: "each" };
const scoped: PlayerRef = { kind: "scoped" };
const can = (player: PlayerRef): Predicate => ({ kind: "canUseBasicPower", player, powers: POWERS });

/** Cell Phone's text without its uses: offered only while some player can, and only such a player is chosen. */
const CALL = stubAbility(
  "phone.action",
  def({
    trigger: { kind: "action", while: can(each) },
    effects: [
      {
        kind: "choosePlayer",
        slot: "player",
        chooser: { kind: "controller" },
        among: { kind: "where", predicate: can(scoped) },
      },
      {
        kind: "basicPowerBy",
        player: { kind: "slot", slot: "player" },
        powers: POWERS,
        bonus: { thw: 1, atk: 1 },
      },
    ],
  }),
);
/** The bare effect aimed at player 2, with no gate: what the effect does when that player has no legal use. */
const ORDER = stubAbility(
  "order.action",
  def({
    trigger: { kind: "action" },
    effects: [{ kind: "basicPowerBy", player: { kind: "id", playerId: P2 }, powers: POWERS, bonus: { atk: 1 } }],
  }),
);
/** Synch's shape: "When your ally uses a basic attack or thwart, it gets +1 for this use." */
const HEAR = stubAbility(
  "listener.interrupt",
  def({
    trigger: {
      kind: "interrupt",
      forced: true,
      on: {
        on: "basicPowerUsing",
        targetIs: { categories: ["ally"], controller: "you" },
        eventIs: { power: ["thwart", "attack"] },
      },
    },
    effects: [{ kind: "modifyBasicPower", amount: { kind: "const", value: 1 } }],
  }),
);
/** "As an additional cost for this character to make a basic attack, spend 1 resource." */
const TAX = stubAbility(
  "taxed.constant",
  def({
    trigger: { kind: "constant", basicPowerCosts: [{ power: "attack", cost: { resources: 1 } }] },
    effects: [],
  }),
);
/** "As an additional cost for this character to make a basic attack, discard 1 card from your hand." */
const DROP = stubAbility(
  "dropper.constant",
  def({
    trigger: {
      kind: "constant",
      basicPowerCosts: [{ power: "attack", cost: { discardFromHand: { min: 1, max: 1 } } }],
    },
    effects: [],
  }),
);
const DROP_TWO = stubAbility(
  "dropper-two.constant",
  def({
    trigger: {
      kind: "constant",
      basicPowerCosts: [{ power: "attack", cost: { discardFromHand: { min: 2, max: 2 } } }],
    },
    effects: [],
  }),
);
/** Both at once: "discard 1 card from your hand and spend 1 resource". */
const DROP_AND_TAX = stubAbility(
  "both.constant",
  def({
    trigger: {
      kind: "constant",
      basicPowerCosts: [{ power: "attack", cost: { discardFromHand: { min: 1, max: 1 }, resources: 1 } }],
    },
    effects: [],
  }),
);
/** "As an additional cost to thwart this scheme, you must spend a [energy] resource." */
const TOLL = stubAbility(
  "toll.constant",
  def({
    trigger: {
      kind: "constant",
      rules: [{ kind: "additionalThwartCost", scheme: { self: true }, resources: { energy: 1 } }],
    },
    effects: [],
  }),
);

/** Wasp's shape: "This character may divide her basic attack among any number of enemies." */
const SPLIT = stubAbility(
  "splitter.constant",
  def({
    trigger: { kind: "constant", rules: [{ kind: "divideBasicPower", power: "attack", target: { self: true } }] },
    effects: [],
  }),
);

/** "When a character thwarts this scheme, they may use their ATK instead of their THW." (The Red House, 04139.) */
const EITHER = stubAbility(
  "either.constant",
  def({ trigger: { kind: "constant", rules: [{ kind: "thwartWithAtk", scheme: { self: true } }] }, effects: [] }),
);

/** "Takes +1 consequential damage after it attacks" (Enraged, 03031), and +2 after it thwarts, on every ally you control. */
const WEARING = stubAbility(
  "wearing.constant",
  def({
    trigger: {
      kind: "constant",
      modifiers: [
        { stat: "consequentialAttack", amount: 1, target: { categories: ["ally"], controller: "you" } },
        { stat: "consequentialThwart", amount: 2, target: { categories: ["ally"], controller: "you" } },
      ],
    },
    effects: [],
  }),
);
const WEARER = stubSupport({ id: "wearer", cost: 0, abilities: [WEARING.ref] });
const yourAllies = { categories: ["ally" as const], controller: "you" as const };
/** "Allies you control take -1 consequential damage after thwarting a side scheme" (Captain Britain's shape, 41012). */
const EASING = stubAbility(
  "easing.constant",
  def({
    trigger: {
      kind: "constant",
      rules: [
        {
          kind: "reduceDamageTaken",
          target: yourAllies,
          amount: 1,
          consequential: {
            from: "thwart",
            if: {
              kind: "refMatches",
              ref: { kind: "slot", slot: "thwart.target" },
              query: { categories: ["sideScheme"] },
              anywhere: true,
            },
          },
        },
      ],
    },
    effects: [],
  }),
);
/** "Prevent all consequential damage allies you control would take from thwarting." */
const GUARDING = stubAbility(
  "guarding.constant",
  def({
    trigger: {
      kind: "constant",
      rules: [{ kind: "preventAllDamage", target: yourAllies, consequential: { from: "thwart" } }],
    },
    effects: [],
  }),
);
const EASER = stubSupport({ id: "easer", cost: 0, abilities: [EASING.ref] });
const GUARDER = stubSupport({ id: "guarder", cost: 0, abilities: [GUARDING.ref] });

/** Once: "After your ally attacks, ready it. Make a basic attack with a character you control." */
const ENCORE = stubAbility(
  "encore.response",
  def({
    trigger: { kind: "response", forced: true, on: { on: "attack", sourceIs: yourAllies } },
    limit: { count: 1, period: "round" },
    effects: [
      { kind: "ready", target: { kind: "each", query: yourAllies } },
      { kind: "basicPowerBy", player: { kind: "controller" }, powers: ["attack"] },
    ],
  }),
);
const ENCORER = stubSupport({ id: "encorer", cost: 0, abilities: [ENCORE.ref] });

const PHONE = stubSupport({ id: "phone", cost: 0, abilities: [CALL.ref] });
const SPLITTER = stubAlly({ id: "splitter", cost: 0, atk: 2, thw: 1, hp: 3, abilities: [SPLIT.ref] });
/** An ally whose two consequential damage columns differ. */
const BRAWLER = stubAlly({
  id: "brawler",
  cost: 0,
  atk: 2,
  thw: 1,
  hp: 6,
  consequentialAttack: 2,
  consequentialThwart: 1,
});
const THUG = stubMinion({ id: "thug", atk: 1, sch: 1, hp: 10 });
const STINGER = stubMinion({ id: "stinger", atk: 1, sch: 1, hp: 10, keywords: [{ name: "retaliate", value: 1 }] });
const ARCHER = stubAlly({
  id: "archer",
  cost: 0,
  atk: 2,
  thw: 1,
  hp: 6,
  consequentialAttack: 2,
  keywords: [{ name: "ranged" }],
});
/** "Each of your allies' attacks gain ranged" (Sidearm's shape, 23035): on the attack, not the character. */
const SCOPING = stubAbility(
  "scoping.constant",
  def({
    trigger: { kind: "constant", rules: [{ kind: "attackKeywords", keywords: ["ranged"], attacker: yourAllies }] },
    effects: [],
  }),
);
/** "Divide damage from this ally's attack among each enemy as evenly as possible" (Bombshell, `ironheart` 29033). */
const BURSTING = stubAbility(
  "bursting.constant",
  def({
    trigger: {
      kind: "constant",
      rules: [{ kind: "divideBasicPower", power: "attack", target: { self: true }, evenly: true }],
    },
    effects: [],
  }),
);
const BURSTER = stubAlly({
  id: "burster",
  cost: 0,
  atk: 3,
  thw: 1,
  hp: 6,
  consequentialAttack: 2,
  abilities: [BURSTING.ref],
});
/** "This minion cannot take damage" (Madame Hydra, `core` 01181, while her side scheme is in play). */
const SHIELDING = stubAbility(
  "shielding.constant",
  def({ trigger: { kind: "constant", rules: [{ kind: "cannotTakeDamage", target: { self: true } }] }, effects: [] }),
);
const SHIELDED = stubMinion({ id: "shielded", atk: 0, sch: 0, hp: 6, abilities: [SHIELDING.ref] });
const SCOPE = stubSupport({ id: "scope", cost: 0, abilities: [SCOPING.ref] });
const ORDERS = stubSupport({ id: "order", cost: 0, abilities: [ORDER.ref] });
const LISTENER = stubSupport({ id: "listener", cost: 0, abilities: [HEAR.ref] });
const TAXED = stubAlly({ id: "taxed", cost: 0, atk: 2, thw: null, hp: 3, abilities: [TAX.ref] });
const DROPPER = stubAlly({ id: "dropper", cost: 0, atk: 2, thw: null, hp: 3, abilities: [DROP.ref] });
const DOUBLE_DROPPER = stubAlly({ id: "dropper-two", cost: 0, atk: 2, thw: null, hp: 3, abilities: [DROP_TWO.ref] });
const BOTH = stubAlly({ id: "both", cost: 0, atk: 2, thw: null, hp: 3, abilities: [DROP_AND_TAX.ref] });
const BODYGUARD = stubMinion({ id: "bodyguard", atk: 1, sch: 1, hp: 10, keywords: [{ name: "guard" }] });
const CRISIS = stubSideScheme({ id: "crisis", startingThreat: 3, icons: ["crisis"] });
const TOLLED = stubSideScheme({ id: "tolled", startingThreat: 6, abilities: [TOLL.ref] });
const RED_HOUSE = stubSideScheme({ id: "redhouse", startingThreat: 6, abilities: [EITHER.ref] });
const SPARK = stubResource({ id: "spark", icons: 0, produces: { energy: 1 } });

const deps: EngineDeps = depsOf(
  CALL,
  ORDER,
  HEAR,
  TAX,
  TOLL,
  SPLIT,
  DROP,
  DROP_TWO,
  DROP_AND_TAX,
  EITHER,
  WEARING,
  EASING,
  GUARDING,
  SCOPING,
  BURSTING,
  SHIELDING,
  ENCORE,
);

interface Setup {
  readonly state: GameState;
  readonly phone: InstanceId;
  readonly order: InstanceId;
  /** Player 2's ally. */
  readonly ally: InstanceId;
  readonly villain: InstanceId;
  readonly main: InstanceId;
}

const patch = (state: GameState, id: InstanceId, change: Partial<GameState["instances"][string]>): GameState => ({
  ...state,
  instances: { ...state.instances, [id]: { ...mustInstance(state, id), ...change } },
});
const heroForm = (state: GameState, ...players: readonly PlayerId[]): GameState => ({
  ...state,
  players: state.players.map((p) =>
    players.includes(p.playerId) ? { ...p, identity: { ...p.identity, form: "hero" as const } } : p,
  ),
});
const identityOf = (state: GameState, player: PlayerId) => mustPlayer(state, player).identity.instanceId;

/** Both identities in alter-ego form (they cannot attack or thwart); player 2's ally ready; 6 threat on the main scheme. */
function setup(): Setup {
  const base = gameAtFirstTurn({
    players: 2,
    cards: [
      PHONE,
      ORDERS,
      LISTENER,
      TAXED,
      DROPPER,
      DOUBLE_DROPPER,
      BOTH,
      BODYGUARD,
      CRISIS,
      TOLLED,
      SPARK,
      SPLITTER,
      THUG,
      RED_HOUSE,
      BRAWLER,
      WEARER,
      EASER,
      GUARDER,
      STINGER,
      ARCHER,
      SCOPE,
      BURSTER,
      SHIELDED,
      ENCORER,
    ],
    deps,
    deck: [
      PHONE.id,
      ORDERS.id,
      LISTENER.id,
      TAXED.id,
      SPARK.id,
      SPLITTER.id,
      DROPPER.id,
      DOUBLE_DROPPER.id,
      BOTH.id,
      BRAWLER.id,
      WEARER.id,
      EASER.id,
      GUARDER.id,
      ARCHER.id,
      SCOPE.id,
      BURSTER.id,
      ENCORER.id,
    ],
    encounter: [
      BODYGUARD.id,
      CRISIS.id,
      TOLLED.id,
      THUG.id,
      STINGER.id,
      RED_HOUSE.id,
      SHIELDED.id,
      ...copiesOf(TREACHERY.id, 25),
    ],
  });
  const phone = playerCardIntoPlay(base, PHONE.id);
  const order = playerCardIntoPlay(phone.state, ORDERS.id);
  const ally = playerCardIntoPlay(order.state, ALLY.id, P2);
  const main = ally.state.mainScheme.instanceId;
  return {
    state: patch(ally.state, main, { threat: 6 }),
    phone: phone.id,
    order: order.id,
    ally: ally.id,
    villain: ally.state.villains[0]!.instanceId,
    main,
  };
}

const use = (card: InstanceId, ability: StubAbility): Command => ({
  type: "useAbility",
  playerId: P1,
  cardInstanceId: card,
  abilityId: ability.ref.id as Extract<Command, { type: "useAbility" }>["abilityId"],
  payment: [],
});

interface Plan {
  readonly player?: PlayerId;
  /** `attack:<id>` or `thwart:<id>`. */
  readonly power?: string;
  readonly target?: string;
  /** Several targets, in order: a division (a character who may divide the power). */
  readonly targets?: readonly string[];
  /** The answer to the `divide` choice that follows: option ids `<target>#<n>`. */
  readonly shares?: readonly string[];
  /** Answer a `spendResources` prompt with every option (true) or nothing (false, the default). */
  readonly pay?: boolean;
  /** The answer to a `chooseCostCards` prompt (the power's own "discard N cards from your hand" cost). */
  readonly discard?: readonly string[];
}
/** Answers this effect's prompts as planned and records every prompt it saw; anything else as `defaultPick`. */
function planned(plan: Plan) {
  const seen: NonNullable<GameState["pendingChoice"]>[] = [];
  const pick = (state: GameState): readonly string[] => {
    const choice = state.pendingChoice;
    if (!choice) return [];
    seen.push(choice);
    const kind = choice.prompt.kind;
    if (kind === "choosePlayer" && plan.player) return [plan.player];
    if (kind === "chooseBasicPower" && plan.power) return [plan.power];
    if (kind === "chooseBasicPowerTarget" && plan.targets) return plan.targets;
    if (kind === "chooseBasicPowerTarget" && plan.target) return [plan.target];
    if (kind === "divide" && plan.shares) return plan.shares;
    if (kind === "chooseCostCards" && plan.discard) return plan.discard;
    if (kind === "spendResources") return plan.pay ? choice.options.map((o) => o.optionId) : [];
    return defaultPick(state);
  };
  return { pick, seen };
}
function run(state: GameState, plan: Plan, ...commands: readonly Command[]) {
  const { pick, seen } = planned(plan);
  const { session, events } = driveSession(startSession(state), deps, commands, pick);
  return { session, state: session.state, events, seen };
}
const of = <T extends GameEvent["type"]>(events: readonly GameEvent[], type: T) =>
  events.filter((e): e is Extract<GameEvent, { type: T }> => e.type === type);
const prompt = <K extends string>(seen: readonly NonNullable<GameState["pendingChoice"]>[], kind: K) =>
  seen.find((choice) => choice.prompt.kind === kind);
const optionIds = (choice: NonNullable<GameState["pendingChoice"]> | undefined) =>
  (choice?.options ?? []).map((o) => o.optionId);

describe("basicPowerBy — 'that player makes a basic attack or thwart with a character they control' (§3.64)", () => {
  it("'+1 ATK for this use' is not for another basic attack made in response to it (#1827)", () => {
    const s = setup();
    const encore = playerCardIntoPlay(s.state, ENCORER.id, P2);
    const plan = { player: P2, power: `attack:${s.ally}`, target: s.villain };
    const { state } = run(encore.state, plan, use(s.phone, CALL));
    // ATK 2 + 1, then ATK 2.
    expect(mustInstance(state, s.villain).damage).toBe(5);
  });

  it("the chosen player picks character, power and target; the ally exhausts, deals ATK 2 + 1 and takes 1", () => {
    const s = setup();
    const { state, events, seen } = run(
      s.state,
      { player: P2, power: `attack:${s.ally}`, target: s.villain },
      use(s.phone, CALL),
    );
    // Player 2, who is not the active player, is the one asked, and must pick: the text has no "may".
    const power = prompt(seen, "chooseBasicPower");
    expect(power?.playerId).toBe(P2);
    expect(power?.minSelections).toBe(1);
    expect(optionIds(power)).toEqual([`attack:${s.ally}`, `thwart:${s.ally}`]);
    const target = prompt(seen, "chooseBasicPowerTarget");
    expect(target?.playerId).toBe(P2);
    expect(target?.prompt).toEqual({ kind: "chooseBasicPowerTarget", power: "attack", characterInstanceId: s.ally });
    expect(optionIds(target)).toEqual([s.villain]);
    expect(of(events, "basicPowerInstructed")).toEqual([
      {
        type: "basicPowerInstructed",
        playerId: P2,
        characterInstanceId: s.ally,
        power: "attack",
        targetInstanceId: s.villain,
        sourceInstanceId: s.phone,
      },
    ]);
    expect(mustInstance(state, s.ally).exhausted).toBe(true);
    expect(mustInstance(state, s.villain).damage).toBe(3);
    expect(mustInstance(state, s.ally).damage).toBe(1);
  });

  it("a thwart removes THW 1 + 1; the bonus was on that use only and is gone when it ends", () => {
    const s = setup();
    const { state, events } = run(
      s.state,
      { player: P2, power: `thwart:${s.ally}`, target: s.main },
      use(s.phone, CALL),
    );
    expect(mustInstance(state, s.main).threat).toBe(4);
    expect(mustInstance(state, s.ally).exhausted).toBe(true);
    // Both bonuses started with the thwart's event and ended with it.
    expect(of(events, "lastingEffectRetimed")).toHaveLength(2);
    expect(of(events, "lastingEffectEnded").map((e) => e.reason)).toEqual(["expired", "expired"]);
    expect(state.lastingEffects).toEqual([]);
    expect(characterProfile(state, s.ally, deps)?.atk).toBe(2);
    expect(characterProfile(state, s.ally, deps)?.thw).toBe(1);
  });

  it("the bonus is on the chosen character alone: another character's basic attack that turn is unchanged", () => {
    const s = setup();
    const hero = heroForm(s.state, P1);
    const after = run(hero, { player: P2, power: `attack:${s.ally}`, target: s.villain }, use(s.phone, CALL)).state;
    const me = identityOf(after, P1);
    const then = run(
      after,
      {},
      { type: "basicAttack", playerId: P1, attackerInstanceId: me, targetInstanceId: s.villain },
    ).state;
    expect(mustInstance(then, s.villain).damage - mustInstance(after, s.villain).damage).toBe(2);
  });

  it("is a basic power to every reader: 'when your ally uses a basic attack' adds its +1 (2 + 1 + 1 = 4)", () => {
    const s = setup();
    const listening = playerCardIntoPlay(s.state, LISTENER.id, P2).state;
    const { state } = run(listening, { player: P2, power: `attack:${s.ally}`, target: s.villain }, use(s.phone, CALL));
    expect(mustInstance(state, s.villain).damage).toBe(4);
  });

  it("the controller may choose themself: a ready hero thwarts for THW 2 + 1 and exhausts", () => {
    const s = setup();
    const hero = heroForm(s.state, P1);
    const me = identityOf(hero, P1);
    const { state, seen } = run(hero, { player: P1, power: `thwart:${me}`, target: s.main }, use(s.phone, CALL));
    expect(optionIds(prompt(seen, "choosePlayer"))).toEqual([P1, P2]);
    expect(prompt(seen, "chooseBasicPower")?.playerId).toBe(P1);
    expect(mustInstance(state, s.main).threat).toBe(3);
    expect(mustInstance(state, me).exhausted).toBe(true);
    expect(mustInstance(state, s.ally).exhausted).toBe(false);
  });

  it("a player with no ready character cannot be chosen; with no such player the action is refused", () => {
    const s = setup();
    const spent = patch(s.state, s.ally, { exhausted: true });
    // Nobody can: both identities are alter-egos and the only ally is exhausted.
    const refused = applyCommand(spent, use(s.phone, CALL), deps);
    expect(refused.ok).toBe(false);
    // Player 1 in hero form is then the only eligible player, bound without asking.
    const hero = heroForm(spent, P1);
    const me = identityOf(hero, P1);
    const { state, seen } = run(hero, { power: `attack:${me}`, target: s.villain }, use(s.phone, CALL));
    expect(prompt(seen, "choosePlayer")).toBeUndefined();
    expect(optionIds(prompt(seen, "chooseBasicPower"))).toEqual([`attack:${me}`, `thwart:${me}`]);
    expect(mustInstance(state, s.villain).damage).toBe(3);
    // An exhausted hero is no candidate either (RRG 1.8 p. 10: "A character must exhaust to use this power").
    expect(applyCommand(patch(hero, me, { exhausted: true }), use(s.phone, CALL), deps).ok).toBe(false);
  });

  it("the bare effect on a player with no legal use does nothing and says so", () => {
    const s = setup();
    const spent = patch(s.state, s.ally, { exhausted: true });
    const { state, events, seen } = run(spent, {}, use(s.order, ORDER));
    expect(seen).toEqual([]);
    expect(of(events, "basicPowerNotMade")).toEqual([
      { type: "basicPowerNotMade", playerId: P2, sourceInstanceId: s.order, reason: "noLegalUse" },
    ]);
    expect(of(events, "basicPowerInstructed")).toEqual([]);
    expect(mustInstance(state, s.villain).damage).toBe(0);
    expect(state.lastingEffects).toEqual([]);
    expect(state.stack).toEqual([]);
  });

  it("guard holds: with a guard minion engaged with that player, the villain is no target", () => {
    const s = setup();
    const guarded = minionEngagedWith(s.state, BODYGUARD.id, P2);
    const { state, seen } = run(
      guarded.state,
      { player: P2, power: `attack:${s.ally}`, target: guarded.id },
      use(s.phone, CALL),
    );
    expect(optionIds(prompt(seen, "chooseBasicPowerTarget"))).toEqual([guarded.id]);
    expect(mustInstance(state, guarded.id).damage).toBe(3);
    expect(mustInstance(state, s.villain).damage).toBe(0);
  });

  it("a crisis icon holds: the main scheme is no target of the thwart, the crisis scheme is", () => {
    const s = setup();
    const crisis = encounterCardInVillainArea(s.state, CRISIS.id, 3);
    const { state, seen } = run(
      crisis.state,
      { player: P2, power: `thwart:${s.ally}`, target: crisis.id },
      use(s.phone, CALL),
    );
    expect(optionIds(prompt(seen, "chooseBasicPowerTarget"))).toEqual([crisis.id]);
    expect(mustInstance(state, crisis.id).threat).toBe(1);
    expect(mustInstance(state, s.main).threat).toBe(6);
  });

  it("a stunned character attacks: the stunned card is discarded, it exhausts, no damage, and the bonus ends", () => {
    const s = setup();
    const stunned = patch(s.state, s.ally, { statuses: { stunned: 1, confused: 0, tough: 0 } });
    const { state, events } = run(
      stunned,
      { player: P2, power: `attack:${s.ally}`, target: s.villain },
      use(s.phone, CALL),
    );
    expect(mustInstance(state, s.ally).statuses.stunned).toBe(0);
    expect(mustInstance(state, s.ally).exhausted).toBe(true);
    expect(mustInstance(state, s.villain).damage).toBe(0);
    // Not considered to have attacked: no consequential damage, and the +1s never started.
    expect(mustInstance(state, s.ally).damage).toBe(0);
    expect(of(events, "lastingEffectRetimed")).toEqual([]);
    expect(state.lastingEffects).toEqual([]);
    // Readied, its own next basic attack on its controller's turn would have no bonus left to pick up.
    expect(characterProfile(patch(state, s.ally, { exhausted: false }), s.ally, deps)?.atk).toBe(2);
  });

  it("a power with its own resource cost asks the chosen player to pay; unpaid, nothing of it happens", () => {
    const s = setup();
    const taxed = playerCardIntoPlay(patch(s.state, s.ally, { exhausted: true }), TAXED.id, P2);
    const plan = { player: P2, power: `attack:${taxed.id}`, target: s.villain };
    const paid = run(taxed.state, { ...plan, pay: true }, use(s.phone, CALL));
    expect(prompt(paid.seen, "spendResources")?.playerId).toBe(P2);
    expect(mustInstance(paid.state, s.villain).damage).toBe(3);
    expect(mustInstance(paid.state, taxed.id).exhausted).toBe(true);
    expect(mustPlayer(paid.state, P2).hand.length).toBeLessThan(mustPlayer(taxed.state, P2).hand.length);

    const unpaid = run(taxed.state, { ...plan, pay: false }, use(s.phone, CALL));
    expect(of(unpaid.events, "basicPowerNotMade").map((e) => e.reason)).toEqual(["costNotPaid"]);
    expect(mustInstance(unpaid.state, s.villain).damage).toBe(0);
    expect(mustInstance(unpaid.state, taxed.id).exhausted).toBe(false);
    expect(mustPlayer(unpaid.state, P2).hand).toEqual(mustPlayer(taxed.state, P2).hand);
    expect(unpaid.state.lastingEffects).toEqual([]);
    // A player who could not pay it at all has no legal use of that power.
    const broke = {
      ...taxed.state,
      players: taxed.state.players.map((p) => (p.playerId === P2 ? { ...p, hand: [] } : p)),
    };
    expect(applyCommand(broke, use(s.phone, CALL), deps).ok).toBe(false);
  });

  // Code review, Piece 10b: the instructed power could pay only a resource cost; any other cost shape was never
  // offered. RRG 1.8 "Cost" (p. 13): an additional cost is paid with the power's other costs, whoever's turn it is.
  it("a power's cost of two cards says so, and a cost of one says nothing (#659)", () => {
    const s = setup();
    const asked = (card: typeof DROPPER) => {
      const dropper = playerCardIntoPlay(patch(s.state, s.ally, { exhausted: true }), card.id, P2);
      const plan = { player: P2, power: `attack:${dropper.id}`, target: s.villain };
      const discard = mustPlayer(dropper.state, P2).hand.slice(0, card === DOUBLE_DROPPER ? 2 : 1);
      return prompt(run(dropper.state, { ...plan, discard }, use(s.phone, CALL)).seen, "chooseCostCards")?.prompt;
    };
    expect(asked(DOUBLE_DROPPER)).toHaveProperty("atLeast", 2);
    expect(asked(DROPPER)).not.toHaveProperty("atLeast");
  });

  it("a power whose own cost is 'discard 1 card from your hand' asks the chosen player which card and pays it", () => {
    const s = setup();
    const dropper = playerCardIntoPlay(patch(s.state, s.ally, { exhausted: true }), DROPPER.id, P2);
    const hand = mustPlayer(dropper.state, P2).hand;
    expect(hand.length).toBeGreaterThan(1);
    const picked = hand[1]!;
    const plan = { player: P2, power: `attack:${dropper.id}`, target: s.villain };
    const paid = run(dropper.state, { ...plan, discard: [picked] }, use(s.phone, CALL));
    const asked = prompt(paid.seen, "chooseCostCards");
    expect(asked?.playerId).toBe(P2);
    expect(asked?.prompt).toMatchObject({ instanceId: dropper.id, slot: "discard", mode: "discardFromHand" });
    expect(optionIds(asked)).toEqual(hand);
    expect([asked?.minSelections, asked?.maxSelections]).toEqual([0, 1]);
    expect(prompt(paid.seen, "spendResources")).toBeUndefined();
    expect(mustPlayer(paid.state, P2).hand).toEqual(hand.filter((id) => id !== picked));
    expect(mustPlayer(paid.state, P2).discard).toContain(picked);
    expect(mustInstance(paid.state, s.villain).damage).toBe(3);
    expect(mustInstance(paid.state, dropper.id).exhausted).toBe(true);
    expect(of(paid.events, "basicPowerNotMade")).toEqual([]);

    // Nothing picked backs out of the power, as it does for an interrupt's discard cost in a timing window.
    const declined = run(dropper.state, { ...plan, discard: [] }, use(s.phone, CALL));
    expect(of(declined.events, "basicPowerNotMade").map((e) => e.reason)).toEqual(["costNotPaid"]);
    expect(mustInstance(declined.state, s.villain).damage).toBe(0);
    expect(mustInstance(declined.state, dropper.id).exhausted).toBe(false);
    expect(mustPlayer(declined.state, P2).hand).toEqual(hand);
    expect(declined.state.lastingEffects).toEqual([]);

    // With no card to discard the power is no legal use, so the player cannot be chosen.
    const empty = {
      ...dropper.state,
      players: dropper.state.players.map((p) => (p.playerId === P2 ? { ...p, hand: [] } : p)),
    };
    expect(applyCommand(empty, use(s.phone, CALL), deps).ok).toBe(false);

    const replayed = replay(paid.session.log, deps);
    if (!replayed.ok) throw new Error(replayed.error.message);
    expect(replayed.state).toEqual(paid.state);
  });

  it("a discard and a resource cost together: the card picked to discard is not offered as payment", () => {
    const s = setup();
    const both = playerCardIntoPlay(patch(s.state, s.ally, { exhausted: true }), BOTH.id, P2);
    const hand = mustPlayer(both.state, P2).hand;
    const picked = hand[0]!;
    const plan = { player: P2, power: `attack:${both.id}`, target: s.villain };
    const paid = run(both.state, { ...plan, discard: [picked], pay: true }, use(s.phone, CALL));
    const payment = prompt(paid.seen, "spendResources");
    expect(payment?.playerId).toBe(P2);
    expect(optionIds(payment)).not.toContain(`hand:${picked}`);
    expect(optionIds(payment).length).toBeGreaterThan(0);
    expect(mustInstance(paid.state, s.villain).damage).toBe(3);
    expect(mustPlayer(paid.state, P2).discard).toContain(picked);

    // One card in hand cannot be both the discard and the payment: no legal use.
    const one = {
      ...both.state,
      players: both.state.players.map((p) => (p.playerId === P2 ? { ...p, hand: [picked] } : p)),
    };
    expect(applyCommand(one, use(s.phone, CALL), deps).ok).toBe(false);
  });

  it("a scheme's additional thwart cost is asked of that player as usual: paid, THW 1 + 1 comes off; declined, nothing", () => {
    const s = setup();
    const tolled = encounterCardInVillainArea(s.state, TOLLED.id, 6);
    const funded = giveCard(tolled.state, P2, SPARK.id).state;
    const plan = { player: P2, power: `thwart:${s.ally}`, target: tolled.id };
    const paid = run(funded, { ...plan, pay: true }, use(s.phone, CALL));
    expect(of(paid.events, "thwartCostAsked")).toHaveLength(1);
    expect(mustInstance(paid.state, tolled.id).threat).toBe(4);
    expect(mustInstance(paid.state, s.ally).exhausted).toBe(true);
    expect(paid.state.lastingEffects).toEqual([]);

    const declined = run(funded, { ...plan, pay: false }, use(s.phone, CALL));
    expect(mustInstance(declined.state, tolled.id).threat).toBe(6);
    expect(mustInstance(declined.state, s.ally).exhausted).toBe(false);
    // The +1s were for a use that never happened: they do not wait for the ally's next basic power.
    expect(declined.state.lastingEffects).toEqual([]);
  });

  it("replays deep-equal", () => {
    const s = setup();
    const hero = heroForm(playerCardIntoPlay(s.state, LISTENER.id, P2).state, P1);
    const { session } = run(
      hero,
      { player: P2, power: `thwart:${s.ally}`, target: s.main },
      use(s.phone, CALL),
      use(s.order, ORDER),
    );
    const replayed = replay(session.log, deps);
    if (!replayed.ok) throw new Error(replayed.error.message);
    expect(replayed.state).toEqual(session.state);
  });
});

/**
 * Owner decision, 2026-10-08 (docs/phase7-wave8.md §4.1 row 82): a character who may divide its basic power may
 * divide it when Cell Phone has them make it. The card prints "makes a basic attack or thwart"; RRG 1.8 FAQ "Wasp
 * (#1C)" (p. 61) treats her divided attack as her basic attack. No official source speaks of a basic power made on a
 * card's instruction. Before the decision the power was made undivided, with no way to divide it.
 */
describe("basicPowerBy: a character who may divide the basic power may divide it (row 82)", () => {
  /** Player 2 also controls the dividing ally (ATK 2), with a minion engaged with them beside the villain. */
  function split() {
    const s = setup();
    const splitter = playerCardIntoPlay(s.state, SPLITTER.id, P2);
    const thug = minionEngagedWith(splitter.state, THUG.id, P2);
    return { ...s, state: thug.state, splitter: splitter.id, thug: thug.id };
  }

  it("two targets and their shares: ATK 2 + 1 is divided 2 and 1, one attack on each in the order chosen", () => {
    const s = split();
    const { state, events, seen } = run(
      s.state,
      {
        player: P2,
        power: `attack:${s.splitter}`,
        targets: [s.villain, s.thug],
        shares: [`${s.villain}#1`, `${s.villain}#2`, `${s.thug}#1`],
      },
      use(s.phone, CALL),
    );
    const targets = prompt(seen, "chooseBasicPowerTarget");
    expect(targets?.prompt).toMatchObject({ mayDivide: true });
    expect(targets).toMatchObject({ minSelections: 1, maxSelections: 2 });
    const shares = prompt(seen, "divide");
    expect(shares?.prompt).toEqual({ kind: "divide", what: "damage", amount: 3, eachAtLeast: 1 });
    expect(shares).toMatchObject({ playerId: P2, minSelections: 3, maxSelections: 3 });
    // Each target can take all but the 1 the other must get.
    expect(optionIds(shares)).toEqual([`${s.villain}#1`, `${s.villain}#2`, `${s.thug}#1`, `${s.thug}#2`]);
    expect(mustInstance(state, s.villain).damage).toBe(2);
    expect(mustInstance(state, s.thug).damage).toBe(1);
    expect(mustInstance(state, s.splitter).exhausted).toBe(true);
    expect(of(events, "basicPowerInstructed")).toEqual([
      expect.objectContaining({
        characterInstanceId: s.splitter,
        power: "attack",
        targetInstanceId: s.villain,
        divide: [
          { targetInstanceId: s.villain, amount: 2 },
          { targetInstanceId: s.thug, amount: 1 },
        ],
      }),
    ]);
    // The +1 was for this use: nothing is left waiting.
    expect(state.lastingEffects).toEqual([]);
    expect(state.stack).toEqual([]);
  });

  it("one target chosen: the power is made undivided for ATK 2 + 1, and no division is asked", () => {
    const s = split();
    const { state, seen } = run(
      s.state,
      { player: P2, power: `attack:${s.splitter}`, targets: [s.thug] },
      use(s.phone, CALL),
    );
    expect(prompt(seen, "divide")).toBeUndefined();
    expect(mustInstance(state, s.thug).damage).toBe(3);
    expect(mustInstance(state, s.villain).damage).toBe(0);
  });

  it("a share of 0 for a chosen target is refused and the choice stays open", () => {
    const s = split();
    let state = s.state;
    const step = (command: Command): void => {
      const result = applyCommand(state, command, deps);
      if (!result.ok) throw new Error(result.error.message);
      state = result.state;
    };
    const answer = (selectedOptionIds: readonly string[]): Command => ({
      type: "resolveChoice",
      playerId: state.pendingChoice!.playerId,
      choiceId: state.pendingChoice!.choiceId,
      selectedOptionIds,
    });
    // Player 2 is the only player who can make a basic power, so no player is asked for.
    step(use(s.phone, CALL));
    expect(state.pendingChoice?.prompt.kind).toBe("chooseBasicPower");
    step(answer([`attack:${s.splitter}`]));
    step(answer([s.villain, s.thug]));
    expect(state.pendingChoice?.prompt.kind).toBe("divide");
    const none = applyCommand(state, answer([`${s.villain}#1`, `${s.villain}#2`, `${s.villain}#3`]), deps);
    expect(none.ok).toBe(false);
    // Fewer points than there are to divide.
    expect(applyCommand(state, answer([`${s.villain}#1`, `${s.thug}#1`]), deps).ok).toBe(false);
    expect(state.pendingChoice?.prompt.kind).toBe("divide");
    step(answer([`${s.villain}#1`, `${s.thug}#1`, `${s.thug}#2`]));
    expect(mustInstance(state, s.villain).damage).toBe(1);
    expect(mustInstance(state, s.thug).damage).toBe(2);
  });

  it("a character with no such rule gets one target and no `mayDivide`, as before", () => {
    const s = split();
    const { state, seen } = run(
      s.state,
      { player: P2, power: `attack:${s.ally}`, target: s.villain },
      use(s.phone, CALL),
    );
    const targets = prompt(seen, "chooseBasicPowerTarget");
    expect(targets?.prompt).toEqual({ kind: "chooseBasicPowerTarget", power: "attack", characterInstanceId: s.ally });
    expect(targets).toMatchObject({ minSelections: 1, maxSelections: 1 });
    expect(mustInstance(state, s.villain).damage).toBe(3);
  });

  it("her thwart is not hers to divide (the rule names her attack): one scheme", () => {
    const s = split();
    const crisis = encounterCardInVillainArea(s.state, TOLLED.id, 6);
    const { seen } = run(
      crisis.state,
      { player: P2, power: `thwart:${s.splitter}`, target: s.main },
      use(s.phone, CALL),
    );
    expect(prompt(seen, "chooseBasicPowerTarget")).toMatchObject({ maxSelections: 1 });
    expect(prompt(seen, "chooseBasicPowerTarget")?.prompt).not.toHaveProperty("mayDivide");
  });

  it("replays deep-equal", () => {
    const s = split();
    const { session } = run(
      s.state,
      {
        player: P2,
        power: `attack:${s.splitter}`,
        targets: [s.thug, s.villain],
        shares: [`${s.thug}#1`, `${s.villain}#1`, `${s.villain}#2`],
      },
      use(s.phone, CALL),
    );
    const replayed = replay(session.log, deps);
    if (!replayed.ok) throw new Error(replayed.error.message);
    expect(replayed.state).toEqual(session.state);
  });
});

/** A scheme that may be thwarted with either stat is two options on one card, so a client asks what each comes to. */
describe("basicPowerTargetStats: what each option of the target choice does", () => {
  /** Cell Phone stopped on "choose a scheme" for player 2's Brawler. */
  function atTheSchemes(
    statuses: Partial<GameState["instances"][string]["statuses"]> = {},
    support?: typeof WEARER.id,
  ) {
    const s = setup();
    const before = support ? playerCardIntoPlay(s.state, support, P2).state : s.state;
    const brawler = playerCardIntoPlay(before, BRAWLER.id, P2);
    const house = encounterCardInVillainArea(brawler.state, RED_HOUSE.id, 6);
    const held = mustInstance(house.state, brawler.id);
    let state: GameState = {
      ...house.state,
      instances: {
        ...house.state.instances,
        [brawler.id]: { ...held, statuses: { ...held.statuses, ...statuses } },
      },
    };
    const step = (command: Command): void => {
      const result = applyCommand(state, command, deps);
      if (!result.ok) throw new Error(result.error.message);
      state = result.state;
    };
    const answer = (optionId: string): void => {
      const choice = state.pendingChoice!;
      const { playerId, choiceId } = choice;
      step({ type: "resolveChoice", playerId, choiceId, selectedOptionIds: [optionId] });
    };
    step(use(s.phone, CALL));
    // Player 2 is the only one with a character to use, so the first question is which character.
    expect(basicPowerTargetStats(state, deps).size).toBe(0);
    answer(`thwart:${brawler.id}`);
    return { ...s, brawler: brawler.id, house: house.id, choice: () => state, answer };
  }

  it("the same scheme reads THW 1 + 1 one way and ATK 2 + 1 the other, with each column's consequential damage", () => {
    const t = atTheSchemes();
    expect(Object.fromEntries(basicPowerTargetStats(t.choice(), deps))).toEqual({
      [t.main]: { stat: "thw", value: 2, consequential: 1, replacedBy: null },
      [t.house]: { stat: "thw", value: 2, consequential: 1, replacedBy: null },
      [`${t.house}#atk`]: { stat: "atk", value: 3, consequential: 2, replacedBy: null },
    });
  });

  it.each(["", "#atk"])("a confused ally's option '%s' reads no consequential damage, and it takes none", (suffix) => {
    const t = atTheSchemes({ confused: 1 });
    const read = basicPowerTargetStats(t.choice(), deps).get(`${t.house}${suffix}`)!;
    expect(read).toMatchObject({ consequential: 0, replacedBy: "confused" });
    t.answer(`${t.house}${suffix}`);
    expect(mustInstance(t.choice(), t.house).threat).toBe(6);
    expect(mustInstance(t.choice(), t.brawler).damage).toBe(0);
  });

  it.each([
    ["", 1 - 1],
    ["#atk", 2 - 1],
  ])("a -1 after thwarting a side scheme is in the option '%s', and not in the main scheme's", (suffix, damage) => {
    const t = atTheSchemes({}, EASER.id);
    const reads = basicPowerTargetStats(t.choice(), deps);
    expect(reads.get(t.main)!.consequential).toBe(1);
    expect(reads.get(`${t.house}${suffix}`)!.consequential).toBe(damage);
    t.answer(`${t.house}${suffix}`);
    expect(mustInstance(t.choice(), t.brawler).damage).toBe(damage);
  });

  it.each([
    ["a rule prevents it", {}, GUARDER.id],
    ["the ally is tough", { tough: 1 }, undefined],
  ])("no consequential damage is read, or taken, when %s", (_why, statuses, support) => {
    const t = atTheSchemes(statuses, support);
    expect(basicPowerTargetStats(t.choice(), deps).get(`${t.house}#atk`)).toMatchObject({ value: 3, consequential: 0 });
    t.answer(`${t.house}#atk`);
    expect(mustInstance(t.choice(), t.house).threat).toBe(3);
    expect(mustInstance(t.choice(), t.brawler).damage).toBe(0);
  });

  // Retaliate's damage comes first and takes the tough card, so the consequential damage lands (RRG 1.8 "Consequential
  // Damage", p. 13). A ranged attacker ignores retaliate (p. 36) and keeps the card for it.
  it.each([
    ["a retaliating minion", BRAWLER.id, STINGER.id, 2, undefined],
    ["a minion without retaliate", BRAWLER.id, THUG.id, 0, undefined],
    ["a retaliating minion, with ranged", ARCHER.id, STINGER.id, 0, undefined],
    ["a retaliating minion, its attacks given ranged", BRAWLER.id, STINGER.id, 0, SCOPE.id],
  ])("a tough ally attacking %s", (_what, card, enemy, damage, support) => {
    const s = setup();
    const before = support ? playerCardIntoPlay(s.state, support, P2).state : s.state;
    const ally = playerCardIntoPlay(before, card, P2);
    const minion = minionEngagedWith(ally.state, enemy, P2);
    const statuses = { ...mustInstance(minion.state, ally.id).statuses, tough: 1 };
    const state = patch(minion.state, ally.id, { statuses });
    const attack = {
      characterInstanceId: ally.id,
      power: "attack",
      targetInstanceId: minion.id,
      useAtk: false,
    } as const;
    expect(basicPowerStatOf(state, deps, P2, attack).consequential).toBe(damage);
    const after = run(state, { player: P2, power: `attack:${ally.id}`, target: minion.id }, use(s.phone, CALL)).state;
    expect(mustInstance(after, ally.id)).toMatchObject({ damage });
  });

  it.each([
    ["the one that retaliates", STINGER.id],
    ["the one that does not", THUG.id],
  ])("a tough ally that must attack every enemy loses the card to retaliate, aimed at %s", (_what, aimed) => {
    const s = setup();
    const ally = playerCardIntoPlay(s.state, BURSTER.id);
    const stinger = minionEngagedWith(ally.state, STINGER.id, P1);
    const thug = minionEngagedWith(stinger.state, THUG.id, P1);
    const statuses = { ...mustInstance(thug.state, ally.id).statuses, tough: 1 };
    const state = patch(thug.state, ally.id, { statuses });
    const target = aimed === THUG.id ? thug.id : stinger.id;
    const attack = { characterInstanceId: ally.id, power: "attack", targetInstanceId: target, useAtk: false } as const;
    expect(basicPowerStatOf(state, deps, P1, attack).consequential).toBe(2);
    const command = {
      type: "basicAttack",
      playerId: P1,
      attackerInstanceId: ally.id,
      targetInstanceId: target,
    } as const;
    const result = applyCommand(state, command, deps);
    if (!result.ok) throw new Error(result.error.message);
    expect(mustInstance(result.state, thug.id).damage).toBe(1);
    expect(mustInstance(result.state, ally.id).damage).toBe(2);
  });

  it("an attack a card instructs is split the same way, so every enemy's retaliate counts", () => {
    const s = setup();
    const ally = playerCardIntoPlay(s.state, BURSTER.id, P2);
    const stinger = minionEngagedWith(ally.state, STINGER.id, P2);
    const thug = minionEngagedWith(stinger.state, THUG.id, P2);
    const statuses = { ...mustInstance(thug.state, ally.id).statuses, tough: 1 };
    let state = patch(thug.state, ally.id, { statuses });
    const step = (command: Command): void => {
      const result = applyCommand(state, command, deps);
      if (!result.ok) throw new Error(result.error.message);
      state = result.state;
    };
    const answer = (optionId: string): void => {
      const { playerId, choiceId } = state.pendingChoice!;
      step({ type: "resolveChoice", playerId, choiceId, selectedOptionIds: [optionId] });
    };
    step(use(s.phone, CALL));
    answer(`attack:${ally.id}`);
    const reads = basicPowerTargetStats(state, deps);
    expect(reads.get(stinger.id)!.consequential).toBe(2);
    expect(reads.get(thug.id)!.consequential).toBe(2);
    // The split is no choice: one enemy is picked, and no division is offered.
    expect(state.pendingChoice).toMatchObject({ minSelections: 1, maxSelections: 1 });
    expect(state.pendingChoice!.prompt).not.toHaveProperty("mayDivide");
    answer(thug.id);
    // ATK 3 + 1 among the villain and both minions: the one picked gets the point left over.
    expect(mustInstance(state, thug.id).damage).toBe(2);
    expect(mustInstance(state, stinger.id).damage).toBe(1);
    expect(mustInstance(state, s.villain).damage).toBe(1);
    expect(mustInstance(state, ally.id).damage).toBe(2);
  });

  describe("a character that must attack every enemy (Bombshell)", () => {
    /** The ally of `player`, with these minions engaged with them. */
    const board = (player: PlayerId, ...cards: readonly string[]) => {
      const s = setup();
      const ally = playerCardIntoPlay(s.state, BURSTER.id, player);
      let state = ally.state;
      const minions = cards.map((card) => {
        const placed = minionEngagedWith(state, card as typeof THUG.id, player);
        state = placed.state;
        return placed.id;
      });
      return { ...s, state, ally: ally.id, minions };
    };
    const own = (b: ReturnType<typeof board>, targetInstanceId: InstanceId) =>
      applyCommand(b.state, { type: "basicAttack", playerId: P1, attackerInstanceId: b.ally, targetInstanceId }, deps);
    const called = (b: ReturnType<typeof board>, target: InstanceId) =>
      run(b.state, { player: P2, power: `attack:${b.ally}`, target }, use(b.phone, CALL));

    // "A target that 'cannot take damage' is not a valid target" (RRG 1.8 "Target", p. 43), so the split leaves it out.
    it("an enemy that cannot take damage is left out of her own attack", () => {
      const b = board(P1, SHIELDED.id, THUG.id);
      const [shielded, thug] = b.minions as [InstanceId, InstanceId];
      const result = own(b, thug);
      if (!result.ok) throw new Error(result.error.message);
      expect(mustInstance(result.state, thug).damage).toBe(2);
      expect(mustInstance(result.state, b.villain).damage).toBe(1);
      expect(mustInstance(result.state, shielded).damage).toBe(0);
      expect(own(b, shielded).ok).toBe(false);
    });

    it("an enemy that cannot take damage is left out of an attack a card instructs", () => {
      const b = board(P2, SHIELDED.id, THUG.id);
      const [shielded, thug] = b.minions as [InstanceId, InstanceId];
      const { state, events, seen } = called(b, thug);
      expect([...optionIds(prompt(seen, "chooseBasicPowerTarget"))].sort()).toEqual([b.villain, thug].sort());
      expect(mustInstance(state, thug).damage).toBe(2);
      expect(mustInstance(state, b.villain).damage).toBe(2);
      expect(mustInstance(state, shielded).damage).toBe(0);
      // The log names each share.
      expect(of(events, "basicPowerInstructed")).toEqual([
        expect.objectContaining({
          targetInstanceId: thug,
          divide: [
            { targetInstanceId: thug, amount: 2 },
            { targetInstanceId: b.villain, amount: 2 },
          ],
        }),
      ]);
    });

    it("with one enemy there is nothing to divide", () => {
      const b = board(P2);
      const { state, events } = called(b, b.villain);
      expect(mustInstance(state, b.villain).damage).toBe(4);
      expect(of(events, "basicPowerInstructed")[0]).not.toHaveProperty("divide");
    });

    // RRG 1.8 "Stun, Stunned" (p. 41): no attack is made, so any enemy may be named, whatever makes it no valid target.
    it.each(["own", "instructed"] as const)("stunned, an attempt on any enemy only removes the card (%s)", (route) => {
      const b = board(route === "own" ? P1 : P2, SHIELDED.id, THUG.id);
      const [shielded, thug] = b.minions as [InstanceId, InstanceId];
      const statuses = { ...mustInstance(b.state, b.ally).statuses, stunned: 1 };
      const stunned = { ...b, state: patch(b.state, b.ally, { statuses }) };
      const attempt = () => {
        if (route === "instructed") return called(stunned, shielded);
        const result = own(stunned, shielded);
        if (!result.ok) throw new Error(result.error.message);
        return result;
      };
      const { state, events } = attempt();
      expect(mustInstance(state, b.ally).statuses.stunned).toBe(0);
      for (const id of [shielded, thug, b.villain, b.ally]) expect(mustInstance(state, id).damage).toBe(0);
      for (const event of of(events, "basicPowerInstructed")) expect(event).not.toHaveProperty("divide");
    });
  });

  // The ally thwarted, whichever stat it used, so only the thwart's standing modifier counts (RRG 1.8 "Ally", p. 7).
  it.each([
    ["", 1 + 2],
    ["#atk", 2 + 2],
  ])("the option '%s' adds the thwart's consequential modifier and never the attack's", (suffix, damage) => {
    const t = atTheSchemes({}, WEARER.id);
    expect(basicPowerTargetStats(t.choice(), deps).get(`${t.house}${suffix}`)!.consequential).toBe(damage);
    t.answer(`${t.house}${suffix}`);
    expect(mustInstance(t.choice(), t.brawler).damage).toBe(damage);
  });

  it.each(["", "#atk"])("the option '%s' then does what it read", (suffix) => {
    const t = atTheSchemes();
    const read = basicPowerTargetStats(t.choice(), deps).get(`${t.house}${suffix}`)!;
    t.answer(`${t.house}${suffix}`);
    expect(mustInstance(t.choice(), t.house).threat).toBe(6 - read.value);
    expect(mustInstance(t.choice(), t.brawler).damage).toBe(read.consequential);
  });
});
