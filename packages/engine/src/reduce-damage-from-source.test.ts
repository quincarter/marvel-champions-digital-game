/**
 * `RuleSpec reduceDamageTaken.fromSource` (#1231): "Reduce the damage dealt by each minion engaged with that player by
 * 1" (community pack `ff-campaign-cards-dh`, Enhanced Equipment). The owner ruled it reaches every damage those minions
 * deal, not only their attacks', so the filter reads the damage's source as `cannotTakeDamage.fromSource` does
 * (`damageSourcesMatch`): an attack's attacking character, or the card whose ability dealt the damage.
 *
 * Sources: RRG 1.8 "Modifiers" (p. 29), "Attack (Enemy Activation)" (pp. 8-9), "When Revealed" (p. 48), "Boost,
 * Boost Icon" (p. 11: "Damage dealt by a boost ability is not considered to be damage dealt by the activation"),
 * "Indirect Damage" (p. 24), "Lasting Effects" (p. 26).
 *
 * Synthetic cards, one seat unless a test says otherwise. The stub hero has DEF 2 and 10 hit points; the villain has a dashed ATK, so only the
 * minion's and the treachery's damage counts, and the encounter deck's other cards have no boost icons.
 */

import { flat } from "@mc/content";
import { describe, expect, it } from "vitest";
import type { AbilityDefinition, EngineDeps, RuleSpec } from "./abilities.js";
import type { Command } from "./commands.js";
import { replay, startSession } from "./engine.js";
import type { InstanceId, PlayerId } from "./ids.js";
import { mustInstance, mustPlayer } from "./query.js";
import type { GameState } from "./state.js";
import { depsOf, stubAbility } from "./testing/abilities.js";
import { driveSession } from "./testing/drive.js";
import { stubMinion, stubSupport, stubTreachery, stubVillain } from "./testing/fixtures.js";
import { defaultPick } from "./testing/scenario.js";
import {
  copiesOf,
  gameAtFirstTurn,
  minionEngagedWith,
  onTopOfEncounterDeck,
  P1,
  P2,
  playerCardIntoPlay,
} from "./testing/wave3.js";

const def = (definition: AbilityDefinition) => definition;
const you = { kind: "controller" } as const;
const dealTwoToYourHero = def({
  trigger: { kind: "whenRevealed" },
  effects: [{ kind: "dealDamage", target: { kind: "identityOf", player: you }, amount: { kind: "const", value: 2 } }],
});

/** The minions engaged with you: Enhanced Equipment's "each minion engaged with that player", the player fixed to you. */
const ENGAGED_MINION = { categories: ["minion"], engagedWithPlayer: you } as const;

const ruleOn = (id: string, rule: RuleSpec) =>
  stubAbility(id, def({ trigger: { kind: "constant", rules: [rule] }, effects: [] }));
/** `reduceDamageTakenFrom({}, 1, engaged minion)`: every damage they deal. */
const FROM_SOURCE = ruleOn("from-source.constant", {
  kind: "reduceDamageTaken",
  target: {},
  amount: 1,
  fromSource: ENGAGED_MINION,
});
/** With `onlyAttacker` too: both filters must hold, so only the engaged minions' attacks. */
const BOTH = ruleOn("both.constant", {
  kind: "reduceDamageTaken",
  target: {},
  amount: 1,
  fromSource: ENGAGED_MINION,
  onlyAttacker: { categories: ["minion"] },
});
/** With `fromAttack` too: only the engaged minions' attacks. */
const ATTACKS = ruleOn("attacks.constant", {
  kind: "reduceDamageTaken",
  target: {},
  amount: 1,
  fromSource: ENGAGED_MINION,
  fromAttack: true,
});
const EQUIPMENT = stubSupport({ id: "equipment", cost: 0, abilities: [FROM_SOURCE.ref] });
const BOTH_SUPPORT = stubSupport({ id: "both", cost: 0, abilities: [BOTH.ref] });
const ATTACKS_SUPPORT = stubSupport({ id: "attacks", cost: 0, abilities: [ATTACKS.ref] });
/**
 * Enhanced Equipment as the DSL builds it: "First Player Action: Exhaust → choose a player. Reduce the damage dealt by
 * each minion engaged with that player by 1 until the end of the round."
 */
