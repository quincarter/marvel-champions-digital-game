/**
 * `damageDealt.frameId` (#1135): the damage a `dealDamage` event applies names that event's own frame, so a reader can
 * tell it from a nested hit on the same character. Here the window's later tier has a forced "would take damage"
 * interrupt deal 1 damage of its own to the hero (RRG 1.8 "Damage", p. 14, step 3) before the original 3 lands.
 */
import { describe, expect, it } from "vitest";
import type { EngineDeps, EventPattern } from "./abilities.js";
import { applyCommand } from "./engine.js";
import type { GameState } from "./state.js";
import { depsOf, stubAbility } from "./testing/abilities.js";
import { stubEvent, stubSupport } from "./testing/fixtures.js";
import { giveCard } from "./testing/scenario.js";
import { copiesOf, gameAtFirstTurn, P1, playerCardIntoPlay } from "./testing/wave3.js";

const n = (value: number) => ({ kind: "const", value }) as const;
const yourHero = { kind: "identityOf", player: { kind: "controller" } } as const;
/** Only damage from an event card: the nested hit (from a support) answers neither interrupt, so nothing recurses. */
const fromAnEvent: EventPattern = {
  on: "dealDamage",
  targetIs: { categories: ["identity"] },
  sourceIs: { categories: ["event"] },
};

const HIT = stubAbility("hit-3.action", {
  trigger: { kind: "action" },
  effects: [{ kind: "dealDamage", target: yourHero, amount: n(3) }],
});
/** Optional, earlier tier: opens the window so the test can read the event's frame. */
const SHIELD = stubAbility("shield.interrupt", {
  trigger: { kind: "interrupt", forced: false, wouldBeDealt: true, on: fromAnEvent },
  effects: [{ kind: "preventDamage", amount: n(2) }],
});
const JOLT = stubAbility("jolt.interrupt", {
  trigger: { kind: "interrupt", forced: true, on: fromAnEvent },
  effects: [{ kind: "dealDamage", target: yourHero, amount: n(1) }],
});
const HIT_CARD = stubEvent({ id: "hit-3", cost: 0, abilities: [HIT.ref] });
const SHIELD_CARD = stubSupport({ id: "shield", cost: 0, abilities: [SHIELD.ref] });
const JOLT_CARD = stubSupport({ id: "jolt", cost: 0, abilities: [JOLT.ref] });
const CARDS = [HIT_CARD, SHIELD_CARD, JOLT_CARD];
const deps: EngineDeps = depsOf(HIT, SHIELD, JOLT);

describe("damageDealt names the frame that applied it (#1135)", () => {
  it("the event's own damage carries its frame's id, the nested hit on the same character another", () => {
    let state: GameState = gameAtFirstTurn({
      cards: CARDS,
      deps,
      deck: [...CARDS.map((c) => c.id), ...copiesOf(HIT_CARD.id, 2)],
    });
    state = playerCardIntoPlay(state, SHIELD_CARD.id).state;
    state = playerCardIntoPlay(state, JOLT_CARD.id).state;
    const hero = state.players[0]!.identity.instanceId;
    const given = giveCard(state, P1, HIT_CARD.id);
    const played = applyCommand(
      given.state,
      { type: "playCard", playerId: P1, cardInstanceId: given.id, payment: [], attachToInstanceId: null },
      deps,
    );
    if (!played.ok) throw new Error(played.error.message);
    const choice = played.state.pendingChoice!;
    expect(choice.prompt.kind).toBe("chooseTriggers");
    const window = played.state.stack.find((f) => f.frameId === choice.frameId);
    const eventFrameId = window?.kind === "window" ? window.eventFrameId : null;
    expect(eventFrameId).not.toBeNull();

    const declined = applyCommand(
      played.state,
      { type: "resolveChoice", playerId: choice.playerId, choiceId: choice.choiceId, selectedOptionIds: [] },
      deps,
    );
    if (!declined.ok) throw new Error(declined.error.message);
    const hits = declined.events.flatMap((e) =>
      e.type === "damageDealt" && e.targetInstanceId === hero ? [{ amount: e.amount, frameId: e.frameId }] : [],
    );
    // The jolt's 1 lands first, then the original 3.
    expect(hits.map((h) => h.amount)).toEqual([1, 3]);
    expect(hits[1]!.frameId).toBe(eventFrameId);
    expect(hits[0]!.frameId).toBeDefined();
    expect(hits[0]!.frameId).not.toBe(eventFrameId);
  });
});
