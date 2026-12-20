/**
 * Issue #1312: "When a villain leaves play" interrupts resolve before the villain goes, with it still in play, in the
 * one interrupt window its attachments' "when this leaves play" interrupts share; its responses follow once it has gone,
 * and its leaving is announced once. A villain leaves play by a host step (`waitsForHostStep`): set aside, removed from
 * the game, or its last stage defeated while another villain remains. The interrupt is shaped like MojoMania 1B
 * (`mojo` 39025b, "Forced Interrupt: When a character flips or leaves play, …").
 *
 * Sources: RRG v1.8 "Interrupt" (p. 25), "Leaves Play" (p. 27), "Attachment" (p. 8), "Triggering Condition" (p. 45: one
 * occurrence, one interrupt window and one response window), "When Defeated Abilities" (p. 48: a defeated card leaves
 * play after its When Defeated abilities); ruling Jan 17, 2026 (1) (the "Leaves Play" clean-up happens as the card
 * leaves); ruling Sep 5, 2024 item 10 (a defeat's interrupts come before its leave-play interrupts). The cancelled
 * leavings follow an engine reading (no source covers them), noted on `villainLeavesAfterDefeat`.
 */

import { flat } from "@mc/content";
import { describe, expect, it } from "vitest";
import type { EngineDeps } from "./abilities.js";
import { replay, startSession, type GameSession } from "./engine.js";
import type { GameEvent } from "./events.js";
import type { InstanceId } from "./ids.js";
import { mustInstance, mustPlayer } from "./query.js";
import { createGame } from "./setup.js";
import type { EffectSpec, TargetRef, ValueSpec } from "./spec.js";
import type { GameState } from "./state.js";
import { depsOf, stubAbility, type StubAbility } from "./testing/abilities.js";
import { driveSession } from "./testing/drive.js";
import { stubEvent, stubSupport, stubUpgrade, stubVillain } from "./testing/fixtures.js";
import { DEFAULT_CARDS, DEFAULT_DECK, HERO, MAIN_SCHEME, seatIdentities, TREACHERY } from "./testing/scenario.js";
import { copiesOf, P1, playerCardIntoPlay, playFree } from "./testing/wave3.js";

const tracker: TargetRef = { kind: "each", query: { categories: ["support"], name: "tracker" } };
const mark = (counterType: string, amount: ValueSpec): EffectSpec => ({
  kind: "addCounters",
  target: tracker,
  counterType,
  amount,
});
const one: ValueSpec = { kind: "const", value: 1 };
const villainsInPlay: ValueSpec = { kind: "count", query: { categories: ["villain"] } };
const gadgetOnVillain: ValueSpec = {
  kind: "count",
  query: { categories: ["villain"], hasAttachment: { name: "gadget" } },
};
const villainLeaving = { on: "cardLeavesPlay", targetIs: { categories: ["villain"] } } as const;

/** "Forced Interrupt: When a villain leaves play, …": what it sees, with the villain about to go. */
const VILLAIN_INTERRUPT = stubAbility("tracker.villain-interrupt", {
  trigger: { kind: "interrupt", forced: true, on: villainLeaving },
  effects: [
    mark("villainInterrupt", one),
    mark("interruptSeesVillains", villainsInPlay),
    mark("interruptSeesGadget", gadgetOnVillain),
  ],
});
/** "Forced Response: After a villain leaves play, …": what it sees, with the villain gone. */
const VILLAIN_RESPONSE = stubAbility("tracker.villain-response", {
  trigger: { kind: "response", forced: true, on: villainLeaving },
  effects: [mark("villainResponse", one), mark("responseSeesVillains", villainsInPlay)],
});
/** "Forced Interrupt: When a villain would leave play, cancel that." */
const KEEP_VILLAIN = stubAbility("tracker.keep-villain", {
  trigger: { kind: "interrupt", forced: true, on: villainLeaving },
  effects: [mark("kept", one), { kind: "cancelTriggeringEvent" }],
});
/** "Forced Response: After a card leaves play, …" (any card). */
const ANY_RESPONSE = stubAbility("tracker.any-response", {
  trigger: { kind: "response", forced: true, on: { on: "cardLeavesPlay" } },
  effects: [mark("anyResponse", one)],
});
/** "Forced Interrupt: When [this upgrade] leaves play, …". */
const GADGET_INTERRUPT = stubAbility("gadget.interrupt", {
  trigger: { kind: "interrupt", forced: true, on: { on: "cardLeavesPlay", selfIs: "target" } },
  effects: [mark("gadgetInterrupt", one), mark("gadgetSeesVillains", villainsInPlay)],
});
/** "Interrupt: When [this upgrade] leaves play, …" (optional, so a forced interrupt in its window resolves first). */
const OPTIONAL_GADGET_INTERRUPT = stubAbility("gadget.optional-interrupt", {
  trigger: { kind: "interrupt", forced: false, on: { on: "cardLeavesPlay", selfIs: "target" } },
  effects: [mark("gadgetInterrupt", one)],
});
const GADGET = stubUpgrade({ id: "gadget", cost: 0 });
const LISTENING_GADGET = stubUpgrade({ id: "gadget", cost: 0, abilities: [GADGET_INTERRUPT.ref] });
const OPTIONAL_GADGET = stubUpgrade({ id: "gadget", cost: 0, abilities: [OPTIONAL_GADGET_INTERRUPT.ref] });

