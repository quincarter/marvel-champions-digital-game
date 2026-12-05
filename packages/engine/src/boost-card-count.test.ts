/**
 * `ValueSpec boostCardCount` (#1219; Neptune's Trident, `ff-namor-dh`): "Forced Interrupt: When Namor attacks with 3 or
 * more boost cards, discard Neptune's Trident -> that attack gains ranged." The count is read as the attack begins, in
 * its interrupt window: the boost cards already on the enemy plus the ones step 1 is about to give it (its own and the
 * extra ones the activation was started with; RRG 1.8 "Attack (Enemy Activation)" step 1, p. 8; "Boost, Boost Icon",
 * p. 11). Synthetic cards; every encounter card has exactly 1 boost icon.
 */

import { flat, type CardId } from "@mc/content";
import { describe, expect, it } from "vitest";
import type { Command } from "./commands.js";
import { replay, startSession } from "./engine.js";
import { playerId, type InstanceId } from "./ids.js";
import { locateCard, mustPlayer } from "./query.js";
import type { GameState } from "./state.js";
import { depsOf, stubAbility, type StubAbility } from "./testing/abilities.js";
import { driveSession } from "./testing/drive.js";
import { stubMainScheme, stubMinion, stubSupport, stubTreachery, stubVillain } from "./testing/fixtures.js";
import { minionEngagedWith } from "./testing/wave3.js";
import { defaultPick, giveCards, newGame, RESOURCE, runWith } from "./testing/scenario.js";

const p1 = playerId("p1");
const copies = (id: CardId, n = 4): readonly CardId[] => Array.from({ length: n }, () => id);
const theVillain = { kind: "villain" } as const;
const you = { kind: "controller" } as const;
const boostCards = { kind: "boostCardCount", of: theVillain } as const;

/** "Forced Interrupt: When the villain attacks with 3 or more boost cards, discard this -> that attack gains ranged." */
const TRIDENT = stubAbility("trident.forced-interrupt", {
  trigger: {
    kind: "interrupt",
    forced: true,
    on: { on: "enemyAttack", sourceIs: { categories: ["villain"] } },
    while: { kind: "compare", left: boostCards, op: "atLeast", right: { kind: "const", value: 3 } },
  },
  cost: { discardSelf: true },
  effects: [{ kind: "modifyAttack", keywords: ["ranged"] }],
});
const action = (id: string, effects: StubAbility["definition"]["effects"]) =>
  stubAbility(id, { trigger: { kind: "action" }, effects });
/** "The villain attacks you." */
const ATTACK_ABILITY = action("attack.action", [{ kind: "enemyAttack", enemies: theVillain, against: you }]);
/** "The villain attacks you. Give it 1 additional boost card for that activation." */
const BIG_ATTACK_ABILITY = action("big-attack.action", [
  { kind: "enemyAttack", enemies: theVillain, against: you, extraBoostCards: 1 },
]);
/** "Give the villain 1 facedown boost card": dealt outside any activation. */
const GIVE_ABILITY = action("give.action", [{ kind: "giveBoostCard", enemy: theVillain }]);

const support = (id: string, ability: StubAbility) => stubSupport({ id, cost: 0, abilities: [ability.ref] });
const TRIDENT_CARD = support("trident", TRIDENT);
const ATTACK = support("attack", ATTACK_ABILITY);
const BIG_ATTACK = support("big-attack", BIG_ATTACK_ABILITY);
const GIVE = support("give", GIVE_ABILITY);
/**
 * The probe: "Your identity cannot take damage unless the attack has ranged." The villain's attack hurts the hero only
 * if it has ranged, so the hero's damage shows whether the Trident gave it.
 */
const SHELTER = stubAbility("shelter.constant", {
  trigger: {
    kind: "constant",
    rules: [{ kind: "cannotTakeDamage", target: { categories: ["identity"] }, exceptAttackKeyword: "ranged" }],
  },
  effects: [],
});
const SHELTER_CARD = support("shelter", SHELTER);
const ONE = stubTreachery({ id: "one", boostIcons: 1 });
const deps = depsOf(SHELTER, TRIDENT, ATTACK_ABILITY, BIG_ATTACK_ABILITY, GIVE_ABILITY);

const VILLAIN = stubVillain({ id: "villain", stages: [{ hp: flat(30), atk: 2, sch: 1 }] });
const play = (id: InstanceId): Command => ({
  type: "playCard",
  playerId: p1,
  cardInstanceId: id,
  payment: [],
  attachToInstanceId: null,
});
const use = (id: InstanceId, ability: StubAbility): Command => ({
  type: "useAbility",
  playerId: p1,
  cardInstanceId: id,
  abilityId: ability.ref.id as Extract<Command, { type: "useAbility" }>["abilityId"],
  payment: [],
});

