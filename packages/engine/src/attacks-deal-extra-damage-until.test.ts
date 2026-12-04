/**
 * #1182: `RuleSpec attacksDealExtraDamage` held by `applyRuleUntil` (a lasting `ruleGrant`), scoped to the resolving
 * player's identity with `attacker`, on synthetic cards shaped like community pack `the-thing-dh`, Take That!: "After
 * you discard a tough status card from The Thing, your attacks deal 1 additional damage until the end of the phase."
 * Here an event applies the same lasting rule, so the test reads the rule and not the tough-discard trigger.
 *
 * `attackExtraDamageAgainst` (rules.ts) sums every matching rule, constant or lasting (`activeRules`); the lasting
 * rule's "you" is the player who resolved it (RRG 1.8 "Lasting Effects", p. 26), and it expires as the phase ends.
 * The hero has ATK 2 and the ally ATK 2 (`testing/scenario.ts`).
 */

import { flat } from "@mc/content";
import { describe, expect, it } from "vitest";
import type { AbilityDefinition, EngineDeps } from "./abilities.js";
import type { Command } from "./commands.js";
import { replay } from "./engine.js";
import type { InstanceId, PlayerId } from "./ids.js";
import { mustInstance, mustPlayer } from "./query.js";
import type { GameState } from "./state.js";
import { depsOf, stubAbility } from "./testing/abilities.js";
import { runCommands } from "./testing/drive.js";
import { stubEvent, stubMainScheme, stubVillain } from "./testing/fixtures.js";
import { ALLY, giveCard } from "./testing/scenario.js";
import { gameAtFirstTurn, P1, P2, playerCardIntoPlay } from "./testing/wave3.js";

const YOUR_IDENTITY = { categories: ["identity"], controller: "you" } as const;

/** "Your attacks deal 1 additional damage until the end of the phase." */
const TAKE_THAT_ACTION = stubAbility("take-that.action", {
  trigger: { kind: "action" },
  effects: [
    {
      kind: "applyRuleUntil",
      rule: { kind: "attacksDealExtraDamage", amount: 1, target: { categories: ["enemy"] }, attacker: YOUR_IDENTITY },
      until: "endOfPhase",
    },
  ],
} satisfies AbilityDefinition);
const TAKE_THAT = stubEvent({ id: "take-that", cost: 0, abilities: [TAKE_THAT_ACTION.ref] });
/** "Hero Action (attack): Deal 3 damage to the villain." */
const LANCE_ACTION = stubAbility("lance.action", {
  trigger: { kind: "action" },
  label: ["attack"],
  effects: [{ kind: "attack", target: { kind: "villain" }, amount: { kind: "const", value: 3 } }],
} satisfies AbilityDefinition);
const LANCE = stubEvent({ id: "lance", cost: 0, abilities: [LANCE_ACTION.ref] });
const VILLAIN = stubVillain({ id: "plain", stages: [{ hp: flat(30), atk: 0, sch: 0 }] });
const SCHEME = stubMainScheme({
  id: "long",
  stages: [{ startingThreat: flat(0), targetThreat: flat(99), acceleration: flat(0) }],
});
const deps: EngineDeps = depsOf(TAKE_THAT_ACTION, LANCE_ACTION);

function start(players: 1 | 2 = 1): GameState {
  const base = gameAtFirstTurn({
    cards: [TAKE_THAT, LANCE, VILLAIN, SCHEME],
    deps,
    villain: VILLAIN,
    mainScheme: SCHEME,
    deck: [TAKE_THAT.id, TAKE_THAT.id, LANCE.id],
    players,
  });
  return { ...base, players: base.players.map((p) => ({ ...p, identity: { ...p.identity, form: "hero" } })) };
}

const villainOf = (state: GameState): InstanceId => state.villains[0]!.instanceId;
const identityOf = (state: GameState, player: PlayerId): InstanceId => mustPlayer(state, player).identity.instanceId;
const damageOn = (state: GameState): number => mustInstance(state, villainOf(state)).damage;
const play = (id: InstanceId, player: PlayerId = P1): Command => ({
  type: "playCard",
  playerId: player,
  cardInstanceId: id,
  payment: [],
  attachToInstanceId: null,
});
const basicAttack = (state: GameState, attacker: InstanceId, player: PlayerId = P1): Command => ({
  type: "basicAttack",
  playerId: player,
  attackerInstanceId: attacker,
  targetInstanceId: villainOf(state),
});
function run(state: GameState, ...commands: readonly Command[]): GameState {
  const { state: after, session } = runCommands(state, deps, ...commands);
  const replayed = replay(session.log, deps);
  if (!replayed.ok) throw new Error(replayed.error.message);
  return after;
}
/** Hands P1 `card` and plays it. */
function playGiven(state: GameState, card: typeof TAKE_THAT | typeof LANCE, player: PlayerId = P1): GameState {
  const given = giveCard(state, player, card.id);
  return run(given.state, play(given.id, player));
}
const extraDamageRules = (state: GameState) =>
  state.lastingEffects.filter((e) => e.kind === "ruleGrant" && e.rule.kind === "attacksDealExtraDamage");

describe("a lasting attacksDealExtraDamage rule for your identity's attacks (#1182, the-thing-dh Take That!)", () => {
  it("your hero's basic attack deals 1 additional damage", () => {
    let state = playGiven(start(), TAKE_THAT);
    expect(extraDamageRules(state)).toHaveLength(1);
    state = run(state, basicAttack(state, identityOf(state, P1)));
    expect(damageOn(state)).toBe(3);
  });

  it("an event's (attack) by your hero deals 1 additional damage", () => {
    const state = playGiven(playGiven(start(), TAKE_THAT), LANCE);
    expect(damageOn(state)).toBe(4);
  });

  it("two of them stack: +2", () => {
    let state = playGiven(playGiven(start(), TAKE_THAT), TAKE_THAT);
    expect(extraDamageRules(state)).toHaveLength(2);
    state = run(state, basicAttack(state, identityOf(state, P1)));
    expect(damageOn(state)).toBe(4);
  });

  it("your ally's attack does not get it", () => {
    const put = playerCardIntoPlay(playGiven(start(), TAKE_THAT), ALLY.id, P1);
    const state = run(put.state, basicAttack(put.state, put.id));
    expect(damageOn(state)).toBe(2);
  });

  it("another player's hero does not get it, though it lasts through their turn of the same phase", () => {
    let state = playGiven(start(2), TAKE_THAT);
    state = run(state, { type: "endTurn", playerId: P1 });
    expect(state.step).toMatchObject({ phase: "player", activePlayerId: P2 });
    expect(extraDamageRules(state)).toHaveLength(1);
    state = run(state, basicAttack(state, identityOf(state, P2), P2));
    expect(damageOn(state)).toBe(2);
  });

  it("it ends with the phase", () => {
    let state = playGiven(start(), TAKE_THAT);
    expect(extraDamageRules(state).map((e) => e.duration.kind)).toEqual(["endOfPhase"]);
    // Ending the only turn ends the player phase; the drive plays the villain phase through to the next round.
    state = run(state, { type: "endTurn", playerId: P1 });
    expect(state.round).toBe(2);
    expect(extraDamageRules(state)).toHaveLength(0);
    state = run(state, basicAttack(state, identityOf(state, P1)));
    expect(damageOn(state)).toBe(2);
  });
});
