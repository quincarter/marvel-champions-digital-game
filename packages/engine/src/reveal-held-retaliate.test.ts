/**
 * The retaliate held by a reveal (issue #1827; owner decision 2027-01-01): what each one deals, and the order in which
 * the forced responses at the end of a reveal resolve.
 *
 * RRG 1.8 "Reveal" (p. 38) holds retaliate, a forced response to the attack ("Retaliate X", p. 38), until every step of
 * the reveal is done. How much is read as it resolves ("Modifiers", p. 29; FFG rulings, November 14 and 19, 2024), and
 * the first player orders it against toughness, quickstrike, teamwork and other retaliate ("Forced", p. 20; "First
 * Player", p. 19; "Simultaneous Resolution", p. 40), asked only where the order can matter (answer 37A).
 * `reveal-holds-every-response.test.ts` covers that it waits at all, and for an outer reveal.
 *
 * Synthetic cards. The villain has ATK 0 and the hero no retaliate of its own; `withKeyword` gives one.
 */

import { cardId, flat, trait, type CardId, type KeywordInstance } from "@mc/content";
import { describe, expect, it } from "vitest";
import type { AbilityDefinition, EngineDeps } from "./abilities.js";
import type { PendingChoice } from "./choices.js";
import { replay } from "./engine.js";
import type { GameEvent } from "./events.js";
import type { InstanceId } from "./ids.js";
import type { LastingEffect } from "./lasting.js";
import { mustInstance } from "./query.js";
import { cardsInPlay } from "./select.js";
import type { EffectSpec, TargetRef } from "./spec.js";
import type { GameState } from "./state.js";
import { depsOf, stubAbility, type StubAbility } from "./testing/abilities.js";
import { runCommandsPicking } from "./testing/drive.js";
import { displayNameOf } from "./visibility.js";
import {
  stubAlly,
  stubEvent,
  stubIdentity,
  stubMainScheme,
  stubMinion,
  stubObligation,
  stubSupport,
  stubTreachery,
  stubVillain,
} from "./testing/fixtures.js";
import { defaultPick, giveCard } from "./testing/scenario.js";
import {
  copiesOf,
  gameAtFirstTurn,
  minionEngagedWith,
  onTopOfEncounterDeck,
  P1,
  playerCardIntoPlay,
} from "./testing/wave3.js";

const abilities: StubAbility[] = [];
const ability = (id: string, definition: AbilityDefinition) => {
  const stub = stubAbility(id, definition);
  abilities.push(stub);
  return stub.ref;
};
const whenRevealed = (id: string, ...effects: EffectSpec[]) =>
  ability(`${id}.when-revealed`, { trigger: { kind: "whenRevealed" }, effects });

const YOU = { kind: "controller" } as const;
const yourHero: TargetRef = { kind: "identityOf", player: YOU };
const theVillain: TargetRef = { kind: "named", name: "villain" };
const eachMinion: TargetRef = { kind: "each", query: { categories: ["minion"] } };
const attacksYou = (enemies: TargetRef): EffectSpec => ({ kind: "enemyAttack", enemies, against: YOU });
const thisPhase = (target: TargetRef, keyword: KeywordInstance, loses?: true): EffectSpec => ({
  kind: "grantKeywordUntil",
  target,
  keyword,
  until: "endOfPhase",
  ...(loses ? { loses } : {}),
});
const retaliate = (value: number) => ({ name: "retaliate", value }) as const;

const treachery = (id: string, ...effects: EffectSpec[]) =>
  stubTreachery({ id, boostIcons: 0, abilities: [whenRevealed(id, ...effects)] });

/** "When Revealed: The villain attacks you." and what each one does next. */
const AMBUSH = treachery("ambush", attacksYou(theVillain));
const DISARM = treachery("disarm", attacksYou(theVillain), thisPhase(yourHero, retaliate(1), true));
const BRISTLE = treachery("bristle", attacksYou(theVillain), thisPhase(yourHero, retaliate(2)));
const AIM = treachery("aim", attacksYou(theVillain), thisPhase(theVillain, { name: "ranged" }));
/** "When Revealed: The villain and each minion engaged with you attacks you." (Gang-Up) */
const GANG = treachery("gang", attacksYou(theVillain), attacksYou(eachMinion));
/** "When Revealed: The villain attacks an ally, then each minion attacks you." */
const FEINT = treachery(
  "feint",
  {
    kind: "enemyAttack",
    enemies: theVillain,
    against: YOU,
    targetCharacter: { kind: "each", query: { categories: ["ally"] } },
  },
  attacksYou(eachMinion),
);
/** "When Revealed: The villain attacks you, then an ally." */
const SWEEP = treachery("sweep", attacksYou(theVillain), {
  kind: "enemyAttack",
  enemies: theVillain,
  against: YOU,
  targetCharacter: { kind: "each", query: { categories: ["ally"] } },
});
/** "When Revealed: Reveal the top card of the encounter deck." */
const NESTER = treachery("nester", { kind: "revealEncounterCard", player: YOU });
/** "When Revealed: Each minion attacks you. Discard each minion, then put it into play engaged with you." */
const REVOLVE = treachery(
  "revolve",
  attacksYou(eachMinion),
  { kind: "discardFromPlay", target: eachMinion },
  {
    kind: "selectCards",
    slot: "m",
    cards: { kind: "encounter", zones: ["discard"], filter: { categories: ["minion"] } },
  },
  { kind: "putIntoPlay", card: { kind: "slot", slot: "m" }, controller: YOU },
);

