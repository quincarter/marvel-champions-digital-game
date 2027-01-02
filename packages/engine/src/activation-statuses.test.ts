/**
 * Weakened and empowered (`statuses.ts`, `resolve/activation-statuses.ts`; issue #1827 §5.4): preview Core 2 status
 * cards that no official card gives. The text, from preview photos, TO CHECK AGAINST THE PRINTED CARDS:
 *
 * - Weakened: "When this character activates, it gets −1 to that activation, then discard this card. When this
 *   character would be empowered, discard this card instead."
 * - Empowered: "When this character activates, it gets +1 to that activation, then discard this card. When this
 *   character would be weakened, discard this card instead."
 *
 * Sources for the readings: RRG 1.8 "Activation" (p. 6), "Dash (Value)" (p. 15), "Interrupt" (p. 25), "Modifiers"
 * (p. 29), "Status Cards" (p. 41), "'Would'" (p. 48); FFG ruling March 16, 2025 (an ally defending uses no basic
 * power).
 *
 * Synthetic cards. The hero has ATK 2, THW 2, DEF 2, REC 3; the villain ATK 2, SCH 1 and no boost icons.
 */

import { flat, type CardId } from "@mc/content";
import { describe, expect, it } from "vitest";
import type { AbilityDefinition, EventPattern, RuleSpec } from "./abilities.js";
import { basicPowerStatOf } from "./basic-power-uses.js";
import type { Command } from "./commands.js";
import { defendPreview } from "./defend-preview.js";
import { applyCommand, replay, startSession } from "./engine.js";
import type { GameEvent } from "./events.js";
import type { InstanceId } from "./ids.js";
import { canTakeStatus, statusActive } from "./keywords.js";
import { mustInstance, mustPlayer } from "./query.js";
import type { EffectSpec, StatName, StatusName, TargetRef, ValueSpec } from "./spec.js";
import { type GameState, NO_STATUSES, type StatusCounts } from "./state.js";
import { ACTIVATING_POWERS, STATUS_NAMES, statusesHeld } from "./statuses.js";
import { depsOf, stubAbility, type StubAbility } from "./testing/abilities.js";
import { driveSession } from "./testing/drive.js";
import {
  stubAlly,
  stubEvent,
  stubMinion,
  stubSideScheme,
  stubSupport,
  stubTreachery,
  stubVillain,
} from "./testing/fixtures.js";
import { defaultPick, giveCard } from "./testing/scenario.js";
import {
  copiesOf,
  encounterCardInVillainArea,
  gameAtFirstTurn,
  minionEngagedWith,
  onTopOfEncounterDeck,
  P1,
  playerCardIntoPlay,
  playFree,
} from "./testing/wave3.js";

const n = (value: number) => ({ kind: "const", value }) as const;
const YOU: TargetRef = { kind: "identityOf", player: { kind: "controller" } };
const FOE: TargetRef = { kind: "villain" };
const give = (target: TargetRef, status: StatusName): EffectSpec => ({ kind: "giveStatus", target, status });

const abilities: StubAbility[] = [];
const ability = (id: string, definition: AbilityDefinition): StubAbility => {
  const made = stubAbility(id, definition);
  abilities.push(made);
  return made;
};
/** A support with one ability. */
const support = (id: string, definition: AbilityDefinition) =>
  stubSupport({ id, cost: 0, abilities: [ability(`${id}.ability`, definition).ref] });
const forced = (on: EventPattern, ...effects: readonly EffectSpec[]): AbilityDefinition => ({
  trigger: { kind: "interrupt", forced: true, on },
  effects,
});
const rule = (...rules: readonly RuleSpec[]): AbilityDefinition => ({
  trigger: { kind: "constant", rules },
  effects: [],
});
const action = (id: string, ...effects: readonly EffectSpec[]) =>
  stubEvent({ id, cost: 0, abilities: [ability(`${id}.action`, { trigger: { kind: "action" }, effects }).ref] });

const yourAttack: EventPattern = { on: "attack", playerIs: "controller" };
const itsAttack: EventPattern = { on: "enemyAttack" };
const cancel: EffectSpec = { kind: "cancelTriggeringEvent" };
const YOUR_ATK: ValueSpec = { kind: "stat", of: YOU, stat: "atk" };
const READY_YOU: EffectSpec = { kind: "ready", target: YOU };
const ATTACK_AGAIN: EffectSpec = { kind: "basicPowerBy", player: { kind: "controller" }, powers: ["attack"] };
const EMPOWER_ALLIES: EffectSpec = give({ kind: "each", query: { categories: ["ally"] } }, "empowered");
const once = (
  kind: "interrupt" | "response",
  on: EventPattern,
  ...effects: readonly EffectSpec[]
): AbilityDefinition => ({ trigger: { kind, forced: true, on }, limit: { count: 1, period: "round" }, effects });

