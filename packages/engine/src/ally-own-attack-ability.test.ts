/**
 * An ally's own "(attack)" ability whose attack is the ally's: "Hero Action (attack): Exhaust Human Torch → deal 1
 * damage to the villain" (Human Torch, community pack `ff-player-cards-dh`; #1211). The attack is the ally's from the
 * moment it begins: no attack event names the hero, so "after your hero attacks" does not hear it.
 *
 * Synthetic cards: the ally is the stub Torch, the hero is the stub identity.
 */

import { describe, expect, it } from "vitest";
import type { AbilityDefinition } from "./abilities.js";
import { replay, startSession } from "./engine.js";
import { mustInstance, mustPlayer } from "./query.js";
import { depsOf, stubAbility } from "./testing/abilities.js";
import { driveSession } from "./testing/drive.js";
import { stubAlly, stubSupport } from "./testing/fixtures.js";
import { gameAtFirstTurn, P1, playerCardIntoPlay } from "./testing/wave3.js";

const def = (definition: AbilityDefinition) => definition;
const TORCH_ACTION = stubAbility(
  "torch.action",
  def({
    trigger: { kind: "action" },
    label: ["attack"],
    cost: { exhaustSelf: true },
    effects: [
      { kind: "attack", target: { kind: "villain" }, amount: { kind: "const", value: 1 }, attacker: { kind: "self" } },
    ],
  }),
);
const TORCH = stubAlly({ id: "torch", cost: 0, atk: 1, thw: 1, hp: 3, abilities: [TORCH_ACTION.ref] });
/** "Forced Response: After your hero attacks, place 1 counter here." */
const HERO_WATCH = stubAbility(
  "hero-watch.response",
  def({
    trigger: {
      kind: "response",
      forced: true,
      on: { on: "attack", sourceIs: { categories: ["identity"], controller: "you" } },
    },
    effects: [
      { kind: "addCounters", target: { kind: "self" }, counterType: "heard", amount: { kind: "const", value: 1 } },
    ],
  }),
);
const WATCHER = stubSupport({ id: "hero-watch", cost: 0, abilities: [HERO_WATCH.ref] });
/** A preceding instruction, then the hero's attack, then the ally's own: the attack that begins is the hero's. */
const MIXED_ACTION = stubAbility(
  "mixed.action",
  def({
    trigger: { kind: "action" },
    label: ["attack"],
    cost: { exhaustSelf: true },
    effects: [
      { kind: "draw", player: { kind: "controller" }, amount: { kind: "const", value: 1 } },
      { kind: "attack", target: { kind: "villain" }, amount: { kind: "const", value: 1 } },
      { kind: "attack", target: { kind: "villain" }, amount: { kind: "const", value: 1 }, attacker: { kind: "self" } },
    ],
  }),
);
const MIXED = stubAlly({ id: "mixed", cost: 0, atk: 1, thw: 1, hp: 3, abilities: [MIXED_ACTION.ref] });
/** A choice that attacks in neither option, then the ally's own attack: the attack that begins is the ally's. */
const CHOICE_ACTION = stubAbility(
  "choice.action",
  def({
    trigger: { kind: "action" },
    label: ["attack"],
    cost: { exhaustSelf: true },
    effects: [
      {
        kind: "chooseOne",
        chooser: { kind: "controller" },
        options: [
          {
            label: "Draw",
            effects: [{ kind: "draw", player: { kind: "controller" }, amount: { kind: "const", value: 1 } }],
          },
          {
            label: "Draw too",
            effects: [{ kind: "draw", player: { kind: "controller" }, amount: { kind: "const", value: 1 } }],
          },
        ],
      },
      { kind: "attack", target: { kind: "villain" }, amount: { kind: "const", value: 1 }, attacker: { kind: "self" } },
    ],
  }),
);
const CHOICE = stubAlly({ id: "choice", cost: 0, atk: 1, thw: 1, hp: 3, abilities: [CHOICE_ACTION.ref] });
const attackBy = (attacker?: { kind: "self" }) => ({
  kind: "attack" as const,
  target: { kind: "villain" as const },
  amount: { kind: "const" as const, value: 1 },
  ...(attacker ? { attacker } : {}),
});
/** "Choose one: the hero attacks, or this ally attacks", and "this ally attacks, or draw": the choice decides. */
const EITHER_ACTION = stubAbility(
  "either.action",
  def({
    trigger: { kind: "action" },
    label: ["attack"],
    cost: { exhaustSelf: true },
    effects: [
      {
        kind: "chooseOne",
        chooser: { kind: "controller" },
        options: [
          { label: "Hero", effects: [attackBy()] },
          { label: "Ally", effects: [attackBy({ kind: "self" })] },
        ],
      },
    ],
  }),
);
const EITHER = stubAlly({ id: "either", cost: 0, atk: 1, thw: 1, hp: 3, abilities: [EITHER_ACTION.ref] });
const ALLY_OR_DRAW_ACTION = stubAbility(
  "ally-or-draw.action",
  def({
    trigger: { kind: "action" },
    label: ["attack"],
    cost: { exhaustSelf: true },
    effects: [
      {
        kind: "chooseOne",
        chooser: { kind: "controller" },
        options: [
          {
            label: "Draw",
            effects: [{ kind: "draw", player: { kind: "controller" }, amount: { kind: "const", value: 1 } }],
          },
          { label: "Ally", effects: [attackBy({ kind: "self" })] },
        ],
      },
    ],
  }),
);
const ALLY_OR_DRAW = stubAlly({
  id: "ally-or-draw",
  cost: 0,
  atk: 1,
  thw: 1,
  hp: 3,
  abilities: [ALLY_OR_DRAW_ACTION.ref],
});
/** A draw, then an attack another ally makes ("…, then Buddy deals 1 damage to the villain"): Buddy's attack. */
const SEND_ACTION = stubAbility(
  "send.action",
  def({
    trigger: { kind: "action" },
    label: ["attack"],
    cost: { exhaustSelf: true },
    effects: [
      { kind: "draw", player: { kind: "controller" }, amount: { kind: "const", value: 1 } },
      { ...attackBy(), attacker: { kind: "named", name: "buddy" } },
    ],
  }),
);
const SEND = stubAlly({ id: "send", cost: 0, atk: 1, thw: 1, hp: 3, abilities: [SEND_ACTION.ref] });
const BUDDY = stubAlly({ id: "buddy", cost: 0, atk: 1, thw: 1, hp: 3 });
/** "Deal 1 damage to the villain, then this ally attacks it": the first damage is the hero's attack. */
const DAMAGE_FIRST_ACTION = stubAbility(
  "damage-first.action",
  def({
    trigger: { kind: "action" },
    label: ["attack"],
    cost: { exhaustSelf: true },
    effects: [
      { kind: "dealDamage", target: { kind: "villain" }, amount: { kind: "const", value: 1 } },
      attackBy({ kind: "self" }),
    ],
  }),
);
const DAMAGE_FIRST = stubAlly({
  id: "damage-first",
  cost: 0,
  atk: 1,
  thw: 1,
  hp: 3,
  abilities: [DAMAGE_FIRST_ACTION.ref],
});
/** Torch's action with the text "Torch does not take consequential damage". */
const EXEMPT_ACTION = stubAbility(
  "exempt.action",
  def({
    trigger: { kind: "action" },
    label: ["attack"],
    cost: { exhaustSelf: true },
    effects: [{ ...attackBy({ kind: "self" }), noConsequentialDamage: true }],
  }),
);
const EXEMPT = stubAlly({ id: "exempt", cost: 0, atk: 1, thw: 1, hp: 3, abilities: [EXEMPT_ACTION.ref] });
/** "Choose one: Torch attacks and takes no consequential damage, or Torch attacks": only the chosen option counts. */
const PICK_EXEMPT_ACTION = stubAbility(
  "pick-exempt.action",
  def({
    trigger: { kind: "action" },
    label: ["attack"],
    cost: { exhaustSelf: true },
    effects: [
      {
        kind: "chooseOne",
        chooser: { kind: "controller" },
        options: [
          { label: "Exempt", effects: [{ ...attackBy({ kind: "self" }), noConsequentialDamage: true }] },
          { label: "Ordinary", effects: [attackBy({ kind: "self" })] },
        ],
      },
    ],
  }),
);
const PICK_EXEMPT = stubAlly({
  id: "pick-exempt",
  cost: 0,
  atk: 1,
  thw: 1,
  hp: 3,
  abilities: [PICK_EXEMPT_ACTION.ref],
});
/** An ally whose own attack ability is its, with no consequential damage under its ATK. */
const NO_ICON_ACTION = stubAbility(
  "no-icon.action",
  def({
    trigger: { kind: "action" },
    label: ["attack"],
    cost: { exhaustSelf: true },
    effects: [attackBy({ kind: "self" })],
  }),
);
const NO_ICON = stubAlly({
  id: "no-icon",
  cost: 0,
  atk: 1,
  thw: 1,
  hp: 3,
  consequentialAttack: 0,
  abilities: [NO_ICON_ACTION.ref],
});
/** An "(attack)" ability on an ally card whose attack is the hero's ("Hero Action (attack): … deal 1 damage"). */
const HERO_ATTACK_ACTION = stubAbility(
  "hero-attack.action",
  def({
    trigger: { kind: "action" },
    label: ["attack"],
    cost: { exhaustSelf: true },
    effects: [attackBy()],
  }),
);
const HERO_ATTACK = stubAlly({
  id: "hero-attack",
  cost: 0,
  atk: 1,
  thw: 1,
  hp: 3,
  abilities: [HERO_ATTACK_ACTION.ref],
});
const PLAIN = stubAlly({ id: "plain", cost: 0, atk: 1, thw: 1, hp: 3 });
const deps = depsOf(
  EXEMPT_ACTION,
  PICK_EXEMPT_ACTION,
  NO_ICON_ACTION,
  HERO_ATTACK_ACTION,
  DAMAGE_FIRST_ACTION,
  TORCH_ACTION,
  HERO_WATCH,
  MIXED_ACTION,
  CHOICE_ACTION,
  EITHER_ACTION,
  ALLY_OR_DRAW_ACTION,
  SEND_ACTION,
);

