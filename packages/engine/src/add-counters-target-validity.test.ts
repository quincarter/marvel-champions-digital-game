/**
 * An enemy that cannot take a counter is no target for an ability whose only effect on it is placing that counter.
 *
 * RRG 1.8 "Target" (p. 42): "A target is valid for an ability or game function if any part of that ability can affect
 * that target", and "If an ability or game function has multiple effects on its target, the target is valid if at least
 * one of those effects can affect the target." Being attacked is no effect on the target (ruling March 19, 2026 –
 * Ruling 2), so the attack label does not keep it valid; a damage effect beside the placement does (ruling April 30,
 * 2026 – Ruling 1). The cards are synthetic, shaped like the community Human Torch pack's Spark, Radiate and Nova Flame,
 * with a flame cap of 3 on each enemy and a Hydro-Man-like villain barred from flame counters (a `counterLimit` of 0).
 * An all-purpose counter is judged as the type its card defines (RRG 1.8 "All-Purpose Counter", p. 6).
 */

import { flat, type MinionCard } from "@mc/content";
import { describe, expect, it } from "vitest";
import type { EngineDeps, RuleSpec } from "./abilities.js";
import type { Command } from "./commands.js";
import { applyCommand } from "./engine.js";
import { playerId, type InstanceId } from "./ids.js";
import { legalActions } from "./legal.js";
import { activeVillain, mustInstance, mustPlayer } from "./query.js";
import type { EffectSpec, Predicate, TargetRef } from "./spec.js";
import type { GameState } from "./state.js";
import { depsOf, stubAbility } from "./testing/abilities.js";
import { stubEvent, stubMainScheme, stubMinion, stubSupport, stubVillain } from "./testing/fixtures.js";
import { giveCard, newGame, RESOURCE, runWith, settle } from "./testing/scenario.js";

const p1 = playerId("p1");
const endTurn: Command = { type: "endTurn", playerId: p1 };
const toHero: Command = { type: "changeForm", playerId: p1 };

const VILLAIN = stubVillain({ id: "villain", stages: [{ hp: flat(50), atk: 1, sch: 1 }] });
const SCHEME = stubMainScheme({
  id: "scheme",
  stages: [{ startingThreat: flat(0), targetThreat: flat(200), acceleration: flat(0) }],
});
/** A minion whose text defines flame counters, so an all-purpose counter on it is a flame counter (RRG 1.8 p. 6). */
const THUG: MinionCard = {
  ...stubMinion({ id: "thug", atk: 0, sch: 0, hp: 9, boostIcons: 0 }),
  definedCounterTypes: ["flame"],
};

const n = (value: number) => ({ kind: "const", value }) as const;
const you = { kind: "controller" } as const;
const yourIdentity: TargetRef = { kind: "identityOf", player: you };
const enemy: TargetRef = { kind: "slot", slot: "enemy" };
const chooseEnemies = (count?: number): EffectSpec => ({
  kind: "chooseTarget",
  slot: "enemy",
  chooser: you,
  query: { categories: ["enemy"], attackableBy: yourIdentity },
  ...(count === undefined ? {} : { count }),
});
const flame = (amount: number): EffectSpec => ({
  kind: "addCounters",
  target: enemy,
  counterType: "flame",
  amount: n(amount),
});

