/**
 * Issue #1179, Change of Plans (`x.alicia-masters-est.06`): "Choose another character in play to be the target of that
 * attack", from an interrupt to an enemy attack, may name an enemy. `retargetAttack` (enemy form) moves the attack onto
 * it as it does onto an ally. FFG ruling July 25, 2025, answer 2 (docs/rulings/post-rrg-1-6/12-july-2025.md): moved
 * onto a minion, "this is still an enemy attack activation, a player can still defend against this attack". The
 * villain or an unengaged minion has no player of its own, so the attack stays against the player it was against
 * (engine reading of the same ruling). Undefended, the enemy takes the damage and is attacked: its retaliate hits the
 * attacker (RRG 1.8 "Retaliate X", p. 38), and a minion's overkill excess goes to the villain (RRG 1.8 "Overkill",
 * p. 31). `TargetQuery.canTakeEnemyAttackInProgress` is "another character in play".
 */

import { flat, type CardId } from "@mc/content";
import { describe, expect, it } from "vitest";
import type { AbilityDefinition } from "./abilities.js";
import type { Command } from "./commands.js";
import type { GameEvent } from "./events.js";
import { startSession } from "./engine.js";
import type { InstanceId } from "./ids.js";
import { mustInstance, mustPlayer } from "./query.js";
import { canTakeEnemyAttackInProgress, cardsInPlay } from "./select.js";
import type { TargetQuery, TargetRef } from "./spec.js";
import type { GameState } from "./state.js";
import { depsOf, stubAbility } from "./testing/abilities.js";
import { driveSession } from "./testing/drive.js";
import {
  stubAlly,
  stubEvent,
  stubMainScheme,
  stubMinion,
  stubSideScheme,
  stubSupport,
  stubVillain,
} from "./testing/fixtures.js";
import { defaultPick } from "./testing/scenario.js";
import {
  copiesOf,
  encounterCardInVillainArea,
  gameAtFirstTurn,
  minionEngagedWith,
  P1,
  playerCardIntoPlay,
} from "./testing/wave3.js";

const ANOTHER_CHARACTER: TargetQuery = { categories: ["character"], canTakeEnemyAttackInProgress: true };
const another = (categories: TargetQuery["categories"]): TargetRef => ({
  kind: "each",
  query: { ...ANOTHER_CHARACTER, ...(categories ? { categories } : {}) },
});

/** A forced interrupt on a side scheme: when an enemy attacks, move the attack onto `to`. */
function redirectRule(id: string, to: TargetRef) {
  return stubAbility(`${id}.forced-interrupt`, {
    trigger: { kind: "interrupt", forced: true, on: { on: "enemyAttack" } },
    effects: [{ kind: "retargetAttack", character: to }],
  } satisfies AbilityDefinition);
}
const TO_MINION = redirectRule("to-minion", another(["minion"]));
const TO_ANOTHER = redirectRule("to-another", another(undefined));
const TO_ALLY = redirectRule("to-ally", another(["ally"]));

const VILLAIN_ATTACKS = stubAbility("villain-attacks.action", {
  trigger: { kind: "action" },
  effects: [{ kind: "enemyAttack", enemies: { kind: "villain" }, against: { kind: "controller" } }],
} satisfies AbilityDefinition);
const MINION_ATTACKS = stubAbility("minion-attacks.action", {
  trigger: { kind: "action" },
  effects: [
    {
      kind: "enemyAttack",
      enemies: { kind: "each", query: { categories: ["minion"] } },
      against: { kind: "controller" },
    },
  ],
} satisfies AbilityDefinition);