const SUPPORTS = {
  cancelYours: support("cancel-yours", forced(yourAttack, cancel)),
  wouldYours: support("would-yours", {
    trigger: { kind: "interrupt", forced: true, would: true, on: yourAttack },
    effects: [{ kind: "replaceTriggeringEvent", with: [] }],
  }),
  cancelIts: support("cancel-its", forced(itsAttack, cancel)),
  empowerYours: support("empower-yours", forced(yourAttack, give(YOU, "empowered"))),
  empowerWould: support("empower-would", {
    trigger: { kind: "interrupt", forced: true, would: true, on: yourAttack },
    effects: [give(YOU, "empowered")],
  }),
  empowerUse: support("empower-use", forced({ on: "basicPowerUsing", playerIs: "controller" }, give(YOU, "empowered"))),
  weakenIts: support("weaken-its", forced(itsAttack, give(FOE, "weakened"))),
  empowerAfter: support("empower-after", {
    trigger: { kind: "response", forced: true, on: yourAttack },
    effects: [give(YOU, "empowered")],
  }),
  weakenAfter: support("weaken-after", {
    trigger: { kind: "response", forced: true, on: itsAttack },
    effects: [give(FOE, "weakened")],
  }),
  empowerDefense: support(
    "empower-defense",
    forced({ on: "basicPowerUsing", playerIs: "controller", eventIs: { power: "defense" } }, give(YOU, "empowered")),
  ),
  boosted: support(
    "boosted",
    forced({ on: "basicPowerUsing", playerIs: "controller" }, { kind: "giveBasicPowerBoostCard" }),
  ),
  empowerDefended: support(
    "empower-defended",
    forced({ on: "defended", playerIs: "controller" }, give(YOU, "empowered")),
  ),
  labeledDefense: support("labeled-defense", {
    trigger: { kind: "interrupt", forced: true, on: itsAttack },
    label: ["defense"],
    effects: [{ kind: "addCounters", target: { kind: "self" }, counterType: "blocked", amount: n(1) }],
  }),
  empowerOnSide: support("empower-on-side", {
    trigger: { kind: "response", forced: true, on: { on: "thwart", targetIs: { categories: ["sideScheme"] } } },
    effects: [give({ kind: "each", query: { categories: ["ally"] } }, "empowered")],
  }),
  empowerOnMinion: support(
    "empower-on-minion",
    forced(
      { on: "attack", targetIs: { categories: ["minion"] } },
      give({ kind: "each", query: { categories: ["ally"] } }, "empowered"),
    ),
  ),
  useThw: support("use-thw", forced(yourAttack, { kind: "modifyBasicPower", useStat: "thw" })),
  defendWithAtk: support(
    "defend-with-atk",
    forced(
      { on: "basicPowerUsing", playerIs: "controller", eventIs: { power: "defense" } },
      { kind: "modifyAttack", defenseUsesAtk: true },
    ),
  ),
  thwByDef: support(
    "thw-by-def",
    rule({ kind: "statInPlaceOf", stats: ["thw"], use: "def", target: { categories: ["identity"] } }),
  ),
  frail: support("frail", {
    trigger: {
      kind: "constant",
      modifiers: (["atk", "thw", "def", "rec"] as const).map((stat: StatName) => ({
        stat,
        amount: -3,
        target: { categories: ["identity" as const] },
      })),
    },
    effects: [],
  }),
  pacified: support("pacified", rule({ kind: "cannotActivate", target: { categories: ["villain"] } })),
  keepsWeak: support(
    "keeps-weak",
    rule({ kind: "keepsGivingStatus", status: "weakened", target: { categories: ["identity"] } }),
  ),
  keepsStrong: support(
    "keeps-strong",
    rule({ kind: "keepsGivingStatus", status: "empowered", target: { categories: ["identity"] } }),
  ),
  neverWeak: support(
    "never-weak",
    rule({ kind: "cannotHaveStatus", statuses: ["weakened"], target: { categories: ["identity"] } }),
  ),
  // Once each: "… , ready your identity and make another basic attack with it", and so on.
  againAfter: support("again-after", once("response", yourAttack, READY_YOU, ATTACK_AGAIN)),
  againBefore: support("again-before", once("interrupt", yourAttack, READY_YOU, ATTACK_AGAIN)),
  provokeAfter: support(
    "provoke-after",
    once("response", itsAttack, READY_YOU, { kind: "enemyAttack", enemies: { kind: "villain" } }),
  ),
  punchBack: support("punch-back", {
    ...once("response", yourAttack, { kind: "attack", target: FOE, amount: YOUR_ATK }),
    label: ["attack"],
  }),
  burn: support("burn", {
    ...once("response", yourAttack, { kind: "dealDamage", target: FOE, amount: YOUR_ATK }),
    label: ["attack"],
  }),
  attackBack: support("attack-back", once("response", yourAttack, { kind: "attack", target: FOE, amount: YOUR_ATK })),
  /** As the attack on the minion is made: the villain takes damage equal to the attacker's ATK. */
  echoOnMinion: support(
    "echo-on-minion",
    forced(
      { on: "attack", targetIs: { categories: ["minion"] } },
      { kind: "dealDamage", target: FOE, amount: { kind: "stat", of: { kind: "eventSource" }, stat: "atk" } },
    ),
  ),
  /** As the side scheme is thwarted: the villain takes damage equal to the thwarter's THW. */
  echoOnSide: support(
    "echo-on-side",
    forced(
      { on: "thwart", targetIs: { categories: ["sideScheme"] } },
      { kind: "dealDamage", target: FOE, amount: { kind: "stat", of: { kind: "eventSource" }, stat: "thw" } },
    ),
  ),
  /** Unlabeled: no attack of its own, so the attack it answers is still "this use". */
  sting: support("sting", once("response", yourAttack, { kind: "dealDamage", target: FOE, amount: YOUR_ATK })),
  plusOne: support("plus-one", {
    ...once("interrupt", { on: "basicPowerUsing", playerIs: "controller" }, { kind: "modifyBasicPower", amount: n(1) }),
  }),
  // "When a friendly character attacks the villain", with a minion the other share's target.
  cancelOnVillain: support(
    "cancel-on-villain",
    forced({ on: "attack", targetIs: { categories: ["villain"] } }, EMPOWER_ALLIES, cancel),
  ),
  cancelOnVillainOnly: support(
    "cancel-on-villain-only",
    forced({ on: "attack", targetIs: { categories: ["villain"] } }, cancel),
  ),
  empowerWouldOnMinion: support("empower-would-on-minion", {
    trigger: {
      kind: "interrupt",
      forced: true,
      would: true,
      on: { on: "attack", targetIs: { categories: ["minion"] } },
    },
    effects: [EMPOWER_ALLIES],
  }),
  replaceOnVillain: support("replace-on-villain", {
    trigger: {
      kind: "interrupt",
      forced: true,
      would: true,
      on: { on: "attack", targetIs: { categories: ["villain"] } },
    },
    effects: [{ kind: "replaceTriggeringEvent", with: [] }],
  }),
  /** "When a side scheme would be thwarted, nothing happens instead." */
  replaceOnSide: support("replace-on-side", {
    trigger: {
      kind: "interrupt",
      forced: true,
      would: true,
      on: { on: "thwart", targetIs: { categories: ["sideScheme"] } },
    },
    effects: [{ kind: "replaceTriggeringEvent", with: [] }],
  }),
  cancelOnSide: support(
    "cancel-on-side",
    forced({ on: "thwart", targetIs: { categories: ["sideScheme"] } }, EMPOWER_ALLIES, cancel),
  ),
  cancelOnSideOnly: support(
    "cancel-on-side-only",
    forced({ on: "thwart", targetIs: { categories: ["sideScheme"] } }, cancel),
  ),
  empowerWouldOnMain: support("empower-would-on-main", {
    trigger: {
      kind: "interrupt",
      forced: true,
      would: true,
      on: { on: "thwart", targetIs: { categories: ["mainScheme"] } },
    },
    effects: [EMPOWER_ALLIES],
  }),
  useThwOnce: support("use-thw-once", once("interrupt", yourAttack, { kind: "modifyBasicPower", useStat: "thw" })),
  doubled: support(
    "doubled",
    rule(
      ...(["atk", "thw", "def"] as const).map((stat): RuleSpec => ({
        kind: "multiplyStat",
        stat,
        factor: 2,
        target: { categories: ["identity"] },
      })),
    ),
  ),
  capped: support(
    "capped",
    rule({ kind: "statCannotExceed", stat: "atk", max: 2, target: { categories: ["identity"] } }),
  ),
  /**
   * "When the villain attacks you, use your ATK instead of your DEF, put a quickstrike minion into play engaged with
   * you, declare your identity the defender, then place a counter": the minion's attack waits for the last of it.
   */
  coveredAmbush: support(
    "covered-ambush",
    once(
      "interrupt",
      { on: "enemyAttack", playerIs: "controller", sourceIs: { categories: ["villain"] } },
      { kind: "modifyAttack", defenseUsesAtk: true },
      {
        kind: "selectCards",
        slot: "minion",
        cards: { kind: "encounter", zones: ["deck"], filter: { name: "Raider" } },
      },
      { kind: "putIntoPlay", card: { kind: "slot", slot: "minion" }, controller: { kind: "controller" } },
      { kind: "declareDefender", character: YOU },
      { kind: "addCounters", target: { kind: "self" }, counterType: "done", amount: n(1) },
    ),
  ),
  costly: support("costly", {
    trigger: { kind: "action" },
    cost: { giveStatus: { status: "weakened", to: YOU } },
    effects: [{ kind: "addCounters", target: { kind: "self" }, counterType: "fired", amount: n(1) }],
  }),
  heard: support("heard", {
    trigger: {
      kind: "response",
      forced: true,
      on: { on: "statusDiscarded", eventIs: { cause: ["activated", "opposed"] } },
    },
    effects: [{ kind: "addCounters", target: { kind: "self" }, counterType: "heard", amount: n(1) }],
  }),
} as const;

