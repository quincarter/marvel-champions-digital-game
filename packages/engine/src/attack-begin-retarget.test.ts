/**
 * Full QA, piece 10a (docs/phase7-wave8-full-qa.md, "Defects found"): the attack-begin machinery of
 * `resolve/attack-ability.ts` (docs/phase7-wave8.md §4.1 rows 61, 65, 73) against a target changed in the attack's
 * "when you attack" window (`EffectSpec retargetAttack`, docs/phase7-wave7.md §3.66), a moved-damage attack that is
 * never made, the attack in progress while an "(attack)" ability's attack finishes, and the log of a begun attack.
 *
 * Official text: RRG 1.8 "Attack (Player Ability Type)" (p. 10: "resolving that ability is considered to attack the
 * specified target", "An ability labeled as an attack is considered a single attack"), "Labeled Ability" (p. 26),
 * "Retaliate X" (p. 38), "Guard" (p. 21), "Cancel" (p. 11), "Move" and "Heal" (p. 22). What a changed target means
 * for damage dealt by an instruction that resolves after the window is this engine's interpretation, stated in
 * `attack-ability.ts` ("A target changed in the attack's window").
 */

import type { AnyCard } from "@mc/content";
import { describe, expect, it } from "vitest";
import type { AbilityDefinition, EngineDeps } from "./abilities.js";
import type { Command } from "./commands.js";
import { applyCommand, replay, startSession } from "./engine.js";
import type { GameEvent } from "./events.js";
import type { InstanceId, PlayerId } from "./ids.js";
import { activeVillain, mustInstance, mustPlayer } from "./query.js";
import type { EffectSpec, TargetQuery, TargetRef, ValueSpec } from "./spec.js";
import { currentActivationFrameId } from "./stack.js";
import type { GameState } from "./state.js";
import { depsOf, stubAbility, type StubAbility } from "./testing/abilities.js";
import { driveSession } from "./testing/drive.js";
import { stubAlly, stubEvent, stubMinion, stubSupport, stubTreachery } from "./testing/fixtures.js";
import { defaultPick, giveCard } from "./testing/scenario.js";
import { copiesOf, gameAtFirstTurn, minionEngagedWith, P1, playerCardIntoPlay } from "./testing/wave3.js";

const n = (value: number): ValueSpec => ({ kind: "const", value });
const slot = (name: string): TargetRef => ({ kind: "slot", slot: name });
const yourIdentity: TargetRef = { kind: "identityOf", player: { kind: "controller" } };
const eachEnemy: TargetRef = { kind: "each", query: { categories: ["enemy"] } };
const record = (counterType: string): EffectSpec => ({
  kind: "addCounters",
  target: { kind: "mainScheme" },
  counterType,
  amount: n(1),
});
const FRIENDLY: TargetQuery = { categories: ["identity", "ally"], canTakeAttackInProgress: "player" };
const ENEMY: TargetQuery = { categories: ["enemy"] };
const aMinion: EffectSpec = {
  kind: "chooseTarget",
  slot: "m",
  chooser: { kind: "controller" },
  query: { categories: ["minion"] },
};

/** "Forced Interrupt: When you attack an enemy, change the target of this attack to a friendly character of your choice." */
const MIRAGE = stubAbility("mirage.forced-interrupt", {
  trigger: { kind: "interrupt", forced: true, on: { on: "attack", playerIs: "controller", targetIs: ENEMY } },
  effects: [
    { kind: "chooseTarget", slot: "new", chooser: { kind: "controller" }, query: FRIENDLY },
    { kind: "retargetAttack", attack: "player", character: slot("new") },
  ],
} satisfies AbilityDefinition);
/** "Forced Interrupt: When you attack, cancel that attack." */
const PARRY = stubAbility("parry.forced-interrupt", {
  trigger: { kind: "interrupt", forced: true, on: { on: "attack", playerIs: "controller" } },
  effects: [{ kind: "cancelTriggeringEvent" }],
} satisfies AbilityDefinition);
/** "Forced Response: After you attack, choose an ally. At the end of this attack, place 1 counter." */
const ECHO = stubAbility("echo.forced-response", {
  trigger: { kind: "response", forced: true, on: { on: "attack", playerIs: "controller" } },
  effects: [
    { kind: "chooseTarget", slot: "a", chooser: { kind: "controller" }, query: { categories: ["ally"] } },
    { kind: "atEndOfAttack", effects: [record("ended")] },
  ],
} satisfies AbilityDefinition);