// ATK 6 with overkill: more than any minion below can take.
const BOSS = stubVillain({
  id: "boss",
  stages: [{ hp: flat(40), atk: 6, sch: 1, keywords: [{ name: "overkill" }] }],
});
const PLOT = stubMainScheme({
  id: "plot",
  stages: [{ startingThreat: flat(0), targetThreat: flat(90), acceleration: flat(0) }],
});
const SPIKY = stubMinion({
  id: "spiky",
  atk: 3,
  sch: 0,
  hp: 9,
  boostIcons: 0,
  keywords: [{ name: "retaliate", value: 1 }],
});
const FRAIL = stubMinion({ id: "frail", atk: 3, sch: 0, hp: 2, boostIcons: 0 });
const BUDDY = stubAlly({ id: "buddy", cost: 0, atk: 1, thw: 1, hp: 9 });
const BLANK = stubEvent({ id: "blank", cost: 0 });
const SNARE_MINION = stubSideScheme({ id: "snare-minion", startingThreat: 5, abilities: [TO_MINION.ref] });
const SNARE_ANOTHER = stubSideScheme({ id: "snare-another", startingThreat: 5, abilities: [TO_ANOTHER.ref] });
const SNARE_ALLY = stubSideScheme({ id: "snare-ally", startingThreat: 5, abilities: [TO_ALLY.ref] });
const VILLAIN_BUTTON = stubSupport({ id: "villain-button", cost: 0, abilities: [VILLAIN_ATTACKS.ref] });
const MINION_BUTTON = stubSupport({ id: "minion-button", cost: 0, abilities: [MINION_ATTACKS.ref] });
/** Forced responses on a player's support: "after an enemy attacks you" and "after an enemy attacks". */
const AFTER_ATTACKS_YOU = stubAbility("after-attacks-you.forced-response", {
  trigger: {
    kind: "response",
    forced: true,
    on: { on: "enemyAttack", playerIs: "controller", usesAttackedPlayer: true },
  },
  effects: [
    { kind: "addCounters", target: { kind: "self" }, counterType: "attacksYou", amount: { kind: "const", value: 1 } },
  ],
} satisfies AbilityDefinition);
const AFTER_ATTACKS = stubAbility("after-attacks.forced-response", {
  trigger: { kind: "response", forced: true, on: { on: "enemyAttack" } },
  effects: [
    { kind: "addCounters", target: { kind: "self" }, counterType: "attacks", amount: { kind: "const", value: 1 } },
  ],
} satisfies AbilityDefinition);
const WATCHER = stubSupport({ id: "watcher", cost: 0, abilities: [AFTER_ATTACKS_YOU.ref, AFTER_ATTACKS.ref] });
// Overkill ATK 6 against a 2 hit point first stage: the excess has nowhere to go.
const BRUTE = stubMinion({
  id: "brute",
  atk: 6,
  sch: 0,
  hp: 9,
  boostIcons: 0,
  keywords: [{ name: "overkill" }],
});
const GLASS = stubVillain({
  id: "glass",
  stages: [
    { hp: flat(2), atk: 1, sch: 1 },
    { hp: flat(40), atk: 1, sch: 1 },
  ],
});
const deps = depsOf(TO_MINION, TO_ANOTHER, TO_ALLY, VILLAIN_ATTACKS, MINION_ATTACKS, AFTER_ATTACKS_YOU, AFTER_ATTACKS);
const CARDS = [BOSS, PLOT, SPIKY, FRAIL, BUDDY, BLANK, SNARE_MINION, SNARE_ANOTHER, SNARE_ALLY, WATCHER, BRUTE];

interface Setup {
  readonly snare: CardId;
  readonly button: typeof VILLAIN_BUTTON | typeof MINION_BUTTON;
  readonly minion?: { readonly card: CardId; readonly engaged: boolean };
  readonly ally?: boolean;
  readonly defend?: (hero: InstanceId) => readonly string[];
  readonly villain?: typeof BOSS;
}