const WEAKEN = action("weaken", give(YOU, "weakened"));
const EMPOWER = action("empower", give(YOU, "empowered"));
/** "Your ally gets +1 THW for its next basic thwart." */
const KICK = action("kick", {
  kind: "modifyStatUntil",
  stat: "thw",
  amount: n(1),
  target: { kind: "each", query: { categories: ["ally"] } },
  until: { kind: "nextBasicPower", powers: ["thwart"] },
});
/** "Your ally attacks you." */
const RIVALS = action("rivals", {
  kind: "friendlyCharacterAttacks",
  attacker: { kind: "each", query: { categories: ["ally"] } },
  player: { kind: "controller" },
});
const PROVOKE = action("provoke", { kind: "enemyAttack", enemies: FOE });
const FLOOR_IT = action("floor-it", { kind: "dealDamage", target: FOE, amount: n(20) });
const PUNCH_ABILITY = ability("punch.action", {
  trigger: { kind: "action" },
  label: ["attack"],
  effects: [{ kind: "attack", target: FOE, amount: n(3) }],
});
const PUNCH = stubEvent({ id: "punch", cost: 0, abilities: [PUNCH_ABILITY.ref] });
const EVENTS = [KICK, RIVALS, WEAKEN, EMPOWER, PROVOKE, FLOOR_IT, PUNCH];

const SPLIT = ability(
  "splitter.split",
  rule(
    { kind: "divideBasicPower", power: "attack", target: { self: true } },
    { kind: "divideBasicPower", power: "thwart", target: { self: true } },
  ),
);
const ALLY = stubAlly({ id: "friend", cost: 0, atk: 2, thw: 2, hp: 9, abilities: [SPLIT.ref] });
const STEADY = stubAlly({ id: "steady-friend", cost: 0, atk: 1, thw: 1, hp: 9, keywords: [{ name: "steady" }] });
const STALWART = stubAlly({ id: "stalwart-friend", cost: 0, atk: 1, thw: 1, hp: 9, keywords: [{ name: "stalwart" }] });
const THUG = stubMinion({ id: "thug", atk: 1, sch: 1, hp: 9, boostIcons: 0 });
const RAIDER = {
  ...stubMinion({ id: "raider", atk: 3, sch: 1, hp: 9, boostIcons: 0, keywords: [{ name: "quickstrike" }] }),
  name: "Raider",
};
const IDLE = stubMinion({ id: "idle", atk: null, sch: 1, hp: 9, boostIcons: 0 });
const SIDE = stubSideScheme({ id: "side", startingThreat: 6, boostIcons: 0 });
/** "Boost: Empower the first player's identity." */
const CHEER_BOOST = ability("cheer.boost", {
  trigger: { kind: "boost" },
  effects: [give({ kind: "identityOf", player: { kind: "firstPlayer" } }, "empowered")],
});
const CHEER = stubTreachery({ id: "cheer", boostIcons: 0, abilities: [CHEER_BOOST.ref] });
const BLANK = stubTreachery({ id: "blank", boostIcons: 0 });
const stage = { hp: flat(20), atk: 2, sch: 1 };
const VILLAIN = stubVillain({ id: "foe", stages: [stage, stage] });

const deps = depsOf(...abilities);

type SupportName = keyof typeof SUPPORTS;
interface Table {
  readonly state: GameState;
  readonly hero: InstanceId;
  readonly villain: InstanceId;
  readonly ally: InstanceId;
}
const patch = (state: GameState, id: InstanceId, change: object): GameState => ({
  ...state,
  instances: { ...state.instances, [id]: { ...mustInstance(state, id), ...change } },
});
const holding = (state: GameState, id: InstanceId, statuses: Partial<StatusCounts>): GameState =>
  patch(state, id, { statuses: { ...NO_STATUSES, ...statuses } });

/** P1's first turn with these supports and an ally in play, 10 threat on the main scheme. */
function table(supports: readonly SupportName[] = [], form: "hero" | "alterEgo" = "hero"): Table {
  let state = gameAtFirstTurn({
    deps,
    villain: VILLAIN,
    cards: [...Object.values(SUPPORTS), ...EVENTS, ALLY, STEADY, STALWART, THUG, RAIDER, IDLE, SIDE, CHEER, BLANK],
    deck: [...Object.values(SUPPORTS), ...EVENTS, ALLY, STEADY, STALWART].map((card): CardId => card.id),
    encounter: [THUG.id, RAIDER.id, IDLE.id, SIDE.id, CHEER.id, ...copiesOf(BLANK.id, 30)],
  });
  for (const name of supports) state = playerCardIntoPlay(state, SUPPORTS[name].id).state;
  const ally = playerCardIntoPlay(state, ALLY.id);
  state = {
    ...ally.state,
    players: ally.state.players.map((p) => ({ ...p, identity: { ...p.identity, form } })),
  };
  return {
    state: patch(state, state.mainScheme.instanceId, { threat: 10 }),
    hero: mustPlayer(state, P1).identity.instanceId,
    villain: state.villains[0]!.instanceId,
    ally: ally.id,
  };
}