const attackEvent = (id: string, effects: readonly EffectSpec[], label = true) => {
  const ability = stubAbility(`${id}.action`, {
    trigger: { kind: "action", form: "hero" },
    ...(label ? { label: ["attack"] as const } : {}),
    effects,
  } as AbilityDefinition);
  return { ability, card: stubEvent({ id, cost: 0, abilities: [ability.ref] }) };
};
/** "Hero Action (attack): Deal 3 damage to a minion." made with an `attack` instruction that is the first to resolve. */
const PLAIN = attackEvent("plain", [aMinion, { kind: "attack", target: slot("m"), amount: n(3) }]);
/** The same with an instruction before the `attack` instruction, so the attack begins with the ability (row 73). */
const BEGUN = attackEvent("begun", [
  aMinion,
  record("x"),
  { kind: "attack", target: slot("m"), amount: n(3), keywords: ["piercing"] },
]);
/** A label-only attack (row 61). */
const LABEL = attackEvent("label", [aMinion, { kind: "dealDamage", target: slot("m"), amount: n(3) }]);
/** "Deal 2 damage to a minion. Deal 1 damage to that minion.": two instances of one attack. */
const TWICE = attackEvent("twice", [
  aMinion,
  { kind: "dealDamage", target: slot("m"), amount: n(2) },
  { kind: "dealDamage", target: slot("m"), amount: n(1) },
]);
/** "Hero Action (attack): Deal 2 damage to each enemy." */
const EACH = attackEvent("each", [{ kind: "dealDamage", target: eachEnemy, amount: n(2) }]);
/** Its enemy is chosen after another instruction, so the attack begins with no target. */
const LATE = attackEvent("late", [record("x"), aMinion, { kind: "attack", target: slot("m"), amount: n(3) }]);
/** "Hero Action (attack): … Move 2 damage from your hero to a minion." after another instruction (a begun attack). */
const MOVE = attackEvent("move", [
  aMinion,
  record("x"),
  { kind: "attack", target: slot("m"), amount: n(2), moveDamageFrom: yourIdentity },
]);
/** "Hero Action: Move 2 damage from your hero to the villain." as an attack by an unlabeled ability. */
const MOVE_VILLAIN = attackEvent(
  "move-villain",
  [{ kind: "attack", target: { kind: "villain" }, amount: n(2), moveDamageFrom: yourIdentity }],
  false,
);
/** "Hero Action (attack): Deal 1 damage to a minion. Deal 2 damage divided among enemies.": a label-only division. */
const SPLIT = attackEvent("split", [
  aMinion,
  { kind: "dealDamage", target: slot("m"), amount: n(1) },
  { kind: "divide", what: "damage", amount: n(2), among: ENEMY, chooser: { kind: "controller" } },
]);
const engagedMinions: TargetRef = {
  kind: "each",
  query: { categories: ["minion"], engagedWithPlayer: { kind: "controller" } },
};
/** "Hero Action (attack): Deal 3 damage to the villain and each minion engaged with you." (the shape of Spray Fire). */
const SPRAY = attackEvent("spray", [
  { kind: "attack", target: { kind: "villain" }, amount: n(3) },
  { kind: "dealDamage", target: engagedMinions, amount: n(3) },
]);
/** "Hero Action (attack): Attack each enemy for 2." as an `attack` instruction: one event per enemy. */
const ATTACK_EACH = attackEvent("attack-each", [{ kind: "attack", target: eachEnemy, amount: n(2) }]);
/** The same with no "(attack)" label: nothing joins its events into one attack. */
const UNLABELED_EACH = attackEvent("unlabeled-each", [{ kind: "attack", target: eachEnemy, amount: n(2) }], false);
/** "Hero Action (attack): Move 2 damage from your hero to a minion." (the shape of Vibranium Suit, 01049 and 51013). */
const SUIT = attackEvent("suit", [
  aMinion,
  { kind: "attack", target: slot("m"), amount: n(2), moveDamageFrom: yourIdentity },
]);
/** The same, then "Then, place 1 counter." */
const SUIT_THEN = attackEvent("suit-then", [
  aMinion,
  { kind: "attack", target: slot("m"), amount: n(2), moveDamageFrom: yourIdentity },
  { kind: "then", effects: [record("then")] },
]);
/** A piercing one, beside another part so that it can always be played. */
const PIERCING_MOVE = attackEvent("piercing-move", [
  record("x"),
  aMinion,
  { kind: "attack", target: slot("m"), amount: n(2), keywords: ["piercing"], moveDamageFrom: yourIdentity },
]);
const moveToVillain: EffectSpec = {
  kind: "attack",
  target: { kind: "villain" },
  amount: n(2),
  moveDamageFrom: yourIdentity,
};
/** "Hero Action (attack): Move 2 damage from your hero to the villain." beside another part, after it and before it. */
const MOVE_FIRST = attackEvent("move-first", [moveToVillain, record("x")]);
const MOVE_LAST = attackEvent("move-last", [record("x"), moveToVillain]);
/** "(attack): Move 2 damage from Pal to a minion, as Pal's attack. Then, place 1 counter." */
const PAL_MOVES = attackEvent("pal-moves", [
  aMinion,
  {
    kind: "attack",
    target: slot("m"),
    amount: n(2),
    attacker: { kind: "named", name: "pal" },
    moveDamageFrom: { kind: "named", name: "pal" },
    bind: "hit",
  },
  {
    kind: "addCounters",
    target: { kind: "mainScheme" },
    counterType: "made",
    amount: { kind: "var", name: "hit.made" },
  },
  { kind: "then", effects: [record("then")] },
]);
/** "Move 2 damage from your hero to the villain, as your hero's attack. Then, place 1 counter.", unlabeled. */
const UNLABELED_THEN = attackEvent(
  "unlabeled-then",
  [moveToVillain, { kind: "then", effects: [record("then")] }],
  false,
);
/** "Until the end of the turn, each time a character is healed, place 1 counter." */
const EACH_HEAL = attackEvent(
  "each-heal",
  [{ kind: "eachTimeUntil", until: "endOfTurn", on: { on: "healDamage" }, effects: [record("eachheal")] }],
  false,
);
/** "Forced Interrupt: When an ally attacks, discard that ally." */
const AMBUSH = stubAbility("ambush.forced-interrupt", {
  trigger: { kind: "interrupt", forced: true, on: { on: "attack", playerIs: "controller" } },
  effects: [{ kind: "discardFromPlay", target: { kind: "each", query: { categories: ["ally"] } } }],
} satisfies AbilityDefinition);
/** "Forced Interrupt: When you attack, deal 99 damage to your identity." */
const DOOM = stubAbility("doom.forced-interrupt", {
  trigger: { kind: "interrupt", forced: true, on: { on: "attack", playerIs: "controller" } },
  effects: [{ kind: "dealDamage", target: yourIdentity, amount: n(99) }],
} satisfies AbilityDefinition);
/** "The villain cannot take damage except from ranged attacks." */
const FAR = stubAbility("far.constant", {
  trigger: {
    kind: "constant",
    rules: [{ kind: "cannotTakeDamage", target: { categories: ["villain"] }, exceptAttackKeyword: "ranged" }],
  },
  effects: [],
} satisfies AbilityDefinition);
/** "Forced Interrupt: When you attack, that attack gains ranged." */
const SCOPE = stubAbility("scope.forced-interrupt", {
  trigger: { kind: "interrupt", forced: true, on: { on: "attack", playerIs: "controller" } },
  effects: [{ kind: "modifyAttack", keywords: ["ranged"] }],
} satisfies AbilityDefinition);
/** "Your identity cannot be healed." */
const SCAR = stubAbility("scar.constant", {
  trigger: { kind: "constant", rules: [{ kind: "cannotBeHealed", target: { categories: ["identity"] } }] },
  effects: [],
} satisfies AbilityDefinition);
/** "Forced Interrupt: When you attack, resolve this attack against your identity instead." */
const MIRROR = stubAbility("mirror.forced-interrupt", {
  trigger: { kind: "interrupt", forced: true, on: { on: "attack", playerIs: "controller" } },
  effects: [{ kind: "retargetAttack", attack: "player", character: yourIdentity }],
} satisfies AbilityDefinition);
/** "Forced Response: After a character is healed by you, place 1 counter for each damage on a minion." */
const HEARD = stubAbility("heard.forced-response", {
  trigger: { kind: "response", forced: true, on: { on: "healDamage", playerIs: "controller" } },
  effects: [
    record("heals"),
    {
      kind: "addCounters",
      target: { kind: "mainScheme" },
      counterType: "landed",
      amount: { kind: "damage", of: { kind: "each", query: { categories: ["minion"] } } },
    },
  ],
} satisfies AbilityDefinition);
/** "Enemies cannot take damage." */
const IMMUNE = stubAbility("immune.constant", {
  trigger: { kind: "constant", rules: [{ kind: "cannotTakeDamage", target: { categories: ["enemy"] } }] },
  effects: [],
} satisfies AbilityDefinition);
const EVENTS = [
  SUIT,
  SUIT_THEN,
  MOVE_FIRST,
  MOVE_LAST,
  PAL_MOVES,
  UNLABELED_THEN,
  EACH_HEAL,
  PIERCING_MOVE,
  PLAIN,
  BEGUN,
  LABEL,
  TWICE,
  EACH,
  LATE,
  MOVE,
  MOVE_VILLAIN,
  SPLIT,
  SPRAY,
  ATTACK_EACH,
  UNLABELED_EACH,
];

