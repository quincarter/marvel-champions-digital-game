/**
 * Issue #1208: a delayed effect tied to the card a payment is for (`EffectSpec afterThatCardPlayed`, `LastingDuration
 * endOfCardPlay`). Synthetic cards in the shape of Magic and Technology (community pack `infamous-iron-man`): "Hero
 * Response: After you use this card to pay for an upgrade or event, place 1 all-purpose counter on each Tech upgrade you
 * control", with the pack author's ruling that the counters go on once the paid card has been played, so a Tech upgrade
 * it paid for gets one too.
 *
 * Sources: RRG 1.8 "Initiating Abilities" (p. 24): the cost is paid (step 5) before the card resolves or enters play
 * (steps 6, 7), so the payment's response resolves first and can only defer its effect. "Delayed Effect" (p. 16): the
 * deferred effect resolves at its timing point, here the end of that card's play. "Cancel" (p. 11): a canceled card
 * never resolves (an event) or enters play (any other card), so there is no "after it is played" for it to wait on.
 */

import { trait, type CardId } from "@mc/content";
import { describe, expect, it } from "vitest";
import type { AbilityDefinition } from "./abilities.js";
import { applyCommand, type CommandResult } from "./engine.js";
import type { Command, Payment } from "./commands.js";
import type { GameEvent } from "./events.js";
import type { InstanceId, PlayerId } from "./ids.js";
import { replay, startSession } from "./engine.js";
import { mustInstance } from "./query.js";
import { cardsInPlay } from "./select.js";
import type { EffectSpec } from "./spec.js";
import type { GameState } from "./state.js";
import { depsOf, stubAbility } from "./testing/abilities.js";
import { driveSession } from "./testing/drive.js";
import { stubEvent, stubResource, stubSupport, stubUpgrade } from "./testing/fixtures.js";
import { defaultPick, giveCards } from "./testing/scenario.js";
import { gameAtFirstTurn, P1, playerCardIntoPlay } from "./testing/wave3.js";

const def = (definition: AbilityDefinition) => definition;
const TECH = trait("TECH");
const hitVillain = (n: number): EffectSpec => ({
  kind: "dealDamage",
  target: { kind: "villain" },
  amount: { kind: "const", value: n },
});
const counterOnEachTech: EffectSpec = {
  kind: "addCounters",
  counterType: "allPurpose",
  amount: { kind: "const", value: 1 },
  target: { kind: "each", query: { categories: ["upgrade"], trait: TECH, controller: "you" } },
};
const spentOnUpgradeOrEvent = {
  on: "resourcesSpent",
  selfIs: "source",
  playerIs: "controller",
  targetIs: { categories: ["upgrade", "event"] },
  eventIs: { purpose: "playCard" },
} as const;

/** Magic and Technology's shape: tied to the card paid for. */
const MAGIC_RESPONSE = stubAbility(
  "magic.response",
  def({
    trigger: { kind: "response", forced: false, on: spentOnUpgradeOrEvent },
    effects: [{ kind: "afterThatCardPlayed", card: { kind: "eventTarget" }, effects: [counterOnEachTech] }],
  }),
);
const MAGIC = stubResource({ id: "magic", icons: 1, abilities: [MAGIC_RESPONSE.ref] });
/** The script before #1208, for contrast: "the next upgrade or event you play". */
const OLD_RESPONSE = stubAbility(
  "old.response",
  def({
    trigger: { kind: "response", forced: false, on: spentOnUpgradeOrEvent },
    effects: [
      {
        kind: "afterNextCardPlayed",
        player: { kind: "controller" },
        cardFilter: { categories: ["upgrade", "event"] },
        effects: [counterOnEachTech],
      },
    ],
  }),
);
const OLD = stubResource({ id: "old", icons: 1, abilities: [OLD_RESPONSE.ref] });
const PLAIN = stubResource({ id: "plain", icons: 1 });

const GIZMO = stubUpgrade({ id: "gizmo", cost: 1, traits: [TECH] });
const WIDGET = stubUpgrade({ id: "widget", cost: 0, traits: [TECH] });
/** Not Tech. */
const CHARM = stubUpgrade({ id: "charm", cost: 1 });
/** "Play a Tech upgrade from your hand, ignoring its cost. Deal 1 damage to the villain." A play nested in this one. */
const TINKER_ACTION = stubAbility(
  "tinker.action",
  def({
    trigger: { kind: "action" },
    effects: [
      {
        kind: "playFromHand",
        player: { kind: "controller" },
        ignoreCost: true,
        filter: { categories: ["upgrade"], trait: TECH },
      },
      hitVillain(1),
    ],
  }),
);
const TINKER = stubEvent({ id: "tinker", cost: 1, abilities: [TINKER_ACTION.ref] });
const BOOM_ACTION = stubAbility("boom.action", def({ trigger: { kind: "action" }, effects: [hitVillain(2)] }));
const BOOM = stubEvent({ id: "boom", cost: 1, abilities: [BOOM_ACTION.ref] });

