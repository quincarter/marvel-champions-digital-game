/**
 * `RuleSpec statCannotExceed`: "Namor's ATK cannot exceed 4." (Namor ally, community pack `ff-campaign-cards-dh` 34;
 * issue #1229). A ceiling on the computed stat, after every other modifier.
 *
 * Sources: RRG 1.8 "Cannot" (p. 11): "The word 'cannot' is absolute and cannot be countermanded by other abilities or
 * effects." "Modifiers" (p. 29): the value is recalculated from the base and every active modifier on each check, so
 * the cap removed, the stat reads its full sum again. "Dash (Value)" (p. 15): a dash is an unmodifiable 0. "Attack
 * (Player Ability Type)" (p. 10): a basic attack deals damage equal to ATK; "additional" damage modifies the attack
 * ("Alteration Effect", p. 7), not the ATK, so it is added after the cap.
 *
 * Synthetic cards only.
 */

import { flat, type CardId } from "@mc/content";
import { describe, expect, it } from "vitest";
import type { AbilityDefinition, RuleSpec, StatModifierSpec } from "./abilities.js";
import type { Command } from "./commands.js";
import { replay, startSession } from "./engine.js";
import type { InstanceId } from "./ids.js";
import { characterProfile, mustInstance, mustPlayer } from "./query.js";
import { cardsInPlay } from "./select.js";
import { defendPreview, type DefendOptionPreview } from "./defend-preview.js";
import { EXACTLY_DEFENDED_RESULT } from "./trigger-events.js";
import type { EffectSpec, TargetQuery } from "./spec.js";
import type { GameState } from "./state.js";
import { depsOf, stubAbility } from "./testing/abilities.js";
import { driveSession } from "./testing/drive.js";
import { stubAlly, stubEvent, stubSupport, stubTreachery, stubUpgrade, stubVillain } from "./testing/fixtures.js";
import { defaultPick, giveCard } from "./testing/scenario.js";
import { copiesOf, gameAtFirstTurn, P1, playerCardIntoPlay } from "./testing/wave3.js";

const SELF = { self: true } as const;
const NAMOR_Q: TargetQuery = { printedId: "namor" as CardId };
const constant = (id: string, rules: readonly RuleSpec[], modifiers: readonly StatModifierSpec[] = []) =>
  stubAbility(id, {
    trigger: { kind: "constant", rules, ...(modifiers.length > 0 ? { modifiers } : {}) },
    effects: [],
  } satisfies AbilityDefinition);
const cap = (target: TargetQuery, stat: "atk" | "thw" | "hp", max: number): RuleSpec => ({
  kind: "statCannotExceed",
  stat,
  max,
  target,
});
const eventOf = (id: string, effects: readonly EffectSpec[]) => {
  const ability = stubAbility(`${id}.action`, { trigger: { kind: "action" }, effects });
  return { ability, card: stubEvent({ id, cost: 0, abilities: [ability.ref] }) };
};

/** "Namor's ATK cannot exceed 4." on the ally itself. */
const NAMOR_CAP = constant("namor.cap", [cap(SELF, "atk", 4)]);
const NAMOR = stubAlly({ id: "namor", cost: 0, atk: 3, thw: 1, hp: 5, abilities: [NAMOR_CAP.ref] });
/** The same printed stats with no cap of its own (a cap is brought by a support, so it can leave play). */
const PLAIN_ID = "plain-namor" as CardId;
const PLAIN = stubAlly({ id: PLAIN_ID, cost: 0, atk: 3, thw: 1, hp: 5 });
const DASHED = stubAlly({ id: "dashed", cost: 0, atk: null, thw: 1, hp: 5, abilities: [NAMOR_CAP.ref] });
const PLAIN_Q: TargetQuery = { printedId: PLAIN_ID };
const ALLIES: TargetQuery = { categories: ["ally"] };