const GOON = stubMinion({
  id: "goon",
  atk: 1,
  sch: 0,
  hp: 9,
  boostIcons: 0,
  keywords: [{ name: "retaliate", value: 1 }],
});
const BODYGUARD = stubMinion({ id: "bodyguard", atk: 1, sch: 0, hp: 9, boostIcons: 0, keywords: [{ name: "guard" }] });
const BLANK = stubTreachery({ id: "blank", boostIcons: 0 });
const ally = (id: string) => ({ ...stubAlly({ id, cost: 0, atk: 2, thw: 1, hp: 6 }), name: id });
const PAL = ally("pal");
/** Another Pal, who prints no ATK. */
const WEAK_PAL = { ...stubAlly({ id: "weakpal", cost: 0, atk: null, thw: 1, hp: 6 }), name: "pal" };
const SHIELD = ally("shield");
const support = (id: string, ability: StubAbility) => stubSupport({ id, cost: 0, abilities: [ability.ref] });
const VEIL = support("veil", MIRAGE);
const WALL = support("wall", PARRY);
const ROOM = support("room", ECHO);

/** "Forced Interrupt: When you attack the villain, resolve this attack against Decoy instead." (the shape of A.I.M. Grunt). */
const LURE = stubAbility("lure.forced-interrupt", {
  trigger: {
    kind: "interrupt",
    forced: true,
    on: { on: "attack", playerIs: "controller", targetIs: { categories: ["villain"] } },
  },
  effects: [{ kind: "retargetAttack", attack: "player", character: { kind: "named", name: "decoy" } }],
} satisfies AbilityDefinition);
const BAIT = support("bait", LURE);
const EAR = support("ear", HEARD);
const WARD = support("ward", IMMUNE);
const MIRROR_CARD = support("mirror", MIRROR);
const TRAP = support("trap", AMBUSH);
const GRAVE = support("grave", DOOM);
const HAZE = support("haze", FAR);
const SIGHT = support("sight", SCOPE);
const WOUND = support("wound", SCAR);
const DECOY = { ...stubMinion({ id: "decoy", atk: 1, sch: 0, hp: 9, boostIcons: 0 }), name: "decoy" };

const deps: EngineDeps = depsOf(
  MIRAGE,
  PARRY,
  ECHO,
  LURE,
  HEARD,
  IMMUNE,
  MIRROR,
  AMBUSH,
  DOOM,
  FAR,
  SCOPE,
  SCAR,
  ...EVENTS.map((event) => event.ability),
);
const PLAYER_CARDS: readonly AnyCard[] = [
  PAL,
  WEAK_PAL,
  SHIELD,
  VEIL,
  WALL,
  ROOM,
  BAIT,
  EAR,
  WARD,
  MIRROR_CARD,
  TRAP,
  GRAVE,
  HAZE,
  SIGHT,
  WOUND,
  ...EVENTS.map((event) => event.card),
];
const CARDS: readonly AnyCard[] = [GOON, BODYGUARD, DECOY, BLANK, ...PLAYER_CARDS];