/** The `attackerInstanceId` of every `attack` trigger event, in order, after `card`'s `ability` is used, the choice answered `label`. */
function attackersAfter(
  card: ReturnType<typeof stubAlly>,
  ability: ReturnType<typeof stubAbility>,
  label: string,
): { readonly attackers: readonly string[]; readonly hero: string; readonly ally: string } {
  let state = gameAtFirstTurn({ cards: [card, WATCHER], deps, deck: [card.id, WATCHER.id, card.id, card.id] });
  state = {
    ...state,
    players: state.players.map((p) => ({ ...p, identity: { ...p.identity, form: "hero" as const, heroFormIndex: 0 } })),
  };
  const ally = playerCardIntoPlay(state, card.id);
  const hero = mustPlayer(ally.state, P1).identity.instanceId;
  const driven = driveSession(
    startSession(ally.state),
    deps,
    [{ type: "useAbility", playerId: P1, cardInstanceId: ally.id, abilityId: ability.ref.id, payment: [] }],
    (s) => {
      const choice = s.pendingChoice!;
      const row = choice.options.find((o) => o.label === label) ?? choice.options[0]!;
      return [row.optionId as string];
    },
  );
  const attackers = driven.events.flatMap((event) =>
    event.type === "triggerEvent" && event.event.kind === "attack" ? [event.event.attackerInstanceId as string] : [],
  );
  return { attackers, hero, ally: ally.id };
}