/** An upgrade giving +2 ATK, +3 THW and +3 hit points to every ally. */
const TRIDENT_BONUS = constant(
  "trident.bonus",
  [],
  [
    { stat: "atk", amount: 2, target: ALLIES },
    { stat: "thw", amount: 3, target: ALLIES },
    { stat: "hp", amount: 3, target: ALLIES },
  ],
);
const TRIDENT = stubUpgrade({ id: "trident", cost: 0, abilities: [TRIDENT_BONUS.ref] });
const WEAKEN = constant("weaken.minus", [], [{ stat: "atk", amount: -1, target: ALLIES }]);
const SAPPED = stubUpgrade({ id: "sapped", cost: 0, abilities: [WEAKEN.ref] });
const DOUBLE = constant("double.atk", [{ kind: "multiplyStat", stat: "atk", factor: 2, target: ALLIES }]);
const DOUBLER = stubSupport({ id: "doubler", cost: 0, abilities: [DOUBLE.ref] });
/** Caps carried by supports: removable, and stackable on one ally. */
const LEASH_RULE = constant("leash.cap", [cap(PLAIN_Q, "atk", 4)]);
const LEASH = stubSupport({ id: "leash", cost: 0, abilities: [LEASH_RULE.ref] });
const TIGHT_RULE = constant("tight.cap", [cap(PLAIN_Q, "atk", 2), cap(PLAIN_Q, "thw", 3), cap(PLAIN_Q, "hp", 6)]);
const TIGHT = stubSupport({ id: "tight", cost: 0, abilities: [TIGHT_RULE.ref] });
/** "Attacks by Namor deal 2 additional damage": an attack's damage, not his ATK. */
const FURY_RULE = constant("fury.extra", [
  { kind: "attacksDealExtraDamage", amount: 2, target: { categories: ["villain"] }, attacker: NAMOR_Q },
]);
const FURY = stubSupport({ id: "fury", cost: 0, abilities: [FURY_RULE.ref] });

const DROP_LEASH = eventOf("drop-leash", [
  { kind: "moveCards", cards: { kind: "ref", ref: { kind: "each", query: { printedId: LEASH.id } } }, to: "discard" },
]);
/** "Namor gets +3 ATK until the end of the phase": a temporary ATK boost, capped like any ATK modifier. */
const SURGE = eventOf("surge", [
  {
    kind: "modifyStatUntil",
    stat: "atk",
    amount: { kind: "const", value: 3 },
    target: { kind: "each", query: NAMOR_Q },
    until: "endOfPhase",
  },
]);
/** "Namor's hit points cannot exceed N" until the end of the phase (`applyRuleUntil`). */
const hpCapEvent = (max: number) =>
  eventOf(`hp-cap-${max}`, [
    { kind: "applyRuleUntil", rule: cap({ printedId: PLAIN_ID }, "hp", max), until: "endOfPhase" },
  ]);
const HP_CAP_3 = hpCapEvent(3);
const HP_CAP_6 = hpCapEvent(6);
const EVENTS = [DROP_LEASH, SURGE, HP_CAP_3, HP_CAP_6];

/** "Forced Interrupt: When Namor attacks, he gets +2 ATK for this attack." (`modifyAttack.atkBonus`). */
const RAGE = stubAbility("rage.forced-interrupt", {
  trigger: { kind: "interrupt", forced: true, on: { on: "attack", selfIs: "source" } },
  effects: [{ kind: "modifyAttack", atkBonus: { kind: "const", value: 2 } }],
});
const RAGING = stubAlly({ id: "raging", cost: 0, atk: 3, thw: 1, hp: 5, abilities: [NAMOR_CAP.ref, RAGE.ref] });

const deps = depsOf(
  NAMOR_CAP,
  TRIDENT_BONUS,
  WEAKEN,
  DOUBLE,
  LEASH_RULE,
  TIGHT_RULE,
  FURY_RULE,
  RAGE,
  ...EVENTS.map((e) => e.ability),
);
const VILLAIN = stubVillain({ id: "big-villain", stages: [{ hp: flat(40), atk: 1, sch: 1 }] });
const CARDS = [
  NAMOR,
  RAGING,
  PLAIN,
  DASHED,
  TRIDENT,
  SAPPED,
  DOUBLER,
  LEASH,
  TIGHT,
  FURY,
  VILLAIN,
  ...EVENTS.map((e) => e.card),
];