const ENHANCE = stubAbility(
  "enhance.action",
  def({
    trigger: { kind: "action", firstPlayerOnly: true },
    cost: { exhaustSelf: true },
    effects: [
      { kind: "choosePlayer", slot: "player", chooser: you },
      {
        kind: "applyRuleUntil",
        rule: {
          kind: "reduceDamageTaken",
          target: {},
          amount: 1,
          fromSource: { categories: ["minion"], engagedWithPlayer: { kind: "slot", slot: "player" } },
        },
        until: "endOfRound",
      },
    ],
  }),
);
const ENHANCED = stubSupport({ id: "enhanced", cost: 0, abilities: [ENHANCE.ref] });

const BLANK = stubTreachery({ id: "blank", boostIcons: 0 });
const QUIET = stubVillain({ id: "quiet", stages: [{ hp: flat(30), atk: 0, sch: 0, dashedStats: ["atk"] }] });
const THUG = stubMinion({ id: "thug", atk: 3, sch: 1, hp: 7, boostIcons: 0 });
/** Retaliate 1 (RRG 1.8 "Retaliate X", p. 38): its damage comes from the minion. */
const SPIKY = stubMinion({
  id: "spiky",
  atk: 0,
  sch: 1,
  hp: 9,
  boostIcons: 0,
  keywords: [{ name: "retaliate", value: 1 }],
});
/** A villainous minion is dealt a boost card when it activates (RRG 1.8 "Villainous", p. 47). */
const BRUTE = stubMinion({ id: "brute", atk: 3, sch: 1, hp: 7, boostIcons: 0, keywords: [{ name: "villainous" }] });
const BLASTER_REVEAL = stubAbility("blaster.reveal", dealTwoToYourHero);
/** "When Revealed: Deal 2 damage to your hero." on a minion. */
const BLASTER = stubMinion({ id: "blaster", atk: 3, sch: 1, hp: 7, boostIcons: 0, abilities: [BLASTER_REVEAL.ref] });
const ZAP_REVEAL = stubAbility("zap.reveal", dealTwoToYourHero);
/** The same text on a treachery: not a minion's damage. */
const ZAP = stubTreachery({ id: "zap", boostIcons: 0, abilities: [ZAP_REVEAL.ref] });
const SPRAY_REVEAL = stubAbility(
  "spray.reveal",
  def({
    trigger: { kind: "whenRevealed" },
    effects: [{ kind: "dealIndirectDamage", to: you, amount: { kind: "const", value: 2 } }],
  }),
);
/** "When Revealed: You take 2 indirect damage." on a minion. */
const SPRAY = stubMinion({ id: "spray", atk: 3, sch: 1, hp: 7, boostIcons: 0, abilities: [SPRAY_REVEAL.ref] });
const JOLT_BOOST = stubAbility(
  "jolt.boost",
  def({
    trigger: { kind: "boost" },
    effects: [{ kind: "dealDamage", target: { kind: "attackedCharacter" }, amount: { kind: "const", value: 1 } }],
  }),
);
/** Boost: "Deal 1 damage to the attacked character." No boost icons, so the attack's ATK is unchanged. */
const JOLT = stubTreachery({ id: "jolt", boostIcons: 0, abilities: [JOLT_BOOST.ref] });

const deps: EngineDeps = depsOf(
  FROM_SOURCE,
  BOTH,
  ATTACKS,
  ENHANCE,
  BLASTER_REVEAL,
  ZAP_REVEAL,
  SPRAY_REVEAL,
  JOLT_BOOST,
);
const CARDS = [
  EQUIPMENT,
  BOTH_SUPPORT,
  ATTACKS_SUPPORT,
  ENHANCED,
  BLANK,
  QUIET,
  THUG,
  BRUTE,
  SPIKY,
  BLASTER,
  ZAP,
  SPRAY,
  JOLT,
];

interface Setup {
  /** Which support holds the rule; none for the control. */
  readonly support?: typeof EQUIPMENT | null;
  /** A minion engaged with the hero before the villain phase (it attacks). */
  readonly engaged?: typeof THUG;
  /** An encounter card the hero is dealt and reveals this villain phase. */
  readonly revealed?: typeof BLASTER | typeof ZAP;
  /** Every other encounter card is a boost card that deals 1 damage to your hero. */
  readonly boosts?: boolean;
}