function play(setup: Setup) {
  const base = gameAtFirstTurn({
    cards: [...CARDS, GLASS, setup.button],
    deps,
    players: 1,
    villain: setup.villain ?? BOSS,
    mainScheme: PLOT,
    deck: [setup.button.id, BUDDY.id, WATCHER.id],
    encounter: [
      SPIKY.id,
      FRAIL.id,
      BRUTE.id,
      SNARE_MINION.id,
      SNARE_ANOTHER.id,
      SNARE_ALLY.id,
      ...copiesOf(BLANK.id, 20),
    ],
  });
  let state: GameState = {
    ...base,
    players: base.players.map((p) => ({ ...p, identity: { ...p.identity, form: "hero" } })),
  };
  let minion: InstanceId | null = null;
  if (setup.minion) {
    const placed = setup.minion.engaged
      ? minionEngagedWith(state, setup.minion.card, P1)
      : encounterCardInVillainArea(state, setup.minion.card);
    state = placed.state;
    minion = placed.id;
  }
  let ally: InstanceId | null = null;
  if (setup.ally) {
    const placed = playerCardIntoPlay(state, BUDDY.id, P1);
    state = placed.state;
    ally = placed.id;
  }
  const watcher = playerCardIntoPlay(state, WATCHER.id, P1);
  state = watcher.state;
  state = encounterCardInVillainArea(state, setup.snare, 5).state;
  const button = playerCardIntoPlay(state, setup.button.id, P1);
  const ability = setup.button === VILLAIN_BUTTON ? VILLAIN_ATTACKS : MINION_ATTACKS;
  const command: Command = {
    type: "useAbility",
    playerId: P1,
    cardInstanceId: button.id,
    abilityId: ability.ref.id as Extract<Command, { type: "useAbility" }>["abilityId"],
    payment: [],
  };
  const hero = mustPlayer(button.state, P1).identity.instanceId;
  const villain = button.state.villains[0]!.instanceId;
  let defenseOffered = 0;
  const run = driveSession(startSession(button.state), deps, [command], (s) => {
    if (s.pendingChoice?.prompt.kind !== "declareDefender") return defaultPick(s);
    defenseOffered++;
    return (setup.defend ?? (() => ["decline"]))(hero);
  });
  const end = run.session.state;
  const damageOf = (id: InstanceId | null) => (id && end.instances[id] ? mustInstance(end, id).damage : null);
  const counters = mustInstance(end, watcher.id).counters ?? {};
  return {
    events: run.events as readonly GameEvent[],
    end,
    hero,
    villain,
    minion,
    ally,
    defenseOffered,
    damageOf,
    /** How many times "after an enemy attacks you" and "after an enemy attacks" resolved. */
    heard: { attacksYou: counters["attacksYou"] ?? 0, attacks: counters["attacks"] ?? 0 },
  };
}

const retargeted = (events: readonly GameEvent[]) => events.filter((e) => e.type === "attackRetargeted");

