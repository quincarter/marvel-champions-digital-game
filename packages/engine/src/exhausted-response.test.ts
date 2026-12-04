/**
 * Issue #1166: the `cardExhausted` trigger event and `on.exhausted`. Community pack `brainstorm-dh`, Brainstorm
 * (Valeria Richards): "Response: After you exhaust Valeria Richards, …". The event is announced when a ready card turns
 * exhausted, by a cost, a basic power or an effect, and never when nothing was exhausted.
 *
 * Sources: RRG 1.8 "Exhausted" (p. 19): an exhausted card cannot be exhausted again until it is ready. "Cost" (p. 13):
 * responses to the text before the cost arrow resolve before the text after it. A basic power's exhaust is its cost
 * ("Stun, Stunned", p. 41; "Confuse, Confused", p. 13), and its responses resolving before the power is the engine's
 * reading, by analogy with the cost arrow. "You, Your" (p. 49): `byYou` is the ability's controller exhausting it; an
 * encounter card's effect is no player's, even one attached to your hero, unless it exhausts "you" (the player resolving
 * it exhausts their identity).
 */

import { describe, expect, it } from "vitest";

import type { AbilityDefinition } from "./abilities.js";
import type { Command } from "./commands.js";
import type { GameEvent } from "./events.js";
import type { InstanceId } from "./ids.js";
import { mustInstance, mustPlayer } from "./query.js";
import { replay, startSession } from "./engine.js";
import type { GameState } from "./state.js";
import { depsOf, stubAbility } from "./testing/abilities.js";
import { driveSession } from "./testing/drive.js";
import { stubAlly, stubAttachment, stubEvent, stubSupport } from "./testing/fixtures.js";
import { defaultPick, giveCard, TREACHERY } from "./testing/scenario.js";
import {
  copiesOf,
  encounterCardInVillainArea,
  gameAtFirstTurn,
  P1,
  P2,
  playerCardIntoPlay,
  playFree,
} from "./testing/wave3.js";

const def = (definition: AbilityDefinition) => definition;
const n = (value: number) => ({ kind: "const", value }) as const;
const yourIdentity = { kind: "identityOf", player: { kind: "controller" } } as const;

/**
 * What `response(after.exhausted(YOUR_IDENTITY, { byYou: true }), …)` compiles to, made forced so the driver uses it
 * without a choice: a "seen" counter on your identity.
 */
const WATCH_RESPONSE = stubAbility(
  "watch.response",
  def({
    trigger: {
      kind: "response",
      forced: true,
      on: { on: "cardExhausted", targetIs: { categories: ["identity"], controller: "you" }, playerIs: "controller" },
    },
    effects: [{ kind: "addCounters", target: yourIdentity, counterType: "seen", amount: n(1) }],
  }),
);
const WATCH = stubSupport({ id: "watch", cost: 0, abilities: [WATCH_RESPONSE.ref] });
/** "Action: Exhaust your identity → place a 'tool' counter on your identity." */
const TOOL_ACTION = stubAbility(
  "tool.action",
  def({
    trigger: { kind: "action" },
    cost: { exhaustIdentity: true },
    effects: [{ kind: "addCounters", target: yourIdentity, counterType: "tool", amount: n(1) }],
  }),
);
const TOOL = stubSupport({ id: "tool", cost: 0, abilities: [TOOL_ACTION.ref] });
const exhaustEvent = (
  id: string,
  target: Extract<AbilityDefinition["effects"][number], { kind: "exhaust" }>["target"],
) => {
  const ability = stubAbility(
    `${id}.action`,
    def({ trigger: { kind: "action" }, effects: [{ kind: "exhaust", target }] }),
  );
  return { ability, card: stubEvent({ id, cost: 0, abilities: [ability.ref] }) };
};
/** "Exhaust your identity." */
const TIRE = exhaustEvent("tire", yourIdentity);
/** "Exhaust each other player's identity": played by P2, it exhausts P1's. */
const TIRE_OTHER = exhaustEvent("tireother", {
  kind: "each",
  query: { categories: ["identity"], controller: "other" },
});