const GOON = stubMinion({ id: "goon", atk: 0, sch: 0, hp: 5, boostIcons: 0 });
/** "When Defeated: Deal 5 damage to each ally." */
const BOMB = stubMinion({
  id: "bomb",
  atk: 0,
  sch: 0,
  hp: 1,
  boostIcons: 0,
  abilities: [
    ability("bomb.when-defeated", {
      trigger: { kind: "whenDefeated" },
      effects: [
        {
          kind: "dealDamage",
          target: { kind: "each", query: { categories: ["ally"] } },
          amount: { kind: "const", value: 5 },
        },
      ],
    }),
  ],
});
/** Toughness. "When Revealed: This minion attacks you." */
const SHELLBACK = stubMinion({
  id: "shellback",
  atk: 0,
  sch: 0,
  hp: 5,
  boostIcons: 0,
  keywords: [{ name: "toughness" }],
  abilities: [whenRevealed("shellback", attacksYou({ kind: "self" }))],
});
/** Quickstrike, 1 hit point. "When Revealed: This minion attacks you." */
const DART = stubMinion({
  id: "dart",
  atk: 0,
  sch: 0,
  hp: 1,
  boostIcons: 0,
  keywords: [{ name: "quickstrike" }],
  abilities: [whenRevealed("dart", attacksYou({ kind: "self" }))],
});
/** Toughness and quickstrike. */
const RAM = stubMinion({
  id: "ram",
  atk: 0,
  sch: 0,
  hp: 5,
  boostIcons: 0,
  keywords: [{ name: "toughness" }, { name: "quickstrike" }],
});
/** Toughness and quickstrike. "When Revealed: Stun this minion." */
const DAZED = stubMinion({
  id: "dazed",
  atk: 0,
  sch: 0,
  hp: 5,
  boostIcons: 0,
  keywords: [{ name: "toughness" }, { name: "quickstrike" }],
  abilities: [whenRevealed("dazed", { kind: "giveStatus", target: { kind: "self" }, status: "stunned" })],
});
/** Toughness. "This minion cannot take damage. When Revealed: This minion attacks you." */
const IDOL = stubMinion({
  id: "idol",
  atk: 0,
  sch: 0,
  hp: 5,
  boostIcons: 0,
  keywords: [{ name: "toughness" }],
  abilities: [
    whenRevealed("idol", attacksYou({ kind: "self" })),
    ability("idol.constant", {
      trigger: { kind: "constant", rules: [{ kind: "cannotTakeDamage", target: { self: true } }] },
      effects: [],
    }),
  ],
});
/** Quickstrike, ATK 1. "When Revealed: This minion attacks you." */
const PROWLER = stubMinion({
  id: "prowler",
  atk: 1,
  sch: 0,
  hp: 9,
  boostIcons: 0,
  keywords: [{ name: "quickstrike" }],
  abilities: [whenRevealed("prowler", attacksYou({ kind: "self" }))],
});
/** Quickstrike, ATK 1. "When Revealed: The villain attacks you." */
const SCOUT = stubMinion({
  id: "scout",
  atk: 1,
  sch: 0,
  hp: 9,
  boostIcons: 0,
  keywords: [{ name: "quickstrike" }],
  abilities: [whenRevealed("scout", attacksYou(theVillain))],
});
const CREW = trait("CREW");
/** A [CREW] minion, 2 hit points. */
const MATE = stubMinion({ id: "mate", atk: 0, sch: 0, hp: 2, boostIcons: 0, traits: [CREW] });
/** Teamwork (CREW). "When Revealed: Each minion attacks you." */
const CAPTAIN = stubMinion({
  id: "captain",
  atk: 0,
  sch: 0,
  hp: 9,
  boostIcons: 0,
  keywords: [{ name: "teamwork", sharedTrait: CREW }],
  abilities: [whenRevealed("captain", attacksYou({ kind: "each", query: { categories: ["minion"], name: "mate" } }))],
});
/** Quickstrike, ATK 3. "When Revealed: The villain attacks an ally." */
const LANCER = stubMinion({
  id: "lancer",
  atk: 3,
  sch: 0,
  hp: 9,
  boostIcons: 0,
  keywords: [{ name: "quickstrike" }],
  abilities: [
    whenRevealed("lancer", {
      kind: "enemyAttack",
      enemies: theVillain,
      against: YOU,
      targetCharacter: { kind: "each", query: { categories: ["ally"] } },
    }),
  ],
});
/** The obligation of a hero nobody plays, so it can be given to no one. */
const ABSENT = stubIdentity({
  id: "absent",
  hp: 9,
  atk: 1,
  thw: 1,
  def: 1,
  rec: 1,
  heroHandSize: 5,
  alterEgoHandSize: 6,
});
const ORPHAN = stubObligation({ id: "absent-obligation", boostIcons: 0 });
const BOSS = { ...stubMinion({ id: "boss", atk: 0, sch: 0, hp: 5, boostIcons: 0 }), unique: true };
/** Unique, toughness. */
const WARDEN = {
  ...stubMinion({ id: "warden", atk: 0, sch: 0, hp: 5, boostIcons: 0, keywords: [{ name: "toughness" }] }),
  unique: true,
};
const FILLER = stubTreachery({ id: "filler", boostIcons: 0 });

