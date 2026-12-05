/**
 * "Forced Response: After you discard an attachment from Doctor Doom, place 2[per_hero] threat here." (Limitless
 * Arsenal B, community pack `ff-doctor-doom-dh`; issue #1228). Doom's attachments carry "Hero Action: Spend [mental]
 * [wild] resources → discard this card." Owner ruling 2026-12-05: "you discard" is a player-caused discard. A player
 * using that action ability on the encounter card discards it (RRG 1.8 "You, Your", p. 49: "the player resolving that
 * game step or card ability performs that game function"; "Action", p. 6: players may trigger action abilities on
 * encounter cards), and so does a player card's effect; an encounter card's own effect (a When Revealed) does not.
 *
 * The side scheme has no controller, so its "you" is the player who discarded the card (`cardLeavesPlay.discardedBy`),
 * as an uncontrolled card's "you" is the player the event is about (`playerIs: "controller"`).
 *
 * Synthetic cards only.
 */

import { describe, expect, it } from "vitest";
import type { AbilityDefinition, EngineDeps, EventPattern } from "./abilities.js";
import type { Command } from "./commands.js";
import { replay } from "./engine.js";
import type { GameEvent } from "./events.js";
import type { InstanceId } from "./ids.js";
import { mustInstance, mustPlayer } from "./query.js";
import type { GameState } from "./state.js";
import { depsOf, stubAbility } from "./testing/abilities.js";
import { runCommandsPicking } from "./testing/drive.js";
import {
  stubAttachment,
  stubEvent,
  stubMinion,
  stubSideScheme,
  stubTreachery,
  stubUpgrade,
} from "./testing/fixtures.js";
import { defaultPick, RESOURCE, TREACHERY } from "./testing/scenario.js";
import {
  copiesOf,
  encounterCardInVillainArea,
  gameAtFirstTurn,
  minionEngagedWith,
  playerCardIntoPlay,
  onTopOfEncounterDeck,
  P1,
  P2,
  playFree,
} from "./testing/wave3.js";

const def = (d: AbilityDefinition) => d;
/** Doom's attachment: "Hero Action: Spend 1 resource → discard this card." */
const GAUNTLET_ACTION = stubAbility(
  "gauntlet.action",
  def({
    trigger: { kind: "action", form: "hero" },
    cost: { resources: 1 },
    effects: [{ kind: "discardFromPlay", target: { kind: "self" } }],
  }),
);
const GAUNTLET = stubAttachment({
  id: "gauntlet",
  abilities: [GAUNTLET_ACTION.ref],
  text: "Attach to Doctor Doom.\nHero Action: Spend 1 resource → discard this card.",
});
/**
 * The pattern `@mc/cards` builds for "After you discard an attachment from the villain",
 * `on.cardDiscardedFromPlay({ who: query("attachment"), by: "you", from: query("villain") })`. The engine cannot import
 * the DSL (dependency direction), so it is copied here; `engine-only-features.test.ts` asserts the DSL's example builds
 * exactly this.
 */