const event = (id: string, effects: readonly EffectSpec[]) => {
  const ability = stubAbility(`${id}.action`, { trigger: { kind: "action" }, effects });
  return { card: stubEvent({ id, cost: 0, abilities: [ability.ref] }), ability };
};
const SET_ASIDE = event("set-villain-aside", [{ kind: "setVillainAside", villain: { kind: "villain" } }]);
const REMOVE = event("remove-villain", [{ kind: "removeVillain", villain: { kind: "villain" } }]);
const SLAY = event("slay-villain", [
  { kind: "dealDamage", target: { kind: "villain" }, amount: { kind: "const", value: 5 } },
]);
const REMOVE_ALL = event("remove-all-villains", [
  { kind: "removeVillain", villain: { kind: "each", query: { categories: ["villain"] } } },
]);
const PLAYED = [SET_ASIDE, REMOVE, SLAY, REMOVE_ALL];

const V1 = stubVillain({ id: "v1", stages: [{ hp: flat(5), atk: 0, sch: 0 }] });
const V2 = stubVillain({ id: "v2", stages: [{ hp: flat(5), atk: 0, sch: 0 }] });

interface Table {
  readonly state: GameState;
  readonly deps: EngineDeps;
  readonly v1: InstanceId;
  readonly gadget: InstanceId;
  readonly tracker: InstanceId;
}

/** Two villains, V1 active with the gadget attached, and the tracker (with `trackerAbilities`) in P1's play area. */
function table(
  trackerAbilities: readonly StubAbility[],
  gadgetCard: typeof GADGET = GADGET,
  abilities: readonly StubAbility[] = [],
): Table {
  const TRACKER = stubSupport({ id: "tracker", cost: 0, abilities: trackerAbilities.map((a) => a.ref) });
  const deps = depsOf(...trackerAbilities, ...abilities, ...PLAYED.map((p) => p.ability));
  const identities = seatIdentities(HERO, 1);
  const created = createGame(
    {
      seed: 3,
      cards: [
        ...DEFAULT_CARDS,
        ...identities,
        V1,
        V2,
        MAIN_SCHEME,
        TREACHERY,
        gadgetCard,
        TRACKER,
        ...PLAYED.map((p) => p.card),
      ],
      villainCardId: V1.id,
      villains: [
        { villainCardId: V1.id, encounterDeck: [] },
        { villainCardId: V2.id, encounterDeck: [] },
      ],
      sharedEncounterDeck: true,
      mainSchemeCardId: MAIN_SCHEME.id,
      encounterDeck: copiesOf(TREACHERY.id, 20),
      players: identities.map((identity) => ({
        identityCardId: identity.id,
        deck: [...DEFAULT_DECK, gadgetCard.id, TRACKER.id, ...PLAYED.map((p) => p.card.id)],
      })),
    },
    deps,
  );
  if (!created.ok) throw new Error(created.error.message);
  const start = driveSession(startSession(created.state), deps).session.state;
  const placed = playerCardIntoPlay(start, TRACKER.id);
  const gadget = playerCardIntoPlay(placed.state, gadgetCard.id);
  const s = gadget.state;
  const v1 = s.villains.find((v) => v.cardId === V1.id)!.instanceId;
  // Surgery: the gadget attached to V1, the active villain.
  const state: GameState = {
    ...s,
    activeVillainId: v1,
    players: s.players.map((p) =>
      p.playerId === P1 ? { ...p, playArea: p.playArea.filter((id) => id !== gadget.id) } : p,
    ),
    instances: {
      ...s.instances,
      [gadget.id]: { ...mustInstance(s, gadget.id), attachedTo: v1 },
      [v1]: { ...mustInstance(s, v1), attachments: [gadget.id] },
    },
  };
  return { state, deps, v1, gadget: gadget.id, tracker: placed.id };
}