/** An ally with retaliate 1. */
const QUILL = stubAlly({ id: "quill", cost: 0, atk: 0, thw: 0, hp: 3, keywords: [retaliate(1)] });
/** "Forced Interrupt: When an enemy attacks, your hero gains retaliate 1 for this attack." (Aerial Agility's shape) */
const PARRY = stubSupport({
  id: "parry",
  cost: 0,
  abilities: [
    ability("parry.interrupt", {
      trigger: { kind: "interrupt", forced: true, on: { on: "enemyAttack" } },
      effects: [{ kind: "grantKeywordUntil", target: yourHero, keyword: retaliate(1), until: "endOfAttack" }],
    }),
  ],
});
/** "Forced Interrupt: When an encounter card is revealed, the villain and each minion attack you." */
const TRIPWIRE = stubSupport({
  id: "tripwire",
  cost: 0,
  abilities: [
    ability("tripwire.interrupt", {
      trigger: { kind: "interrupt", forced: true, on: { on: "encounterCardRevealing" } },
      effects: [attacksYou(theVillain), attacksYou(eachMinion)],
    }),
  ],
});
/** "While your hero has at least as many hit points as printed, they gain retaliate 1." (Dauntless 16016) */
const UNBOWED = stubSupport({
  id: "unbowed",
  cost: 0,
  abilities: [
    ability("unbowed.constant", {
      trigger: {
        kind: "constant",
        keywordGrants: [
          {
            keyword: retaliate(1),
            target: { categories: ["identity"] },
            while: {
              kind: "compare",
              left: { kind: "remainingHp", of: yourHero },
              op: "atLeast",
              right: { kind: "printedHp", of: yourHero },
            },
          },
        ],
      },
      effects: [],
    }),
  ],
});
/** "Action: Reveal the top card of the encounter deck." */
const REVEAL = stubEvent({
  id: "reveal",
  cost: 0,
  abilities: [
    ability("reveal.action", {
      trigger: { kind: "action" },
      effects: [{ kind: "revealEncounterCard", player: YOU }],
    }),
  ],
});

const VILLAIN = stubVillain({ id: "villain", stages: [{ hp: flat(30), atk: 0, sch: 0 }] });
const SCHEME = stubMainScheme({
  id: "calm",
  stages: [{ startingThreat: flat(0), targetThreat: flat(99), acceleration: flat(0) }],
});
/** Two stages of 10 hit points. */
const STAGED_VILLAIN = stubVillain({
  id: "villain",
  stages: [
    { hp: flat(10), atk: 0, sch: 0 },
    { hp: flat(10), atk: 0, sch: 0 },
  ],
});
const ATTACKS = [AMBUSH, DISARM, BRISTLE, AIM, GANG, FEINT, SWEEP, NESTER, REVOLVE, ORPHAN];
const ENCOUNTER = [
  ...ATTACKS,
  GOON,
  BOMB,
  SHELLBACK,
  DART,
  DAZED,
  IDOL,
  PROWLER,
  SCOUT,
  RAM,
  MATE,
  CAPTAIN,
  LANCER,
  BOSS,
];
const PLAYER_CARDS = [QUILL, PARRY, TRIPWIRE, UNBOWED, REVEAL];
const deps: EngineDeps = depsOf(...abilities);