/** The commands through a session whose log replays to the same state; `defender` is declared whenever it is asked. */
function run(
  state: GameState,
  commands: readonly Command[],
  defender: InstanceId | null = null,
  seen: (state: GameState) => void = () => {},
) {
  const pick = (s: GameState): readonly string[] => {
    seen(s);
    return s.pendingChoice?.prompt.kind === "declareDefender" && defender !== null ? [defender] : defaultPick(s);
  };
  const driven = driveSession(startSession(state), deps, commands, pick);
  const replayed = replay(driven.session.log, deps);
  if (!replayed.ok) throw new Error(replayed.error.message);
  expect(replayed.state).toEqual(driven.session.state);
  return { state: driven.session.state, events: driven.events };
}
const attack = (t: Table, by = t.hero): Command => ({
  type: "basicAttack",
  playerId: P1,
  attackerInstanceId: by,
  targetInstanceId: t.villain,
});
const thwart = (t: Table, by = t.hero): Command => ({
  type: "basicThwart",
  playerId: P1,
  thwarterInstanceId: by,
  schemeInstanceId: t.state.mainScheme.instanceId,
});
const recover: Command = { type: "basicRecover", playerId: P1 };
const endTurn: Command = { type: "endTurn", playerId: P1 };
const damage = (state: GameState, id: InstanceId): number => mustInstance(state, id).damage;
const mainThreat = (state: GameState): number => mustInstance(state, state.mainScheme.instanceId).threat;
const held = (state: GameState, id: InstanceId) => ({
  weakened: statusesHeld(mustInstance(state, id).statuses, "weakened"),
  empowered: statusesHeld(mustInstance(state, id).statuses, "empowered"),
});
const NONE = { weakened: 0, empowered: 0 };
const removed = (events: readonly GameEvent[]) => events.filter((e) => e.type === "statusRemoved");
const countersOn = (state: GameState, card: { readonly id: CardId }) =>
  mustInstance(
    state,
    mustPlayer(state, P1).playArea.find((id) => mustInstance(state, id).cardId === card.id)!,
  ).counters;

/** Each status with what it adds. */
const BOTH = [
  ["weakened", -1],
  ["empowered", 1],
] as const;

describe.each(BOTH)("%s changes its character's next activation by %i and is discarded", (status, bonus) => {
  const with1 = (t: Table, id: InstanceId): Table => ({ ...t, state: holding(t.state, id, { [status]: 1 }) });

  it("an enemy's attack", () => {
    const t = table();
    const on = with1(t, t.villain);
    const after = run(on.state, [endTurn]);
    expect(damage(after.state, t.hero)).toBe(2 + bonus);
    expect(held(after.state, t.villain)).toEqual(NONE);
    expect(removed(after.events)).toEqual([
      {
        type: "statusRemoved",
        instanceId: t.villain,
        status,
        reason: "activated",
        activation: { power: "attack", bonus },
      },
    ]);
  });

  it("an enemy's scheme", () => {
    const t = table([], "alterEgo");
    const plain = mainThreat(run(t.state, [endTurn]).state);
    const after = run(with1(t, t.villain).state, [endTurn]);
    expect(mainThreat(after.state)).toBe(plain + bonus);
    expect(held(after.state, t.villain)).toEqual(NONE);
  });

  it("an attack a card makes the enemy do, leaving nothing for the villain phase's", () => {
    const t = table();
    const provoked = playFree(with1(t, t.villain).state, deps, PROVOKE.id);
    expect(damage(provoked.state, t.hero)).toBe(2 + bonus);
    expect(held(provoked.state, t.villain)).toEqual(NONE);
    expect(damage(run(provoked.state, [endTurn]).state, t.hero)).toBe(4 + bonus);
  });

  it("a hero's basic attack, and only that one", () => {
    const t = with1(table(), table().hero);
    const after = run(t.state, [attack(t)]);
    expect(damage(after.state, t.villain)).toBe(2 + bonus);
    expect(held(after.state, t.hero)).toEqual(NONE);
    const again = run(patch(after.state, t.hero, { exhausted: false }), [attack(t)]);
    expect(damage(again.state, t.villain)).toBe(4 + bonus);
  });

  it("a hero's basic thwart", () => {
    const t = with1(table(), table().hero);
    const after = run(t.state, [thwart(t)]);
    expect(mainThreat(after.state)).toBe(8 - bonus);
    expect(held(after.state, t.hero)).toEqual(NONE);
  });

  it("a hero's basic defense, as the defend preview says", () => {
    const t = with1(table(), table().hero);
    // ATK 2 + 1, so DEF 1, 2 and 3 leave 2, 1 and 0.
    const strong = holding(t.state, t.villain, { empowered: 1 });
    const predicted: number[] = [];
    const after = run(strong, [endTurn], t.hero, (s) => {
      const option = defendPreview(s, deps)?.find((o) => o.defenderInstanceId === t.hero);
      if (option) predicted.push(option.defenseReduction, ...option.bands.map((band) => band.damageTaken));
    });
    expect(predicted).toEqual([2 + bonus, 1 - bonus]);
    expect(damage(after.state, t.hero)).toBe(1 - bonus);
    expect(held(after.state, t.hero)).toEqual(NONE);
  });

  it("an alter-ego's basic recovery", () => {
    const t = with1(table([], "alterEgo"), table().hero);
    const after = run(patch(t.state, t.hero, { damage: 8 }), [recover]);
    expect(damage(after.state, t.hero)).toBe(5 - bonus);
    expect(held(after.state, t.hero)).toEqual(NONE);
  });

  it("an ally's basic attack and thwart", () => {
    const base = table();
    const t = with1(base, base.ally);
    const attacked = run(t.state, [attack(t, t.ally)]);
    expect(damage(attacked.state, t.villain)).toBe(2 + bonus);
    expect(held(attacked.state, t.ally)).toEqual(NONE);
    const thwarted = run(t.state, [thwart(t, t.ally)]);
    expect(mainThreat(thwarted.state)).toBe(8 - bonus);
    expect(held(thwarted.state, t.ally)).toEqual(NONE);
  });

  it("not an ally's defense (ruling March 16, 2025) nor an '(attack)' ability: the card stays", () => {
    const base = table();
    const defended = run(holding(base.state, base.ally, { [status]: 1 }), [endTurn], base.ally);
    expect(damage(defended.state, base.ally)).toBe(2);
    expect(held(defended.state, base.ally)).toEqual({ ...NONE, [status]: 1 });
    const punched = playFree(holding(base.state, base.hero, { [status]: 1 }), deps, PUNCH.id);
    expect(damage(punched.state, base.villain)).toBe(3);
    expect(held(punched.state, base.hero)).toEqual({ ...NONE, [status]: 1 });
  });

  it("what a client shows for a basic power counts it, and not when a stunned card replaces the attack", () => {
    const t = with1(table(), table().hero);
    const use = { characterInstanceId: t.hero, power: "attack", targetInstanceId: t.villain, useAtk: false } as const;
    expect(basicPowerStatOf(t.state, deps, P1, use).value).toBe(2 + bonus);
    const stunned = holding(t.state, t.hero, { [status]: 1, stunned: 1 });
    expect(basicPowerStatOf(stunned, deps, P1, use)).toMatchObject({ value: 2, replacedBy: "stunned" });
  });
});

it("every basic power is an activation: the one place to change that reading", () => {
  expect([...ACTIVATING_POWERS].sort()).toEqual(["attack", "defense", "recover", "thwart"]);
});