describe("an ally's own (attack) ability", () => {
  it("is the ally's attack from the start: every attack event names the ally, and 'after your hero attacks' is silent", () => {
    let state = gameAtFirstTurn({ cards: [TORCH, WATCHER], deps, deck: [TORCH.id, WATCHER.id] });
    state = {
      ...state,
      players: state.players.map((p) => ({
        ...p,
        identity: { ...p.identity, form: "hero" as const, heroFormIndex: 0 },
      })),
    };
    const torch = playerCardIntoPlay(state, TORCH.id);
    const watcher = playerCardIntoPlay(torch.state, WATCHER.id);
    const hero = mustPlayer(watcher.state, P1).identity.instanceId;
    const villain = watcher.state.activeVillainId!;
    const hpBefore = mustInstance(watcher.state, villain).damage;
    const driven = driveSession(startSession(watcher.state), deps, [
      { type: "useAbility", playerId: P1, cardInstanceId: torch.id, abilityId: TORCH_ACTION.ref.id, payment: [] },
    ]);
    const attacks = driven.events.flatMap((event) =>
      event.type === "triggerEvent" && event.event.kind === "attack" ? [event.event.attackerInstanceId] : [],
    );
    expect(attacks.length).toBeGreaterThan(0);
    expect(attacks.every((attacker) => attacker === torch.id)).toBe(true);
    expect(attacks).not.toContain(hero);
    expect(mustInstance(driven.session.state, villain).damage).toBe(hpBefore + 1);
    expect(mustInstance(driven.session.state, watcher.id).counters.heard ?? 0).toBe(0);
    const replayed = replay(driven.session.log, deps);
    if (!replayed.ok) throw new Error(replayed.error.message);
    expect(replayed.state).toEqual(driven.session.state);
  });

  it("begins the first attack it reaches in that attack's name: a hero attack ahead of the ally's is the hero's", () => {
    let state = gameAtFirstTurn({ cards: [MIXED, WATCHER], deps, deck: [MIXED.id, WATCHER.id, MIXED.id, MIXED.id] });
    state = {
      ...state,
      players: state.players.map((p) => ({
        ...p,
        identity: { ...p.identity, form: "hero" as const, heroFormIndex: 0 },
      })),
    };
    const mixed = playerCardIntoPlay(state, MIXED.id);
    const hero = mustPlayer(mixed.state, P1).identity.instanceId;
    const driven = driveSession(startSession(mixed.state), deps, [
      { type: "useAbility", playerId: P1, cardInstanceId: mixed.id, abilityId: MIXED_ACTION.ref.id, payment: [] },
    ]);
    const attacks = driven.events.flatMap((event) =>
      event.type === "triggerEvent" && event.event.kind === "attack" ? [event.event.attackerInstanceId] : [],
    );
    expect(attacks[0]).toBe(hero);
    expect(attacks).toContain(mixed.id);
  });

  it("passes over a choice whose options make no attack: the ally's attack after it begins in the ally's name", () => {
    let state = gameAtFirstTurn({
      cards: [CHOICE, WATCHER],
      deps,
      deck: [CHOICE.id, WATCHER.id, CHOICE.id, CHOICE.id],
    });
    state = {
      ...state,
      players: state.players.map((p) => ({
        ...p,
        identity: { ...p.identity, form: "hero" as const, heroFormIndex: 0 },
      })),
    };
    const choice = playerCardIntoPlay(state, CHOICE.id);
    const hero = mustPlayer(choice.state, P1).identity.instanceId;
    const driven = driveSession(startSession(choice.state), deps, [
      { type: "useAbility", playerId: P1, cardInstanceId: choice.id, abilityId: CHOICE_ACTION.ref.id, payment: [] },
    ]);
    const attacks = driven.events.flatMap((event) =>
      event.type === "triggerEvent" && event.event.kind === "attack" ? [event.event.attackerInstanceId] : [],
    );
    expect(attacks.length).toBeGreaterThan(0);
    expect(attacks).not.toContain(hero);
  });

  it("a choice between the hero's attack and the ally's: the chosen option's attacker makes the attack", () => {
    const allyPicked = attackersAfter(EITHER, EITHER_ACTION, "Ally");
    expect(allyPicked.attackers.length).toBeGreaterThan(0);
    expect(allyPicked.attackers.every((by) => by === allyPicked.ally)).toBe(true);
    const heroPicked = attackersAfter(EITHER, EITHER_ACTION, "Hero");
    expect(heroPicked.attackers.length).toBeGreaterThan(0);
    expect(heroPicked.attackers.every((by) => by === heroPicked.hero)).toBe(true);
  });

  it("a choice whose only attacking option is the ally's: the attack is the ally's", () => {
    const { attackers, hero } = attackersAfter(ALLY_OR_DRAW, ALLY_OR_DRAW_ACTION, "Ally");
    expect(attackers.length).toBeGreaterThan(0);
    expect(attackers).not.toContain(hero);
  });

  it("an attack another character makes, after an instruction ahead of it, begins in that character's name", () => {
    let state = gameAtFirstTurn({
      cards: [SEND, BUDDY, WATCHER],
      deps,
      deck: [SEND.id, BUDDY.id, WATCHER.id, SEND.id, SEND.id],
    });
    state = {
      ...state,
      players: state.players.map((p) => ({
        ...p,
        identity: { ...p.identity, form: "hero" as const, heroFormIndex: 0 },
      })),
    };
    const send = playerCardIntoPlay(state, SEND.id);
    const buddy = playerCardIntoPlay(send.state, BUDDY.id);
    const hero = mustPlayer(buddy.state, P1).identity.instanceId;
    const driven = driveSession(startSession(buddy.state), deps, [
      { type: "useAbility", playerId: P1, cardInstanceId: send.id, abilityId: SEND_ACTION.ref.id, payment: [] },
    ]);
    const attacks = driven.events.flatMap((event) =>
      event.type === "triggerEvent" && event.event.kind === "attack" ? [event.event.attackerInstanceId] : [],
    );
    expect(attacks.length).toBeGreaterThan(0);
    expect(attacks.every((by) => by === buddy.id)).toBe(true);
    expect(attacks).not.toContain(hero);
    // One attack: the instruction takes over the attack begun for Buddy (resumed once), and makes no second one.
    expect(driven.events.filter((event) => event.type === "attackResumed")).toHaveLength(1);
    expect(
      driven.events.filter(
        (event) => event.type === "triggerEvent" && event.event.kind === "attack" && event.event.begun !== true,
      ),
    ).toHaveLength(0);
  });

  it("damage ahead of the ally's attack is the hero's attack; the ally's attack after it is the ally's", () => {
    const { attackers, hero, ally } = attackersAfter(DAMAGE_FIRST, DAMAGE_FIRST_ACTION, "");
    expect(attackers[0]).toBe(hero);
    expect(attackers).toContain(ally);
  });
});