const event = (id: string, effects: readonly EffectSpec[], label?: "attack") => {
  const ability = stubAbility(`${id}.action`, {
    trigger: { kind: "action" },
    ...(label ? { label: [label] } : {}),
    effects,
  });
  return { card: stubEvent({ id, cost: 0, abilities: [ability.ref] }), ability };
};
/** Spark: "Place a flame counter on an enemy." */
const SPARK = event("spark", [chooseEnemies(), flame(1)]);
/** Radiate: "Hero Action (attack): Place 2 flame counters on X enemies" (X = 2 here). */
const RADIATE = event("radiate", [chooseEnemies(2), flame(2)], "attack");
/** Nova Flame: "Place up to 3 flame counters on an enemy, then deal 7 damage to that enemy." */
const NOVA = event("nova", [chooseEnemies(), flame(3), { kind: "dealDamage", target: enemy, amount: n(7) }]);
/** "Place 1 all-purpose counter on an enemy." */
const KINDLE = event("kindle", [
  chooseEnemies(),
  { kind: "addCounters", target: enemy, counterType: "allPurpose", amount: n(1) },
]);
/** The game is in hero form when these are played: a condition that holds. */
const HERO_FORM: Predicate = { kind: "form", player: you, form: "hero" };
const zap = (amount: number): EffectSpec => ({ kind: "dealDamage", target: enemy, amount: n(amount) });
/** "Choose an enemy. If you are in hero form, place a flame counter on it." The placement is the branch's only effect. */
const IF_FLAME = event("if-flame", [chooseEnemies(), { kind: "if", condition: HERO_FORM, then: [flame(1)] }]);
/** "Choose an enemy. If you are in hero form, place a flame counter on it and deal 1 damage to it." */
const IF_BOTH = event("if-both", [chooseEnemies(), { kind: "if", condition: HERO_FORM, then: [flame(1), zap(1)] }]);
/** "Place a flame counter on an enemy. Then deal 1 damage to that enemy." The damage sits in the post-"Then" text. */
const THEN_ZAP = event("then-zap", [chooseEnemies(), flame(1), { kind: "then", effects: [zap(1)] }]);
/** "Place 2 flame counters on an enemy (to a maximum of 3)." The ability's own maximum, with no `counterLimit`. */
const stoke = (more: readonly EffectSpec[]): EffectSpec[] => [
  chooseEnemies(),
  { kind: "addCounters", target: enemy, counterType: "flame", amount: n(2), upTo: n(3) },
  ...more,
];
const STOKE = event("stoke", stoke([]));
/** The same, "then deal 1 damage to that enemy". */
const STOKE_ZAP = event("stoke-zap", stoke([zap(1)]));
/** "Place X flame counters on an enemy (to a maximum of X)", X a value the ability sets as it resolves. */
const STOKE_X = event("stoke-x", [
  chooseEnemies(),
  {
    kind: "addCounters",
    target: enemy,
    counterType: "flame",
    amount: { kind: "var", name: "x" },
    upTo: { kind: "var", name: "x" },
  },
]);
/** "Place 1 all-purpose counter on an enemy (to a maximum of 3)." */
const KINDLE_UP = event("kindle-up", [
  chooseEnemies(),
  { kind: "addCounters", target: enemy, counterType: "allPurpose", amount: n(1), upTo: n(3) },
]);
const EVENTS = [SPARK, RADIATE, NOVA, KINDLE, IF_FLAME, IF_BOTH, THEN_ZAP, STOKE, STOKE_ZAP, STOKE_X, KINDLE_UP];

const support = (id: string, rule: RuleSpec) => {
  const ability = stubAbility(`${id}.constant`, { trigger: { kind: "constant", rules: [rule] }, effects: [] });
  return { card: stubSupport({ id, cost: 0, abilities: [ability.ref] }), ability };
};
/** "Each enemy can have at most 3 flame counters." */
const CAP = support("cap", { kind: "counterLimit", card: { categories: ["enemy"] }, counterType: "flame", max: n(3) });
/** "The villain cannot have flame counters placed on him." (Hydro-Man) */
const BAR = support("bar", {
  kind: "counterLimit",
  card: { categories: ["villain"] },
  counterType: "flame",
  max: n(0),
});
/** "Each enemy can have at most 5 flame counters." */
const CAP_5 = support("cap-5", {
  kind: "counterLimit",
  card: { categories: ["enemy"] },
  counterType: "flame",
  max: n(5),
});
const SUPPORTS = [CAP, BAR, CAP_5];
const deps: EngineDeps = depsOf(...EVENTS.map((e) => e.ability), ...SUPPORTS.map((s) => s.ability));