describe("an activation that does not happen leaves the card", () => {
  it("a stunned hero's attack, a stunned and a confused enemy's activation", () => {
    const t = table();
    const hero = run(holding(t.state, t.hero, { stunned: 1, empowered: 1 }), [attack(t)]);
    expect(damage(hero.state, t.villain)).toBe(0);
    expect(held(hero.state, t.hero)).toEqual({ weakened: 0, empowered: 1 });
    const foe = run(holding(t.state, t.villain, { stunned: 1, weakened: 1 }), [endTurn]);
    expect(damage(foe.state, t.hero)).toBe(0);
    expect(held(foe.state, t.villain)).toEqual({ weakened: 1, empowered: 0 });
    const ego = table([], "alterEgo");
    const confused = run(holding(ego.state, ego.villain, { confused: 1, weakened: 1 }), [endTurn]);
    expect(held(confused.state, ego.villain)).toEqual({ weakened: 1, empowered: 0 });
  });

  it("an enemy that cannot activate, or whose ATK is printed '—'", () => {
    const t = table(["pacified"]);
    const pacified = run(holding(t.state, t.villain, { weakened: 1 }), [endTurn]);
    expect(held(pacified.state, t.villain)).toEqual({ weakened: 1, empowered: 0 });
    const plain = table();
    const idle = minionEngagedWith(plain.state, IDLE.id);
    const dashed = run(holding(idle.state, idle.id, { empowered: 1 }), [endTurn]);
    expect(damage(dashed.state, plain.hero)).toBe(2);
    expect(held(dashed.state, idle.id)).toEqual({ weakened: 0, empowered: 1 });
  });

  it("an attack a 'would' interrupt replaces", () => {
    const t = table(["wouldYours"]);
    const after = run(holding(t.state, t.hero, { empowered: 1 }), [attack(t)]);
    expect(damage(after.state, t.villain)).toBe(0);
    expect(held(after.state, t.hero)).toEqual({ weakened: 0, empowered: 1 });
  });
});

describe("the activation's interrupt window", () => {
  it("cancelled there, the activation had begun: the card is spent", () => {
    const yours = table(["cancelYours"]);
    const hero = run(holding(yours.state, yours.hero, { empowered: 1 }), [attack(yours)]);
    expect(damage(hero.state, yours.villain)).toBe(0);
    expect(held(hero.state, yours.hero)).toEqual(NONE);
    const its = table(["cancelIts"]);
    const foe = run(holding(its.state, its.villain, { weakened: 1 }), [endTurn]);
    expect(damage(foe.state, its.hero)).toBe(0);
    expect(held(foe.state, its.villain)).toEqual(NONE);
  });

  // `GIVEN_UNDER_WAY_WAITS` (`statuses.ts`) has the sources.
  it("a card given there waits for the next activation: an attack, an enemy's attack and a basic defense", () => {
    for (const card of ["empowerYours", "empowerUse"] as const) {
      const yours = table([card]);
      const hero = run(yours.state, [attack(yours)]);
      expect(damage(hero.state, yours.villain)).toBe(2);
      expect(held(hero.state, yours.hero)).toEqual({ weakened: 0, empowered: 1 });
    }
    const its = table(["weakenIts"]);
    const foe = run(its.state, [endTurn]);
    expect(damage(foe.state, its.hero)).toBe(2);
    expect(held(foe.state, its.villain)).toEqual({ weakened: 1, empowered: 0 });
    // "When you use your basic defense" and "when you defend".
    for (const card of ["empowerDefense", "empowerDefended"] as const) {
      const defense = table([card]);
      const strong = holding(defense.state, defense.villain, { empowered: 1 });
      const defended = run(strong, [endTurn], defense.hero);
      // ATK 2 + 1 against DEF 2.
      expect(damage(defended.state, defense.hero)).toBe(1);
      expect(held(defended.state, defense.hero)).toEqual({ weakened: 0, empowered: 1 });
    }
    // Made the defender by a "(defense)" ability first, so only the basic defense itself is announced.
    const twice = table(["labeledDefense", "empowerDefense"]);
    const both = run(holding(twice.state, twice.villain, { empowered: 1 }), [endTurn], twice.hero);
    expect(countersOn(both.state, SUPPORTS.labeledDefense)).toEqual({ blocked: 1 });
    expect(damage(both.state, twice.hero)).toBe(1);
    expect(held(both.state, twice.hero)).toEqual({ weakened: 0, empowered: 1 });
  });

  it("a card given by a 'would' interrupt, before the activation is initiated, changes it", () => {
    const yours = table(["empowerWould"]);
    const hero = run(yours.state, [attack(yours)]);
    expect(damage(hero.state, yours.villain)).toBe(3);
    expect(held(hero.state, yours.hero)).toEqual(NONE);
  });

  it("a rule that keeps giving it gives one card an activation, not two to the one it refilled during", () => {
    const t = table(["keepsWeak"]);
    const after = run(t.state, [attack(t)]);
    expect(damage(after.state, t.villain)).toBe(1);
    expect(held(after.state, t.hero)).toEqual({ weakened: 1, empowered: 0 });
  });

  it("a card given in response waits for the next activation", () => {
    const yours = table(["empowerAfter"]);
    const hero = run(yours.state, [attack(yours)]);
    expect(damage(hero.state, yours.villain)).toBe(2);
    expect(held(hero.state, yours.hero)).toEqual({ weakened: 0, empowered: 1 });
    const its = table(["weakenAfter"]);
    const foe = run(its.state, [endTurn]);
    expect(damage(foe.state, its.hero)).toBe(2);
    expect(held(foe.state, its.villain)).toEqual({ weakened: 1, empowered: 0 });
  });

  it("so does one given by a boost card the power itself turns up, the window being over", () => {
    const t = table(["boosted"]);
    const after = run(onTopOfEncounterDeck(t.state, CHEER.id), [attack(t)]);
    expect(damage(after.state, t.villain)).toBe(2);
    expect(held(after.state, t.hero)).toEqual({ weakened: 0, empowered: 1 });
  });
});

describe("the change is a modifier to the activation", () => {
  it("summed with the others, then stopped at 0 (RRG 1.8 'Modifiers', p. 29)", () => {
    // Every stat of the hero is at -3: 2 - 3 + 1 is still 0, and REC 3 - 3 + 1 is 1.
    const t = table(["frail"]);
    const on = holding(t.state, t.hero, { empowered: 1 });
    expect(damage(run(on, [attack(t)]).state, t.villain)).toBe(0);
    expect(mainThreat(run(on, [thwart(t)]).state)).toBe(10);
    expect(damage(run(on, [endTurn], t.hero).state, t.hero)).toBe(2);
    const ego = table(["frail"], "alterEgo");
    const hurt = patch(holding(ego.state, ego.hero, { empowered: 1 }), ego.hero, { damage: 8 });
    expect(damage(run(hurt, [recover]).state, ego.hero)).toBe(7);
    // A weakened minion of ATK 1 attacks for 0.
    const plain = table();
    const thug = minionEngagedWith(plain.state, THUG.id);
    expect(damage(run(holding(thug.state, thug.id, { weakened: 1 }), [endTurn]).state, plain.hero)).toBe(2);
  });

  it("goes with the stat powering the use when a card changes it, or uses another in its place", () => {
    const thw = table(["useThw"]);
    expect(damage(run(holding(thw.state, thw.hero, { empowered: 1 }), [attack(thw)]).state, thw.villain)).toBe(3);
    const atk = table(["defendWithAtk"]);
    const strong = holding(holding(atk.state, atk.villain, { empowered: 1 }), atk.hero, { weakened: 1 });
    // ATK 3 against the hero's ATK 2 - 1 as its defense.
    expect(damage(run(strong, [endTurn], atk.hero).state, atk.hero)).toBe(2);
    const def = table(["thwByDef"]);
    expect(mainThreat(run(holding(def.state, def.hero, { empowered: 1 }), [thwart(def)]).state)).toBe(7);
  });
});