/** `card` in play for P1 in hero form, with WATCHER too. */
function allyInPlay(card: ReturnType<typeof stubAlly>) {
  let state = gameAtFirstTurn({ cards: [card, WATCHER], deps, deck: [card.id, WATCHER.id, card.id, card.id] });
  state = {
    ...state,
    players: state.players.map((p) => ({ ...p, identity: { ...p.identity, form: "hero" as const, heroFormIndex: 0 } })),
  };
  return playerCardIntoPlay(state, card.id);
}

/** Uses `card`'s own ability; the ally's damage afterwards, the events, and whether the log replays to the same state. */
function useOwnAbility(card: ReturnType<typeof stubAlly>, ability: ReturnType<typeof stubAbility>, label?: string) {
  const ally = allyInPlay(card);
  const hero = mustPlayer(ally.state, P1).identity.instanceId;
  const driven = driveSession(
    startSession(ally.state),
    deps,
    [{ type: "useAbility", playerId: P1, cardInstanceId: ally.id, abilityId: ability.ref.id, payment: [] }],
    (s) => {
      const choice = s.pendingChoice!;
      const row = choice.options.find((o) => o.label === label) ?? choice.options[0]!;
      return [row.optionId as string];
    },
  );
  const replayed = replay(driven.session.log, deps);
  if (!replayed.ok) throw new Error(replayed.error.message);
  expect(replayed.state).toEqual(driven.session.state);
  return {
    damage: mustInstance(driven.session.state, ally.id).damage,
    heroDamage: mustInstance(driven.session.state, hero).damage,
    events: driven.events,
    allyId: ally.id,
  };
}