/** As `WATCH`, for an ally you control: "After you exhaust an ally, …", a "seen" counter on your identity. */
const WATCH_ALLY_RESPONSE = stubAbility(
  "watchally.response",
  def({
    trigger: {
      kind: "response",
      forced: true,
      on: { on: "cardExhausted", targetIs: { categories: ["ally"], controller: "you" }, playerIs: "controller" },
    },
    effects: [{ kind: "addCounters", target: yourIdentity, counterType: "seen", amount: n(1) }],
  }),
);
const WATCH_ALLY = stubSupport({ id: "watchally", cost: 0, abilities: [WATCH_ALLY_RESPONSE.ref] });
const BUDDY = stubAlly({ id: "buddy", cost: 0, atk: 1, thw: 1, hp: 9 });
const GAMORA = { ...stubAlly({ id: "gamora", cost: 0, atk: 2, thw: 1, hp: 9 }), name: "Gamora" };
/** An encounter attachment on your identity: "Forced Response: After a card is played, exhaust attached identity." */
const SNARE_RESPONSE = stubAbility(
  "snare.response",
  def({
    trigger: { kind: "response", forced: true, on: { on: "cardPlayed" } },
    effects: [{ kind: "exhaust", target: { kind: "host" } }],
  }),
);
const SNARE = stubAttachment({ id: "snare", abilities: [SNARE_RESPONSE.ref] });
/** As the snare, but "exhaust you": RRG 1.8 "You, Your" (p. 49), the player resolving it exhausts their identity. */
const LASSO_RESPONSE = stubAbility(
  "lasso.response",
  def({
    trigger: { kind: "response", forced: true, on: { on: "cardPlayed" } },
    effects: [{ kind: "exhaust", target: yourIdentity }],
  }),
);
const LASSO = stubAttachment({ id: "lasso", abilities: [LASSO_RESPONSE.ref] });
const action = (id: string, effects: AbilityDefinition["effects"]) => {
  const ability = stubAbility(`${id}.action`, def({ trigger: { kind: "action" }, effects }));
  return { ability, card: stubEvent({ id, cost: 0, abilities: [ability.ref] }) };
};
/** A card to play: "Place a 'ping' counter on your identity." */
const PING = action("ping", [{ kind: "addCounters", target: yourIdentity, counterType: "ping", amount: n(1) }]);
/** "The villain attacks you." */
const ATTACK_ME = action("attackme", [
  { kind: "enemyAttack", enemies: { kind: "villain" }, against: { kind: "controller" } },
]);
/** "Gamora attacks you (without exhausting her)" (Old Rivals' shape). */
const RIVALS = action("rivals", [
  {
    kind: "friendlyCharacterAttacks",
    attacker: { kind: "each", query: { categories: ["ally"], name: "Gamora" } },
    player: { kind: "controller" },
  },
]);
/** "Interrupt: When an enemy attacks you, exhaust an ally you control and declare it the defender." */
const COVER_INTERRUPT = stubAbility(
  "cover.interrupt",
  def({
    trigger: {
      kind: "interrupt",
      forced: true,
      on: { on: "enemyAttack", playerIs: "controller", usesAttackedPlayer: true },
    },
    effects: [
      {
        kind: "declareDefender",
        character: { kind: "each", query: { categories: ["ally"], controller: "you", name: "buddy" } },
        exhaust: true,
      },
    ],
  }),
);
const COVER = stubSupport({ id: "cover", cost: 0, abilities: [COVER_INTERRUPT.ref] });