interface Table {
  readonly state: GameState;
  readonly villain: InstanceId;
  readonly minion: InstanceId | null;
}

const play = (card: InstanceId): Command => ({
  type: "playCard",
  playerId: p1,
  cardInstanceId: card,
  payment: [],
  attachToInstanceId: null,
});

/** P1's second turn in hero form with `rules` in play, the engaged minion, and flame counters already placed. */
function table(
  rules: readonly (typeof SUPPORTS)[number][],
  opts: { readonly minion?: boolean; readonly villainFlame?: number; readonly minionFlame?: number } = {},
): Table {
  const start = newGame({
    villain: VILLAIN,
    mainScheme: SCHEME,
    extraCards: [THUG, ...EVENTS.map((e) => e.card), ...SUPPORTS.map((s) => s.card)],
    encounterDeck: Array.from({ length: 12 }, () => THUG.id),
    deck: [
      ...Array.from({ length: 18 }, () => RESOURCE.id),
      ...EVENTS.map((e) => e.card.id),
      ...SUPPORTS.map((s) => s.card.id),
    ],
    deps,
  });
  let state = settle(runWith(deps, start, toHero, endTurn), undefined, deps);
  for (const rule of rules) {
    const given = giveCard(state, p1, rule.card.id);
    state = runWith(deps, given.state, play(given.id));
  }
  const engaged = mustPlayer(state, p1).playArea.find((id) => state.instances[id]?.cardId === THUG.id);
  if (!engaged) throw new Error("no minion engaged");
  if (opts.minion === false) {
    state = {
      ...state,
      players: state.players.map((p) =>
        p.playerId === p1 ? { ...p, playArea: p.playArea.filter((id) => id !== engaged) } : p,
      ),
    };
  }
  const villain = activeVillain(state).instanceId;
  const withFlame = (s: GameState, id: InstanceId, count: number | undefined): GameState =>
    count === undefined
      ? s
      : {
          ...s,
          instances: {
            ...s.instances,
            [id]: { ...mustInstance(s, id), counters: { ...mustInstance(s, id).counters, flame: count } },
          },
        };
  state = withFlame(state, villain, opts.villainFlame);
  if (opts.minion !== false) state = withFlame(state, engaged, opts.minionFlame);
  return { state, villain, minion: opts.minion === false ? null : engaged };
}

/** Plays `card` for 0: the engine's answer, the enemies its prompt offered (none when it asked nothing), the end state. */
function attempt(at: Table, card: (typeof EVENTS)[number], pick?: readonly InstanceId[]) {
  const given = giveCard(at.state, p1, card.card.id);
  const legal = legalActions(given.state, p1, deps);
  const offeredToPlay =
    legal.kind === "turn" && legal.legal.some((a) => a.action.kind === "playCard" && a.action.instanceId === given.id);
  const result = applyCommand(given.state, play(given.id), deps);
  if (!result.ok) return { ok: false as const, code: result.error.code, offeredToPlay };
  const choice = result.state.pendingChoice;
  const offered = choice?.prompt.kind === "chooseTarget" ? choice.options.map((o) => o.optionId) : [];
  const state = settle(result.state, pick ? () => [...pick] : undefined, deps);
  return { ok: true as const, offeredToPlay, offered, state };
}
const flameOn = (state: GameState, id: InstanceId) => mustInstance(state, id).counters.flame ?? 0;