/** A first turn with `cards` in P1's play area, in order; returns the first one's id. */
function table(...cards: readonly CardId[]): { readonly state: GameState; readonly id: InstanceId } {
  const deck = CARDS.filter((card) => card.id !== VILLAIN.id).flatMap((card) => copiesOf(card.id, 2));
  let state = gameAtFirstTurn({ cards: CARDS, deps, villain: VILLAIN, deck });
  // Attacks are hero actions; the ally attacks in hero form's turn.
  state = { ...state, players: state.players.map((p) => ({ ...p, identity: { ...p.identity, form: "hero" } })) };
  let first: InstanceId | undefined;
  for (const card of cards) {
    const placed = playerCardIntoPlay(state, card);
    state = placed.state;
    first ??= placed.id;
  }
  return { state, id: first! };
}
const profile = (state: GameState, id: InstanceId) => characterProfile(state, id, deps)!;

/** Runs commands through a session and checks the log replays to the same state. */
function run(state: GameState, commands: readonly Command[]): GameState {
  const driven = driveSession(startSession(state), deps, commands);
  const replayed = replay(driven.session.log, deps);
  if (!replayed.ok) throw new Error(replayed.error.message);
  expect(replayed.state).toEqual(driven.session.state);
  return driven.session.state;
}
function play(state: GameState, card: CardId): GameState {
  const given = giveCard(state, P1, card);
  return run(given.state, [
    { type: "playCard", playerId: P1, cardInstanceId: given.id, payment: [], attachToInstanceId: null },
  ]);
}

describe("statCannotExceed: a ceiling on the computed stat (RRG 1.8 'Cannot', p. 11)", () => {
  it("an ally with ATK 3 and +2 from an upgrade reads 4 under 'cannot exceed 4'", () => {
    const { state, id } = table(NAMOR.id, TRIDENT.id);
    expect(profile(state, id).atk).toBe(4);
    // Only ATK is capped: his THW (1 + 3) and hit points (5 + 3) are not.
    expect(profile(state, id).thw).toBe(4);
    expect(profile(state, id).maxHp).toBe(8);
  });

  it("a value at or below the cap is unaffected: 3 printed, 2 with -1", () => {
    const printed = table(NAMOR.id);
    expect(profile(printed.state, printed.id).atk).toBe(3);
    const { state, id } = table(NAMOR.id, SAPPED.id);
    expect(profile(state, id).atk).toBe(2);
  });

  it("the cap holds over a doubling, applied after it: (3 + 2) x 2 = 10 reads 4", () => {
    const { state, id } = table(NAMOR.id, TRIDENT.id, DOUBLER.id);
    expect(profile(state, id).atk).toBe(4);
  });

  it("removing the cap restores the full sum, 5, and the log replays to the same state", () => {
    const { state, id } = table(PLAIN.id, TRIDENT.id, LEASH.id);
    expect(profile(state, id).atk).toBe(4);
    const after = play(state, DROP_LEASH.card.id);
    expect(profile(after, id).atk).toBe(5);
  });

  it("of two caps the lower one wins, and THW and hit points are capped the same way", () => {
    const { state, id } = table(PLAIN.id, TRIDENT.id, LEASH.id, TIGHT.id);
    expect(profile(state, id)).toMatchObject({ atk: 2, thw: 3, maxHp: 6 });
  });

  it("a printed dash stays an unmodifiable 0 under the cap (RRG 1.8 p. 15)", () => {
    const { state, id } = table(DASHED.id, TRIDENT.id);
    expect(profile(state, id).atk).toBe(0);
  });

  it("a temporary '+3 ATK' is capped; an attack's additional damage is not ATK and is added on top", () => {
    const { state, id } = table(NAMOR.id, FURY.id);
    const surged = play(state, SURGE.card.id);
    expect(profile(surged, id).atk).toBe(4);
    const villainId = surged.villains[0]!.instanceId;
    const attacked = run(surged, [
      { type: "basicAttack", playerId: P1, attackerInstanceId: id, targetInstanceId: villainId },
    ]);
    // 4 ATK (3 + 3, capped) plus 2 additional damage from the attack.
    expect(mustInstance(attacked, villainId).damage).toBe(6);
  });

  it("'+2 ATK for this attack' (`modifyAttack.atkBonus`) is capped: ATK 3 + 2 deals 4", () => {
    const { state, id } = table(RAGING.id);
    const villainId = state.villains[0]!.instanceId;
    const attacked = run(state, [
      { type: "basicAttack", playerId: P1, attackerInstanceId: id, targetInstanceId: villainId },
    ]);
    expect(mustInstance(attacked, villainId).damage).toBe(4);
  });
});