const FROM_THE_VILLAIN: EventPattern = {
  on: "cardLeavesPlay",
  targetIs: { categories: ["attachment"] },
  eventIs: { to: ["discard", "encounterDiscard", "separateDiscard", "scenarioDiscard"] },
  discardedByYou: true,
  hostIs: { categories: ["villain"] },
};
/** "Forced Response: After you discard an attachment from the villain, place 2 threat here." */
const ARSENAL_RESPONSE = stubAbility(
  "arsenal.response",
  def({
    trigger: { kind: "response", forced: true, on: FROM_THE_VILLAIN },
    effects: [{ kind: "placeThreat", target: { kind: "self" }, amount: { kind: "const", value: 2 } }],
  }),
);
const ARSENAL = stubSideScheme({ id: "arsenal", startingThreat: 0, abilities: [ARSENAL_RESPONSE.ref] });
/** An encounter attachment on a player's identity: "Forced Response: After you discard an attachment, …". */
const WATCHER_RESPONSE = stubAbility(
  "watcher.response",
  def({
    trigger: {
      kind: "response",
      forced: true,
      on: { on: "cardLeavesPlay", targetIs: { categories: ["attachment"] }, discardedByYou: true },
    },
    effects: [
      { kind: "addCounters", target: { kind: "self" }, counterType: "heard", amount: { kind: "const", value: 1 } },
    ],
  }),
);
const WATCHER = stubAttachment({
  id: "watcher",
  abilities: [WATCHER_RESPONSE.ref],
  text: "Attach to your identity.\nForced Response: After you discard an attachment, place 1 counter here.",
});
const discardGauntlet = [
  { kind: "discardFromPlay", target: { kind: "each", query: { name: "gauntlet" } } },
] as const satisfies AbilityDefinition["effects"];
/** A treachery: "When Revealed: Discard the gauntlet." (an encounter card's own effect) */
const SHED_REVEALED = stubAbility(
  "shed.when-revealed",
  def({ trigger: { kind: "whenRevealed" }, effects: discardGauntlet }),
);
const SHED = stubTreachery({ id: "shed", boostIcons: 0, abilities: [SHED_REVEALED.ref] });
/** A player event: "Discard the gauntlet." */
const DISARM_ACTION = stubAbility("disarm.action", def({ trigger: { kind: "action" }, effects: discardGauntlet }));
const DISARM = stubEvent({ id: "disarm", cost: 0, abilities: [DISARM_ACTION.ref] });
/** A player event: "Reveal the top card of the encounter deck." */
const PEEK_ACTION = stubAbility(
  "peek.action",
  def({ trigger: { kind: "action" }, effects: [{ kind: "revealEncounterCard", player: { kind: "controller" } }] }),
);
const PEEK = stubEvent({ id: "peek", cost: 0, abilities: [PEEK_ACTION.ref] });

/** "Forced Response: After you discard a card from the villain, …": the same pattern naming any card (no `who`). */
const ANY_FROM_VILLAIN_RESPONSE = stubAbility(
  "any-from-villain.response",
  def({
    trigger: {
      kind: "response",
      forced: true,
      on: (({ targetIs: _, ...rest }) => rest)(FROM_THE_VILLAIN),
    },
    effects: [{ kind: "placeThreat", target: { kind: "self" }, amount: { kind: "const", value: 1 } }],
  }),
);
const ANY_FROM_VILLAIN = stubSideScheme({
  id: "any-from-villain",
  startingThreat: 0,
  abilities: [ANY_FROM_VILLAIN_RESPONSE.ref],
});
/** A player upgrade on the villain (Iceman's Frostbite's shape): "Action: Discard this card." */
const FROST_ACTION = stubAbility(
  "frost.action",
  def({ trigger: { kind: "action" }, effects: [{ kind: "discardFromPlay", target: { kind: "self" } }] }),
);
const FROST = stubUpgrade({ id: "frost", cost: 0, abilities: [FROST_ACTION.ref] });
const GOON = stubMinion({ id: "goon", atk: 0, sch: 0, hp: 5 });

const deps: EngineDeps = depsOf(
  GAUNTLET_ACTION,
  FROST_ACTION,
  ANY_FROM_VILLAIN_RESPONSE,
  ARSENAL_RESPONSE,
  WATCHER_RESPONSE,
  SHED_REVEALED,
  DISARM_ACTION,
  PEEK_ACTION,
);

interface Table {
  readonly state: GameState;
  readonly gauntlet: InstanceId;
  readonly arsenal: InstanceId;
}

/** Every hero in hero form, the gauntlet attached to the villain and Limitless Arsenal in the villain area (surgery). */
function table(players: 1 | 2 = 1): Table {
  const start = gameAtFirstTurn({
    players,
    cards: [GAUNTLET, ARSENAL, ANY_FROM_VILLAIN, WATCHER, GOON, FROST, SHED, DISARM, PEEK],
    deps,
    deck: [DISARM.id, PEEK.id, FROST.id],
    encounter: [
      GAUNTLET.id,
      GAUNTLET.id,
      GOON.id,
      ARSENAL.id,
      ANY_FROM_VILLAIN.id,
      WATCHER.id,
      SHED.id,
      ...copiesOf(TREACHERY.id, 20),
    ],
  });
  const scheme = encounterCardInVillainArea(start, ARSENAL.id);
  const placed = encounterCardInVillainArea(scheme.state, GAUNTLET.id);
  const villain = placed.state.villains[0]!.instanceId;
  const state: GameState = {
    ...placed.state,
    villainArea: placed.state.villainArea.filter((id) => id !== placed.id),
    players: placed.state.players.map((p) => ({ ...p, identity: { ...p.identity, form: "hero" as const } })),
    instances: {
      ...placed.state.instances,
      [placed.id]: { ...mustInstance(placed.state, placed.id), attachedTo: villain },
      [villain]: {
        ...mustInstance(placed.state, villain),
        attachments: [...mustInstance(placed.state, villain).attachments, placed.id],
      },
    },
  };
  return { state, gauntlet: placed.id, arsenal: scheme.id };
}

