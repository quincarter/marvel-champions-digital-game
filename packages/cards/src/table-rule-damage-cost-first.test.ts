/**
 * The table option "a cost's damage first, then its encounter card" (`TableRules.damageCostBeforeEncounterCard`, owner
 * decision 2026-12-23, #1655), on Universal Weapon (16109): "Hero Action: Take 2 damage and deal yourself 1 facedown
 * encounter card → shuffle Universal Weapon into the encounter deck." Groot's growth counters prevent the damage.
 *
 * RRG 1.8 "Cost" (p. 14): "If any of the damage is prevented, then the cost has not been paid", so with either reading
 * the weapon stays when any damage was prevented. No source says whether the encounter card is still dealt.
 */
import {
  type Command,
  type GameState,
  remainingHitPoints,
  replay,
  sessionApply,
  startSession,
  type TableRules,
} from "@mc/engine";
import { describe, expect, it } from "vitest";
import {
  firstLegal,
  identityOf,
  inst,
  instancesOf,
  P1,
  patchInstance,
  playerOf,
  toHero,
  use,
} from "./testing/harness.js";
import { wave3Scenario } from "./wave3/setup.js";
import { runWave3, startWave3Game, WAVE3_DEPS } from "./wave3/testing.js";

const FIRST: TableRules = { damageCostBeforeEncounterCard: true };
const GROOT = { starterDeckId: "groot-protection" };
const config = (tableRules?: TableRules, others: readonly { starterDeckId: string }[] = []) => ({
  ...wave3Scenario("ronan-the-accuser", { players: [GROOT, ...others], seed: 2026 }),
  ...(tableRules ? { tableRules } : {}),
});

/** Groot in hero form with `growth` counters on him. */
function grootWith(growth: number, ...setup: Parameters<typeof config>): GameState {
  const hero = runWave3(startWave3Game(config(...setup)), toHero());
  return patchInstance(hero, identityOf(hero), { counters: { growth } });
}

/** Uses the weapon: the damage Groot took, the cards dealt to him, whether it left, and the game after. */
function useWeaponIn(state: GameState) {
  const groot = identityOf(state);
  const weapon = instancesOf(state, "16109")[0]!;
  let session = startSession(state);
  const step = (command: Command) => {
    const next = sessionApply(session, command, WAVE3_DEPS);
    if (!next.ok) throw new Error(next.error.message);
    session = next.session;
  };
  step(use(P1, weapon, "16109.universal-weapon-action"));
  while (session.state.pendingChoice) {
    const { playerId, choiceId } = session.state.pendingChoice;
    step({ type: "resolveChoice", playerId, choiceId, selectedOptionIds: [...firstLegal(session.state)] });
  }
  const after = session.state;
  // A replay of the game plays by the rule it was made with.
  const replayed = replay(session.log, WAVE3_DEPS);
  expect(replayed.ok && replayed.state).toEqual(after);
  return {
    damage: inst(after, groot).damage - inst(state, groot).damage,
    dealt: playerOf(after, P1).dealtEncounter.length - playerOf(state, P1).dealtEncounter.length,
    left: inst(after, weapon).attachedTo === null,
    after,
  };
}

function useWeapon(tableRules: TableRules | undefined, growth: number) {
  const { after: _after, ...result } = useWeaponIn(grootWith(growth, tableRules));
  return result;
}

describe("Universal Weapon's cost, by the table's choice", () => {
  it.each([
    ["off", undefined],
    ["on", FIRST],
  ])("%s: all the damage taken deals the card and shuffles the weapon in", (_name, rules) => {
    expect(useWeapon(rules, 0)).toEqual({ damage: 2, dealt: 1, left: true });
  });

  it.each([1, 2])("off: with %i of the damage prevented the card is still dealt, and the weapon stays", (growth) => {
    expect(useWeapon(undefined, growth)).toEqual({ damage: 2 - growth, dealt: 1, left: false });
  });

  it.each([1, 2])("on: with %i of the damage prevented no card is dealt, and the weapon stays", (growth) => {
    expect(useWeapon(FIRST, growth)).toEqual({ damage: 2 - growth, dealt: 0, left: false });
  });
});

describe("the damage eliminates the player who pays it, with another still playing", () => {
  it.each([
    ["off", undefined],
    ["on", FIRST],
  ])("%s: no encounter card is left with them (RRG 1.8 'Player Elimination', p. 34)", (_name, rules) => {
    const start = grootWith(0, rules, [{ starterDeckId: "rocket-raccoon-aggression" }]);
    const groot = identityOf(start);
    const hitPoints = remainingHitPoints(start, groot)!;
    const { after } = useWeaponIn(patchInstance(start, groot, { damage: inst(start, groot).damage + hitPoints - 2 }));
    expect(after.outcome ?? null).toBeNull();
    expect(playerOf(after, P1)).toMatchObject({ eliminated: true, dealtEncounter: [] });
  });
});

describe("the choice belongs to the game", () => {
  it("is stored only when on, so a game made before the option existed plays as it did", () => {
    expect(startWave3Game(config()).tableRules).toBeUndefined();
    expect(startWave3Game(config({ damageCostBeforeEncounterCard: false })).tableRules).toBeUndefined();
    expect(startWave3Game(config(FIRST)).tableRules).toEqual(FIRST);
  });
});