const marks = (state: GameState, t: Table) => mustInstance(state, t.tracker).counters;
const expectReplays = (session: GameSession, deps: EngineDeps) => {
  const replayed = replay(session.log, deps);
  if (!replayed.ok) throw new Error(replayed.error.message);
  expect(replayed.state).toEqual(session.state);
};
const index = (events: readonly GameEvent[], found: (e: GameEvent) => boolean) => events.findIndex(found);
/** V1's own leaving as announced: `<phase>:<to>`, in order. */
const leavingsOf = (events: readonly GameEvent[], id: InstanceId) =>
  events.flatMap((e) =>
    e.type === "triggerEvent" && e.event.kind === "cardLeavesPlay" && e.event.instanceId === id
      ? [`${e.phase}:${e.event.to}`]
      : [],
  );
/** The `cardLeavesPlay` windows opened at `timing`, each as its candidates' ability ids. */
const leaveWindows = (events: readonly GameEvent[], timing: "interrupt" | "response") =>
  events.flatMap((e) =>
    e.type === "windowOpened" && e.timing === timing && e.event.kind === "cardLeavesPlay"
      ? [e.candidates.map((c) => `${c.abilityId}`)]
      : [],
  );

const WAYS = [
  { how: "set aside", played: SET_ASIDE, to: "setAside", gone: "villainSetAside" },
  { how: "removed from the game", played: REMOVE, to: "removedFromGame", gone: "villainRemoved" },
  { how: "defeated", played: SLAY, to: "removedFromGame", gone: "characterDefeated" },
] as const;