/** Owner decision (Quin, 2026-12-05, PR #1210): an ally's own "(attack)" ability takes its consequential damage. */
describe("consequential damage after an ally's own (attack) ability", () => {
  it("an ally with 1 consequential attack damage takes 1 once its ability's attack has finished", () => {
    const { damage, events, allyId } = useOwnAbility(TORCH, TORCH_ACTION);
    expect(damage).toBe(1);
    const consequential = events.findIndex(
      (event) =>
        event.type === "triggerEvent" &&
        event.event.kind === "dealDamage" &&
        event.event.consequential === true &&
        event.event.targetInstanceId === allyId,
    );
    const attackResolved = events.findIndex(
      (event) => event.type === "triggerEvent" && event.event.kind === "attack" && event.phase === "resolved",
    );
    expect(attackResolved).toBeGreaterThanOrEqual(0);
    // After the attack (its "after … attacks" window included), as a basic attack's (RRG 1.8 "Ability", p. 5).
    expect(consequential).toBeGreaterThan(attackResolved);
  });

  it("an ally with no consequential damage under its ATK takes none", () => {
    expect(useOwnAbility(NO_ICON, NO_ICON_ACTION).damage).toBe(0);
  });

  it("text that exempts the ally (noConsequentialDamage) deals it none", () => {
    expect(useOwnAbility(EXEMPT, EXEMPT_ACTION).damage).toBe(0);
  });

  it("an exempt option of a choice exempts the ally only when it is the option chosen", () => {
    expect(useOwnAbility(PICK_EXEMPT, PICK_EXEMPT_ACTION, "Exempt").damage).toBe(0);
    expect(useOwnAbility(PICK_EXEMPT, PICK_EXEMPT_ACTION, "Ordinary").damage).toBe(1);
  });

  it("an (attack) ability on an ally card whose attack is the hero's deals the ally no consequential damage", () => {
    const { damage, heroDamage, events, allyId } = useOwnAbility(HERO_ATTACK, HERO_ATTACK_ACTION);
    expect(damage).toBe(0);
    expect(heroDamage).toBe(0);
    expect(
      events.some(
        (event) =>
          event.type === "triggerEvent" && event.event.kind === "attack" && event.event.attackerInstanceId === allyId,
      ),
    ).toBe(false);
  });

  it("a basic attack is unchanged: the ally takes its consequential damage once", () => {
    const ally = allyInPlay(PLAIN);
    const villain = ally.state.activeVillainId!;
    const driven = driveSession(startSession(ally.state), deps, [
      { type: "basicAttack", playerId: P1, attackerInstanceId: ally.id, targetInstanceId: villain },
    ]);
    expect(mustInstance(driven.session.state, ally.id).damage).toBe(1);
    const replayed = replay(driven.session.log, deps);
    if (!replayed.ok) throw new Error(replayed.error.message);
    expect(replayed.state).toEqual(driven.session.state);
  });
});