interface Table {
  readonly state: GameState;
  readonly minion: InstanceId;
  readonly hero: InstanceId;
  readonly ids: readonly InstanceId[];
}

/** P1 in hero form on their turn, `minion` engaged with them, and the given cards of theirs in play. */
const table = (minion: AnyCard, ...inPlay: readonly AnyCard[]): Table => tableOf(1, minion, ...inPlay);
function tableOf(players: 1 | 2, minion: AnyCard, ...inPlay: readonly AnyCard[]): Table {
  const base = gameAtFirstTurn({
    cards: CARDS,
    deps,
    players,
    deck: PLAYER_CARDS.map((card) => card.id),
    encounter: [GOON.id, BODYGUARD.id, DECOY.id, ...copiesOf(BLANK.id, 30)],
  });
  const heroes: GameState = {
    ...base,
    players: base.players.map((p) => ({ ...p, identity: { ...p.identity, form: "hero" } })),
  };
  const engaged = minionEngagedWith(heroes, minion.id, P1);
  let state = engaged.state;
  const ids: InstanceId[] = [];
  for (const card of inPlay) {
    const placed = playerCardIntoPlay(state, card.id, P1);
    state = placed.state;
    ids.push(placed.id);
  }
  return { state, minion: engaged.id, ids, hero: mustPlayer(state, P1 as PlayerId).identity.instanceId };
}

const damaged = (state: GameState, id: InstanceId, damage: number): GameState => ({
  ...state,
  instances: { ...state.instances, [id]: { ...mustInstance(state, id), damage } },
});
const damageOn = (state: GameState, id: InstanceId): number => mustInstance(state, id).damage;
const counter = (state: GameState, counterType: string): number =>
  mustInstance(state, state.mainScheme.instanceId).counters[counterType] ?? 0;
const ofType = <T extends GameEvent["type"]>(events: readonly GameEvent[], type: T) =>
  events.filter((e): e is Extract<GameEvent, { type: T }> => e.type === type);
/** Every character an attack was made against, in order. */
const attackedCharacters = (events: readonly GameEvent[]): readonly InstanceId[] =>
  events.flatMap((e) =>
    e.type === "triggerEvent" && e.phase === "initiated" && e.event.kind === "characterAttacked"
      ? [e.event.targetInstanceId]
      : [],
  );
/** The damage events dealt as part of an attack, as they were initiated. */
const attackDamage = (events: readonly GameEvent[]) =>
  events.flatMap((e) =>
    e.type === "triggerEvent" && e.phase === "initiated" && e.event.kind === "dealDamage" && e.event.fromAttack
      ? [e.event]
      : [],
  );

/**
 * Plays `event` from hand. A choice that offers the hero (the "friendly character of your choice") is answered with
 * `newTarget`; every pending choice's state goes to `seen`.
 */
function play(
  t: Table,
  event: { readonly card: AnyCard },
  newTarget: InstanceId | null = null,
  seen: (state: GameState) => void = () => {},
  shares: readonly InstanceId[] = [],
) {
  const given = giveCard(t.state, P1, event.card.id);
  const command: Command = {
    type: "playCard",
    playerId: P1,
    cardInstanceId: given.id,
    payment: [],
    attachToInstanceId: null,
  };
  const pick = (state: GameState): readonly string[] => {
    seen(state);
    const options = (state.pendingChoice?.options ?? []).map((o) => o.optionId as InstanceId);
    // A division: one point on each enemy listed in `shares` (a repeated enemy takes one point per mention).
    if (state.pendingChoice?.prompt.kind === "divide") {
      const taken = new Map<InstanceId, number>();
      return shares.map((id) => {
        taken.set(id, (taken.get(id) ?? 0) + 1);
        return `${id}#${taken.get(id)}`;
      });
    }
    return newTarget && options.includes(t.hero) ? [newTarget] : defaultPick(state);
  };
  const driven = driveSession(startSession(given.state), deps, [command], pick);
  const replayed = replay(driven.session.log, deps);
  if (!replayed.ok) throw new Error(replayed.error.message);
  expect(replayed.state).toEqual(driven.session.state);
  return { state: driven.session.state, events: driven.events };
}