describe("#1312 a villain leaving play has an interrupt window, shared with its attachments", () => {
  for (const { how, played, to, gone } of WAYS) {
    it(`a villain ${how}: the interrupt sees it in play with its attachment, the response sees it gone, one leaving`, () => {
      const t = table([VILLAIN_INTERRUPT, VILLAIN_RESPONSE], LISTENING_GADGET, [GADGET_INTERRUPT]);
      const { state, events, session } = playFree(t.state, t.deps, played.card.id);
      expect(marks(state, t)).toMatchObject({
        villainInterrupt: 1,
        interruptSeesVillains: 2,
        interruptSeesGadget: 1,
        gadgetInterrupt: 1,
        gadgetSeesVillains: 2,
        villainResponse: 1,
        responseSeesVillains: 1,
      });
      // One interrupt window for both leavings (RRG v1.8 "Triggering Condition", p. 45), in the order the first player
      // picks.
      expect(leaveWindows(events, "interrupt").map((ids) => [...ids].sort())).toEqual([
        [GADGET_INTERRUPT.ref.id, VILLAIN_INTERRUPT.ref.id].sort(),
      ]);
      expect(leaveWindows(events, "response")).toEqual([[VILLAIN_RESPONSE.ref.id]]);
      // Announced once: no second announcement for the responses only (`pendingLeftPlay`).
      expect(leavingsOf(events, t.v1)).toEqual([`initiated:${to}`, `resolved:${to}`]);
      const interruptAt = index(
        events,
        (e) => e.type === "abilityResolved" && e.abilityId === VILLAIN_INTERRUPT.ref.id,
      );
      const goneAt = index(events, (e) => e.type === gone && "instanceId" in e && e.instanceId === t.v1);
      // A defeat's own window comes first, then the leave window (RRG v1.8 p. 48; ruling Sep 5, 2024 item 10).
      if (how === "defeated") expect(goneAt).toBeLessThan(interruptAt);
      else expect(interruptAt).toBeLessThan(goneAt);
      expect(state.villains.find((v) => v.instanceId === t.v1)?.defeated).toBe(true);
      expect(mustPlayer(state, P1).discard).toContain(t.gadget);
      expect(state.pendingLeftPlay).toBeUndefined();
      expect(state.stack).toEqual([]);
      expectReplays(session, t.deps);
    });
  }

  it("an interrupt on the villain alone makes it wait; its plain attachment goes with it", () => {
    const t = table([VILLAIN_INTERRUPT, ANY_RESPONSE]);
    const { state, events, session } = playFree(t.state, t.deps, REMOVE.card.id);
    expect(marks(state, t)).toMatchObject({ villainInterrupt: 1, interruptSeesGadget: 1, anyResponse: 2 });
    expect(leaveWindows(events, "interrupt")).toEqual([[VILLAIN_INTERRUPT.ref.id]]);
    expect(leavingsOf(events, t.v1)).toEqual(["initiated:removedFromGame", "resolved:removedFromGame"]);
    expect(mustPlayer(state, P1).discard).toContain(t.gadget);
    expect(state.stack).toEqual([]);
    expectReplays(session, t.deps);
  });

  it("two villains removed by one effect: one window for both, each announced once, the removal run once", () => {
    const t = table([VILLAIN_INTERRUPT, VILLAIN_RESPONSE]);
    const { state, events, session } = playFree(t.state, t.deps, REMOVE_ALL.card.id);
    const v2 = state.villains.find((v) => v.cardId === V2.id)!.instanceId;
    // Both interrupts see both villains in play (2 + 2); the responses see none left.
    expect(marks(state, t)).toMatchObject({ villainInterrupt: 2, interruptSeesVillains: 4, villainResponse: 2 });
    expect(marks(state, t)["responseSeesVillains"]).toBeUndefined();
    expect(leaveWindows(events, "interrupt")).toHaveLength(1);
    expect(leaveWindows(events, "response")).toHaveLength(1);
    for (const id of [t.v1, v2]) {
      expect(leavingsOf(events, id)).toEqual(["initiated:removedFromGame", "resolved:removedFromGame"]);
      expect(events.filter((e) => e.type === "villainRemoved" && e.instanceId === id)).toHaveLength(1);
      expect(state.villains.find((v) => v.instanceId === id)?.defeated).toBe(true);
    }
    expect(state.stack).toEqual([]);
    expectReplays(session, t.deps);
  });

  it("a villain heard only through its attachment, the other through itself: the step still runs once for both", () => {
    // V1's gadget is heard (its frame is the window's first and carries the removal); V2's own leaving is heard.
    const V2_INTERRUPT = stubAbility("tracker.v2-interrupt", {
      trigger: { kind: "interrupt", forced: true, on: { on: "cardLeavesPlay", targetIs: { name: "v2" } } },
      effects: [mark("v2Interrupt", one), mark("interruptSeesVillains", villainsInPlay)],
    });
    const t = table([V2_INTERRUPT, ANY_RESPONSE], LISTENING_GADGET, [GADGET_INTERRUPT]);
    const { state, events, session } = playFree(t.state, t.deps, REMOVE_ALL.card.id);
    const v2 = state.villains.find((v) => v.cardId === V2.id)!.instanceId;
    expect(marks(state, t)).toMatchObject({
      gadgetInterrupt: 1,
      gadgetSeesVillains: 2,
      v2Interrupt: 1,
      interruptSeesVillains: 2,
    });
    expect(leaveWindows(events, "interrupt")).toHaveLength(1);
    expect(leavingsOf(events, v2)).toEqual(["initiated:removedFromGame", "resolved:removedFromGame"]);
    // V1's own leaving is not heard by an interrupt, but is still announced once for the any-card response.
    expect(leavingsOf(events, t.v1)).toEqual(["initiated:removedFromGame", "resolved:removedFromGame"]);
    expect(marks(state, t)["anyResponse"]).toBe(3);
    expect(events.filter((e) => e.type === "villainRemoved")).toHaveLength(2);
    expect(mustPlayer(state, P1).discard).toContain(t.gadget);
    expect(state.stack).toEqual([]);
    expectReplays(session, t.deps);
  });

  it("with only a response listening, the villain opens no interrupt window and is announced once after it goes", () => {
    const t = table([VILLAIN_RESPONSE]);
    const { state, events, session } = playFree(t.state, t.deps, REMOVE.card.id);
    expect(marks(state, t)).toMatchObject({ villainResponse: 1, responseSeesVillains: 1 });
    expect(leaveWindows(events, "interrupt")).toEqual([]);
    expect(leavingsOf(events, t.v1)).toEqual(["initiated:removedFromGame", "resolved:removedFromGame"]);
    expect(state.stack).toEqual([]);
    expectReplays(session, t.deps);
  });
});

