/**
 * Issue #1178: `BasicPowerTerms.character` as a `TargetQuery` and `BasicPowerTerms.noConsequentialDamage`. "An ally you
 * control uses a basic power ... it does not take consequential damage for this use." (Clay, community pack
 * `alicia-masters-est`.)
 *
 * Sources: RRG 1.8 "Consequential Damage" (p. 13), "Ally" (p. 7), "Basic Power" (p. 10). Rules-expert, 2026-12-04:
 * the consequential damage is skipped (cancelled before it resolves, as Cosmo's, docs/phase7-wave3.md §3.21), not
 * prevented, so no damage event is made for it and no "damage prevented" trigger can hear it.
 *
 * `character: "identity"` keeps its behaviour (`basic-power-terms.test.ts`). Synthetic cards, one seat. The stub ally has ATK 2, THW 1, 3 hit points and 1 consequential damage under each.
 */

import { describe, expect, it } from "vitest";
import type { AbilityDefinition, EngineDeps } from "./abilities.js";
import type { Command } from "./commands.js";
import { startSession } from "./engine.js";
import type { GameEvent } from "./events.js";
import type { InstanceId } from "./ids.js";
import { mustInstance, mustPlayer } from "./query.js";
import { evaluate } from "./select.js";
import type { BasicPowerTerms, EffectSpec, Predicate } from "./spec.js";
import type { GameState } from "./state.js";
import { depsOf, stubAbility } from "./testing/abilities.js";
import { driveSession } from "./testing/drive.js";
import { stubSupport } from "./testing/fixtures.js";
import { ALLY, defaultPick } from "./testing/scenario.js";
import { gameAtFirstTurn, P1, playerCardIntoPlay } from "./testing/wave3.js";

const def = (definition: AbilityDefinition) => definition;
const AN_ALLY_YOU_CONTROL: BasicPowerTerms["character"] = { categories: ["ally"], controller: "you" };
const CLAY_TERMS: BasicPowerTerms = { character: AN_ALLY_YOU_CONTROL, noConsequentialDamage: true };
const powerBy = (terms: BasicPowerTerms): EffectSpec => ({
  kind: "basicPowerBy",
  player: { kind: "controller" },
  powers: ["attack", "thwart"],
  terms,
});

const CLAY = stubAbility("clay.action", def({ trigger: { kind: "action" }, effects: [powerBy(CLAY_TERMS)] }));
/** Control: an ally still, but its consequential damage is taken. */
const PLAIN = stubAbility(
  "plain.action",
  def({ trigger: { kind: "action" }, effects: [powerBy({ character: AN_ALLY_YOU_CONTROL })] }),
);
const CLAY_CARD = stubSupport({ id: "clay", cost: 0, abilities: [CLAY.ref] });
const PLAIN_CARD = stubSupport({ id: "plain", cost: 0, abilities: [PLAIN.ref] });

const deps: EngineDeps = depsOf(CLAY, PLAIN);

interface Setup {
  readonly state: GameState;
  readonly clay: InstanceId;
  readonly plain: InstanceId;
  readonly hero: InstanceId;
  readonly ally: InstanceId;
  readonly villain: InstanceId;
  readonly main: InstanceId;
}

const patch = (state: GameState, id: InstanceId, change: Partial<GameState["instances"][string]>): GameState => ({
  ...state,
  instances: { ...state.instances, [id]: { ...mustInstance(state, id), ...change } },
});

/** Hero form, a ready hero and a ready ally, 5 threat on the main scheme. */
function setup(): Setup {
  const base = gameAtFirstTurn({ cards: [CLAY_CARD, PLAIN_CARD], deps, deck: [CLAY_CARD.id, PLAIN_CARD.id] });
  const clay = playerCardIntoPlay(base, CLAY_CARD.id);
  const plain = playerCardIntoPlay(clay.state, PLAIN_CARD.id);
  const ally = playerCardIntoPlay(plain.state, ALLY.id);
  const heroForm: GameState = {
    ...ally.state,
    players: ally.state.players.map((p) => ({ ...p, identity: { ...p.identity, form: "hero" as const } })),
  };
  const main = heroForm.mainScheme.instanceId;
  const villain = heroForm.villains[0]!.instanceId;
  return {
    state: patch(heroForm, main, { threat: 5 }),
    clay: clay.id,
    plain: plain.id,
    hero: mustPlayer(heroForm, P1).identity.instanceId,
    ally: ally.id,
    villain,
    main,
  };
}

const use = (card: InstanceId, abilityId: string): Command => ({
  type: "useAbility",
  playerId: P1,
  cardInstanceId: card,
  abilityId: abilityId as Extract<Command, { type: "useAbility" }>["abilityId"],
  payment: [],
});