describe("a target changed in the attack's window is where the attack's damage goes", () => {
  const shapes = [
    ["an `attack` instruction that resolves first (the plain path)", PLAIN],
    ["an `attack` instruction after another instruction (a begun attack, row 73)", BEGUN],
    ["a damage instruction of a label-only attack (row 61)", LABEL],
  ] as const;

  it.each(shapes)("%s: 3 damage to the ally; the Goon is not attacked and does not retaliate", (_name, event) => {
    const t = table(GOON, VEIL, PAL);
    const pal = t.ids[1]!;
    const { state, events } = play(t, event, pal);
    expect(ofType(events, "playerAttackRetargeted")).toEqual([
      {
        type: "playerAttackRetargeted",
        attackerInstanceId: t.hero,
        fromInstanceId: t.minion,
        targetInstanceId: pal,
        playerId: P1,
      },
    ]);
    expect(damageOn(state, pal)).toBe(3);
    expect(damageOn(state, t.minion)).toBe(0);
    // RRG 1.8 "Retaliate X" (p. 38): after this character is attacked. The Goon was not.
    expect(damageOn(state, t.hero)).toBe(0);
    expect(attackedCharacters(events)).toEqual([pal]);
    // The ally's damage is the attack's: dealt by the hero, as attack damage.
    expect(attackDamage(events)).toMatchObject([{ targetInstanceId: pal, sourceInstanceId: t.hero }]);
  });

  it.each(shapes)("%s: with no retarget the Goon takes 3 and retaliates", (_name, event) => {
    const t = table(GOON, PAL);
    const { state, events } = play(t, event);
    expect(ofType(events, "playerAttackRetargeted")).toEqual([]);
    expect(damageOn(state, t.minion)).toBe(3);
    expect(damageOn(state, t.hero)).toBe(1);
    expect(damageOn(state, t.ids[0]!)).toBe(0);
  });

  it("a begun attack keeps what its `attack` instruction gives it: the ally is dealt piercing damage", () => {
    const t = table(GOON, VEIL, PAL);
    const pal = t.ids[1]!;
    const tough = mustInstance(t.state, pal);
    const state: GameState = {
      ...t.state,
      instances: { ...t.state.instances, [pal]: { ...tough, statuses: { ...tough.statuses, tough: 1 } } },
    };
    const played = play({ ...t, state }, BEGUN, pal);
    expect(mustInstance(played.state, pal).statuses.tough).toBe(0);
    expect(damageOn(played.state, pal)).toBe(3);
  });

  it("every instance the attack aims at the enemy it was moved off goes to the new target, attacked once", () => {
    const t = table(GOON, VEIL, PAL);
    const pal = t.ids[1]!;
    const { state, events } = play(t, TWICE, pal);
    expect(damageOn(state, pal)).toBe(2 + 1);
    expect(damageOn(state, t.minion)).toBe(0);
    expect(damageOn(state, t.hero)).toBe(0);
    expect(attackedCharacters(events)).toEqual([pal]);
  });

  // Owner decision, docs/phase7-wave9.md §4.1 Q4 = A (provisional): the retarget moves the whole attack. Before it,
  // only the attack on the enemy the window heard moved, and the other enemy took its 2 and was attacked.
  it("'each enemy' (Q4 = A): the whole attack moves; the new target takes it once and no enemy is attacked", () => {
    const t = table(GOON, VEIL, PAL);
    const pal = t.ids[1]!;
    const villain = activeVillain(t.state).instanceId;
    const { state, events } = play(t, EACH, pal);
    const [moved] = ofType(events, "playerAttackRetargeted");
    expect(moved).toBeDefined();
    const from = moved!.fromInstanceId;
    const other = from === villain ? t.minion : villain;
    expect([villain, t.minion]).toContain(from);
    expect(damageOn(state, pal)).toBe(2);
    expect(damageOn(state, from)).toBe(0);
    expect(damageOn(state, other)).toBe(0);
    expect(attackedCharacters(events)).toEqual([pal]);
    expect(ofType(events, "attackTargetSkipped")).toMatchObject([
      { targetInstanceId: other, attackerInstanceId: t.hero, reason: "attackRetargeted" },
    ]);
    // The Goon is not attacked, so it does not retaliate.
    expect(damageOn(state, t.hero)).toBe(0);
  });

  it("a label-only division: the share put on the enemy the attack was moved off goes to the new target", () => {
    const t = table(GOON, VEIL, PAL);
    const pal = t.ids[1]!;
    const { state, events } = play(t, SPLIT, pal, undefined, [t.minion, t.minion]);
    expect(ofType(events, "playerAttackRetargeted")).toHaveLength(1);
    expect(damageOn(state, pal)).toBe(1 + 2);
    expect(damageOn(state, t.minion)).toBe(0);
    // The Goon was not attacked, so it does not retaliate.
    expect(damageOn(state, t.hero)).toBe(0);
    expect(attackedCharacters(events)).toEqual([pal]);
    expect(attackDamage(events)).toMatchObject([
      { targetInstanceId: pal, amount: 1, sourceInstanceId: t.hero },
      { targetInstanceId: pal, amount: 2, sourceInstanceId: t.hero },
    ]);
  });

  it("a label-only division over two enemies: only the moved enemy's share moves; the other is attacked as written", () => {
    const t = table(GOON, VEIL, PAL);
    const pal = t.ids[1]!;
    const villain = activeVillain(t.state).instanceId;
    const { state, events } = play(t, SPLIT, pal, undefined, [t.minion, villain]);
    expect(damageOn(state, pal)).toBe(1 + 1);
    expect(damageOn(state, t.minion)).toBe(0);
    expect(damageOn(state, villain)).toBe(1);
    expect(damageOn(state, t.hero)).toBe(0);
    expect([...attackedCharacters(events)].sort()).toEqual([pal, villain].sort());
  });

  it("a label-only division with no retarget is dealt as divided, and the Goon retaliates once", () => {
    const t = table(GOON, PAL);
    const villain = activeVillain(t.state).instanceId;
    const { state } = play(t, SPLIT, null, undefined, [t.minion, villain]);
    expect(damageOn(state, t.minion)).toBe(1 + 1);
    expect(damageOn(state, villain)).toBe(1);
    expect(damageOn(state, t.ids[0]!)).toBe(0);
    expect(damageOn(state, t.hero)).toBe(1);
  });

  it("an attack that began with no target has none to move: the enemy chosen later takes the damage", () => {
    const t = table(GOON, VEIL, PAL);
    const { state, events } = play(t, LATE, t.ids[1]!);
    expect(ofType(events, "playerAttackRetargeted")).toEqual([]);
    expect(damageOn(state, t.ids[1]!)).toBe(0);
    expect(damageOn(state, t.minion)).toBe(3);
    expect(damageOn(state, t.hero)).toBe(1);
  });
});