/** P1's turn, in hero form. */
function table(villain = VILLAIN, extra: readonly (typeof WARDEN)[] = []): GameState {
  const state = gameAtFirstTurn({
    cards: [...ENCOUNTER, ...extra, FILLER, ABSENT, ...PLAYER_CARDS],
    deps,
    villain,
    mainScheme: SCHEME,
    deck: PLAYER_CARDS.map((card) => card.id),
    encounter: [
      ...extra.map((card) => card.id),
      ...extra.map((card) => card.id),
      ...ENCOUNTER.map((card) => card.id),
      BOSS.id,
      GOON.id,
      MATE.id,
      ...copiesOf(FILLER.id, 20),
    ],
  });
  return {
    ...state,
    players: state.players.map((p) => ({ ...p, identity: { ...p.identity, form: "hero" as const } })),
  };
}

const heroOf = (state: GameState): InstanceId => state.players[0]!.identity.instanceId;
const villainOf = (state: GameState): InstanceId => state.villains[0]!.instanceId;
const inPlayCopy = (state: GameState, card: { readonly id: CardId }): InstanceId | undefined =>
  cardsInPlay(state).find((id) => state.instances[id]?.cardId === card.id);

/** `id` has `keyword` for the round. */
function withKeyword(state: GameState, id: InstanceId, keyword: KeywordInstance): GameState {
  const grant: LastingEffect = {
    id: `test.${keyword.name}.${id}`,
    kind: "keywordGrant",
    keyword,
    targets: [id],
    affects: null,
    scope: { selfInstanceId: null, controllerId: null, vars: {}, bindings: {} },
    duration: { kind: "endOfRound" },
  };
  return { ...state, lastingEffects: [...state.lastingEffects, grant] };
}
const bristling = (state: GameState = table()): GameState => withKeyword(state, heroOf(state), retaliate(1));
const engaged = (state: GameState, card: { readonly id: CardId }) => minionEngagedWith(state, card.id, P1);

/**
 * P1 reveals `card` from the top of the encounter deck. `first` names the option put first when the first player is
 * asked to order the forced responses. Every such question is returned, and the log replays to the same state.
 */
function reveals(start: GameState, card: { readonly id: CardId }, first?: string) {
  const asked: PendingChoice[] = [];
  const pick = (state: GameState): readonly string[] => {
    const choice = state.pendingChoice!;
    if (choice.prompt.kind !== "orderKeywords") return defaultPick(state);
    asked.push(choice);
    const ids = choice.options.map((o) => o.optionId);
    const at = ids.find((id) => first !== undefined && id.startsWith(first));
    return at === undefined ? ids : [at, ...ids.filter((id) => id !== at)];
  };
  const given = giveCard(onTopOfEncounterDeck(start, card.id), P1, REVEAL.id);
  const { state, events, session } = runCommandsPicking(given.state, deps, pick, {
    type: "playCard",
    playerId: P1,
    cardInstanceId: given.id,
    payment: [],
    attachToInstanceId: null,
  });
  expect(state.stack).toEqual([]);
  const replayed = replay(session.log, deps);
  expect(replayed.ok && replayed.state).toEqual(session.state);
  return { state, events, asked };
}
const struckBack = (events: readonly GameEvent[]): readonly (readonly [InstanceId, number])[] =>
  events.flatMap((e) => (e.type === "damageDealt" && e.retaliate ? [[e.targetInstanceId, e.amount] as const] : []));
const attacksMade = (events: readonly GameEvent[]): number =>
  events.filter((e) => e.type === "triggerEvent" && e.phase === "resolved" && e.event.kind === "enemyAttack").length;

describe("how much a held retaliate deals is read as it resolves (RRG 1.8 p. 29; FFG rulings, Nov 14 and 19, 2024)", () => {
  it("retaliate lost before the reveal is done deals nothing", () => {
    const { state, events } = reveals(bristling(), DISARM);
    expect(struckBack(events)).toEqual([]);
    expect(mustInstance(state, villainOf(state)).damage).toBe(0);
  });

  it("retaliate gained after the attack, before the reveal is done, counts", () => {
    const { state, events } = reveals(table(), BRISTLE);
    expect(struckBack(events)).toEqual([[villainOf(state), 2]]);
  });

  it('retaliate given "for this attack" counts although it has expired (owner decision 2027-01-01, issue #1827)', () => {
    const { state, events } = reveals(playerCardIntoPlay(table(), PARRY.id, P1).state, AMBUSH);
    expect(struckBack(events)).toEqual([[villainOf(state), 1]]);
    expect(state.lastingEffects).toEqual([]);
  });

  it("and is added to what the character has as it resolves", () => {
    const { state, events } = reveals(playerCardIntoPlay(bristling(), PARRY.id, P1).state, BRISTLE);
    expect(struckBack(events)).toEqual([[villainOf(state), 4]]);
  });

  it("but is lost with the keyword", () => {
    expect(struckBack(reveals(playerCardIntoPlay(table(), PARRY.id, P1).state, DISARM).events)).toEqual([]);
  });
});