/** RRG 1.8 "Stun" (p. 41): the stunned card that cancels an ally's own (attack) ability is the ally's, not the hero's. */
describe("a stun and an ally's own (attack) ability", () => {
  function stunnedRun(who: "ally" | "hero") {
    const ally = allyInPlay(TORCH);
    const hero = mustPlayer(ally.state, P1).identity.instanceId;
    const stunnedId = who === "ally" ? ally.id : hero;
    const stunned = mustInstance(ally.state, stunnedId);
    const state = {
      ...ally.state,
      instances: {
        ...ally.state.instances,
        [stunnedId]: { ...stunned, statuses: { ...stunned.statuses, stunned: 1 } },
      },
    };
    const villain = state.activeVillainId!;
    const driven = driveSession(startSession(state), deps, [
      { type: "useAbility", playerId: P1, cardInstanceId: ally.id, abilityId: TORCH_ACTION.ref.id, payment: [] },
    ]);
    const replayed = replay(driven.session.log, deps);
    if (!replayed.ok) throw new Error(replayed.error.message);
    expect(replayed.state).toEqual(driven.session.state);
    const after = driven.session.state;
    return {
      villainDamage: mustInstance(after, villain).damage - mustInstance(state, villain).damage,
      allyStun: mustInstance(after, ally.id).statuses.stunned ?? 0,
      heroStun: mustInstance(after, hero).statuses.stunned ?? 0,
      allyDamage: mustInstance(after, ally.id).damage,
    };
  }

  it("a stunned ally's ability is cancelled and the ally's stun card is discarded", () => {
    const run = stunnedRun("ally");
    expect(run.villainDamage).toBe(0);
    expect(run.allyStun).toBe(0);
    expect(run.allyDamage).toBe(0);
  });

  it("a stunned hero does not cancel the ally's attack, and keeps its stun card", () => {
    const run = stunnedRun("hero");
    expect(run.villainDamage).toBe(1);
    expect(run.heroStun).toBe(1);
  });
});