describe("an attack that moves damage heals its source only when the attack is made", () => {
  it("made: 2 damage moves from the hero to the minion", () => {
    const t = table(GOON);
    const { state } = play({ ...t, state: damaged(t.state, t.hero, 3) }, MOVE);
    expect(damageOn(state, t.minion)).toBe(2);
    // 3, less the 2 moved, plus the Goon's retaliate 1.
    expect(damageOn(state, t.hero)).toBe(3 - 2 + 1);
  });

  it("the plain path cancelled in its window: nothing is healed off the hero or heard, and a 'then' is skipped", () => {
    const t = table(GOON, WALL, EAR);
    for (const event of [SUIT, SUIT_THEN]) {
      const { state, events } = play({ ...t, state: damaged(t.state, t.hero, 3) }, event);
      expect(damageOn(state, t.hero)).toBe(3);
      expect(damageOn(state, t.minion)).toBe(0);
      expect(counter(state, "heals")).toBe(0);
      expect(counter(state, "then")).toBe(0);
      expect(ofType(events, "preThenUnresolved").map((e) => e.cause)).toEqual(["attackCancelled"]);
    }
    const made = table(GOON);
    expect(counter(play({ ...made, state: damaged(made.state, made.hero, 3) }, SUIT_THEN).state, "then")).toBe(1);
  });

  it("the attack moved onto the character the damage comes from: it cannot move to where it is", () => {
    const t = table(GOON, MIRROR_CARD);
    const { state } = play({ ...t, state: damaged(t.state, t.hero, 3) }, SUIT);
    expect(damageOn(state, t.hero)).toBe(3);
    expect(damageOn(state, t.minion)).toBe(0);
  });

  it("a piercing attack against a tough enemy that cannot take damage heals nothing", () => {
    const t = table(GOON, WARD);
    const minion = mustInstance(t.state, t.minion);
    const tough = {
      ...t.state,
      instances: { ...t.state.instances, [t.minion]: { ...minion, statuses: { ...minion.statuses, tough: 1 } } },
    };
    const { state } = play({ ...t, state: damaged(tough, t.hero, 3) }, PIERCING_MOVE);
    expect(damageOn(state, t.hero)).toBe(3);
  });

  it("a keyword the attack's window grants lets the enemy take the damage, so the move is made", () => {
    for (const event of [MOVE_FIRST, MOVE_LAST]) {
      const t = table(GOON, HAZE, SIGHT);
      const { state } = play({ ...t, state: damaged(t.state, t.hero, 3) }, event);
      expect([damageOn(state, t.hero), damageOn(state, activeVillain(state).instanceId)]).toEqual([1, 2]);
    }
  });

  it("the attacker leaves play in the window: nothing moved, the attack was not made, and a 'then' is skipped", () => {
    const made = table(GOON, PAL);
    const control = play({ ...made, state: damaged(made.state, made.ids[0]!, 2) }, PAL_MOVES).state;
    expect([damageOn(control, made.minion), counter(control, "made"), counter(control, "then")]).toEqual([2, 1, 1]);
    const t = table(GOON, PAL, TRAP);
    const { state, events } = play({ ...t, state: damaged(t.state, t.ids[0]!, 2) }, PAL_MOVES);
    expect(ofType(events, "playerAttackEnded")).toMatchObject([{ reason: "attackerLeftPlay" }]);
    expect([damageOn(state, t.minion), counter(state, "made"), counter(state, "then")]).toEqual([0, 0, 0]);
    expect(ofType(events, "preThenUnresolved").map((e) => e.cause)).toEqual(["attackNotMade"]);
  });

  it("an attacker with no ATK, and a stunned one: nothing moved, and a 'then' is skipped", () => {
    const weak = table(GOON, WEAK_PAL);
    const first = play({ ...weak, state: damaged(weak.state, weak.ids[0]!, 2) }, PAL_MOVES);
    expect([damageOn(first.state, weak.minion), counter(first.state, "made"), counter(first.state, "then")]).toEqual([
      0, 0, 0,
    ]);
    const t = table(GOON);
    const hurt = damaged(t.state, t.hero, 2);
    expect(counter(play({ ...t, state: hurt }, UNLABELED_THEN).state, "then")).toBe(1);
    const instance = mustInstance(hurt, t.hero);
    const stunned = {
      ...hurt,
      instances: { ...hurt.instances, [t.hero]: { ...instance, statuses: { ...instance.statuses, stunned: 1 } } },
    };
    const second = play({ ...t, state: stunned }, UNLABELED_THEN);
    expect([damageOn(second.state, t.hero), counter(second.state, "then")]).toEqual([2, 0]);
    for (const { events } of [first, second])
      expect(ofType(events, "preThenUnresolved").map((e) => e.cause)).toEqual(["attackNotMade"]);
  });

  it("'each time a character is healed' hears the damage an attack moves, once", () => {
    const t = table(GOON);
    const waiting = play({ ...t, state: damaged(t.state, t.hero, 3) }, EACH_HEAL).state;
    const { state } = play({ ...t, state: waiting }, SUIT);
    // Healed 2 of 3, then the minion's retaliate 1.
    expect([damageOn(state, t.hero), counter(state, "eachheal")]).toEqual([2, 1]);
  });

  it("the hero is eliminated in the window: nothing moved, and a 'then' is skipped", () => {
    const t = tableOf(2, GOON, GRAVE);
    const { state, events } = play({ ...t, state: damaged(t.state, t.hero, 2) }, SUIT_THEN);
    expect(mustPlayer(state, P1).eliminated).toBe(true);
    expect(ofType(events, "playerAttackEnded")).toMatchObject([{ reason: "attackerLeftPlay" }]);
    expect(ofType(events, "preThenUnresolved").map((e) => e.cause)).toEqual(["attackNotMade"]);
    expect(counter(state, "then")).toBe(0);
  });

  it("the move cannot be made: the '(attack)' ability still makes one attack, and nothing is healed or dealt", () => {
    for (const event of [MOVE_FIRST, MOVE_LAST]) {
      for (const bar of [WARD, WOUND]) {
        const t = table(GOON, bar);
        const { state, events } = play({ ...t, state: damaged(t.state, t.hero, 3) }, event);
        const attacks = ofType(events, "triggerEvent").filter(
          (e) => e.phase === "initiated" && e.event.kind === "attack",
        );
        expect(attacks).toHaveLength(1);
        expect([damageOn(state, t.hero), damageOn(state, activeVillain(state).instanceId)]).toEqual([3, 0]);
        expect(counter(state, "x")).toBe(1);
      }
    }
  });

  it("a begun attack cancelled in its window: nothing is healed off the hero", () => {
    const t = table(GOON, WALL);
    const { state, events } = play({ ...t, state: damaged(t.state, t.hero, 3) }, MOVE);
    expect(damageOn(state, t.hero)).toBe(3);
    expect(damageOn(state, t.minion)).toBe(0);
    expect(ofType(events, "attackTargetSkipped")).toMatchObject([
      { targetInstanceId: t.minion, reason: "attackCancelled" },
    ]);
    // The instruction before the attack still resolved (row 65).
    expect(counter(state, "x")).toBe(1);
  });

  it("every enemy named is guarded: nothing is healed off the hero", () => {
    const t = table(BODYGUARD);
    const { state } = play({ ...t, state: damaged(t.state, t.hero, 3) }, MOVE_VILLAIN);
    expect(damageOn(state, t.hero)).toBe(3);
    expect(damageOn(state, activeVillain(state).instanceId)).toBe(0);
  });
});