describe("whether the attack ignores retaliate is read as it is made (RRG 1.8 'Ranged', p. 35)", () => {
  it("a ranged attack made during a reveal is never answered", () => {
    const start = bristling();
    const { events } = reveals(withKeyword(start, villainOf(start), { name: "ranged" }), AMBUSH);
    expect(struckBack(events)).toEqual([]);
    expect(events.filter((e) => e.type === "retaliateIgnoredByRanged")).toHaveLength(1);
  });

  it("ranged gained after the attack changes nothing", () => {
    const { state, events } = reveals(bristling(), AIM);
    expect(struckBack(events)).toEqual([[villainOf(state), 1]]);
  });
});

describe("each held retaliate needs its character and its attacker in play as it resolves (RRG 1.8 p. 38)", () => {
  /** The ally attacked by the villain, the hero by the bomb; both have retaliate 1. */
  const feint = (first: string) => {
    const start = playerCardIntoPlay(engaged(bristling(), BOMB).state, QUILL.id, P1).state;
    return reveals(start, FEINT, first);
  };

  it("the ally retaliates first, then the hero's retaliate sets off the bomb", () => {
    const { state, events, asked } = feint("retaliate:0");
    expect(asked).toHaveLength(1);
    expect(struckBack(events).map(([, amount]) => amount)).toEqual([1, 1]);
    expect(mustInstance(state, villainOf(state)).damage).toBe(1);
    expect(inPlayCopy(state, QUILL)).toBeUndefined();
  });

  it("the bomb goes off first and defeats the ally, who does not retaliate", () => {
    const { state, events } = feint("retaliate:1");
    expect(struckBack(events)).toHaveLength(1);
    expect(mustInstance(state, villainOf(state)).damage).toBe(0);
    expect(inPlayCopy(state, QUILL)).toBeUndefined();
  });

  it("an attacker that left play and came back takes nothing (RRG 1.8 'Leaves Play', p. 27)", () => {
    const { state, events } = reveals(engaged(bristling(), GOON).state, REVOLVE);
    expect(mustInstance(state, inPlayCopy(state, GOON)!).damage).toBe(0);
    expect(attacksMade(events)).toBe(1);
    expect(struckBack(events)).toEqual([]);
  });
});

