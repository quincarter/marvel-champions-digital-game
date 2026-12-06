/**
 * `attackTargetBars` (issue #1241): why each enemy an "(attack)" event's own target choice would offer is barred to its
 * attacker, so the hand can name the card when every one is. Guard here: with a guard minion engaged, the villain is
 * barred by the minion and the minion itself is not (RRG 1.8 "Guard", p. 21).
 */

import { flat } from "@mc/content";
import { describe, expect, it } from "vitest";
import type { AbilityDefinition, EngineDeps } from "./abilities.js";
import type { Command } from "./commands.js";
import { playerId, type InstanceId } from "./ids.js";
import { activeVillain, mustPlayer } from "./query.js";
import { attackTargetBars } from "./resolve/target-validity.js";
import type { EffectSpec, TargetQuery, TargetRef } from "./spec.js";
import type { GameState } from "./state.js";
import { depsOf, stubAbility } from "./testing/abilities.js";
import { stubMainScheme, stubMinion, stubVillain } from "./testing/fixtures.js";
import { newGame, RESOURCE, runWith, settle } from "./testing/scenario.js";

const p1 = playerId("p1");
const endTurn: Command = { type: "endTurn", playerId: p1 };
const toHero: Command = { type: "changeForm", playerId: p1 };

const VILLAIN = stubVillain({ id: "villain", stages: [{ hp: flat(50), atk: 0, sch: 0 }] });
const SCHEME = stubMainScheme({
  id: "scheme",
  stages: [{ startingThreat: flat(0), targetThreat: flat(200), acceleration: flat(0) }],
});
const BODYGUARD = stubMinion({ id: "bodyguard", atk: 0, sch: 0, hp: 9, boostIcons: 0, keywords: [{ name: "guard" }] });

const n = (value: number) => ({ kind: "const", value }) as const;
const you = { kind: "controller" } as const;
const yourIdentity: TargetRef = { kind: "identityOf", player: you };
const enemy: TargetRef = { kind: "slot", slot: "enemy" };
const choose = (query: TargetQuery, slot = "enemy"): EffectSpec => ({
  kind: "chooseTarget",
  slot,
  chooser: you,
  query,
});
const hit: EffectSpec = { kind: "attack", target: enemy, amount: n(2) };

const ability = (id: string, effects: readonly EffectSpec[], label = true) =>
  stubAbility(`${id}.action`, { trigger: { kind: "action" }, ...(label ? { label: ["attack"] } : {}), effects });
/** "Deal 2 damage to an enemy" with the DSL's `anAttackableEnemy()` query. */
const ATTACKABLE = ability("attackable", [choose({ categories: ["enemy"], attackableBy: yourIdentity }), hit]);
/** The same choice with no attack clause: the attack through the slot names the attacker. */
const OPEN = ability("open", [choose({ categories: ["enemy"] }), hit]);
/** Only the villain may be chosen. */
const VILLAIN_ONLY = ability("villain-only", [choose({ categories: ["villain"], attackableBy: yourIdentity }), hit]);
/** Two required choices: explained only when no candidate of either may be attacked (#1246). */
const TWO = ability("two", [
  choose({ categories: ["enemy"], attackableBy: yourIdentity }),
  choose({ categories: ["enemy"] }, "other"),
  hit,
  { kind: "attack", target: { kind: "slot", slot: "other" }, amount: n(2) },
]);
/** An unlabeled ability. */
const PLAIN = ability("plain", [choose({ categories: ["enemy"] }), hit], false);

const ALL = [ATTACKABLE, OPEN, VILLAIN_ONLY, TWO, PLAIN];
const deps: EngineDeps = depsOf(...ALL);

/** P1's second turn in hero form with the guard minion engaged. */
function table(): { state: GameState; villain: InstanceId; minion: InstanceId } {
  const start = newGame({
    villain: VILLAIN,
    mainScheme: SCHEME,
    extraCards: [BODYGUARD],
    encounterDeck: Array.from({ length: 12 }, () => BODYGUARD.id),
    deck: Array.from({ length: 25 }, () => RESOURCE.id),
    deps,
  });
  const state = settle(runWith(deps, start, toHero, endTurn), undefined, deps);
  const minion = mustPlayer(state, p1).playArea.find((id) => state.instances[id]?.cardId === BODYGUARD.id);
  if (!minion) throw new Error("no minion engaged");
  return { state, villain: activeVillain(state).instanceId, minion };
}

const bars = (state: GameState, definition: AbilityDefinition) => {
  const source = mustPlayer(state, p1).identity.instanceId;
  return attackTargetBars(state, deps, definition, source, p1);
};
const definitionOf = (stub: ReturnType<typeof ability>) => deps.abilities[stub.ref.id]!;

describe("attackTargetBars (issue #1241)", () => {
  it("bars the villain by the guard minion and leaves the minion attackable, with or without an attack clause", () => {
    const { state, villain, minion } = table();
    for (const stub of [ATTACKABLE, OPEN]) {
      const result = bars(state, definitionOf(stub));
      expect(result).toHaveLength(2);
      expect(result).toContainEqual({ kind: "guard", byInstanceId: minion });
      expect(result).toContainEqual(null);
      expect(villain).not.toBe(minion);
    }
  });

  it("a villain-only choice reads only the villain's guard bar", () => {
    const { state, minion } = table();
    expect(bars(state, definitionOf(VILLAIN_ONLY))).toEqual([{ kind: "guard", byInstanceId: minion }]);
  });

  it("two required choices with an attackable candidate, or an unlabeled ability, give null", () => {
    const { state } = table();
    expect(bars(state, definitionOf(TWO))).toBeNull();
    expect(bars(state, definitionOf(PLAIN))).toBeNull();
    expect(attackTargetBars(state, deps, undefined, mustPlayer(state, p1).identity.instanceId, p1)).toBeNull();
  });
});