describe("retargetAttack onto an enemy (issue #1179; ruling July 25, 2025)", () => {
  it("the villain's attack moved onto a minion: still defendable; undefended, the minion takes it and retaliates", () => {
    const r = play({ snare: SNARE_MINION.id, button: VILLAIN_BUTTON, minion: { card: SPIKY.id, engaged: true } });
    expect(retargeted(r.events)).toEqual([expect.objectContaining({ targetInstanceId: r.minion, playerId: P1 })]);
    // "Still an enemy attack activation, a player can still defend against this attack."
    expect(r.defenseOffered).toBe(1);
    expect(r.damageOf(r.hero)).toBe(0);
    expect(r.damageOf(r.minion)).toBe(6);
    // The minion was attacked: its retaliate 1 hits the attacker, the villain.
    expect(r.damageOf(r.villain)).toBe(1);
  });

  it("the villain's overkill attack defeating the minion it was moved onto: the excess goes to the villain", () => {
    const r = play({ snare: SNARE_MINION.id, button: VILLAIN_BUTTON, minion: { card: FRAIL.id, engaged: true } });
    expect(cardsInPlay(r.end)).not.toContain(r.minion);
    // ATK 6 on a 2 hit point minion: 4 excess to the villain (RRG 1.8 "Overkill", p. 31).
    expect(r.damageOf(r.villain)).toBe(4);
    expect(r.damageOf(r.hero)).toBe(0);
  });

  it("an unengaged minion stays against the player the attack was against, who may defend", () => {
    const r = play({
      snare: SNARE_MINION.id,
      button: VILLAIN_BUTTON,
      minion: { card: SPIKY.id, engaged: false },
      defend: (hero) => [hero],
    });
    expect(retargeted(r.events)).toEqual([expect.objectContaining({ targetInstanceId: r.minion, playerId: P1 })]);
    expect(r.defenseOffered).toBe(1);
    expect(r.events.some((e) => e.type === "defenderDeclared" && e.defenderInstanceId === r.hero)).toBe(true);
    // The hero defended: it takes the damage (less its DEF), not the minion.
    expect(r.damageOf(r.minion)).toBe(0);
    expect(r.damageOf(r.hero)).toBeGreaterThan(0);
  });

  it("a minion's attack moved onto another character: the villain, the only one besides attacker and target", () => {
    const r = play({ snare: SNARE_ANOTHER.id, button: MINION_BUTTON, minion: { card: SPIKY.id, engaged: true } });
    expect(retargeted(r.events)).toEqual([expect.objectContaining({ targetInstanceId: r.villain, playerId: P1 })]);
    expect(r.defenseOffered).toBe(1);
    expect(r.damageOf(r.hero)).toBe(0);
    expect(r.damageOf(r.villain)).toBe(3);
  });

  it("a redirect onto a friendly ally is unchanged: the ally takes the attack against its controller", () => {
    const r = play({ snare: SNARE_ALLY.id, button: VILLAIN_BUTTON, ally: true });
    expect(retargeted(r.events)).toEqual([expect.objectContaining({ targetInstanceId: r.ally, playerId: P1 })]);
    expect(r.damageOf(r.hero)).toBe(0);
    expect(r.damageOf(r.ally)).toBe(6);
  });

  // Ruling July 25, 2025, answer 2: undefended, the attack is against the enemy, so "after [enemy] attacks" responses
  // resolve and "after [enemy] attacks you" ones do not.
  it('moved onto an engaged minion, undefended: "after … attacks" resolves, "after … attacks you" does not', () => {
    const r = play({ snare: SNARE_MINION.id, button: VILLAIN_BUTTON, minion: { card: SPIKY.id, engaged: true } });
    expect(r.damageOf(r.minion)).toBe(6);
    expect(r.heard).toEqual({ attacksYou: 0, attacks: 1 });
  });

  it('moved onto the villain, undefended: "after … attacks" resolves, "after … attacks you" does not', () => {
    const r = play({ snare: SNARE_ANOTHER.id, button: MINION_BUTTON, minion: { card: SPIKY.id, engaged: true } });
    expect(r.damageOf(r.villain)).toBe(3);
    expect(r.heard).toEqual({ attacksYou: 0, attacks: 1 });
  });

  it('moved onto an enemy and defended: the attack is against the defender, so "after … attacks you" resolves', () => {
    const r = play({
      snare: SNARE_MINION.id,
      button: VILLAIN_BUTTON,
      minion: { card: SPIKY.id, engaged: true },
      defend: (hero) => [hero],
    });
    expect(r.damageOf(r.minion)).toBe(0);
    expect(r.heard).toEqual({ attacksYou: 1, attacks: 1 });
  });

  it('an ordinary undefended attack still resolves "after … attacks you"', () => {
    const r = play({ snare: SNARE_ALLY.id, button: VILLAIN_BUTTON });
    expect(retargeted(r.events)).toEqual([]);
    expect(r.heard).toEqual({ attacksYou: 1, attacks: 1 });
  });

  it('an overkill attack moved onto the villain spills nowhere (RRG 1.8 "Overkill", p. 31)', () => {
    const r = play({
      snare: SNARE_ANOTHER.id,
      button: MINION_BUTTON,
      minion: { card: BRUTE.id, engaged: true },
      villain: GLASS,
    });
    expect(retargeted(r.events)).toEqual([expect.objectContaining({ targetInstanceId: r.villain })]);
    // 6 damage on a 2 hit point stage: it is defeated with 4 excess, which goes to no one.
    expect(r.events.some((e) => e.type === "villainStageAdvanced")).toBe(true);
    expect(r.events.filter((e) => e.type === "overkillSpilled")).toEqual([]);
    expect(r.damageOf(r.hero)).toBe(0);
    expect(r.heard).toEqual({ attacksYou: 0, attacks: 1 });
  });

  it("canTakeEnemyAttackInProgress matches nothing with no enemy attack in progress", () => {
    const base = gameAtFirstTurn({
      cards: CARDS,
      deps,
      players: 1,
      villain: BOSS,
      mainScheme: PLOT,
      deck: [],
      encounter: copiesOf(BLANK.id, 5),
    });
    expect(canTakeEnemyAttackInProgress(base, base.villains[0]!.instanceId)).toBe(false);
  });
});