const CARDS = [
  WATCH,
  TOOL,
  TIRE.card,
  TIRE_OTHER.card,
  WATCH_ALLY,
  BUDDY,
  GAMORA,
  SNARE,
  LASSO,
  PING.card,
  ATTACK_ME.card,
  RIVALS.card,
  COVER,
];
const deps = depsOf(
  WATCH_RESPONSE,
  TOOL_ACTION,
  TIRE.ability,
  TIRE_OTHER.ability,
  WATCH_ALLY_RESPONSE,
  SNARE_RESPONSE,
  LASSO_RESPONSE,
  PING.ability,
  ATTACK_ME.ability,
  RIVALS.ability,
  COVER_INTERRUPT,
);
const identityOf = (state: GameState) => mustPlayer(state, P1).identity.instanceId;
const counter = (state: GameState, type: string) => mustInstance(state, identityOf(state)).counters[type] ?? 0;
const withIdentity = (state: GameState, patch: { damage?: number; exhausted?: boolean }): GameState => {
  const id: InstanceId = identityOf(state);
  return { ...state, instances: { ...state.instances, [id]: { ...mustInstance(state, id), ...patch } } };
};

function start(players: 1 | 2, ...supports: readonly (typeof WATCH)[]): GameState {
  let state = gameAtFirstTurn({
    cards: CARDS,
    deps,
    players,
    deck: CARDS.filter((card) => card !== SNARE && card !== LASSO).map((card) => card.id),
    encounter: [SNARE.id, LASSO.id, ...copiesOf(TREACHERY.id, 20)],
  });
  for (const support of supports) state = playerCardIntoPlay(state, support.id).state;
  return state;
}

/** Commands, settled, with the log replayed to the same state; `pick` answers the choices. */
function run(state: GameState, commands: readonly Command[], pick = defaultPick) {
  const driven = driveSession(startSession(state), deps, commands, pick);
  const replayed = replay(driven.session.log, deps);
  if (!replayed.ok) throw new Error(replayed.error.message);
  expect(replayed.state).toEqual(driven.session.state);
  return { state: driven.session.state, events: driven.events };
}

const addedAt = (events: readonly GameEvent[], type: string) =>
  events.findIndex((e) => e.type === "counterAdded" && e.counterType === type);
const exhaustTriggers = (events: readonly GameEvent[]) =>
  events.filter((e) => e.type === "triggerEvent" && e.phase === "resolved" && e.event.kind === "cardExhausted");

describe("issue #1166: `cardExhausted` and `on.exhausted`", () => {
  it("fires after an exhaust cost, before the text after the cost arrow", () => {
    const placed = playerCardIntoPlay(start(1, WATCH), TOOL.id);
    const use: Command = {
      type: "useAbility",
      playerId: P1,
      cardInstanceId: placed.id,
      abilityId: TOOL_ACTION.ref.id,
      payment: [],
    };
    const { state: after, events } = run(placed.state, [use]);
    expect(mustInstance(after, identityOf(after)).exhausted).toBe(true);
    expect(counter(after, "seen")).toBe(1);
    expect(counter(after, "tool")).toBe(1);
    expect(addedAt(events, "seen")).toBeLessThan(addedAt(events, "tool"));
  });

  it("fires after a basic recovery's exhaust, before its healing", () => {
    const state = withIdentity(start(1, WATCH), { damage: 5 });
    const { state: after, events } = run(state, [{ type: "basicRecover", playerId: P1 }]);
    expect(mustInstance(after, identityOf(after))).toMatchObject({ damage: 2, exhausted: true });
    expect(counter(after, "seen")).toBe(1);
    const healedAt = events.findIndex((e) => e.type === "damageHealed");
    expect(addedAt(events, "seen")).toBeLessThan(healedAt);
  });

  it("fires after your effect exhausts your identity", () => {
    const { state: after, events } = playFree(start(1, WATCH), deps, TIRE.card.id);
    expect(mustInstance(after, identityOf(after)).exhausted).toBe(true);
    expect(counter(after, "seen")).toBe(1);
    const [trigger] = exhaustTriggers(events);
    expect(trigger?.type === "triggerEvent" && trigger.event).toMatchObject({ playerId: P1 });
  });

  it("does not fire when nothing was exhausted: the identity was already exhausted", () => {
    const state = withIdentity(start(1, WATCH), { exhausted: true });
    const { state: after, events } = playFree(state, deps, TIRE.card.id);
    expect(counter(after, "seen")).toBe(0);
    expect(events.some((e) => e.type === "triggerEvent" && e.event.kind === "cardExhausted")).toBe(false);
  });

  it("`byYou`: another player's effect exhausting your identity does not", () => {
    const { state: after, events } = playFree(start(2, WATCH), deps, TIRE_OTHER.card.id, P2);
    expect(mustInstance(after, identityOf(after)).exhausted).toBe(true);
    expect(counter(after, "seen")).toBe(0);
    // P2 exhausted it, so the watcher could not react, and nothing was announced.
    expect(exhaustTriggers(events)).toEqual([]);
  });

  it("is not announced when no ability could react", () => {
    const state = withIdentity(start(1), { damage: 5 });
    const { events } = run(state, [{ type: "basicRecover", playerId: P1 }]);
    expect(events.some((e) => e.type === "cardExhausted")).toBe(true);
    expect(events.some((e) => e.type === "triggerEvent" && e.event.kind === "cardExhausted")).toBe(false);
  });
});