/** Hero form, the supports in play (a Trident among them when asked), undefended attacks. */
function setup(inPlay: readonly (typeof ATTACK)[]) {
  const state = newGame({
    villain: VILLAIN,
    mainScheme: stubMainScheme({
      id: "main",
      stages: [{ startingThreat: flat(0), targetThreat: flat(40), acceleration: flat(0) }],
    }),
    extraCards: [ONE, TRIDENT_CARD, ATTACK, BIG_ATTACK, GIVE, SHELTER_CARD],
    deck: [...inPlay.map((c) => c.id), ...copies(RESOURCE.id, 20)],
    encounterDeck: copies(ONE.id, 20),
    deps,
  });
  const given = giveCards(state, p1, ...inPlay.map((c) => c.id));
  const ids = given.ids as readonly InstanceId[];
  const ready = runWith(deps, given.state, { type: "changeForm", playerId: p1 } as Command, ...ids.map(play));
  return {
    state: ready,
    cards: Object.fromEntries(inPlay.map((c, i) => [c.id, ids[i]!])) as Readonly<Record<string, InstanceId>>,
  };
}

const run = (state: GameState, commands: readonly Command[]) =>
  driveSession(startSession(state), deps, commands, defaultPick);

/** The villain holds `held` facedown boost cards, then attacks with `attack` (its own card is one more). */
function attackWith(held: number, attack: typeof ATTACK, ability: StubAbility) {
  const s = setup([GIVE, attack, TRIDENT_CARD, SHELTER_CARD]);
  let state = s.state;
  for (let i = 0; i < held; i++) state = run(state, [use(s.cards.give!, GIVE_ABILITY)]).session.state;
  const result = run(state, [use(s.cards[attack.id]!, ability)]);
  const hero = mustPlayer(result.session.state, p1).identity.instanceId;
  return { ...result, trident: s.cards.trident!, ranged: (result.session.state.instances[hero]?.damage ?? 0) > 0 };
}

describe("boostCardCount: Neptune's Trident (#1219)", () => {
  it("3 boost cards (2 held + its own): the Trident is discarded and the attack gains ranged", () => {
    const { session, ranged, trident } = attackWith(2, ATTACK, ATTACK_ABILITY);
    expect(ranged).toBe(true);
    expect(locateCard(session.state, trident)?.kind).toBe("discard");
    const replayed = replay(session.log, deps);
    if (!replayed.ok) throw new Error(replayed.error.message);
    expect(replayed.state).toEqual(session.state);
  });

  it("2 boost cards (1 held + its own): nothing happens and the Trident stays", () => {
    const { session, ranged, trident } = attackWith(1, ATTACK, ATTACK_ABILITY);
    expect(ranged).toBe(false);
    expect(locateCard(session.state, trident)?.kind).toBe("playArea");
  });

  it("the extra boost cards the attack starts with count: 1 held + its own + 1 additional is 3", () => {
    const { session, ranged, trident } = attackWith(1, BIG_ATTACK, BIG_ATTACK_ABILITY);
    expect(ranged).toBe(true);
    expect(locateCard(session.state, trident)?.kind).toBe("discard");
  });

  it("with none held and one extra, only 2: the Trident stays", () => {
    const { ranged, session, trident } = attackWith(0, BIG_ATTACK, BIG_ATTACK_ABILITY);
    expect(ranged).toBe(false);
    expect(locateCard(session.state, trident)?.kind).toBe("playArea");
  });
});