describe("statCannotExceed on hit points: the defeat check reads the capped value", () => {
  /** The ally with 3 damage on it (surgery), then an event caps its hit points. */
  function damagedThenCapped(event: CardId): { readonly state: GameState; readonly id: InstanceId } {
    const placed = table(PLAIN.id);
    const state = {
      ...placed.state,
      instances: { ...placed.state.instances, [placed.id]: { ...mustInstance(placed.state, placed.id), damage: 3 } },
    };
    return { state: play(state, event), id: placed.id };
  }

  it("an ally with 5 hit points and 3 damage is defeated under a cap of 3", () => {
    const { state, id } = damagedThenCapped(HP_CAP_3.card.id);
    expect(cardsInPlay(state)).not.toContain(id);
  });

  it("a cap of 6 does not lower its 5 hit points, and it stays in play", () => {
    const { state, id } = damagedThenCapped(HP_CAP_6.card.id);
    expect(cardsInPlay(state)).toContain(id);
    expect(profile(state, id).maxHp).toBe(5);
  });
});

describe("statCannotExceed on an enemy: boost icons count toward its ATK and SCH (RRG 1.8 'Boost', p. 11)", () => {
  /** "This enemy's ATK cannot exceed 4. Its SCH cannot exceed 2." */
  const ENEMY_CAP = constant("brute.cap", [
    cap(SELF, "atk", 4),
    { kind: "statCannotExceed", stat: "sch", max: 2, target: SELF },
  ]);
  /** Three boost icons each. */
  const SPIKE = stubTreachery({ id: "spike", boostIcons: 3 });
  const brute = (capped: boolean) =>
    stubVillain({
      id: "brute",
      stages: [{ hp: flat(30), atk: 2, sch: 1, abilities: capped ? [ENEMY_CAP.ref] : [] }],
    });
  const enemyDeps = depsOf(ENEMY_CAP);

  function villainPhase(capped: boolean, form: "hero" | "alterEgo") {
    let state: GameState = gameAtFirstTurn({
      cards: [SPIKE],
      deps: enemyDeps,
      villain: brute(capped),
      encounter: copiesOf(SPIKE.id, 30),
    });
    state = { ...state, players: state.players.map((p) => ({ ...p, identity: { ...p.identity, form } })) };
    const hero = mustPlayer(state, P1).identity.instanceId;
    const driven = driveSession(startSession(state), enemyDeps, [{ type: "endTurn", playerId: P1 }], defaultPick);
    const replayed = replay(driven.session.log, enemyDeps);
    if (!replayed.ok) throw new Error(replayed.error.message);
    expect(replayed.state).toEqual(driven.session.state);
    const after = driven.session.state;
    return {
      damage: mustInstance(after, hero).damage,
      threat: mustInstance(after, after.mainScheme.instanceId).threat,
    };
  }

  it("an attack of ATK 2 + 3 boost icons deals 5 uncapped and 4 under 'ATK cannot exceed 4'", () => {
    expect(villainPhase(false, "hero").damage).toBe(5);
    expect(villainPhase(true, "hero").damage).toBe(4);
  });

  it("a scheme of SCH 1 + 3 boost icons places 2 fewer threat under 'SCH cannot exceed 2' (4 against 2)", () => {
    const uncapped = villainPhase(false, "alterEgo").threat;
    const capped = villainPhase(true, "alterEgo").threat;
    expect(uncapped - capped).toBe(2);
  });
});