/** `state` with an encounter attachment `card` attached to P1's identity. */
function attachedToYourIdentity(state: GameState, card: typeof SNARE): GameState {
  const placed = encounterCardInVillainArea(state, card.id);
  const host = identityOf(placed.state);
  return {
    ...placed.state,
    villainArea: placed.state.villainArea.filter((id) => id !== placed.id),
    instances: {
      ...placed.state.instances,
      [placed.id]: { ...mustInstance(placed.state, placed.id), attachedTo: host },
      [host]: {
        ...mustInstance(placed.state, host),
        attachments: [...mustInstance(placed.state, host).attachments, placed.id],
      },
    },
  };
}

describe("issue #1166 review: an encounter card's exhaust is no player's", () => {
  it("an encounter attachment exhausting its attached identity does not fire `byYou`", () => {
    const state = attachedToYourIdentity(start(1, WATCH), SNARE);
    const { state: after, events } = playFree(state, deps, PING.card.id);
    expect(mustInstance(after, identityOf(after)).exhausted).toBe(true);
    expect(counter(after, "seen")).toBe(0);
    expect(exhaustTriggers(events)).toEqual([]);
  });

  it('an encounter card that exhausts "you" is you exhausting your identity: `byYou` fires', () => {
    const state = attachedToYourIdentity(start(1, WATCH), LASSO);
    const { state: after } = playFree(state, deps, PING.card.id);
    expect(mustInstance(after, identityOf(after)).exhausted).toBe(true);
    expect(counter(after, "seen")).toBe(1);
  });
});

/** P1 with BUDDY (and the given supports) in play. */
function withBuddy(...supports: readonly (typeof WATCH)[]): { state: GameState; buddy: InstanceId } {
  const placed = playerCardIntoPlay(start(1, WATCH_ALLY, ...supports), BUDDY.id);
  return { state: placed.state, buddy: placed.id };
}
const patch = (state: GameState, id: InstanceId, change: Partial<GameState["instances"][InstanceId]>): GameState => ({
  ...state,
  instances: { ...state.instances, [id]: { ...mustInstance(state, id), ...change } as never },
});
const statusOn = (state: GameState, id: InstanceId, status: "stunned" | "confused") =>
  patch(state, id, { statuses: { ...mustInstance(state, id).statuses, [status]: 1 } });
const firstAt = (events: readonly GameEvent[], test: (e: GameEvent) => boolean) => events.findIndex(test);
const damageTo = (id: InstanceId) => (e: GameEvent) => e.type === "damageDealt" && e.targetInstanceId === id;
const threatRemoved = (e: GameEvent) => e.type === "threatRemoved";
/** Plays `card` free for P1, answering a defender choice with `defender`. */
function playDefending(state: GameState, card: typeof PING.card, defender: InstanceId | null) {
  const given = giveCard(state, P1, card.id);
  const play: Command = {
    type: "playCard",
    playerId: P1,
    cardInstanceId: given.id,
    payment: [],
    attachToInstanceId: null,
  };
  return run(given.state, [play], (s) =>
    s.pendingChoice?.prompt.kind === "declareDefender" && defender ? [defender] : defaultPick(s),
  );
}