function start(setup: Setup): { state: GameState; hero: InstanceId } {
  const base = gameAtFirstTurn({
    cards: CARDS,
    deps,
    villain: QUIET,
    deck: [EQUIPMENT.id, BOTH_SUPPORT.id, ATTACKS_SUPPORT.id],
    encounter: [
      ...copiesOf((setup.boosts ? JOLT : BLANK).id, 20),
      ...(setup.engaged ? [setup.engaged.id] : []),
      ...(setup.revealed ? [setup.revealed.id] : []),
    ],
  });
  let state: GameState = {
    ...base,
    players: base.players.map((p) => ({ ...p, identity: { ...p.identity, form: "hero" as const } })),
  };
  const support = setup.support === undefined ? EQUIPMENT : setup.support;
  if (support) state = playerCardIntoPlay(state, support.id).state;
  if (setup.engaged) state = minionEngagedWith(state, setup.engaged.id).state;
  if (setup.revealed) state = onTopOfEncounterDeck(state, setup.revealed.id);
  return { state, hero: mustPlayer(state, P1).identity.instanceId };
}

/** Ends p1's turn and plays the villain phase undefended. */
function villainPhase(state: GameState) {
  return driveSession(startSession(state), deps, [{ type: "endTurn", playerId: P1 }], defaultPick).session;
}

const heroDamage = (setup: Setup): number => {
  const s = start(setup);
  return mustInstance(villainPhase(s.state).state, s.hero).damage;
};

describe("reduceDamageTaken fromSource (#1231: every damage a matching source deals)", () => {
  it("an engaged minion's attack for 3 deals 2", () => {
    expect(heroDamage({ engaged: THUG })).toBe(2);
    expect(heroDamage({ engaged: THUG, support: null })).toBe(3);
  });

  it("an engaged minion's When Revealed damage, not an attack, is reduced: 2 becomes 1", () => {
    expect(heroDamage({ revealed: BLASTER })).toBe(1);
    expect(heroDamage({ revealed: BLASTER, support: null })).toBe(2);
  });

  it("another source's damage is not reduced: a treachery's When Revealed deals 2", () => {
    expect(heroDamage({ revealed: ZAP })).toBe(2);
  });

  it("with onlyAttacker too, both hold: the minion's attack is reduced, its ability damage is not", () => {
    expect(heroDamage({ engaged: THUG, support: BOTH_SUPPORT })).toBe(2);
    expect(heroDamage({ revealed: BLASTER, support: BOTH_SUPPORT })).toBe(2);
  });

  it("with fromAttack too, only the source's attacks: its When Revealed damage is not reduced", () => {
    expect(heroDamage({ engaged: THUG, support: ATTACKS_SUPPORT })).toBe(2);
    expect(heroDamage({ revealed: BLASTER, support: ATTACKS_SUPPORT })).toBe(2);
  });

  it("a boost card's damage during a villainous minion's activation is the boost card's, not the minion's (RRG 1.8 p. 11)", () => {
    // The attack's 3 is reduced to 2; the boost's 1 is not.
    expect(heroDamage({ engaged: BRUTE, boosts: true })).toBe(3);
    expect(heroDamage({ engaged: BRUTE, boosts: true, support: null })).toBe(4);
  });

  it("a minion's When Revealed indirect damage is reduced: 2 becomes 1", () => {
    expect(heroDamage({ revealed: SPRAY })).toBe(1);
    expect(heroDamage({ revealed: SPRAY, support: null })).toBe(2);
  });

  it("an engaged minion's Retaliate damage is reduced: 1 becomes 0", () => {
    for (const [support, taken] of [
      [EQUIPMENT, 0],
      [null, 1],
    ] as const) {
      const s = start({ engaged: SPIKY, support });
      const spiky = mustPlayer(s.state, P1).playArea.find((id) => mustInstance(s.state, id).cardId === SPIKY.id)!;
      const { session } = driveSession(startSession(s.state), deps, [
        { type: "basicAttack", playerId: P1, attackerInstanceId: s.hero, targetInstanceId: spiky },
      ]);
      expect(mustInstance(session.state, s.hero).damage).toBe(taken);
    }
  });

  it("replays to the same state", () => {
    for (const setup of [{ engaged: THUG }, { revealed: BLASTER }] as const) {
      const s = start(setup);
      const session = villainPhase(s.state);
      const replayed = replay(session.log, deps);
      if (!replayed.ok) throw new Error(replayed.error.message);
      expect(replayed.state).toEqual(session.state);
    }
  });
});