describe("statCannotExceed on one activation: the cap is applied once, to the stat with the activation's own bonus", () => {
  /** "This enemy's ATK cannot exceed 4. Its SCH cannot exceed 4." */
  const CAP_4 = constant("giant.cap", [
    cap(SELF, "atk", 4),
    { kind: "statCannotExceed", stat: "sch", max: 4, target: SELF },
  ]);
  const you = { kind: "controller" } as const;
  const theVillain = { kind: "villain" } as const;
  const actionOf = (id: string, effect: EffectSpec) => eventOf(id, [effect]);
  /** "The villain attacks you with -1 ATK" / "-3 ATK"; "the villain schemes with -1 SCH". */
  const WEAK_ATTACK = actionOf("weak-attack", {
    kind: "enemyAttack",
    enemies: theVillain,
    against: you,
    atkBonus: { kind: "const", value: -1 },
  });
  const FEEBLE_ATTACK = actionOf("feeble-attack", {
    kind: "enemyAttack",
    enemies: theVillain,
    against: you,
    atkBonus: { kind: "const", value: -3 },
  });
  const WEAK_SCHEME = actionOf("weak-scheme", {
    kind: "enemyScheme",
    enemies: theVillain,
    against: you,
    schBonus: { kind: "const", value: -1 },
  });
  const ACTIONS = [WEAK_ATTACK, FEEBLE_ATTACK, WEAK_SCHEME];
  /** No boost icons, and three. */
  const BLANK = stubTreachery({ id: "blank", boostIcons: 0 });
  const SPIKE = stubTreachery({ id: "spike-3", boostIcons: 3 });
  const actionDeps = depsOf(CAP_4, ...ACTIONS.map((a) => a.ability));

  function activate(
    villain: { atk: number; sch: number; capped: boolean },
    boost: typeof BLANK,
    action: (typeof ACTIONS)[number],
    form: "hero" | "alterEgo",
  ) {
    const VILLAIN_CARD = stubVillain({
      id: "giant",
      stages: [{ hp: flat(30), atk: villain.atk, sch: villain.sch, abilities: villain.capped ? [CAP_4.ref] : [] }],
    });
    let state: GameState = gameAtFirstTurn({
      cards: [BLANK, SPIKE, ...ACTIONS.map((a) => a.card)],
      deps: actionDeps,
      villain: VILLAIN_CARD,
      deck: ACTIONS.flatMap((a) => copiesOf(a.card.id, 2)),
      encounter: copiesOf(boost.id, 30),
    });
    state = { ...state, players: state.players.map((p) => ({ ...p, identity: { ...p.identity, form } })) };
    const hero = mustPlayer(state, P1).identity.instanceId;
    const threatBefore = mustInstance(state, state.mainScheme.instanceId).threat;
    const given = giveCard(state, P1, action.card.id);
    const previews: (readonly DefendOptionPreview[])[] = [];
    const pick = (current: GameState): readonly string[] => {
      const preview = defendPreview(current, actionDeps);
      if (preview) previews.push(preview);
      return defaultPick(current);
    };
    const driven = driveSession(
      startSession(given.state),
      actionDeps,
      [{ type: "playCard", playerId: P1, cardInstanceId: given.id, payment: [], attachToInstanceId: null }],
      pick,
    );
    const replayed = replay(driven.session.log, actionDeps);
    if (!replayed.ok) throw new Error(replayed.error.message);
    expect(replayed.state).toEqual(driven.session.state);
    const after = driven.session.state;
    return {
      damage: mustInstance(after, hero).damage,
      threat: mustInstance(after, after.mainScheme.instanceId).threat - threatBefore,
      previews,
    };
  }
  /** What the defend prompt's undefended option said the attack would deal, at `icons` boost icons. */
  const previewedUndefended = (previews: readonly (readonly DefendOptionPreview[])[], icons: number) =>
    previews[0]
      ?.find((option) => option.defenderInstanceId === null)
      ?.bands.find((band) => band.boostFrom <= icons && icons <= band.boostTo)?.damageDealt;

  it("ATK 6 under a cap of 4 with -1 ATK for this attack deals min(6 - 1, 4) = 4, as previewed", () => {
    const run = activate({ atk: 6, sch: 1, capped: true }, BLANK, WEAK_ATTACK, "hero");
    expect(run.damage).toBe(4);
    expect(previewedUndefended(run.previews, 0)).toBe(4);
  });

  it("SCH 6 under a cap of 4 with -1 SCH for this scheme places min(6 - 1, 4) = 4 threat", () => {
    const run = activate({ atk: 1, sch: 6, capped: true }, BLANK, WEAK_SCHEME, "alterEgo");
    expect(run.threat).toBe(4);
  });

  it("uncapped, ATK 2 with -3 ATK and 3 boost icons deals max(0, 2 - 3 + 3) = 2, as previewed", () => {
    const run = activate({ atk: 2, sch: 1, capped: false }, SPIKE, FEEBLE_ATTACK, "hero");
    expect(run.damage).toBe(2);
    expect(previewedUndefended(run.previews, 3)).toBe(2);
  });
});