/** "Forced Interrupt: When <on>, if the villain has at least `n` boost cards, discard this." (a probe: gone = it read n) */
const probe = (id: string, on: object, n: number) => {
  const ability = stubAbility(`${id}.forced-interrupt`, {
    trigger: {
      kind: "interrupt",
      forced: true,
      on: on as never,
      while: { kind: "compare", left: boostCards, op: "atLeast", right: { kind: "const", value: n } },
    },
    cost: { discardSelf: true },
    effects: [],
  });
  return { ability, card: support(id, ability) };
};
const SCHEME_PROBE = probe("scheme-probe", { on: "enemyScheme", sourceIs: { categories: ["villain"] } }, 3);
/** Read mid-flip, when the procedure has begun and every card is on the enemy: 3 held, so 3 is met and 4 is not. */
const FLIP_3 = probe("flip-3", { on: "boostCardTurnedFaceup" }, 3);
const FLIP_4 = probe("flip-4", { on: "boostCardTurnedFaceup" }, 4);
const SCHEME_ABILITY = action("scheme.action", [{ kind: "enemyScheme", enemies: theVillain, against: you }]);
const SCHEME_CARD = support("scheme", SCHEME_ABILITY);
/** "The villain activates against you. Apply the top encounter deck card as a boost card; it gets none of its own." */
const APPLIED_ABILITY = action("applied.action", [
  { kind: "selectCards", slot: "applied", cards: { kind: "encounter", zones: ["deck"], topmostOnly: true } },
  {
    kind: "enemyActivation",
    enemies: theVillain,
    against: you,
    boost: false,
    boostCards: { kind: "slot", slot: "applied" },
  },
]);
const APPLIED_CARD = support("applied", APPLIED_ABILITY);
const TRIDENT_B = probe("trident-b", { on: "enemyAttack", sourceIs: { categories: ["villain"] } }, 3);
const extraDeps = depsOf(
  SHELTER,
  GIVE_ABILITY,
  ATTACK_ABILITY,
  SCHEME_ABILITY,
  APPLIED_ABILITY,
  SCHEME_PROBE.ability,
  FLIP_3.ability,
  FLIP_4.ability,
  TRIDENT_B.ability,
);

/** The villain holds `held` boost cards, then `ability` (of `card`) starts an activation with `probes` in play. */
function activate(
  held: number,
  card: typeof ATTACK,
  ability: StubAbility,
  probes: readonly (typeof ATTACK)[],
  alterEgo = false,
  withDeps = extraDeps,
) {
  const all = [GIVE, card, ...probes];
  const state = newGame({
    villain: VILLAIN,
    mainScheme: stubMainScheme({
      id: "main",
      stages: [{ startingThreat: flat(0), targetThreat: flat(40), acceleration: flat(0) }],
    }),
    extraCards: [ONE, ...all],
    deck: [...all.map((c) => c.id), ...copies(RESOURCE.id, 20)],
    encounterDeck: copies(ONE.id, 20),
    deps: withDeps,
  });
  const given = giveCards(state, p1, ...all.map((c) => c.id));
  const ids = given.ids as readonly InstanceId[];
  const ready = runWith(
    withDeps,
    given.state,
    ...(alterEgo ? [] : [{ type: "changeForm", playerId: p1 } as Command]),
    ...ids.map(play),
  );
  const cards = Object.fromEntries(all.map((c, i) => [c.id, ids[i]!])) as Readonly<Record<string, InstanceId>>;
  let current = ready;
  const go = (commands: readonly Command[]) => driveSession(startSession(current), withDeps, commands, defaultPick);
  for (let i = 0; i < held; i++) current = go([use(cards.give!, GIVE_ABILITY)]).session.state;
  const { session } = go([use(cards[card.id]!, ability)]);
  const gone = (c: typeof ATTACK) => locateCard(session.state, cards[c.id]!)?.kind === "discard";
  return { session, gone };
}

describe("boostCardCount: other readings", () => {
  it("a scheme counts the same way: 2 held + its own is 3", () => {
    expect(activate(2, SCHEME_CARD, SCHEME_ABILITY, [SCHEME_PROBE.card], true).gone(SCHEME_PROBE.card)).toBe(true);
    expect(activate(1, SCHEME_CARD, SCHEME_ABILITY, [SCHEME_PROBE.card], true).gone(SCHEME_PROBE.card)).toBe(false);
  });

  it("an applied boost card counts even when the activation gets none of its own: 2 held + 1 applied is 3", () => {
    expect(activate(2, APPLIED_CARD, APPLIED_ABILITY, [TRIDENT_B.card]).gone(TRIDENT_B.card)).toBe(true);
    expect(activate(1, APPLIED_CARD, APPLIED_ABILITY, [TRIDENT_B.card]).gone(TRIDENT_B.card)).toBe(false);
  });

  it("once give-boost has run the cards on the enemy are counted once: 3 are 3, not 6", () => {
    const r = activate(2, ATTACK, ATTACK_ABILITY, [FLIP_3.card, FLIP_4.card]);
    expect(r.gone(FLIP_3.card)).toBe(true);
    expect(r.gone(FLIP_4.card)).toBe(false);
  });
});