describe("the first player orders the forced responses at the end of a reveal (RRG 1.8 p. 19, p. 20, p. 40)", () => {
  it("two attackers, one of which could be defeated: asked once, each retaliate an option naming its attacker", () => {
    const { state: start, id: goon } = engaged(bristling(), GOON);
    const { state, events, asked } = reveals(worn(start, goon, 4), GANG, "retaliate:1");
    const [hero, villain] = [heroOf(state), villainOf(state)];
    expect(asked).toHaveLength(1);
    expect(asked[0]).toMatchObject({
      playerId: state.firstPlayerId,
      authority: "firstPlayerOrders",
      ordered: true,
      prompt: {
        kind: "orderKeywords",
        retaliates: [
          { optionId: "retaliate:0", characterInstanceId: hero, attackerInstanceId: villain, amount: 1, attack: 1 },
          { optionId: "retaliate:1", characterInstanceId: hero, attackerInstanceId: goon, amount: 1, attack: 2 },
        ],
      },
      options: [{ ref: { instanceId: villain } }, { ref: { instanceId: goon } }],
    });
    expect(struckBack(events)).toEqual([
      [goon, 1],
      [villain, 1],
    ]);
  });

  it("two attackers that both survive it: nobody is asked, and each is struck", () => {
    const { state: start, id: goon } = engaged(bristling(), GOON);
    const { state, events, asked } = reveals(start, GANG);
    expect(asked).toEqual([]);
    expect(struckBack(events)).toEqual([
      [villainOf(state), 1],
      [goon, 1],
    ]);
  });

  it("the villain's stage could end, the other attacker survives: asked", () => {
    const start = engaged(bristling(table(STAGED_VILLAIN)), GOON).state;
    expect(reveals(worn(start, villainOf(start), 9), GANG).asked).toHaveLength(1);
  });

  it("one attacker, or no retaliate left to order: nobody is asked", () => {
    expect(reveals(bristling(), AMBUSH).asked).toEqual([]);
    expect(reveals(engaged(table(), GOON).state, GANG).asked).toEqual([]);
  });

  it("toughness first: the retaliate removes the tough status card", () => {
    const { state, asked } = reveals(bristling(), SHELLBACK, "toughness:");
    const minion = mustInstance(state, inPlayCopy(state, SHELLBACK)!);
    expect(asked.map((c) => c.options.map((o) => o.optionId))).toEqual([
      [`toughness:${minion.instanceId}`, "retaliate:0"],
    ]);
    expect([minion.damage, minion.statuses.tough]).toEqual([0, 0]);
  });

  it("retaliate first: the minion takes the damage, then gets its tough status card", () => {
    const { state } = reveals(bristling(), SHELLBACK, "retaliate:");
    const minion = mustInstance(state, inPlayCopy(state, SHELLBACK)!);
    expect([minion.damage, minion.statuses.tough]).toEqual([1, 1]);
  });

  it("retaliate before quickstrike: the minion is defeated and never makes that attack", () => {
    const { state, events, asked } = reveals(bristling(), DART, "retaliate:");
    expect(asked.map((c) => c.options.map((o) => o.optionId))).toEqual([["retaliate:0", "quickstrike"]]);
    expect(attacksMade(events)).toBe(1);
    expect(inPlayCopy(state, DART)).toBeUndefined();
  });

  it("quickstrike before retaliate: it attacks again", () => {
    const { state, events } = reveals(bristling(), DART, "quickstrike");
    expect(attacksMade(events)).toBe(2);
    // The quickstrike attack is not a step of the reveal: its own retaliate answers it at once and defeats the minion,
    // so the held one finds its attacker gone.
    expect(struckBack(events)).toHaveLength(1);
    expect(inPlayCopy(state, DART)).toBeUndefined();
  });

  it("a minion's toughness and quickstrike are ordered when the hero would strike back, and only then", () => {
    const quick = reveals(bristling(), RAM, "quickstrike");
    expect(quick.asked).toHaveLength(1);
    const minion = mustInstance(quick.state, inPlayCopy(quick.state, RAM)!);
    expect([minion.damage, minion.statuses.tough]).toEqual([1, 1]);
    expect(reveals(table(), RAM).asked).toEqual([]);
  });

  it("nobody is asked when the minion's stun takes that attack, or the retaliate would deal it nothing", () => {
    const dazed = reveals(bristling(), DAZED);
    expect([dazed.asked, attacksMade(dazed.events)]).toEqual([[], 0]);
    const idol = reveals(bristling(), IDOL);
    expect([idol.asked, attacksMade(idol.events)]).toEqual([[], 1]);
    expect(mustInstance(idol.state, inPlayCopy(idol.state, IDOL)!).statuses.tough).toBe(1);
  });
});

/** `id` with `damage` damage and `tough` tough status cards on it. */
function worn(state: GameState, id: InstanceId, damage: number, tough = 0): GameState {
  const instance = mustInstance(state, id);
  const statuses = { ...instance.statuses, tough };
  return { ...state, instances: { ...state.instances, [id]: { ...instance, damage, statuses } } };
}
const offered = (asked: readonly PendingChoice[]) => asked.map((c) => c.options.map((o) => o.optionId));

describe("two characters' retaliate against one attacker is ordered only when that can change something", () => {
  /** The hero (retaliate `hero`) and then an ally (retaliate 1) are attacked by the villain. */
  const sweep = (hero: number, damage: number, tough: number, first?: string, villain = VILLAIN) => {
    const start = playerCardIntoPlay(table(villain), QUILL.id, P1).state;
    const id = villainOf(start);
    return reveals(worn(withKeyword(start, heroOf(start), retaliate(hero)), id, damage, tough), SWEEP, first);
  };
  const damageOf = ({ state }: { readonly state: GameState }) => mustInstance(state, villainOf(state)).damage;

  it("a tough status card takes the first one (RRG 1.8 'Tough', p. 44)", () => {
    const heroFirst = sweep(2, 0, 1, "retaliate:0");
    expect(offered(heroFirst.asked)).toEqual([["retaliate:0", "retaliate:1"]]);
    expect(damageOf(heroFirst)).toBe(1);
    expect(damageOf(sweep(2, 0, 1, "retaliate:1"))).toBe(2);
  });

  it("the villain's next stage takes none of the excess (RRG 1.8 'Villain Defeat', p. 47)", () => {
    const heroFirst = sweep(2, 8, 0, "retaliate:0", STAGED_VILLAIN);
    expect(heroFirst.asked).toHaveLength(1);
    expect([heroFirst.state.villains[0]!.stageIndex, damageOf(heroFirst)]).toEqual([1, 1]);
    const allyFirst = sweep(2, 8, 0, "retaliate:1", STAGED_VILLAIN);
    expect([allyFirst.state.villains[0]!.stageIndex, damageOf(allyFirst)]).toEqual([1, 0]);
  });

  it("equal amounts from two characters, when the first could end the villain's stage: asked", () => {
    expect(offered(sweep(1, 9, 0, undefined, STAGED_VILLAIN).asked)).toEqual([["retaliate:0", "retaliate:1"]]);
    expect(sweep(1, 9, 0).asked).toEqual([]);
  });

  it.each([
    ["nothing in the way", 2, 0, 0],
    ["equal amounts into a tough status card", 1, 0, 1],
    ["the stage ends with the second in either order", 2, 7, 0],
  ])("nobody is asked: %s", (_, hero, damage, tough) => {
    expect(sweep(hero, damage, tough, undefined, STAGED_VILLAIN).asked).toEqual([]);
  });
});