// Engine reading, no source settles it (#1312): RRG v1.8 "Cancel" (p. 11) cancels only the leaving, as for an attachment
// (docs/phase7-wave5.md §4.1 Q53). The villain and its attachments stay in play and nothing answers a leaving.
describe("#1312 a villain's leaving cancelled by an interrupt", () => {
  for (const { how, played } of WAYS.filter((way) => way.how !== "defeated")) {
    it(`a villain ${how}: it stays in play with its attachment, and nothing answers it leaving`, () => {
      const t = table([KEEP_VILLAIN, ANY_RESPONSE]);
      const { state, events, session } = playFree(t.state, t.deps, played.card.id);
      expect(marks(state, t)["kept"]).toBe(1);
      expect(marks(state, t)["anyResponse"]).toBeUndefined();
      const villain = state.villains.find((v) => v.instanceId === t.v1);
      expect(villain?.defeated).toBe(false);
      expect(state.encounterSetAside).not.toContain(t.v1);
      expect(mustInstance(state, t.v1).attachments).toEqual([t.gadget]);
      expect(events.some((e) => e.type === "villainSetAside" || e.type === "villainRemoved")).toBe(false);
      expect(leavingsOf(events, t.v1)).toEqual([
        "initiated:" + WAYS.find((w) => w.how === how)!.to,
        "cancelled:" + WAYS.find((w) => w.how === how)!.to,
      ]);
      expect(state.stack).toEqual([]);
      expectReplays(session, t.deps);
    });
  }

  it("the villain stays, so its attachment's optional interrupt in the same window is no longer offered", () => {
    const offered = (events: readonly GameEvent[]) =>
      events.some((e) => e.type === "choiceRequested" && JSON.stringify(e).includes(OPTIONAL_GADGET_INTERRUPT.ref.id));
    // Control: with nothing cancelling, the gadget's optional interrupt is offered in the villain's window.
    const control = table([], OPTIONAL_GADGET, [OPTIONAL_GADGET_INTERRUPT]);
    expect(offered(playFree(control.state, control.deps, REMOVE.card.id).events)).toBe(true);
    const t = table([KEEP_VILLAIN], OPTIONAL_GADGET, [OPTIONAL_GADGET_INTERRUPT]);
    const { state, events, session } = playFree(t.state, t.deps, REMOVE.card.id);
    expect(marks(state, t)["kept"]).toBe(1);
    expect(offered(events)).toBe(false);
    expect(mustInstance(state, t.gadget).attachedTo).toBe(t.v1);
    expect(state.stack).toEqual([]);
    expectReplays(session, t.deps);
  });

  it("a defeated villain: the defeat stands, but it and its attachment stay in play, defeated and waiting", () => {
    const t = table([KEEP_VILLAIN, ANY_RESPONSE]);
    const { state, events, session } = playFree(t.state, t.deps, SLAY.card.id);
    expect(marks(state, t)["kept"]).toBe(1);
    expect(marks(state, t)["anyResponse"]).toBeUndefined();
    expect(events.some((e) => e.type === "characterDefeated" && e.instanceId === t.v1)).toBe(true);
    expect(state.villains.find((v) => v.instanceId === t.v1)?.leavesAfterWhenDefeated).toBe(true);
    expect(state.removedFromGame).not.toContain(t.v1);
    // The rest of the defeat happened: the active counter left it (Quin's call A, 2026-12-20).
    expect(state.activeVillainId).toBe(state.villains.find((v) => v.cardId === V2.id)!.instanceId);
    expect(mustInstance(state, t.v1).attachments).toEqual([t.gadget]);
    expect(leavingsOf(events, t.v1)).toEqual(["initiated:removedFromGame", "cancelled:removedFromGame"]);
    expect(state.stack).toEqual([]);
    expectReplays(session, t.deps);
  });
});