describe("what a client shows is what the use comes to, the change summed before the floor, doubling and cap", () => {
  it.each([
    ["frail", "empowered", 0, 0],
    ["doubled", "empowered", 6, 6],
    ["doubled", "weakened", 2, 2],
    ["capped", "empowered", 2, 3],
    ["thwByDef", "empowered", 3, 3],
  ] as const)("%s, %s: attack %i, thwart %i", (name, status, atk, thw) => {
    const t = table([name]);
    const on = holding(t.state, t.hero, { [status]: 1 });
    const shown = (power: "attack" | "thwart", targetInstanceId: InstanceId) =>
      basicPowerStatOf(on, deps, P1, { characterInstanceId: t.hero, power, targetInstanceId, useAtk: false }).value;
    expect(shown("attack", t.villain)).toBe(atk);
    expect(damage(run(on, [attack(t)]).state, t.villain)).toBe(atk);
    expect(shown("thwart", t.state.mainScheme.instanceId)).toBe(thw);
    expect(mainThreat(run(on, [thwart(t)]).state)).toBe(10 - thw);
  });

  it.each([
    ["frail", "empowered", 0],
    ["doubled", "weakened", 2],
  ] as const)("%s, %s: a defense of an enemy's and of a friendly character's attack, %i", (name, status, def) => {
    const t = table([name]);
    const on = holding(holding(t.state, t.villain, { empowered: 1 }), t.hero, { [status]: 1 });
    const rivals = giveCard(on, P1, RIVALS.id);
    const play: Command = {
      type: "playCard",
      playerId: P1,
      cardInstanceId: rivals.id,
      payment: [],
      attachToInstanceId: null,
    };
    for (const [state, command, atk] of [
      [on, endTurn, 3],
      [rivals.state, play, 2],
    ] as const) {
      const shown: number[] = [];
      const after = run(state, [command], t.hero, (s) => {
        const option = defendPreview(s, deps)?.find((o) => o.defenderInstanceId === t.hero);
        if (option) shown.push(option.defenseReduction, ...option.bands.map((band) => band.damageTaken));
      });
      const taken = Math.max(0, atk - def);
      expect(shown).toEqual([def, taken]);
      expect(damage(after.state, t.hero)).toBe(taken);
    }
  });
});

describe("the change is for its own activation, never one nested in it", () => {
  it.each(["againAfter", "againBefore"] as const)("another basic attack made during it (%s)", (name) => {
    const t = table([name]);
    expect(damage(run(t.state, [attack(t)]).state, t.villain)).toBe(4);
    expect(damage(run(holding(t.state, t.hero, { empowered: 1 }), [attack(t)]).state, t.villain)).toBe(5);
    expect(damage(run(holding(t.state, t.hero, { weakened: 1 }), [attack(t)]).state, t.villain)).toBe(3);
  });

  it("another defense, of an attack made in response to the first", () => {
    const t = table(["provokeAfter"]);
    const taken = (statuses: Partial<StatusCounts>) =>
      damage(run(holding(t.state, t.hero, statuses), [endTurn], t.hero).state, t.hero);
    // ATK 2 against DEF 2 twice; weakened, DEF 1 then 2.
    expect(taken({})).toBe(0);
    expect(taken({ weakened: 1 })).toBe(1);
  });

  it.each(["punchBack", "attackBack", "burn"] as const)(
    "an attack by an ability dealing damage equal to ATK (%s)",
    (name) => {
      const t = table([name]);
      expect(damage(run(holding(t.state, t.hero, { empowered: 1 }), [attack(t)]).state, t.villain)).toBe(5);
    },
  );

  it("an unlabeled response to the attack still reads it", () => {
    const t = table(["sting"]);
    expect(damage(run(holding(t.state, t.hero, { empowered: 1 }), [attack(t)]).state, t.villain)).toBe(6);
  });

  it("nor is it moved when the nested attack is made with another stat", () => {
    const t = table(["againBefore", "useThwOnce"]);
    // The nested attack deals THW 2, the outer one ATK 2 + 1.
    expect(damage(run(holding(t.state, t.hero, { empowered: 1 }), [attack(t)]).state, t.villain)).toBe(5);
  });

  it("a defense keeps its change while a keyword's attack waits for the ability that declared the defender", () => {
    const t = table(["coveredAmbush"]);
    const after = run(holding(t.state, t.hero, { weakened: 1 }), [endTurn]);
    const taken = after.events.flatMap((e) =>
      e.type === "damageDealt" && e.targetInstanceId === t.hero ? [e.amount] : [],
    );
    // The villain's ATK 2 against the hero's ATK 2 - 1, then the minion's 3.
    expect(taken.slice(0, 2)).toEqual([1, 3]);
    expect(held(after.state, t.hero)).toEqual(NONE);
  });

  it("a divided thwart's shares are one use: its bonus counts through each of them", () => {
    const t = table(["echoOnSide"]);
    const side = encounterCardInVillainArea(t.state, SIDE.id, 6);
    const kicked = playFree(side.state, deps, KICK.id);
    const divide = [
      { targetInstanceId: side.id, amount: 1 },
      { targetInstanceId: t.state.mainScheme.instanceId, amount: 2 },
    ];
    const thwarted = run(kicked.state, [
      { type: "basicThwart", playerId: P1, thwarterInstanceId: t.ally, schemeInstanceId: side.id, divide },
    ]);
    expect(damage(thwarted.state, t.villain)).toBe(3);
  });

  it("nor does '+1 to that power for this use' (modifyBasicPower) reach a nested attack", () => {
    for (const name of ["againAfter", "againBefore"] as const) {
      const t = table(["plusOne", name]);
      expect(damage(run(t.state, [attack(t)]).state, t.villain), name).toBe(5);
    }
  });
});