describe("Enhanced Equipment's lasting reduction for a chosen player (#1231)", () => {
  /** Two seats, a 3-ATK minion engaged with each, P1 holding Enhanced Equipment. */
  function twoSeats() {
    const base = gameAtFirstTurn({
      cards: CARDS,
      deps,
      villain: QUIET,
      players: 2,
      deck: [ENHANCED.id],
      encounter: [...copiesOf(BLANK.id, 30), THUG.id, THUG.id],
    });
    let state: GameState = {
      ...base,
      players: base.players.map((p) => ({ ...p, identity: { ...p.identity, form: "hero" as const } })),
    };
    const put = playerCardIntoPlay(state, ENHANCED.id, P1);
    state = minionEngagedWith(put.state, THUG.id, P1).state;
    state = minionEngagedWith(state, THUG.id, P2).state;
    const hero = (player: PlayerId) => mustPlayer(state, player).identity.instanceId;
    return { state, equipment: put.id, p1: hero(P1), p2: hero(P2) };
  }

  const use = (equipment: InstanceId): Command => ({
    type: "useAbility",
    playerId: P1,
    cardInstanceId: equipment,
    abilityId: ENHANCE.ref.id as Extract<Command, { type: "useAbility" }>["abilityId"],
    payment: [],
  });

  /** Ends each turn in order until the round ends (both turns, then the villain phase). */
  function playRound(state: GameState, first: readonly Command[] = [], choose: PlayerId = P2) {
    const pick = (current: GameState): readonly string[] =>
      current.pendingChoice?.prompt.kind === "choosePlayer" ? [choose] : defaultPick(current);
    let session = driveSession(startSession(state), deps, first, pick).session;
    const round = session.state.round;
    while (session.state.round === round) {
      const step = session.state.step;
      if (step.phase !== "player" || step.kind !== "turn") throw new Error(`stuck at ${step.phase}`);
      session = driveSession(session, deps, [{ type: "endTurn", playerId: step.activePlayerId }], pick).session;
    }
    return session;
  }

  it("P1 picks P2: only P2's minion's damage is reduced, and not in the next round", () => {
    const s = twoSeats();
    const first = playRound(s.state, [use(s.equipment)]);
    expect(mustInstance(first.state, s.p1).damage).toBe(3);
    expect(mustInstance(first.state, s.p2).damage).toBe(2);
    // The next round, without using it again: both minions deal their full 3.
    const second = playRound(first.state);
    expect(mustInstance(second.state, s.p1).damage).toBe(6);
    expect(mustInstance(second.state, s.p2).damage).toBe(5);

    const replayed = replay(second.log, deps);
    if (!replayed.ok) throw new Error(replayed.error.message);
    expect(replayed.state).toEqual(second.state);
  });

  it("engagement is read live: a minion moved to P2 is reduced, one moved off P2 is not (RRG 1.8 p. 26)", () => {
    const s = twoSeats();
    const pick = (current: GameState): readonly string[] =>
      current.pendingChoice?.prompt.kind === "choosePlayer" ? [P2] : defaultPick(current);
    const used = driveSession(startSession(s.state), deps, [use(s.equipment)], pick).session.state;
    // Surgery after the action: the two minions swap engagements (P1's moves to P2, P2's moves to P1).
    const minionOf = (player: PlayerId) =>
      mustPlayer(used, player).playArea.find((id) => mustInstance(used, id).cardId === THUG.id)!;
    const [m1, m2] = [minionOf(P1), minionOf(P2)];
    const swapped: GameState = {
      ...used,
      players: used.players.map((p) => ({
        ...p,
        playArea: p.playArea.map((id) => (id === m1 ? m2 : id === m2 ? m1 : id)),
      })),
      instances: {
        ...used.instances,
        [m1]: { ...mustInstance(used, m1), engagedWith: P2 },
        [m2]: { ...mustInstance(used, m2), engagedWith: P1 },
      },
    };
    const after = playRound(swapped);
    // The minion that now engages P2 deals 2; the one that left P2 deals its full 3 to P1.
    expect(mustInstance(after.state, s.p2).damage).toBe(2);
    expect(mustInstance(after.state, s.p1).damage).toBe(3);
  });
});