function run(state: GameState, power: "attack" | "thwart", ...commands: readonly Command[]) {
  const seen: NonNullable<GameState["pendingChoice"]>[] = [];
  const pick = (s: GameState): readonly string[] => {
    const choice = s.pendingChoice;
    if (!choice) return [];
    seen.push(choice);
    if (choice.prompt.kind === "chooseBasicPower") {
      const option = choice.options.find((o) => o.optionId.startsWith(`${power}:`));
      return option ? [option.optionId] : [];
    }
    return defaultPick(s);
  };
  const { session, events } = driveSession(startSession(state), deps, commands, pick);
  return { state: session.state, events, seen };
}
const of = <T extends GameEvent["type"]>(events: readonly GameEvent[], type: T) =>
  events.filter((e): e is Extract<GameEvent, { type: T }> => e.type === type);
const optionsOf = (seen: readonly NonNullable<GameState["pendingChoice"]>[], kind: string) =>
  seen.find((choice) => choice.prompt.kind === kind)?.options.map((o) => o.optionId);
const damageTo = (events: readonly GameEvent[], id: InstanceId) =>
  events.filter(
    (e) =>
      (e.type === "damageDealt" || e.type === "damagePrevented" || e.type === "damageNotDealt") &&
      e.targetInstanceId === id,
  );

describe("basicPowerBy terms: an ally you control, no consequential damage (#1178)", () => {
  it("the ally thwarts: threat comes off, it exhausts, and it takes no consequential damage", () => {
    const s = setup();
    const { state, events, seen } = run(s.state, "thwart", use(s.clay, CLAY.ref.id));
    // "An ally you control": the ready hero is not offered.
    expect(optionsOf(seen, "chooseBasicPower")).toEqual([`attack:${s.ally}`, `thwart:${s.ally}`]);
    expect(mustInstance(state, s.main).threat).toBe(4);
    expect(mustInstance(state, s.ally).exhausted).toBe(true);
    expect(mustInstance(state, s.hero).exhausted).toBe(false);
    expect(mustInstance(state, s.ally).damage).toBe(0);
    // Skipped, not prevented: no damage to the ally is dealt, prevented or reported as not dealt.
    expect(damageTo(events, s.ally)).toEqual([]);
    expect(of(events, "basicPowerInstructed")[0]).toMatchObject({
      characterInstanceId: s.ally,
      noConsequentialDamage: true,
    });
  });

  it("the ally attacks: the villain takes its ATK and the ally takes no consequential damage", () => {
    const s = setup();
    const before = mustInstance(s.state, s.villain).damage;
    const { state, events } = run(s.state, "attack", use(s.clay, CLAY.ref.id));
    expect(mustInstance(state, s.villain).damage).toBe(before + 2);
    expect(mustInstance(state, s.ally).exhausted).toBe(true);
    expect(mustInstance(state, s.ally).damage).toBe(0);
    expect(damageTo(events, s.ally)).toEqual([]);
  });

  it("control: without noConsequentialDamage the ally takes its consequential damage", () => {
    const s = setup();
    const { state: afterThwart } = run(s.state, "thwart", use(s.plain, PLAIN.ref.id));
    expect(mustInstance(afterThwart, s.main).threat).toBe(4);
    expect(mustInstance(afterThwart, s.ally).damage).toBe(1);
    const { state: afterAttack } = run(s.state, "attack", use(s.plain, PLAIN.ref.id));
    expect(mustInstance(afterAttack, s.ally).damage).toBe(1);
  });

  it("the skip is for that use only: the ally's own basic thwart afterwards takes consequential damage", () => {
    const s = setup();
    const after = patch(run(s.state, "thwart", use(s.clay, CLAY.ref.id)).state, s.ally, { exhausted: false });
    const { state } = run(after, "thwart", {
      type: "basicThwart",
      playerId: P1,
      thwarterInstanceId: s.ally,
      schemeInstanceId: s.main,
    });
    expect(mustInstance(state, s.main).threat).toBe(3);
    expect(mustInstance(state, s.ally).damage).toBe(1);
  });

  it("an exhausted ally is not offered, and the ready hero is no candidate: no basic power is made", () => {
    const s = setup();
    const exhausted = patch(s.state, s.ally, { exhausted: true });
    const { state, events, seen } = run(exhausted, "thwart", use(s.clay, CLAY.ref.id));
    expect(optionsOf(seen, "chooseBasicPower")).toBeUndefined();
    expect(of(events, "basicPowerNotMade").map((e) => e.reason)).toEqual(["noLegalUse"]);
    expect(mustInstance(state, s.main).threat).toBe(5);
    expect(mustInstance(state, s.hero).exhausted).toBe(false);
  });

  it("canUseBasicPower reads the query in the ability's context", () => {
    const s = setup();
    const can: Predicate = {
      kind: "canUseBasicPower",
      player: { kind: "controller" },
      powers: ["thwart"],
      terms: CLAY_TERMS,
    };
    const context = { selfInstanceId: s.clay, controllerId: P1, event: null, bindings: {}, deps };
    expect(evaluate(s.state, can, context)).toBe(true);
    expect(evaluate(patch(s.state, s.ally, { exhausted: true }), can, context)).toBe(false);
  });
});