/** "Forced Interrupt: When you play an upgrade or event, cancel its effects and discard it. Then, discard this card." */
const COUNTER_INTERRUPT = stubAbility(
  "counter.interrupt",
  def({
    trigger: {
      kind: "interrupt",
      forced: true,
      on: { on: "cardBeingPlayed", playerIs: "controller", targetIs: { categories: ["upgrade", "event"] } },
    },
    effects: [{ kind: "cancelTriggeringEvent" }, { kind: "discardFromPlay", target: { kind: "self" } }],
  }),
);
const COUNTER = stubSupport({ id: "counter", cost: 0, abilities: [COUNTER_INTERRUPT.ref] });

/**
 * "Forced Response: After you play a Tech upgrade, if it has an all-purpose counter on it, deal 5 damage to the
 * villain." Reads the paid card in the `cardPlayed` window, after the delayed effect (RRG 1.8 p. 16).
 */
const SCANNER_RESPONSE = stubAbility(
  "scanner.response",
  def({
    trigger: {
      kind: "response",
      forced: true,
      on: { on: "cardPlayed", playerIs: "controller", targetIs: { categories: ["upgrade"], trait: TECH } },
    },
    effects: [
      {
        kind: "if",
        condition: {
          kind: "compare",
          left: { kind: "counters", of: { kind: "eventTarget" }, counterType: "allPurpose" },
          op: "atLeast",
          right: { kind: "const", value: 1 },
        },
        then: [hitVillain(5)],
      },
    ],
  }),
);
const SCANNER = stubSupport({ id: "scanner", cost: 0, abilities: [SCANNER_RESPONSE.ref] });
/** "Resource: Exhaust this card → generate a [wild] resource. Once the card paid for is played, …" (slot `paidFor`). */
const REACTOR_RESOURCE = stubAbility(
  "reactor.resource",
  def({
    trigger: { kind: "resource" },
    cost: { exhaustSelf: true },
    generates: 1,
    effects: [{ kind: "afterThatCardPlayed", card: { kind: "slot", slot: "paidFor" }, effects: [counterOnEachTech] }],
  }),
);
const REACTOR = stubSupport({ id: "reactor", cost: 0, abilities: [REACTOR_RESOURCE.ref] });

/** "Response: After you play a card, draw 1 card." Optional, so the game waits at the `cardPlayed` window. */
const NOTE_RESPONSE = stubAbility(
  "note.response",
  def({
    trigger: { kind: "response", forced: false, on: { on: "cardPlayed", playerIs: "controller" } },
    effects: [{ kind: "draw", player: { kind: "controller" }, amount: { kind: "const", value: 1 } }],
  }),
);
const NOTE = stubSupport({ id: "note", cost: 0, abilities: [NOTE_RESPONSE.ref] });

const CARDS = [MAGIC, OLD, PLAIN, GIZMO, WIDGET, CHARM, TINKER, BOOM, COUNTER, SCANNER, REACTOR, NOTE];
const deps = depsOf(
  MAGIC_RESPONSE,
  OLD_RESPONSE,
  TINKER_ACTION,
  BOOM_ACTION,
  COUNTER_INTERRUPT,
  SCANNER_RESPONSE,
  REACTOR_RESOURCE,
  NOTE_RESPONSE,
);
const DECK: readonly CardId[] = CARDS.flatMap((card) => [card.id, card.id]);

const start = (): GameState => gameAtFirstTurn({ cards: CARDS, deps, deck: DECK });
const fromHand = (...ids: readonly InstanceId[]): readonly Payment[] => ids.map((id) => ({ fromHand: id }));
const play = (card: InstanceId, payment: readonly Payment[], playerId: PlayerId = P1): Command => ({
  type: "playCard",
  playerId,
  cardInstanceId: card,
  payment,
  attachToInstanceId: null,
});
/** Accepts every optional trigger offered; everything else as `defaultPick`. */
const picker = (state: GameState): readonly string[] =>
  state.pendingChoice?.prompt.kind === "chooseTriggers"
    ? state.pendingChoice.options.map((o) => o.optionId)
    : defaultPick(state);
