/**
 * "Resolve this attack against each minion engaged with that player" (Thor 25013, Dust 33012, Two-Gun Kid 56010;
 * `EffectSpec resolveAttackAgainst`): it is one attack (docs/phase7-wave4.md §3.22), so one use of the basic power
 * ("for this use") and one activation (RRG 1.8 "Activation", p. 6), while an attack the same character makes inside it
 * is another. The same of an enemy's attack resolved against the other players (Whirlwind 01130). Synthetic cards: the
 * ally has ATK 2, and its own interrupt resolves its attack against every minion.
 */

import type { CardId } from "@mc/content";
import { describe, expect, it } from "vitest";
import type { EventPattern } from "./abilities.js";
import type { Command } from "./commands.js";
import { replay, startSession } from "./engine.js";
import type { InstanceId } from "./ids.js";
import { mustInstance } from "./query.js";
import type { EffectSpec } from "./spec.js";
import { type GameState, NO_STATUSES, type StatusCounts } from "./state.js";
import { activationBonusOf } from "./statuses.js";
import { depsOf, stubAbility } from "./testing/abilities.js";
import { driveSession } from "./testing/drive.js";
import { stubAlly, stubMinion, stubSupport, stubTreachery } from "./testing/fixtures.js";
import { defaultPick } from "./testing/scenario.js";
import { copiesOf, gameAtFirstTurn, minionEngagedWith, P1, P2, playerCardIntoPlay } from "./testing/wave3.js";

const n = (value: number) => ({ kind: "const", value }) as const;
const MINIONS = { kind: "each", query: { categories: ["minion"] } } as const;
const ALLIES = { kind: "each", query: { categories: ["ally"] } } as const;
const SELF = { kind: "self" } as const;

/** One card per case: what answers the ally's basic attack, once a round. */
const support = (id: string, on: EventPattern, effects: readonly EffectSpec[]) => {
  const ability = stubAbility(`${id}.ability`, {
    trigger: { kind: "interrupt", forced: true, on },
    limit: { count: 1, period: "round" },
    effects,
  });
  return { ability, card: stubSupport({ id, cost: 0, abilities: [ability.ref] }) };
};
const ATTACKS: EventPattern = { on: "attack", playerIs: "controller" };
const USES: EventPattern = { on: "basicPowerUsing", playerIs: "controller" };
const CARDS = {
  forThisUse: support("for-this-use", USES, [{ kind: "modifyBasicPower", amount: n(1) }]),
  boostCard: support("boost-card", USES, [{ kind: "giveBasicPowerBoostCard" }]),
  forThisAttack: support("for-this-attack", ATTACKS, [{ kind: "modifyAttack", atkBonus: n(1) }]),
  extraDamage: support("extra-damage", ATTACKS, [{ kind: "modifyAttack", extraDamage: n(1) }]),
  untilItEnds: support("until-it-ends", ATTACKS, [
    { kind: "modifyStatUntil", stat: "atk", amount: n(1), target: ALLIES, until: "endOfAttack" },
  ]),
  encore: support("encore", ATTACKS, [
    { kind: "exhaust", target: { kind: "identityOf", player: { kind: "controller" } } },
    { kind: "ready", target: ALLIES },
    { kind: "basicPowerBy", player: { kind: "controller" }, powers: ["attack"] },
  ]),
} as const;
type Name = keyof typeof CARDS;

const SPREAD = stubAbility("spreader.spread", {
  trigger: { kind: "interrupt", forced: true, on: { on: "attack", selfIs: "source" } },
  effects: [{ kind: "resolveAttackAgainst", targets: MINIONS }],
});
const SPREADER = stubAlly({ id: "spreader", cost: 0, atk: 2, thw: 1, hp: 19, abilities: [SPREAD.ref] });
const GOON = stubMinion({ id: "goon", atk: 1, sch: 1, hp: 19 });
/** "When this attacks you, empower it, then resolve the attack against each other player." */
const WHIRL = stubAbility("whirler.whirl", {
  trigger: { kind: "interrupt", forced: true, on: { on: "enemyAttack", selfIs: "source" } },
  effects: [
    { kind: "giveStatus", target: SELF, status: "empowered" },
    {
      kind: "enemyAttack",
      enemies: SELF,
      against: { kind: "others", of: { kind: "controller" } },
      additionalResolution: true,
    },
  ],
});
const WHIRLER = stubMinion({ id: "whirler", atk: 2, sch: 1, hp: 19, abilities: [WHIRL.ref] });
const ICONS = stubTreachery({ id: "icons", boostIcons: 2 });
const all = Object.values(CARDS);
const deps = depsOf(SPREAD, WHIRL, ...all.map((c) => c.ability));