describe("a divided basic power is one activation", () => {
  const split = (t: Table, minion: InstanceId): Command => ({
    type: "basicAttack",
    playerId: P1,
    attackerInstanceId: t.ally,
    targetInstanceId: t.villain,
    divide: [
      { targetInstanceId: t.villain, amount: 1 },
      { targetInstanceId: minion, amount: 1 },
    ],
  });
  const dealt = (supports: readonly SupportName[], statuses: Partial<StatusCounts>) => {
    const t = table(supports);
    const thug = minionEngagedWith(t.state, THUG.id);
    const after = run(holding(thug.state, t.ally, statuses), [split(t, thug.id)]).state;
    return { damage: [damage(after, t.villain), damage(after, thug.id)], held: held(after, t.ally) };
  };

  it("an attack's change counts through its later shares", () => {
    // ATK 3 divided, and 3 more as the second share is made.
    const { damage: taken } = dealt(["echoOnMinion"], { empowered: 1 });
    expect(taken[0]! + taken[1]!).toBe(6);
  });

  it("an attack whose first share is cancelled spends no card given since", () => {
    expect(dealt(["cancelOnVillain"], {})).toEqual({ damage: [0, 1], held: { weakened: 0, empowered: 1 } });
    // Given before the second share's own "would" interrupts are done: still the same activation.
    expect(dealt(["cancelOnVillainOnly", "empowerWouldOnMinion"], {})).toEqual({
      damage: [0, 1],
      held: { weakened: 0, empowered: 1 },
    });
  });

  it("nor a second card, once it spent one on the cancelled share", () => {
    expect(dealt(["cancelOnVillain"], { empowered: 1 })).toEqual({
      damage: [0, 1],
      held: { weakened: 0, empowered: 1 },
    });
  });

  it("but begins with the second share when a 'would' interrupt replaced the first", () => {
    expect(dealt(["replaceOnVillain"], { empowered: 1 }).held).toEqual(NONE);
  });

  it("the change is on the thwart's share that resolves first", () => {
    const t = table();
    const side = encounterCardInVillainArea(t.state, SIDE.id, 6);
    const divided: Command = {
      type: "basicThwart",
      playerId: P1,
      thwarterInstanceId: t.ally,
      schemeInstanceId: side.id,
      divide: [
        { targetInstanceId: side.id, amount: 1 },
        { targetInstanceId: t.state.mainScheme.instanceId, amount: 1 },
      ],
    };
    const threats = (statuses: Partial<StatusCounts>) => {
      const after = run(holding(side.state, t.ally, statuses), [divided]).state;
      expect(held(after, t.ally)).toEqual(NONE);
      return [mustInstance(after, side.id).threat, mainThreat(after)];
    };
    expect(threats({ empowered: 1 })).toEqual([4, 9]);
    expect(threats({ weakened: 1 })).toEqual([6, 9]);
  });

  it("a thwart's turn passes on when its first share does not begin, and is over when it was cancelled later", () => {
    const thwarted = (name: SupportName, statuses: Partial<StatusCounts>, ...others: readonly SupportName[]) => {
      const t = table([name, ...others]);
      const side = encounterCardInVillainArea(t.state, SIDE.id, 6);
      const after = run(holding(side.state, t.ally, statuses), [
        {
          type: "basicThwart",
          playerId: P1,
          thwarterInstanceId: t.ally,
          schemeInstanceId: side.id,
          divide: [
            { targetInstanceId: side.id, amount: 1 },
            { targetInstanceId: t.state.mainScheme.instanceId, amount: 1 },
          ],
        },
      ]).state;
      return { threat: [mustInstance(after, side.id).threat, mainThreat(after)], held: held(after, t.ally) };
    };
    expect(thwarted("replaceOnSide", {})).toEqual({ threat: [6, 9], held: NONE });
    expect(thwarted("replaceOnSide", { empowered: 1 })).toEqual({ threat: [6, 8], held: NONE });
    expect(thwarted("replaceOnSide", { weakened: 1 })).toEqual({ threat: [6, 10], held: NONE });
    // Begun, then cancelled: the card held was spent on it, and the one given meanwhile waits.
    const waiting = { weakened: 0, empowered: 1 };
    expect(thwarted("cancelOnSide", { empowered: 1 })).toEqual({ threat: [6, 9], held: waiting });
    expect(thwarted("cancelOnSide", {})).toEqual({ threat: [6, 9], held: waiting });
    // Given before the second share's own "would" interrupts are done: still the same activation.
    expect(thwarted("cancelOnSideOnly", {}, "empowerWouldOnMain")).toEqual({ threat: [6, 9], held: waiting });
  });

  it("a divided attack deals its changed ATK in all", () => {
    const t = table();
    const thug = minionEngagedWith(t.state, THUG.id);
    const divided: Command = {
      ...attack(t, t.ally),
      divide: [
        { targetInstanceId: t.villain, amount: 1 },
        { targetInstanceId: thug.id, amount: 1 },
      ],
    } as Command;
    const after = run(holding(thug.state, t.ally, { empowered: 1 }), [divided]).state;
    expect(damage(after, t.villain) + damage(after, thug.id)).toBe(3);
    expect(held(after, t.ally)).toEqual(NONE);
  });
});

describe("a card given while a divided power's later shares resolve waits for the next activation", () => {
  it("a thwart's, given in response to its first share", () => {
    const t = table(["empowerOnSide"]);
    const side = encounterCardInVillainArea(t.state, SIDE.id, 6);
    const after = run(side.state, [
      {
        type: "basicThwart",
        playerId: P1,
        thwarterInstanceId: t.ally,
        schemeInstanceId: side.id,
        divide: [
          { targetInstanceId: side.id, amount: 1 },
          { targetInstanceId: t.state.mainScheme.instanceId, amount: 1 },
        ],
      },
    ]).state;
    expect([mustInstance(after, side.id).threat, mainThreat(after)]).toEqual([5, 9]);
    expect(held(after, t.ally)).toEqual({ weakened: 0, empowered: 1 });
  });

  it("an attack's, given in its second share's window", () => {
    const t = table(["empowerOnMinion"]);
    const thug = minionEngagedWith(t.state, THUG.id);
    const after = run(thug.state, [
      {
        type: "basicAttack",
        playerId: P1,
        attackerInstanceId: t.ally,
        targetInstanceId: t.villain,
        divide: [
          { targetInstanceId: t.villain, amount: 1 },
          { targetInstanceId: thug.id, amount: 1 },
        ],
      },
    ]).state;
    expect([damage(after, t.villain), damage(after, thug.id)]).toEqual([1, 1]);
    expect(held(after, t.ally)).toEqual({ weakened: 0, empowered: 1 });
  });
});