/** The watcher out of the encounter deck and attached to P2's identity (surgery). */
function withWatcherOnP2(state: GameState): { readonly state: GameState; readonly watcher: InstanceId } {
  const placed = encounterCardInVillainArea(state, WATCHER.id);
  const host = mustPlayer(placed.state, P2).identity.instanceId;
  return {
    watcher: placed.id,
    state: {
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
    },
  };
}

/** A second gauntlet out of the encounter deck, attached to a minion engaged with P1 (surgery). */
function withGauntletOnMinion(state: GameState): { readonly state: GameState; readonly gauntlet: InstanceId } {
  const goon = minionEngagedWith(state, GOON.id);
  const placed = encounterCardInVillainArea(goon.state, GAUNTLET.id);
  return {
    gauntlet: placed.id,
    state: {
      ...placed.state,
      villainArea: placed.state.villainArea.filter((id) => id !== placed.id),
      instances: {
        ...placed.state.instances,
        [placed.id]: { ...mustInstance(placed.state, placed.id), attachedTo: goon.id },
        [goon.id]: { ...mustInstance(placed.state, goon.id), attachments: [placed.id] },
      },
    },
  };
}

const discarders = (events: readonly GameEvent[], id: InstanceId): readonly string[] =>
  events.flatMap((e) =>
    e.type === "triggerEvent" &&
    e.phase === "initiated" &&
    e.event.kind === "cardLeavesPlay" &&
    e.event.instanceId === id
      ? [e.event.discardedBy ?? "none"]
      : [],
  );
const threatOn = (state: GameState, id: InstanceId): number => mustInstance(state, id).threat ?? 0;
const inEncounterDiscard = (state: GameState, id: InstanceId): boolean =>
  Object.values(state.encounterDecks).some((piles) => piles.discard.includes(id));

/** `player` uses the gauntlet's Hero Action, paying with a resource card from their hand. */
const useGauntlet = (state: GameState, gauntlet: InstanceId, player = P1): Command => ({
  type: "useAbility",
  playerId: player,
  cardInstanceId: gauntlet,
  abilityId: GAUNTLET_ACTION.ref.id,
  payment: [{ fromHand: mustPlayer(state, player).hand.find((id) => mustInstance(state, id).cardId === RESOURCE.id)! }],
});