describe("issue #1166 review: a basic power's exhaust is announced before the power resolves (engine reading)", () => {
  it("basic attack: the response resolves before the attack's damage", () => {
    const { state, buddy } = withBuddy();
    const villain = state.activeVillainId;
    const attack: Command = { type: "basicAttack", playerId: P1, attackerInstanceId: buddy, targetInstanceId: villain };
    const { state: after, events } = run(state, [attack]);
    expect(counter(after, "seen")).toBe(1);
    expect(firstAt(events, damageTo(villain))).toBeGreaterThan(addedAt(events, "seen"));
  });

  it("a stunned ally's basic attack: still exhausted as its cost, so the response fires; no damage", () => {
    const { state, buddy } = withBuddy();
    const villain = state.activeVillainId;
    const attack: Command = { type: "basicAttack", playerId: P1, attackerInstanceId: buddy, targetInstanceId: villain };
    const { state: after, events } = run(statusOn(state, buddy, "stunned"), [attack]);
    expect(mustInstance(after, buddy).exhausted).toBe(true);
    expect(counter(after, "seen")).toBe(1);
    expect(firstAt(events, damageTo(villain))).toBe(-1);
  });

  it("basic thwart: the response resolves before the threat is removed", () => {
    const { state, buddy } = withBuddy();
    const scheme = state.mainScheme.instanceId;
    const thwart: Command = { type: "basicThwart", playerId: P1, thwarterInstanceId: buddy, schemeInstanceId: scheme };
    const { state: after, events } = run(patch(state, scheme, { threat: 3 }), [thwart]);
    expect(mustInstance(after, scheme).threat).toBe(2);
    expect(counter(after, "seen")).toBe(1);
    expect(firstAt(events, threatRemoved)).toBeGreaterThan(addedAt(events, "seen"));
  });

  it("a confused ally's basic thwart: the response fires; no threat removed", () => {
    const { state, buddy } = withBuddy();
    const scheme = state.mainScheme.instanceId;
    const thwart: Command = { type: "basicThwart", playerId: P1, thwarterInstanceId: buddy, schemeInstanceId: scheme };
    const confused = statusOn(patch(state, scheme, { threat: 3 }), buddy, "confused");
    const { state: after, events } = run(confused, [thwart]);
    expect(mustInstance(after, buddy).exhausted).toBe(true);
    expect(counter(after, "seen")).toBe(1);
    expect(firstAt(events, threatRemoved)).toBe(-1);
  });

  it("an ally defending an enemy attack: the response resolves before the attack's damage", () => {
    const { state, buddy } = withBuddy();
    const { state: after, events } = playDefending(state, ATTACK_ME.card, buddy);
    expect(mustInstance(after, buddy).exhausted).toBe(true);
    expect(counter(after, "seen")).toBe(1);
    expect(firstAt(events, damageTo(buddy))).toBeGreaterThan(addedAt(events, "seen"));
  });

  it("an ally defending a friendly character's attack (Old Rivals): before the attack's damage", () => {
    const { state, buddy } = withBuddy();
    const gamora = playerCardIntoPlay(state, GAMORA.id);
    const { state: after, events } = playDefending(gamora.state, RIVALS.card, buddy);
    expect(mustInstance(after, buddy).exhausted).toBe(true);
    // Gamora attacks without exhausting, so only the defender's exhaust is heard.
    expect(mustInstance(after, gamora.id).exhausted).toBe(false);
    expect(counter(after, "seen")).toBe(1);
    expect(firstAt(events, damageTo(buddy))).toBeGreaterThan(addedAt(events, "seen"));
  });

  it("an effect that exhausts an ally and declares it the defender: before the attack's damage", () => {
    const { state, buddy } = withBuddy(COVER);
    const { state: after, events } = playDefending(state, ATTACK_ME.card, null);
    expect(mustInstance(after, buddy).exhausted).toBe(true);
    expect(counter(after, "seen")).toBe(1);
    expect(firstAt(events, damageTo(buddy))).toBeGreaterThan(addedAt(events, "seen"));
  });
});