describe("the heal of an attack that moves damage is heard with the attack (RRG 1.8 'Move', p. 30; 'Response', p. 38)", () => {
  it.each([
    ["the plain path", SUIT],
    ["a begun attack", MOVE],
  ] as const)("%s: once, after the damage landed, in the attack's own response window", (_name, event) => {
    const t = table(GOON, EAR);
    const { state, events } = play({ ...t, state: damaged(t.state, t.hero, 3) }, event);
    expect(counter(state, "heals")).toBe(1);
    expect(counter(state, "landed")).toBe(2);
    const opened = ofType(events, "windowOpened")
      .filter((e) => e.timing === "response")
      .map((e) => [...(e.alsoEvents ?? []), e.event].map((condition) => condition.kind))
      .filter((kinds) => kinds.includes("healDamage"));
    expect(opened.length).toBeGreaterThan(0);
    for (const kinds of opened) expect(kinds).toContain("attack");
  });

  it("no damage on the hero: nothing is healed, and nothing hears a heal", () => {
    const t = table(GOON, EAR);
    const { state } = play(t, MOVE);
    expect(counter(state, "heals")).toBe(0);
    expect(damageOn(state, t.minion)).toBe(0);
  });

  it("an enemy that cannot take damage is no destination: nothing is healed off the hero", () => {
    const t = table(GOON, EAR, WARD);
    for (const event of [MOVE, MOVE_VILLAIN]) {
      const given = giveCard(damaged(t.state, t.hero, 3), P1, event.card.id);
      const command: Command = {
        type: "playCard",
        playerId: P1,
        cardInstanceId: given.id,
        payment: [],
        attachToInstanceId: null,
      };
      const applied = applyCommand(given.state, command, deps);
      // Refused outright, or played for its other part with no move made.
      const state = applied.ok ? play({ ...t, state: damaged(t.state, t.hero, 3) }, event).state : given.state;
      expect(damageOn(state, t.hero)).toBe(3);
      expect(counter(state, "heals")).toBe(0);
    }
  });
});

describe("an '(attack)' ability's attack is the attack in progress again once it starts to finish", () => {
  it.each([
    ["a begun attack", BEGUN],
    ["a label-only attack", LABEL],
    ["the plain path", PLAIN],
  ] as const)("%s: 'after you attack' and 'at the end of this attack' name it", (_name, event) => {
    const t = table(GOON, ROOM, PAL, SHIELD);
    const windows: { readonly attack: unknown; readonly current: unknown; readonly waiting: unknown }[] = [];
    const { state } = play(t, event, null, (pending) => {
      const options = (pending.pendingChoice?.options ?? []).map((o) => o.optionId as InstanceId);
      // The response's "choose an ally": the two allies and nothing else.
      if (!options.includes(t.ids[1]!) || options.includes(t.minion)) return;
      const attack = pending.stack.find((frame) => frame.kind === "event" && frame.event.kind === "attack");
      windows.push({
        attack: attack?.frameId ?? null,
        current: currentActivationFrameId(pending.stack),
        waiting: attack?.kind === "event" ? attack.attackWaiting : null,
      });
    });
    expect(windows).toHaveLength(1);
    expect(windows[0]!.attack).not.toBeNull();
    expect(windows[0]!.current).toBe(windows[0]!.attack);
    expect(windows[0]!.waiting).toBeUndefined();
    expect(counter(state, "ended")).toBe(1);
  });
});