describe("weakened against empowered", () => {
  it.each([
    [WEAKEN, "weakened", "empowered"],
    [EMPOWER, "empowered", "weakened"],
  ] as const)("%o: the card held is discarded and none is placed", (card, given, opposite) => {
    const t = table(["heard"]);
    const after = playFree(holding(t.state, t.hero, { [opposite]: 1 }), deps, card.id);
    expect(held(after.state, t.hero)).toEqual(NONE);
    expect(after.events.filter((e) => e.type === "statusGiven")).toEqual([]);
    expect(removed(after.events)).toEqual([
      { type: "statusRemoved", instanceId: t.hero, status: opposite, reason: "opposed", insteadOf: given },
    ]);
    // The discard is announced, so an ability can answer it.
    expect(countersOn(after.state, SUPPORTS.heard)).toEqual({ heard: 1 });
    // With no opposite, the card is given as any status card is.
    expect(held(playFree(t.state, deps, card.id).state, t.hero)).toEqual({ ...NONE, [given]: 1 });
  });

  it("a cost that gives one cannot be paid by a character holding the opposite", () => {
    const t = table(["costly"]);
    const source = mustPlayer(t.state, P1).playArea.find(
      (id) => mustInstance(t.state, id).cardId === SUPPORTS.costly.id,
    )!;
    const use: Command = {
      type: "useAbility",
      playerId: P1,
      cardInstanceId: source,
      abilityId: SUPPORTS.costly.abilities[0]!.id,
      payment: [],
    } as unknown as Command;
    expect(applyCommand(t.state, use, deps).ok).toBe(true);
    expect(applyCommand(holding(t.state, t.hero, { empowered: 1 }), use, deps).ok).toBe(false);
  });

  it("a rule that keeps giving it takes the opposite away, then gives its own", () => {
    const t = table(["keepsWeak"]);
    const after = run(holding(t.state, t.hero, { empowered: 1 }), [thwart(t, t.ally)]);
    expect(held(after.state, t.hero)).toEqual({ weakened: 1, empowered: 0 });
  });

  it("two rules keeping a character both do not trade cards without end: the first holds", () => {
    const t = table(["keepsWeak", "keepsStrong", "heard"]);
    const after = run(t.state, [thwart(t, t.ally)]);
    expect(held(after.state, t.hero)).toEqual({ weakened: 1, empowered: 0 });
    expect(after.events.filter((e) => e.type === "statusGiven")).toHaveLength(1);
  });

  it("a rule keeping a card the character cannot have keeps nothing, so the other one applies", () => {
    const t = table(["neverWeak", "keepsWeak", "keepsStrong"]);
    expect(held(run(t.state, [thwart(t, t.ally)]).state, t.hero)).toEqual({ weakened: 0, empowered: 1 });
  });

  it("the one that applied first holds after its card is spent, whatever order the two cards are in play", () => {
    for (const [first, second, kept] of [
      ["keepsWeak", "keepsStrong", "weakened"],
      ["keepsStrong", "keepsWeak", "empowered"],
    ] as const) {
      const t = table([first]);
      const alone = run(t.state, [thwart(t, t.ally)]).state;
      const later = playerCardIntoPlay(alone, SUPPORTS[second].id);
      // The newcomer ahead of it in play, so its rule is read first.
      const swapped = {
        ...later.state,
        players: later.state.players.map((p) => ({
          ...p,
          playArea: [later.id, ...p.playArea.filter((id) => id !== later.id)],
        })),
      };
      const after = run(swapped, [attack(t)]).state;
      expect(held(after, t.hero)).toEqual({ ...NONE, [kept]: 1 });
      // Once the first leaves play, the other applies.
      const gone = {
        ...after,
        players: after.players.map((p) => ({
          ...p,
          playArea: p.playArea.filter((id) => mustInstance(after, id).cardId !== SUPPORTS[first].id),
        })),
      };
      const other = kept === "weakened" ? "empowered" : "weakened";
      expect(held(run(patch(gone, t.ally, { exhausted: false }), [attack(t, t.ally)]).state, t.hero)).toEqual({
        ...NONE,
        [other]: 1,
      });
    }
  });

  it("a manual adjustment does the same, and gives or removes either", () => {
    const t = table();
    const adjust = (state: GameState, status: StatusName, present: boolean) => {
      const result = applyCommand(
        state,
        { type: "adjust", playerId: P1, adjustment: { kind: "status", instanceId: t.hero, status, present } },
        deps,
      );
      if (!result.ok) throw new Error(result.error.message);
      return result.state;
    };
    const weak = adjust(t.state, "weakened", true);
    expect(held(weak, t.hero)).toEqual({ weakened: 1, empowered: 0 });
    expect(held(adjust(weak, "empowered", true), t.hero)).toEqual(NONE);
    expect(held(adjust(weak, "weakened", false), t.hero)).toEqual(NONE);
  });
});

it("steady and stalwart name neither: one card of each at most, active with one", () => {
  const t = table();
  for (const card of [STEADY, STALWART]) {
    const friend = playerCardIntoPlay(t.state, card.id);
    for (const [status, bonus] of BOTH) {
      expect(canTakeStatus(friend.state, friend.id, status, deps)).toBe(true);
      const on = holding(friend.state, friend.id, { [status]: 1 });
      expect(canTakeStatus(on, friend.id, status, deps)).toBe(false);
      expect(statusActive(on, friend.id, status, deps)).toBe(true);
      expect(damage(run(on, [attack(t, friend.id)]).state, t.villain)).toBe(1 + bonus);
    }
  }
});

describe("like every status card, they stay through a change of form or stage and go as the card leaves play", () => {
  const all: StatusCounts = { stunned: 1, confused: 1, tough: 1, weakened: 1 };

  it("the identity's change of form", () => {
    const t = table([], "alterEgo");
    const after = run(holding(t.state, t.hero, all), [{ type: "changeForm", playerId: P1 }]).state;
    expect(mustPlayer(after, P1).identity.form).toBe("hero");
    expect(mustInstance(after, t.hero).statuses).toEqual(all);
  });

  it("the villain's next stage", () => {
    const t = table();
    const on = { stunned: 1, confused: 1, tough: 0, empowered: 1 };
    const after = playFree(holding(t.state, t.villain, on), deps, FLOOR_IT.id);
    expect(after.events.some((e) => e.type === "villainStageAdvanced")).toBe(true);
    expect(mustInstance(after.state, t.villain).statuses).toEqual(on);
  });

  it("an ally defeated while holding one", () => {
    const t = table();
    const dying = patch(holding(t.state, t.ally, { weakened: 1 }), t.ally, { damage: 8 });
    const after = run(dying, [endTurn], t.ally).state;
    expect(mustPlayer(after, P1).discard).toContain(t.ally);
    expect(mustInstance(after, t.ally).statuses).toEqual(NO_STATUSES);
  });
});

describe("games without such a pack", () => {
  it("carry no count of the new cards, before, during or after a round", () => {
    const t = table();
    const after = run(t.state, [attack(t), endTurn]).state;
    for (const instance of Object.values(after.instances)) {
      expect(Object.keys(instance.statuses).sort()).toEqual(["confused", "stunned", "tough"]);
    }
  });

  it("an older save, with three counts, loads and can be given one", () => {
    const t = table();
    const saved = JSON.parse(JSON.stringify(t.state)) as GameState;
    expect(mustInstance(saved, t.hero).statuses).toEqual({ stunned: 0, confused: 0, tough: 0 });
    for (const status of STATUS_NAMES) expect(canTakeStatus(saved, t.hero, status, deps)).toBe(true);
    const given = playFree(saved, deps, EMPOWER.id).state;
    expect(mustInstance(given, t.hero).statuses).toEqual({ stunned: 0, confused: 0, tough: 0, empowered: 1 });
    // And back through a save with the card on.
    const reloaded = JSON.parse(JSON.stringify(given)) as GameState;
    expect(damage(run(reloaded, [attack(t)]).state, t.villain)).toBe(3);
  });
});