const MINION = stubMinion({ id: "plain-minion", atk: 1, sch: 1, hp: 5 });
const anyMinion = { kind: "each", query: { categories: ["minion"] } } as const;
const minionCount = { kind: "boostCardCount", of: anyMinion } as const;
const MINION_PROBE_ABILITY = stubAbility("minion-probe.forced-interrupt", {
  trigger: {
    kind: "interrupt",
    forced: true,
    on: { on: "enemyAttack", sourceIs: { categories: ["minion"] } },
    while: { kind: "compare", left: minionCount, op: "atLeast", right: { kind: "const", value: 3 } },
  },
  cost: { discardSelf: true },
  effects: [],
});
const MINION_PROBE = support("minion-probe", MINION_PROBE_ABILITY);
const GIVE_MINION_ABILITY = action("give-minion.action", [{ kind: "giveBoostCard", enemy: anyMinion }]);
const GIVE_MINION = support("give-minion", GIVE_MINION_ABILITY);
/** "The minion attacks you, with 1 additional boost card." */
const MINION_ATTACK_ABILITY = action("minion-attack.action", [
  { kind: "enemyAttack", enemies: anyMinion, against: you, extraBoostCards: 1 },
]);
const MINION_ATTACK = support("minion-attack", MINION_ATTACK_ABILITY);
/**
 * "Forced Interrupt: When the villain attacks, [do not give it a boost card for this activation.] Then, if it has 3 or
 * more boost cards, deal 1 damage to it." The count is read by the effect after the mute, so the activation's vars hold
 * `noBoost` (an interrupt's, not the event's flag) when it is read.
 */
const checking = (id: string, mute: boolean) => {
  const ability = stubAbility(`${id}.forced-interrupt`, {
    trigger: { kind: "interrupt", forced: true, on: { on: "enemyAttack", sourceIs: { categories: ["villain"] } } },
    effects: [
      ...(mute ? [{ kind: "modifyAttack", noBoost: true } as const] : []),
      {
        kind: "if",
        condition: { kind: "compare", left: boostCards, op: "atLeast", right: { kind: "const", value: 3 } },
        then: [{ kind: "dealDamage", target: theVillain, amount: { kind: "const", value: 1 } }],
      },
    ],
  });
  return { ability, card: support(id, ability) };
};
const MUTE = checking("mute", true);
const PLAIN_CHECK = checking("plain-check", false);
const minionDeps = depsOf(
  GIVE_MINION_ABILITY,
  MINION_ATTACK_ABILITY,
  MINION_PROBE_ABILITY,
  GIVE_ABILITY,
  ATTACK_ABILITY,
  MUTE.ability,
  PLAIN_CHECK.ability,
);

describe("boostCardCount: withheld and ungiven cards", () => {
  it("a non-villainous minion is dealt neither its own card nor an additional one: 2 held stay 2", () => {
    const base = newGame({
      villain: VILLAIN,
      mainScheme: stubMainScheme({
        id: "main",
        stages: [{ startingThreat: flat(0), targetThreat: flat(40), acceleration: flat(0) }],
      }),
      extraCards: [ONE, MINION, GIVE_MINION, MINION_ATTACK, MINION_PROBE],
      deck: [GIVE_MINION.id, MINION_ATTACK.id, MINION_PROBE.id, ...copies(RESOURCE.id, 20)],
      encounterDeck: [MINION.id, ...copies(ONE.id, 20)],
      deps: minionDeps,
    });
    const engaged = minionEngagedWith(base, MINION.id, p1).state;
    const given = giveCards(engaged, p1, GIVE_MINION.id, MINION_ATTACK.id, MINION_PROBE.id);
    const [give, attack, probeId] = given.ids as readonly InstanceId[];
    const ready = runWith(
      minionDeps,
      given.state,
      { type: "changeForm", playerId: p1 } as Command,
      play(give!),
      play(attack!),
      play(probeId!),
    );
    const go = (state: GameState, commands: readonly Command[]) =>
      driveSession(startSession(state), minionDeps, commands, defaultPick).session.state;
    const held = go(go(ready, [use(give!, GIVE_MINION_ABILITY)]), [use(give!, GIVE_MINION_ABILITY)]);
    const after = go(held, [use(attack!, MINION_ATTACK_ABILITY)]);
    expect(locateCard(after, probeId!)?.kind).toBe("playArea");
  });

  it("noBoost an interrupt set on the activation's vars withholds its own card: 2 held stay 2", () => {
    const villainDamage = (r: ReturnType<typeof activate>) =>
      Object.values(r.session.state.instances).find((i) => i.cardId === "villain")!.damage;
    expect(villainDamage(activate(2, ATTACK, ATTACK_ABILITY, [MUTE.card], false, minionDeps))).toBe(0);
    // Control: the same check without the mute sees 2 held + its own = 3.
    expect(villainDamage(activate(2, ATTACK, ATTACK_ABILITY, [PLAIN_CHECK.card], false, minionDeps))).toBe(1);
  });
});