const game = (players: 1 | 2): GameState => {
  const state = gameAtFirstTurn({
    deps,
    players,
    cards: [SPREADER, GOON, WHIRLER, ICONS, ...all.map((c) => c.card)],
    deck: [SPREADER.id, ...all.map((c): CardId => c.card.id)],
    encounter: [GOON.id, GOON.id, WHIRLER.id, ...copiesOf(ICONS.id, 20)],
  });
  return { ...state, players: state.players.map((p) => ({ ...p, identity: { ...p.identity, form: "hero" } })) };
};
const holding = (state: GameState, id: InstanceId, statuses: Partial<StatusCounts>): GameState => ({
  ...state,
  instances: { ...state.instances, [id]: { ...mustInstance(state, id), statuses: { ...NO_STATUSES, ...statuses } } },
});
const bonusHeld = (state: GameState, id: InstanceId): number => activationBonusOf(mustInstance(state, id).statuses);
function run(state: GameState, ...commands: readonly Command[]) {
  const { session, events } = driveSession(startSession(state), deps, commands, defaultPick);
  const replayed = replay(session.log, deps);
  if (!replayed.ok) throw new Error(replayed.error.message);
  expect(replayed.state).toEqual(session.state);
  return { state: session.state, events };
}

/** What the ally's basic attack on the first of two minions deals to each, with these cards in play. */
function dealt(names: readonly Name[], statuses: Partial<StatusCounts> = {}): readonly number[] {
  let state = game(1);
  for (const name of names) state = playerCardIntoPlay(state, CARDS[name].card.id).state;
  const ally = playerCardIntoPlay(state, SPREADER.id);
  const first = minionEngagedWith(ally.state, GOON.id);
  const second = minionEngagedWith(first.state, GOON.id);
  const after = run(holding(second.state, ally.id, statuses), {
    type: "basicAttack",
    playerId: P1,
    attackerInstanceId: ally.id,
    targetInstanceId: first.id,
  });
  expect(bonusHeld(after.state, ally.id)).toBe(0);
  return [first.id, second.id].map((id) => mustInstance(after.state, id).damage);
}

describe("a bonus to an attack resolved against further enemies", () => {
  it("'+1 to that power for this use' counts for each", () => {
    expect(dealt([])).toEqual([2, 2]);
    expect(dealt(["forThisUse"])).toEqual([3, 3]);
  });

  it("weakened and empowered count for each, one card spent", () => {
    expect(dealt([], { empowered: 1 })).toEqual([3, 3]);
    expect(dealt([], { weakened: 1 })).toEqual([1, 1]);
  });

  // An attack made in the first one's interrupt window, and resolved against both minions itself: 2 to each.
  it("never counts for an attack the same character makes inside it", () => {
    expect(dealt(["encore"])).toEqual([4, 4]);
    expect(dealt(["forThisUse", "encore"])).toEqual([5, 5]);
    expect(dealt(["encore"], { empowered: 1 })).toEqual([5, 5]);
  });

  // What the game dealt before the statuses were added. "For this attack" is on the event it answered, and a boost card
  // turns up only after the interrupts, one of which resolves the attack against the other minion.
  it("leaves the other bonuses to an attack as they were", () => {
    expect(dealt(["forThisAttack"])).toEqual([3, 2]);
    expect(dealt(["extraDamage"])).toEqual([3, 2]);
    expect(dealt(["untilItEnds"])).toEqual([3, 3]);
    expect(dealt(["boostCard"])).toEqual([4, 2]);
  });
});

describe("an enemy's attack resolved against another player too", () => {
  it.each([
    ["no card", {}, 2],
    ["empowered", { empowered: 1 }, 3],
    ["weakened", { weakened: 1 }, 1],
  ] as const)("%s: the same ATK to both, and a card it gains in between waits", (_, statuses, atk) => {
    const minion = minionEngagedWith(game(2), WHIRLER.id);
    const after = run(
      holding(minion.state, minion.id, statuses),
      { type: "endTurn", playerId: P1 },
      { type: "endTurn", playerId: P2 },
    );
    const atks = after.events.flatMap((e) =>
      e.type === "attackResolved" && e.enemyInstanceId === minion.id ? [e.baseAtk] : [],
    );
    expect(atks).toEqual([atk, atk]);
    expect(bonusHeld(after.state, minion.id)).toBe(1);
  });
});