describe("cardLeavesPlay.discardedBy for an action ability a player uses on an encounter card (#1228)", () => {
  it("using the attachment's own Hero Action is you discarding it: the uncontrolled scheme's response fires", () => {
    const t = table();
    const { state, events, session } = runCommandsPicking(t.state, deps, defaultPick, useGauntlet(t.state, t.gauntlet));
    expect(discarders(events, t.gauntlet)).toEqual([P1]);
    expect(inEncounterDiscard(state, t.gauntlet)).toBe(true);
    expect(threatOn(state, t.arsenal)).toBe(2);
    const replayed = replay(session.log, deps);
    if (!replayed.ok) throw new Error(replayed.error.message);
    expect(replayed.state).toEqual(session.state);
  });

  it("another player using it is that player discarding it", () => {
    const t = table(2);
    const { state, events } = runCommandsPicking(t.state, deps, defaultPick, useGauntlet(t.state, t.gauntlet, P2));
    expect(discarders(events, t.gauntlet)).toEqual([P2]);
    expect(threatOn(state, t.arsenal)).toBe(2);
  });

  it("a player card's effect is you discarding it", () => {
    const t = table();
    const { state, events } = playFree(t.state, deps, DISARM.id);
    expect(discarders(events, t.gauntlet)).toEqual([P1]);
    expect(threatOn(state, t.arsenal)).toBe(2);
  });

  it("an encounter card's own effect (a When Revealed naming the card) is no player discarding it", () => {
    const t = table();
    const { state, events } = playFree(onTopOfEncounterDeck(t.state, SHED.id), deps, PEEK.id);
    expect(inEncounterDiscard(state, t.gauntlet)).toBe(true);
    expect(discarders(events, t.gauntlet).filter((who) => who !== "none")).toEqual([]);
    expect(threatOn(state, t.arsenal)).toBe(0);
  });

  it("an uncontrolled card whose 'you' the rules name (an attachment on P2's identity) hears only that player", () => {
    // RRG 1.8 "Attachment" (p. 8): an encounter attachment's "you" is the controller of the card it is attached to.
    const t = table(2);
    const mine = withWatcherOnP2(t.state);
    const byP1 = runCommandsPicking(mine.state, deps, defaultPick, useGauntlet(mine.state, t.gauntlet, P1));
    expect(threatOn(byP1.state, t.arsenal)).toBe(2);
    expect(mustInstance(byP1.state, mine.watcher).counters.heard ?? 0).toBe(0);
    const byP2 = runCommandsPicking(mine.state, deps, defaultPick, useGauntlet(mine.state, t.gauntlet, P2));
    expect(mustInstance(byP2.state, mine.watcher).counters.heard ?? 0).toBe(1);
  });

  it("an attachment discarded from a minion is not one discarded from the villain (hostIs)", () => {
    const t = table();
    const minion = withGauntletOnMinion(t.state);
    const { state, events, session } = runCommandsPicking(
      minion.state,
      deps,
      defaultPick,
      useGauntlet(minion.state, minion.gauntlet),
    );
    expect(inEncounterDiscard(state, minion.gauntlet)).toBe(true);
    expect(threatOn(state, t.arsenal)).toBe(0);
    expect(events.some((e) => e.type === "abilityResolved" && `${e.abilityId}` === ARSENAL_RESPONSE.ref.id)).toBe(
      false,
    );
    const replayed = replay(session.log, deps);
    if (!replayed.ok) throw new Error(replayed.error.message);
    expect(replayed.state).toEqual(session.state);
    // The villain's own gauntlet, discarded the same way, is heard.
    const villains = runCommandsPicking(minion.state, deps, defaultPick, useGauntlet(minion.state, t.gauntlet));
    expect(threatOn(villains.state, t.arsenal)).toBe(2);
  });

  it("the leaving records the host it was attached to (cardLeavesPlay.attachedTo)", () => {
    const t = table();
    const { events } = runCommandsPicking(t.state, deps, defaultPick, useGauntlet(t.state, t.gauntlet));
    const hosts = events.flatMap((e) =>
      e.type === "triggerEvent" && e.event.kind === "cardLeavesPlay" && e.event.instanceId === t.gauntlet
        ? [e.event.attachedTo]
        : [],
    );
    expect(hosts.length).toBeGreaterThan(0);
    expect(new Set(hosts)).toEqual(new Set([t.state.villains[0]!.instanceId]));
  });

  it("a player upgrade on the villain discarded by its own effect: heard from the villain, but it is no attachment", () => {
    // RRG 1.8 "Attachment" (p. 8): "Attachment is an encounter card type", so `query("attachment")` does not name a
    // player upgrade attached to the villain. The pattern itself hears its discard to a player's discard pile: the same
    // pattern without `who` fires.
    const t = table();
    const anyScheme = encounterCardInVillainArea(t.state, ANY_FROM_VILLAIN.id);
    const frost = playerCardIntoPlay(anyScheme.state, FROST.id);
    const villain = t.state.villains[0]!.instanceId;
    const state: GameState = {
      ...frost.state,
      players: frost.state.players.map((p) =>
        p.playerId === P1 ? { ...p, playArea: p.playArea.filter((id) => id !== frost.id) } : p,
      ),
      instances: {
        ...frost.state.instances,
        [frost.id]: { ...mustInstance(frost.state, frost.id), attachedTo: villain },
        [villain]: {
          ...mustInstance(frost.state, villain),
          attachments: [...mustInstance(frost.state, villain).attachments, frost.id],
        },
      },
    };
    const run = runCommandsPicking(state, deps, defaultPick, {
      type: "useAbility",
      playerId: P1,
      cardInstanceId: frost.id,
      abilityId: FROST_ACTION.ref.id,
      payment: [],
    });
    expect(mustPlayer(run.state, P1).discard).toContain(frost.id);
    expect(discarders(run.events, frost.id)).toEqual([P1]);
    expect(threatOn(run.state, anyScheme.id)).toBe(1);
    expect(threatOn(run.state, t.arsenal)).toBe(0);
    const replayed = replay(run.session.log, deps);
    if (!replayed.ok) throw new Error(replayed.error.message);
    expect(replayed.state).toEqual(run.session.state);
  });
});