describe("an uncapped negative total ATK is unchanged by the cap's ordering", () => {
  /** "Forced Response: After a hero exactly defends this enemy's attack, place a counter here." */
  const EXACT = stubAbility("zero.exact", {
    trigger: {
      kind: "response",
      forced: true,
      on: { on: "defended", selfIs: "source", requireResults: { [EXACTLY_DEFENDED_RESULT]: 1 } },
    },
    effects: [
      { kind: "addCounters", target: { kind: "self" }, counterType: "exact", amount: { kind: "const", value: 1 } },
    ],
  });
  /** "When this enemy attacks, it gets -3 ATK for this attack." */
  const SAP = stubAbility("zero.sap", {
    trigger: { kind: "interrupt", forced: true, on: { on: "enemyAttack", selfIs: "source" } },
    effects: [{ kind: "modifyAttack", atkBonus: { kind: "const", value: -3 } }],
  });
  /** "Heroes get -10 DEF": the defending hero's DEF is 0. */
  const NO_DEF = constant("zero.no-def", [], [{ stat: "def", amount: -10, target: { categories: ["hero"] } }]);
  const BLANK = stubTreachery({ id: "zero-blank", boostIcons: 0 });
  const zeroDeps = depsOf(EXACT, SAP, NO_DEF);

  it("ATK 1 with -3 ATK totals -2, so a hero's DEF 0 basic defense is not an exact defense", () => {
    const abilities = [EXACT, SAP, NO_DEF];
    let state: GameState = gameAtFirstTurn({
      cards: [BLANK],
      deps: zeroDeps,
      villain: stubVillain({
        id: "zero",
        stages: [{ hp: flat(30), atk: 1, sch: 1, abilities: abilities.map((a) => a.ref) }],
      }),
      encounter: copiesOf(BLANK.id, 30),
    });
    state = {
      ...state,
      players: state.players.map((p) => ({
        ...p,
        identity: { ...p.identity, form: "hero" as const, heroFormIndex: 0 },
      })),
    };
    const villain = state.villains[0]!.instanceId;
    const hero = mustPlayer(state, P1).identity.instanceId;
    expect(characterProfile(state, hero, zeroDeps)!.def).toBe(0);
    const pick = (current: GameState): readonly string[] =>
      current.pendingChoice?.prompt.kind === "declareDefender" ? [hero] : defaultPick(current);
    const driven = driveSession(startSession(state), zeroDeps, [{ type: "endTurn", playerId: P1 }], pick);
    const after = driven.session.state;
    expect(mustInstance(after, villain).counters["exact"] ?? 0).toBe(0);
    expect(mustInstance(after, hero).damage).toBe(0);
  });
});