describe("a placement of counters an enemy cannot take (RRG 1.8 'Target', p. 42)", () => {
  it("Spark: the control, with no limit both enemies are offered", () => {
    const at = table([]);
    const r = attempt(at, SPARK, [at.villain]);
    if (!r.ok) throw new Error(r.code);
    expect([...r.offered].sort()).toEqual([at.villain, at.minion].sort());
    expect(flameOn(r.state, at.villain)).toBe(1);
  });

  it("Spark: an enemy at its flame cap is not offered; the one under it is", () => {
    const at = table([CAP], { villainFlame: 3 });
    const r = attempt(at, SPARK, [at.minion!]);
    if (!r.ok) throw new Error(r.code);
    expect(r.offeredToPlay).toBe(true);
    expect(r.offered).not.toContain(at.villain);
    expect(flameOn(r.state, at.minion!)).toBe(1);
    expect(flameOn(r.state, at.villain)).toBe(3);
  });

  it("Spark: an enemy barred from flame counters is not offered", () => {
    const at = table([BAR]);
    const r = attempt(at, SPARK, [at.minion!]);
    if (!r.ok) throw new Error(r.code);
    expect(r.offered).not.toContain(at.villain);
    expect(flameOn(r.state, at.minion!)).toBe(1);
  });

  it("Spark: with no enemy that can take a flame counter the action cannot be initiated", () => {
    expect(attempt(table([CAP], { villainFlame: 3, minionFlame: 3 }), SPARK)).toMatchObject({
      ok: false,
      code: "no_valid_target",
      offeredToPlay: false,
    });
    expect(attempt(table([BAR], { minion: false }), SPARK)).toMatchObject({
      ok: false,
      code: "no_valid_target",
      offeredToPlay: false,
    });
  });

  it("Radiate: a capped enemy and a barred one are excluded; the attack label keeps neither valid", () => {
    const capped = table([CAP], { villainFlame: 3 });
    const r = attempt(capped, RADIATE, [capped.minion!]);
    if (!r.ok) throw new Error(r.code);
    expect(r.offered).toEqual([capped.minion]);
    expect(flameOn(r.state, capped.minion!)).toBe(2);
    expect(attempt(table([CAP], { villainFlame: 3, minion: false }), RADIATE)).toMatchObject({
      ok: false,
      code: "no_valid_target",
    });
    expect(attempt(table([BAR], { minion: false }), RADIATE)).toMatchObject({ ok: false, code: "no_valid_target" });
  });

  it("Radiate: an enemy one under its cap is offered, and takes the one counter that fits", () => {
    const at = table([CAP], { villainFlame: 2 });
    const r = attempt(at, RADIATE, [at.villain, at.minion!]);
    if (!r.ok) throw new Error(r.code);
    expect([...r.offered].sort()).toEqual([at.villain, at.minion].sort());
    expect(flameOn(r.state, at.villain)).toBe(3);
    expect(flameOn(r.state, at.minion!)).toBe(2);
  });

  it("Nova Flame: a capped enemy stays a valid target, since the damage can affect it", () => {
    const at = table([CAP], { villainFlame: 3 });
    const r = attempt(at, NOVA, [at.villain]);
    if (!r.ok) throw new Error(r.code);
    expect(r.offered).toContain(at.villain);
    expect(flameOn(r.state, at.villain)).toBe(3);
    expect(mustInstance(r.state, at.villain).damage).toBe(7);
    const barred = table([BAR], { minion: false });
    const alone = attempt(barred, NOVA, [barred.villain]);
    if (!alone.ok) throw new Error(alone.code);
    expect(mustInstance(alone.state, barred.villain).damage).toBe(7);
  });

  it("an all-purpose counter lands as the type the card defines: an enemy at its cap on that type is not offered", () => {
    const capped = table([CAP], { minionFlame: 3 });
    const r = attempt(capped, KINDLE, [capped.villain]);
    if (!r.ok) throw new Error(r.code);
    expect(r.offered).toEqual([capped.villain]);
    // The villain defines no counter type, so its all-purpose counter is no flame counter and the cap does not bind.
    expect(mustInstance(r.state, capped.villain).counters.allPurpose).toBe(1);
    const room = attempt(table([CAP], { minionFlame: 2 }), KINDLE);
    if (!room.ok) throw new Error(room.code);
    expect(room.offered).toHaveLength(2);
  });

  it("a placement inside a branch is judged by the branch: alone it leaves no valid target, beside damage it keeps one", () => {
    const capped = table([CAP], { villainFlame: 3 });
    const alone = attempt(capped, IF_FLAME, [capped.minion!]);
    if (!alone.ok) throw new Error(alone.code);
    expect(alone.offered).toEqual([capped.minion]);
    expect(attempt(table([CAP], { villainFlame: 3, minion: false }), IF_FLAME)).toMatchObject({
      ok: false,
      code: "no_valid_target",
    });
    const both = attempt(capped, IF_BOTH, [capped.villain]);
    if (!both.ok) throw new Error(both.code);
    expect([...both.offered].sort()).toEqual([capped.villain, capped.minion].sort());
    expect(mustInstance(both.state, capped.villain).damage).toBe(1);
    expect(flameOn(both.state, capped.villain)).toBe(3);
    const then = attempt(table([CAP], { villainFlame: 3, minion: false }), THEN_ZAP);
    if (!then.ok) throw new Error(then.code);
    expect(then.offeredToPlay).toBe(true);
  });

  // Ruling March 30, 2026 – Ruling 1: "(to a maximum of X)" is local to the ability but caps the counters on the card,
  // whoever placed them; one at X takes none from it (Groot, Root Stomp), so it is no target (RRG 1.8 "Target", p. 42).
  it("to a maximum of X: a target already at X is not offered, one below it is and fills to X", () => {
    const at = table([], { villainFlame: 3, minionFlame: 2 });
    const r = attempt(at, STOKE, [at.minion!]);
    if (!r.ok) throw new Error(r.code);
    expect(r.offeredToPlay).toBe(true);
    expect(r.offered).toEqual([at.minion]);
    expect(flameOn(r.state, at.minion!)).toBe(3);
    expect(flameOn(r.state, at.villain)).toBe(3);
  });

  it("to a maximum of X: with every target at X the ability cannot be initiated, no counterLimit in play", () => {
    expect(attempt(table([], { villainFlame: 3, minionFlame: 4 }), STOKE)).toMatchObject({
      ok: false,
      code: "no_valid_target",
      offeredToPlay: false,
    });
  });

  it("to a maximum of X beside damage: a target at X stays valid and takes the damage", () => {
    const at = table([], { villainFlame: 3, minion: false });
    const r = attempt(at, STOKE_ZAP, [at.villain]);
    if (!r.ok) throw new Error(r.code);
    expect(r.offered).toContain(at.villain);
    expect(flameOn(r.state, at.villain)).toBe(3);
    expect(mustInstance(r.state, at.villain).damage).toBe(1);
  });

  it("to a maximum of X with X not known before the ability resolves: taken as no maximum, every target offered", () => {
    // An unset var reads 0; judged as such, no target would ever be valid.
    const at = table([], { villainFlame: 3, minionFlame: 3 });
    const r = attempt(at, STOKE_X, [at.villain]);
    if (!r.ok) throw new Error(r.code);
    expect(r.offeredToPlay).toBe(true);
    expect([...r.offered].sort()).toEqual([at.villain, at.minion].sort());
  });

  it("a counterLimit of 5 and a maximum of 3 meet: the smaller room counts, so a card holding 3 is not offered", () => {
    const at = table([CAP_5], { villainFlame: 3, minionFlame: 2 });
    const r = attempt(at, STOKE, [at.minion!]);
    if (!r.ok) throw new Error(r.code);
    expect(r.offered).toEqual([at.minion]);
    expect(flameOn(r.state, at.minion!)).toBe(3);
  });

  it("an all-purpose counter to a maximum of 3 is counted as the type the card defines", () => {
    const at = table([], { minionFlame: 3 });
    const r = attempt(at, KINDLE_UP, [at.villain]);
    if (!r.ok) throw new Error(r.code);
    expect(r.offered).toEqual([at.villain]);
    expect(mustInstance(r.state, at.villain).counters.allPurpose).toBe(1);
  });
});