describe("teamwork and quickstrike against a retaliate that a defeat would decide", () => {
  const crewed = (damage: number, first?: string) => {
    const { state, id } = engaged(bristling(), MATE);
    return reveals(worn(state, id, damage), CAPTAIN, first);
  };

  it("the retaliate could defeat the one minion teamwork needs (RRG 1.8 'Teamwork (Trait)', p. 43)", () => {
    const retaliateFirst = crewed(1, "retaliate:");
    expect(offered(retaliateFirst.asked)).toEqual([["retaliate:0", "teamwork"]]);
    expect(attacksMade(retaliateFirst.events)).toBe(1);
    expect(attacksMade(crewed(1, "teamwork").events)).toBe(2);
  });

  it("nobody is asked when that minion survives", () => {
    expect(crewed(0).asked).toEqual([]);
  });

  it("the retaliate could end the villain's stage before the quickstrike attack, or after it", () => {
    const start = bristling(table(STAGED_VILLAIN));
    const scouted = (first?: string) => reveals(worn(start, villainOf(start), 9), SCOUT, first);
    /** Whether the villain's stage ended before the last attack of the reveal. */
    const stageFirst = (events: readonly GameEvent[]) =>
      events.findIndex((e) => e.type === "villainStageAdvanced") <
      events.findLastIndex(
        (e) => e.type === "triggerEvent" && e.phase === "resolved" && e.event.kind === "enemyAttack",
      );
    expect(offered(scouted("retaliate:").asked)).toEqual([["retaliate:0", "quickstrike"]]);
    expect(stageFirst(scouted("retaliate:").events)).toBe(true);
    expect(stageFirst(scouted("quickstrike").events)).toBe(false);
  });

  it("a retaliate against the revealed minion itself: nobody is asked when it survives", () => {
    const { asked, events } = reveals(bristling(), PROWLER);
    expect(asked).toEqual([]);
    expect(attacksMade(events)).toBe(2);
  });

  it("the quickstrike attack's damage would end a retaliate that depends on hit points (Dauntless 16016)", () => {
    const start = playerCardIntoPlay(table(), UNBOWED.id, P1).state;
    const retaliateFirst = reveals(start, SCOUT, "retaliate:");
    expect(offered(retaliateFirst.asked)).toEqual([["retaliate:0", "quickstrike"]]);
    expect(struckBack(retaliateFirst.events)).toEqual([[villainOf(start), 1]]);
    expect(struckBack(reveals(start, SCOUT, "quickstrike").events)).toEqual([]);
    // A retaliate that does not depend on them is not worth a question.
    expect(reveals(bristling(), SCOUT).asked).toEqual([]);
  });

  /** The villain attacks QUILL (3 hit points, retaliate 1), who can still defend against the lancer's ATK 3. */
  const lanced = (tough: number, exhausted = false) => {
    const ally = playerCardIntoPlay(table(), QUILL.id, P1);
    const state = worn(ally.state, ally.id, 0, tough);
    const quill = { ...mustInstance(state, ally.id), exhausted };
    return reveals({ ...state, instances: { ...state.instances, [ally.id]: quill } }, LANCER);
  };

  it("the quickstrike attack could defeat the character whose retaliate against the villain waits", () => {
    expect(offered(lanced(0).asked)).toEqual([["retaliate:0", "quickstrike"]]);
  });

  it("nobody is asked when it could not: a tough status card would take it, or an exhausted ally cannot defend", () => {
    expect(lanced(1).asked).toEqual([]);
    expect(lanced(0, true).asked).toEqual([]);
  });
});