describe("the log of a begun attack reads from start to finish (row 73)", () => {
  it("one framePushed and one framePopped for its frame, with the take-over recorded between two waits", () => {
    const t = table(GOON);
    const { events } = play(t, BEGUN);
    const begins = events.find(
      (e) => e.type === "triggerEvent" && e.phase === "initiated" && e.event.kind === "attack" && e.event.begun,
    );
    expect(begins).toBeDefined();
    const [resumed, ...others] = ofType(events, "attackResumed");
    expect(others).toEqual([]);
    expect(resumed).toEqual({
      type: "attackResumed",
      attackFrameId: resumed!.attackFrameId,
      abilityFrameId: resumed!.abilityFrameId,
      attackerInstanceId: t.hero,
      targetInstanceId: t.minion,
      amount: 3,
      overkill: false,
      keywords: ["piercing"],
    });
    const frameId = resumed!.attackFrameId;
    const story = events.flatMap((e) => {
      if (e.type === "framePushed" || e.type === "framePopped") return e.frameId === frameId ? [e.type] : [];
      if (e.type === "attackAwaitsAbility")
        return e.attackFrameId === frameId ? [e.begun ? "attackAwaitsAbility (begun)" : "attackAwaitsAbility"] : [];
      return e.type === "attackResumed" ? [e.type] : [];
    });
    expect(story).toEqual([
      "framePushed",
      "attackAwaitsAbility (begun)",
      "attackResumed",
      "attackAwaitsAbility",
      "framePopped",
    ]);
  });

  it("an attack that does not begin early logs no take-over and waits once", () => {
    const t = table(GOON);
    for (const event of [PLAIN, LABEL]) {
      const { events } = play(t, event);
      expect(ofType(events, "attackResumed")).toEqual([]);
      expect(ofType(events, "attackAwaitsAbility")).toMatchObject([{ attackerInstanceId: t.hero }]);
      expect(ofType(events, "attackAwaitsAbility")[0]!.begun).toBeUndefined();
    }
  });

  it("a retargeted begun attack's take-over names the character it was moved onto", () => {
    const t = table(GOON, VEIL, PAL);
    const { events } = play(t, BEGUN, t.ids[1]!);
    expect(ofType(events, "attackResumed")).toMatchObject([{ targetInstanceId: t.ids[1]!, amount: 3 }]);
  });
});

describe("a retarget moves the whole attack of an '(attack)' ability (docs/phase7-wave9.md §4.1 Q4 = A, provisional)", () => {
  // RRG 1.8 "Attack (Player Ability Type)" (p. 10): "An ability labeled as an attack is considered a single attack,
  // even if that attack deals multiple instances of damage". Owner Q4 = A: "this attack" is the whole attack, "all of
  // it resolves against the one minion". Under answer B only the share aimed at the villain would move: the Goon
  // would take its 3 and the Decoy, a minion engaged with the player, 3 more (6).
  it("the villain and each engaged minion: the Decoy is the only target and takes 3 once", () => {
    const base = table(GOON, BAIT);
    const decoy = minionEngagedWith(base.state, DECOY.id, P1);
    const t = { ...base, state: decoy.state };
    const villain = activeVillain(t.state).instanceId;
    const { state, events } = play(t, SPRAY);
    expect(ofType(events, "playerAttackRetargeted")).toMatchObject([
      { attackerInstanceId: t.hero, fromInstanceId: villain, targetInstanceId: decoy.id },
    ]);
    expect(damageOn(state, decoy.id)).toBe(3);
    expect(damageOn(state, villain)).toBe(0);
    expect(damageOn(state, t.minion)).toBe(0);
    expect(attackedCharacters(events)).toEqual([decoy.id]);
    // The Goon (retaliate 1) is not attacked: logged as skipped, and it does not retaliate.
    expect(ofType(events, "attackTargetSkipped")).toMatchObject([
      { targetInstanceId: t.minion, attackerInstanceId: t.hero, reason: "attackRetargeted" },
    ]);
    expect(damageOn(state, t.hero)).toBe(0);
  });

  it("without the retarget, the same attack deals 3 to the villain and to each engaged minion", () => {
    const base = table(GOON);
    const decoy = minionEngagedWith(base.state, DECOY.id, P1);
    const t = { ...base, state: decoy.state };
    const { state, events } = play(t, SPRAY);
    expect(damageOn(state, activeVillain(t.state).instanceId)).toBe(3);
    expect(damageOn(state, decoy.id)).toBe(3);
    expect(damageOn(state, t.minion)).toBe(3);
    expect(ofType(events, "attackTargetSkipped")).toEqual([]);
  });

  it("an `attack` instruction with one event per enemy: the moved event takes the whole attack, the other event is not made", () => {
    const t = table(GOON, VEIL, PAL);
    const pal = t.ids[1]!;
    const villain = activeVillain(t.state).instanceId;
    const { state, events } = play(t, ATTACK_EACH, pal);
    const moves = ofType(events, "playerAttackRetargeted");
    expect(moves).toHaveLength(1);
    const other = moves[0]!.fromInstanceId === villain ? t.minion : villain;
    expect(damageOn(state, pal)).toBe(2);
    expect(damageOn(state, villain)).toBe(0);
    expect(damageOn(state, t.minion)).toBe(0);
    expect(attackedCharacters(events)).toEqual([pal]);
    expect(ofType(events, "attackTargetSkipped")).toMatchObject([
      { targetInstanceId: other, reason: "attackRetargeted" },
    ]);
    expect(damageOn(state, t.hero)).toBe(0);
  });

  it("an unlabeled ability's attacks are separate: each event is moved on its own, as before", () => {
    const t = table(GOON, VEIL, PAL);
    const pal = t.ids[1]!;
    const { state, events } = play(t, UNLABELED_EACH, pal);
    expect(ofType(events, "playerAttackRetargeted")).toHaveLength(2);
    expect(damageOn(state, pal)).toBe(4);
    expect(ofType(events, "attackTargetSkipped")).toEqual([]);
  });
});