/** Drives `commands`, and checks that replaying the session's log reaches the same state. */
function run(state: GameState, ...commands: readonly Command[]) {
  const driven = driveSession(startSession(state), deps, commands, picker);
  const replayed = replay(driven.session.log, deps);
  if (!replayed.ok) throw new Error(replayed.error.message);
  expect(replayed.state).toEqual(driven.session.state);
  return { state: driven.session.state, events: driven.events };
}

const counters = (state: GameState, id: InstanceId) => mustInstance(state, id).counters["allPurpose"] ?? 0;
const villainDamage = (state: GameState) => mustInstance(state, state.villains[0]?.instanceId as InstanceId).damage;
const index = (events: readonly GameEvent[], test: (e: GameEvent) => boolean) => events.findIndex(test);
const counterEvents = (events: readonly GameEvent[]) => events.filter((e) => e.type === "counterAdded");
/** The `cardPlayed` window of `id`'s play opening, at the end of that play. */
const playedAt = (events: readonly GameEvent[], id: InstanceId) =>
  index(events, (e) => e.type === "triggerEvent" && e.event.kind === "cardPlayed" && e.event.instanceId === id);
const tiedEffects = (state: GameState) => state.lastingEffects.filter((e) => e.duration.kind === "endOfCardPlay");

describe("#1208 afterThatCardPlayed: a delayed effect tied to the card a payment is for", () => {
  it("paying for a Tech upgrade: once it is in play, it and every other Tech upgrade you control get 1 counter", () => {
    const withWidget = playerCardIntoPlay(start(), WIDGET.id);
    const withCharm = playerCardIntoPlay(withWidget.state, CHARM.id);
    const scanned = playerCardIntoPlay(withCharm.state, SCANNER.id);
    const given = giveCards(scanned.state, P1, GIZMO.id, MAGIC.id);
    const [gizmo, magic] = given.ids as [InstanceId, InstanceId];
    const { state, events } = run(given.state, play(gizmo, fromHand(magic)));

    expect(cardsInPlay(state)).toContain(gizmo);
    expect(counters(state, gizmo)).toBe(1);
    expect(counters(state, withWidget.id)).toBe(1);
    expect(counters(state, withCharm.id)).toBe(0);
    expect(counterEvents(events)).toHaveLength(2);
    // RRG 1.8 "Delayed Effect" (p. 16): at the gizmo's `cardPlayed` timing point, before responses to it, so the
    // scanner's response already reads the counter on it.
    const played = playedAt(events, gizmo);
    expect(played).toBeGreaterThanOrEqual(0);
    expect(index(events, (e) => e.type === "counterAdded")).toBeLessThan(played);
    expect(villainDamage(state)).toBe(5);
    // Paid for plainly, the scanner finds no counter.
    const plain = giveCards(scanned.state, P1, GIZMO.id, PLAIN.id);
    const plainly = run(plain.state, play(plain.ids[0] as InstanceId, fromHand(plain.ids[1] as InstanceId)));
    expect(villainDamage(plainly.state)).toBe(0);
    expect(state.lastingEffects).toEqual([]);
    expect(events.some((e) => e.type === "lastingEffectEnded" && e.reason === "fired")).toBe(true);
  });

  it("paying for an event: the counters go on after the event has resolved", () => {
    const withWidget = playerCardIntoPlay(start(), WIDGET.id);
    const given = giveCards(withWidget.state, P1, BOOM.id, MAGIC.id);
    const [boom, magic] = given.ids as [InstanceId, InstanceId];
    const { state, events } = run(given.state, play(boom, fromHand(magic)));
    expect(villainDamage(state)).toBe(2);
    expect(counters(state, withWidget.id)).toBe(1);
    expect(index(events, (e) => e.type === "damageDealt")).toBeLessThan(
      index(events, (e) => e.type === "counterAdded"),
    );
  });

  it("a play nested in the paid card does not fire it: it fires once, after the paid card's whole play", () => {
    const withWidget = playerCardIntoPlay(start(), WIDGET.id);
    const given = giveCards(withWidget.state, P1, TINKER.id, MAGIC.id, GIZMO.id);
    const [tinker, magic, gizmo] = given.ids as [InstanceId, InstanceId, InstanceId];
    const { state, events } = run(given.state, play(tinker, fromHand(magic)));

    expect(cardsInPlay(state)).toContain(gizmo);
    expect(villainDamage(state)).toBe(1);
    // One counter each: fired once, not on the gizmo's nested play, and after the tinker's last effect.
    expect(counters(state, withWidget.id)).toBe(1);
    expect(counters(state, gizmo)).toBe(1);
    expect(counterEvents(events)).toHaveLength(2);
    const gizmoPlayed = playedAt(events, gizmo);
    const damaged = index(events, (e) => e.type === "damageDealt");
    const tinkerPlayed = playedAt(events, tinker);
    const counted = index(events, (e) => e.type === "counterAdded");
    expect(gizmoPlayed).toBeLessThan(damaged);
    expect(damaged).toBeLessThan(counted);
    expect(counted).toBeLessThan(tinkerPlayed);
  });

  it("contrast: 'the next upgrade or event you play' fires on the nested play, before the paid card has resolved", () => {
    const withWidget = playerCardIntoPlay(start(), WIDGET.id);
    const given = giveCards(withWidget.state, P1, TINKER.id, OLD.id, GIZMO.id);
    const [tinker, old] = given.ids as [InstanceId, InstanceId, InstanceId];
    const { events } = run(given.state, play(tinker, fromHand(old)));
    expect(index(events, (e) => e.type === "counterAdded")).toBeLessThan(
      index(events, (e) => e.type === "damageDealt"),
    );
  });

  it("the paid event canceled: still played (RRG 1.8 'Cancel', p. 11), so it fires once, and never on a later card", () => {
    const withWidget = playerCardIntoPlay(start(), WIDGET.id);
    const countered = playerCardIntoPlay(withWidget.state, COUNTER.id);
    const given = giveCards(countered.state, P1, BOOM.id, MAGIC.id, GIZMO.id, PLAIN.id);
    const [boom, magic, gizmo, plain] = given.ids as [InstanceId, InstanceId, InstanceId, InstanceId];
    const canceled = run(given.state, play(boom, fromHand(magic)));
    expect(villainDamage(canceled.state)).toBe(0);
    expect(counters(canceled.state, withWidget.id)).toBe(1);
    expect(canceled.state.lastingEffects).toEqual([]);

    // A later Tech upgrade paid for plainly: nothing is waiting, so no more counters.
    const later = run(canceled.state, play(gizmo, fromHand(plain)));
    expect(cardsInPlay(later.state)).toContain(gizmo);
    expect(counterEvents(later.events)).toEqual([]);
    expect(counters(later.state, withWidget.id)).toBe(1);
  });

  it("the paid upgrade canceled: it never enters play but is still played, so the Tech upgrades in play get theirs", () => {
    const withWidget = playerCardIntoPlay(start(), WIDGET.id);
    const countered = playerCardIntoPlay(withWidget.state, COUNTER.id);
    const given = giveCards(countered.state, P1, GIZMO.id, MAGIC.id);
    const [gizmo, magic] = given.ids as [InstanceId, InstanceId];
    const { state, events } = run(given.state, play(gizmo, fromHand(magic)));
    expect(cardsInPlay(state)).not.toContain(gizmo);
    expect(counterEvents(events)).toHaveLength(1);
    expect(counters(state, withWidget.id)).toBe(1);
    expect(counters(state, gizmo)).toBe(0);
    expect(state.lastingEffects).toEqual([]);
  });

  it("slot `paidFor`: a resource ability's own effects tie it to the card that resource pays for", () => {
    const withWidget = playerCardIntoPlay(start(), WIDGET.id);
    const reactor = playerCardIntoPlay(withWidget.state, REACTOR.id);
    const given = giveCards(reactor.state, P1, GIZMO.id);
    const [gizmo] = given.ids as [InstanceId];
    const viaReactor: readonly Payment[] = [
      { ability: { instanceId: reactor.id, abilityId: REACTOR_RESOURCE.ref.id } },
    ];
    const { state, events } = run(given.state, play(gizmo, viaReactor));
    expect(cardsInPlay(state)).toContain(gizmo);
    expect(counters(state, gizmo)).toBe(1);
    expect(counters(state, withWidget.id)).toBe(1);
    expect(counterEvents(events)).toHaveLength(2);
    expect(state.lastingEffects).toEqual([]);
  });

  it("is plain data: the waiting effect survives a JSON round trip mid-play and still fires on that play", () => {
    const withWidget = playerCardIntoPlay(start(), WIDGET.id);
    // Two Tech upgrades in hand, so the tinker's nested play asks which: the game pauses with the effect waiting.
    const given = giveCards(withWidget.state, P1, TINKER.id, MAGIC.id, GIZMO.id, GIZMO.id);
    const [tinker, magic] = given.ids as [InstanceId, InstanceId];
    const ok = (result: CommandResult) => {
      if (!result.ok) throw new Error(result.error.message);
      return result.state;
    };
    let state = ok(applyCommand(given.state, play(tinker, fromHand(magic)), deps));
    let roundTripped = false;
    for (let guard = 0; state.pendingChoice; guard++) {
      if (guard > 50) throw new Error("choices did not settle");
      if (!roundTripped && tiedEffects(state).length > 0) {
        expect(tiedEffects(state)[0]?.duration).toMatchObject({ kind: "endOfCardPlay", instanceId: tinker });
        state = JSON.parse(JSON.stringify(state)) as GameState;
        roundTripped = true;
      }
      const choice = state.pendingChoice;
      if (!choice) break;
      state = ok(
        applyCommand(
          state,
          {
            type: "resolveChoice",
            playerId: choice.playerId,
            choiceId: choice.choiceId,
            selectedOptionIds: picker(state),
          },
          deps,
        ),
      );
    }
    expect(roundTripped).toBe(true);
    expect(counters(state, withWidget.id)).toBe(1);
    expect(tiedEffects(state)).toEqual([]);
  });

  it("a card that is not being played ties nothing", () => {
    const loose = stubAbility(
      "loose.action",
      def({
        trigger: { kind: "action" },
        effects: [{ kind: "afterThatCardPlayed", card: { kind: "self" }, effects: [counterOnEachTech] }],
      }),
    );
    const LOOSE = stubSupport({ id: "loose", cost: 0, abilities: [loose.ref] });
    const looseDeps = depsOf(loose);
    const game = gameAtFirstTurn({ cards: [...CARDS, LOOSE], deps: looseDeps, deck: [...DECK, LOOSE.id] });
    const inPlay = playerCardIntoPlay(game, LOOSE.id);
    const used = applyCommand(
      inPlay.state,
      { type: "useAbility", playerId: P1, cardInstanceId: inPlay.id, abilityId: loose.ref.id, payment: [] },
      looseDeps,
    );
    if (!used.ok) throw new Error(used.error.message);
    expect(used.state.lastingEffects).toEqual([]);
  });

  it("a frame saved at `done` by the build that fired there (no `delayedFired`) still fires the play's waiting effects", () => {
    const noted = playerCardIntoPlay(start(), NOTE.id);
    const given = giveCards(noted.state, P1, BOOM.id, PLAIN.id);
    const [boom, plain] = given.ids as [InstanceId, InstanceId];
    const ok = (result: CommandResult) => {
      if (!result.ok) throw new Error(result.error.message);
      return result.state;
    };
    // Paused at the boom's `cardPlayed` window (the optional note response), its play frame at `done`.
    const paused = ok(applyCommand(given.state, play(boom, fromHand(plain)), deps));
    expect(paused.pendingChoice?.prompt.kind).toBe("chooseTriggers");
    const frame = paused.stack.find((f) => f.kind === "playCard" && f.instanceId === boom);
    expect(frame).toMatchObject({ stage: "done", delayedFired: true });
    // "After you play a card, deal 3 damage to the villain", waiting on this player's next card.
    const waiting = {
      kind: "delayedEffects",
      id: "l-saved",
      effects: [hitVillain(3)],
      scope: { selfInstanceId: null, controllerId: P1, vars: {}, bindings: {} },
      duration: { kind: "untilCardPlayed", playerId: P1 },
    } as const;
    const decline = (state: GameState) =>
      ok(
        applyCommand(
          state,
          {
            type: "resolveChoice",
            playerId: state.pendingChoice!.playerId,
            choiceId: state.pendingChoice!.choiceId,
            selectedOptionIds: [],
          },
          deps,
        ),
      );
    const withWaiting = (state: GameState, legacy: boolean): GameState => ({
      ...state,
      lastingEffects: [...state.lastingEffects, waiting],
      stack: state.stack.map((f) => {
        if (!legacy || f.kind !== "playCard" || f.instanceId !== boom) return f;
        const { delayedFired: _marker, ...rest } = f;
        return rest;
      }),
    });

    // The old build's save: no marker, so `done` fires it for this play.
    const legacy = decline(withWaiting(paused, true));
    expect(villainDamage(legacy) - villainDamage(paused)).toBe(3);
    expect(legacy.lastingEffects.some((e) => e.id === "l-saved")).toBe(false);

    // This build: the effects were fired at `cardPlayed`, so one made during the window waits for the next card.
    const current = decline(withWaiting(paused, false));
    expect(villainDamage(current)).toBe(villainDamage(paused));
    expect(current.lastingEffects.some((e) => e.id === "l-saved")).toBe(true);
  });
});