describe("a reveal inside another's step hands its toughness outward with its retaliate (RRG 1.8 'Reveal', p. 38)", () => {
  const nested = (first: string) => {
    const { state, events, asked } = reveals(onTopOfEncounterDeck(bristling(), SHELLBACK.id), NESTER, first);
    return { asked, minion: mustInstance(state, inPlayCopy(state, SHELLBACK)!), state, events };
  };

  it("the two are ordered once, as the outer reveal finishes", () => {
    const { asked, minion, state } = nested("toughness:");
    expect(offered(asked)).toEqual([[`toughness:${minion.instanceId}`, "retaliate:0"]]);
    const about = asked[0]!.prompt;
    expect(about.kind === "orderKeywords" && state.instances[about.instanceId]?.cardId).toBe(NESTER.id);
    expect([minion.damage, minion.statuses.tough]).toEqual([0, 0]);
  });

  it("retaliate first: the damage lands, then the tough status card", () => {
    const { minion } = nested("retaliate:");
    expect([minion.damage, minion.statuses.tough]).toEqual([1, 1]);
  });

  it("no toughness is said to wait on the outer card for a minion the unique rule turned away (#1827)", () => {
    const { state: start } = engaged(table(VILLAIN, [WARDEN]), WARDEN);
    const { state, events } = reveals(onTopOfEncounterDeck(start, WARDEN.id), NESTER);
    expect(events.some((e) => e.type === "uniqueEntryBlocked")).toBe(true);
    // Said once, as it entered play during its own reveal; handed outward, there is nobody left to wait.
    const waits = events.flatMap((e) =>
      e.type === "keywordWaits" ? [state.instances[e.revealInstanceId]?.cardId] : [],
    );
    expect(waits).toEqual([WARDEN.id]);
  });
});

const HERO_NAME = displayNameOf(table(), heroOf(table()));

describe("a nested minion's own quickstrike does not wait (RRG 1.8 p. 36; FFG ruling December 11, 2025, answer 3)", () => {
  it("its quickstrike attack comes at the end of its own reveal, the held retaliate at the outer one's, unasked", () => {
    const { state, events, asked } = reveals(onTopOfEncounterDeck(bristling(), DART.id), NESTER);
    expect(asked).toEqual([]);
    // DART has 1 hit point: had the retaliate come first, it would have made one attack.
    expect(attacksMade(events)).toBe(2);
    const at = (found: (e: GameEvent) => boolean) => events.findLastIndex(found);
    const struck = at((e) => e.type === "damageDealt" && e.retaliate === true);
    expect(struck).toBeGreaterThan(
      at((e) => e.type === "triggerEvent" && e.phase === "resolved" && e.event.kind === "enemyAttack"),
    );
    expect(struckBack(events)).toHaveLength(1);
    expect(inPlayCopy(state, DART)).toBeUndefined();
  });
});

describe("the options say which attack when two attackers share a name", () => {
  it("only those, by the order the attacks were made; each names who strikes whom", () => {
    const two = (start = bristling()) => {
      const goon = engaged(start, GOON);
      return engaged(worn(goon.state, goon.id, 4), GOON).state;
    };
    const labels = (state: GameState) => reveals(state, GANG).asked.flatMap((c) => c.options.map((o) => o.label));
    expect(labels(two())).toEqual([
      `${HERO_NAME}'s Retaliate 1 against villain`,
      `${HERO_NAME}'s Retaliate 1 against goon (attack 2)`,
      `${HERO_NAME}'s Retaliate 1 against goon (attack 3)`,
    ]);
    // An attack that ignores retaliate is not ordered, but it was still the first attack.
    const ranged = two();
    expect(labels(withKeyword(ranged, villainOf(ranged), { name: "ranged" }))).toEqual([
      `${HERO_NAME}'s Retaliate 1 against goon (attack 2)`,
      `${HERO_NAME}'s Retaliate 1 against goon (attack 3)`,
    ]);
  });
});

describe("a reveal that ends early still releases the retaliate it held (RRG 1.8 'Unique Icon', pp. 45-46)", () => {
  it("the revealed minion is turned away by the unique rule: both attackers are struck, in the order chosen", () => {
    const { state: start, id: boss } = engaged(bristling(), BOSS);
    const { state, events, asked } = reveals(
      playerCardIntoPlay(worn(start, boss, 4), TRIPWIRE.id, P1).state,
      BOSS,
      "retaliate:1",
    );
    expect(events.some((e) => e.type === "uniqueEntryBlocked")).toBe(true);
    expect(asked).toHaveLength(1);
    expect(struckBack(events)).toEqual([
      [boss, 1],
      [villainOf(state), 1],
    ]);
    // The turned-away card's reveal is not announced as finished.
    expect(events.some((e) => e.type === "triggerEvent" && e.event.kind === "cardRevealed")).toBe(false);
  });

  it("an obligation that can be given to no one (RRG 1.8 'Obligation', p. 30): the attacker is struck", () => {
    const { state, events } = reveals(playerCardIntoPlay(bristling(), TRIPWIRE.id, P1).state, ORPHAN);
    expect(state.removedFromGame.map((id) => state.instances[id]?.cardId)).toContain(cardId("absent-obligation"));
    // Tripwire answers the obligation and the card revealed in its place: one attack, one retaliate for each.
    expect(struckBack(events)).toEqual([
      [villainOf(state), 1],
      [villainOf(state), 1],
    ]);
  });
});
