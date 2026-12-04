/**
 * Issue #1198: DesignHacker's Fantastic Four campaign obligations, kept in play in the villain's area and flipped into
 * player cards. Booklet p. 10: "put each into play in the villain's game area. Unlike regular obligations, these special
 * double-sided cards can have their abilities resolved by any player." Synthetic cards shaped like Extinguish Fires
 * (36a, "Hinder 4[per_hero]. Permanent. / Action: Exhaust your identity → remove threat from here equal to your REC. /
 * When Defeated: Flip this card." → 36b Omega Room, a support), Find Invisible Components (37a, an Alter-Ego Response)
 * and Repair Security System (38a, "Each enemy gains quickstrike." → 38b Enhanced Security, an upgrade).
 *
 * Pinned: `putIntoPlay.villainArea` (no player holds the obligation; its hinder is placed), its Action any player's with
 * "you" the triggering player (RRG 1.8 "Action", p. 6; "Obligation", p. 30 names nobody when no player holds it),
 * `triggerableBy: each` responses heard for each player, a constant working from the villain's area, `RuleSpec
 * defeatedWithoutThreat` (the defeating player the one who removed the last threat; RRG 1.8 "Permanent", p. 32,
 * "except by card abilities in the same set"), and the flip to a player card under that player (`flipCard.controller`),
 * an upgrade face with no "attach to" text loose in its controller's play area, one with the text on its only legal host
 * or the host its controller chooses among several (RRG 1.8 "Upgrade", p. 46; "Choose", p. 12).
 */

import type { AnyCard, CardId } from "@mc/content";
import { describe, expect, it } from "vitest";
import type { AbilityDefinition, EngineDeps } from "./abilities.js";
import type { Command } from "./commands.js";
import { replay } from "./engine.js";
import type { GameEvent } from "./events.js";
import type { InstanceId } from "./ids.js";
import { hasKeyword } from "./keywords.js";
import { locateCard, mustInstance, mustPlayer } from "./query.js";
import type { EffectSpec, TargetRef } from "./spec.js";
import type { GameState } from "./state.js";
import { depsOf, stubAbility } from "./testing/abilities.js";
import { runCommands, runCommandsPicking } from "./testing/drive.js";
import { stubEvent, stubMinion, stubObligation, stubSupport, stubUpgrade } from "./testing/fixtures.js";
import { defaultPick, giveCard } from "./testing/scenario.js";
import { gameAtFirstTurn, minionEngagedWith, P1, P2 } from "./testing/wave3.js";

const def = (d: AbilityDefinition) => d;
const self: TargetRef = { kind: "self" };
const you = { kind: "controller" } as const;
const find = (name: string): TargetRef => ({ kind: "find", query: { name } });

const FIRES_ACTION = stubAbility(
  "fires.action",
  def({
    trigger: { kind: "action" },
    cost: { exhaustIdentity: true },
    effects: [
      {
        kind: "removeThreat",
        target: self,
        amount: { kind: "stat", of: { kind: "identityOf", player: you }, stat: "rec" },
      },
    ],
  }),
);
const DEFEATED_AT_NO_THREAT = stubAbility(
  "fires.defeated-at-no-threat",
  def({
    trigger: { kind: "constant", rules: [{ kind: "defeatedWithoutThreat", target: { self: true } }] },
    effects: [],
  }),
);
const FLIP_TO_DEFEATER = stubAbility(
  "fires.when-defeated",
  def({
    trigger: { kind: "whenDefeated" },
    effects: [{ kind: "flipCard", target: self, controller: { kind: "defeatingPlayer" } }],
  }),
);
const OMEGA = { ...stubSupport({ id: "omega", cost: 0 }), otherFaceId: "fires" as CardId } as AnyCard;
const FIRES = {
  ...stubObligation({ id: "fires", abilities: [FIRES_ACTION.ref, DEFEATED_AT_NO_THREAT.ref, FLIP_TO_DEFEATER.ref] }),
  keywords: [{ name: "hinder", value: 0, perPlayer: 2 }, { name: "permanent" }],
  otherFaceId: "omega" as CardId,
} as AnyCard;
/** The same card without the `defeatedWithoutThreat` rule: a permanent card at no threat stays (RRG 1.8 p. 32). */
const PLAIN = {
  ...stubObligation({ id: "plain", abilities: [FIRES_ACTION.ref, FLIP_TO_DEFEATER.ref] }),
  keywords: [{ name: "hinder", value: 1 }, { name: "permanent" }],
  otherFaceId: "omega" as CardId,
} as AnyCard;

/** An upgrade face with "Attach to a minion.", its other face an obligation kept in the villain's area. */
const TRACKER = {
  ...stubUpgrade({ id: "tracker", cost: 0 }),
  attachesTo: { kind: "minion" },
  otherFaceId: "beacon" as CardId,
} as AnyCard;
const BEACON = {
  ...stubObligation({ id: "beacon" }),
  keywords: [{ name: "permanent" }],
  otherFaceId: "tracker" as CardId,
} as AnyCard;

/** "Each enemy gains quickstrike." */
const SECURITY_CONSTANT = stubAbility(
  "security.constant",
  def({
    trigger: {
      kind: "constant",
      keywordGrants: [{ keyword: { name: "quickstrike" }, target: { categories: ["enemy"] } }],
    },
    effects: [],
  }),
);
const ENHANCED = { ...stubUpgrade({ id: "enhanced", cost: 0 }), otherFaceId: "security" as CardId } as AnyCard;
const SECURITY = {
  ...stubObligation({ id: "security", abilities: [SECURITY_CONSTANT.ref] }),
  keywords: [{ name: "permanent" }],
  otherFaceId: "enhanced" as CardId,
} as AnyCard;

/** "Alter-Ego Response: After you spend resources, place 1 item counter here." — any player's. */
const COMPONENTS_RESPONSE = stubAbility(
  "components.response",
  def({
    trigger: {
      kind: "response",
      forced: false,
      form: "alterEgo",
      on: { on: "resourcesSpent", playerIs: "controller" },
      triggerableBy: { kind: "each" },
    },
    effects: [{ kind: "addCounters", target: self, counterType: "item", amount: { kind: "const", value: 1 } }],
  }),
);
const COMPONENTS = { ...stubObligation({ id: "components", abilities: [COMPONENTS_RESPONSE.ref] }) } as AnyCard;

const action = (id: string, effects: readonly EffectSpec[]) => {
  const ability = stubAbility(`${id}.action`, { trigger: { kind: "action" }, effects });
  return { card: stubEvent({ id, cost: 0, abilities: [ability.ref] }), ability };
};
/** "Put each into play in the villain's game area" (booklet p. 10), as a campaign's in-game setup would. */
const PLACE = action("place", [
  { kind: "putIntoPlay", card: find("fires"), controller: you, villainArea: true },
  { kind: "putIntoPlay", card: find("plain"), controller: you, villainArea: true },
  { kind: "putIntoPlay", card: find("security"), controller: you, villainArea: true },
  { kind: "putIntoPlay", card: find("components"), controller: you, villainArea: true },
]);
const FLIP_SECURITY = action("flip-security", [{ kind: "flipCard", target: find("security"), controller: you }]);
const PLACE_BEACON = action("place-beacon", [
  { kind: "putIntoPlay", card: find("beacon"), controller: you, villainArea: true },
]);
const FLIP_BEACON = action("flip-beacon", [{ kind: "flipCard", target: find("beacon"), controller: you }]);
/** A 1-cost card to spend a resource on. */
const PRICED = stubEvent({ id: "priced", cost: 1 });
const GRUNT = stubMinion({ id: "grunt", atk: 1, sch: 1, hp: 3, boostIcons: 0 });

const deps: EngineDeps = depsOf(
  FIRES_ACTION,
  DEFEATED_AT_NO_THREAT,
  FLIP_TO_DEFEATER,
  SECURITY_CONSTANT,
  COMPONENTS_RESPONSE,
  PLACE.ability,
  FLIP_SECURITY.ability,
  PLACE_BEACON.ability,
  FLIP_BEACON.ability,
);

const cards = [
  FIRES,
  OMEGA,
  PLAIN,
  SECURITY,
  ENHANCED,
  COMPONENTS,
  PLACE.card,
  FLIP_SECURITY.card,
  PRICED,
  GRUNT,
  TRACKER,
  BEACON,
  PLACE_BEACON.card,
  FLIP_BEACON.card,
];

/** Two players at p1's first turn, both in alter-ego form, with the four obligations put into the villain's area. */
function placed(): { readonly state: GameState; readonly events: readonly GameEvent[] } {
  const start = gameAtFirstTurn({
    cards,
    deps,
    players: 2,
    deck: [PLACE.card.id, FLIP_SECURITY.card.id, PRICED.id],
    encounter: [
      "fires",
      "plain",
      "security",
      "components",
      "beacon",
      "grunt",
      "grunt",
      ...Array(20).fill("treachery"),
    ] as CardId[],
  });
  const given = giveCard(start, P1, PLACE.card.id);
  return runCommands(given.state, deps, {
    type: "playCard",
    playerId: P1,
    cardInstanceId: given.id,
    payment: [],
    attachToInstanceId: null,
  });
}

const idOf = (state: GameState, card: string): InstanceId => {
  const id = Object.keys(state.instances).find((i) => state.instances[i as InstanceId]?.cardId === card);
  if (!id) throw new Error(`no ${card}`);
  return id as InstanceId;
};
const useFires = (state: GameState, playerId: typeof P1, id: InstanceId = idOf(state, "fires")): Command => ({
  type: "useAbility",
  playerId,
  cardInstanceId: id,
  abilityId: FIRES_ACTION.ref.id,
  payment: [],
});

describe("an obligation kept in the villain's area (#1198)", () => {
  it("enters the villain's area under no player's control, with its hinder per player", () => {
    const { state } = placed();
    for (const card of ["fires", "plain", "security", "components"]) {
      const id = idOf(state, card);
      expect(state.villainArea).toContain(id);
      expect(locateCard(state, id)?.kind).toBe("villainArea");
      expect(mustInstance(state, id).controllerId).toBeNull();
      for (const seat of [P1, P2]) expect(mustPlayer(state, seat).playArea).not.toContain(id);
    }
    // Hinder 2[per_hero] with two players.
    expect(mustInstance(state, idOf(state, "fires")).threat).toBe(4);
    expect(mustInstance(state, idOf(state, "plain")).threat).toBe(1);
  });

  it("is any player's to trigger, as that player; the last threat removed defeats it and it flips to them", () => {
    const first = placed();
    const fires = idOf(first.state, "fires");
    // p1 removes 3 (their REC), exhausting their own identity.
    const p1Turn = runCommands(first.state, deps, useFires(first.state, P1));
    expect(mustInstance(p1Turn.state, fires).threat).toBe(1);
    expect(mustInstance(p1Turn.state, mustPlayer(p1Turn.state, P1).identity.instanceId).exhausted).toBe(true);
    expect(mustInstance(p1Turn.state, mustPlayer(p1Turn.state, P2).identity.instanceId).exhausted).toBe(false);
    // p2, on their turn, removes the last threat: defeated, and its When Defeated flips it to Omega under p2.
    const p2Turn = runCommands(p1Turn.state, deps, { type: "endTurn", playerId: P1 }, useFires(p1Turn.state, P2));
    expect(p2Turn.events).toContainEqual(expect.objectContaining({ type: "schemeDefeated", instanceId: fires }));
    const omega = mustInstance(p2Turn.state, fires);
    expect(omega.cardId).toBe("omega");
    expect(omega.controllerId).toBe(P2);
    expect(mustPlayer(p2Turn.state, P2).playArea).toContain(fires);
    expect(p2Turn.state.villainArea).not.toContain(fires);
  });

  it("without the rule, a permanent obligation at no threat is not defeated", () => {
    const first = placed();
    const plain = idOf(first.state, "plain");
    const after = runCommands(first.state, deps, useFires(first.state, P1, plain));
    expect(mustInstance(after.state, plain).threat).toBe(0);
    expect(after.events.some((e) => e.type === "schemeDefeated")).toBe(false);
    expect(mustInstance(after.state, plain).cardId).toBe("plain");
    expect(after.state.villainArea).toContain(plain);
  });

  it("grants its constant from the villain's area; an upgrade face without attach-to text stays loose", () => {
    const first = placed();
    const grunt = minionEngagedWith(first.state, GRUNT.id, P1);
    expect(hasKeyword(grunt.state, grunt.id, "quickstrike", deps)).toBe(true);
    const given = giveCard(grunt.state, P1, FLIP_SECURITY.card.id);
    const flipped = runCommands(given.state, deps, {
      type: "playCard",
      playerId: P1,
      cardInstanceId: given.id,
      payment: [],
      attachToInstanceId: null,
    });
    const security = idOf(flipped.state, "enhanced");
    const p1Identity = mustPlayer(flipped.state, P1).identity.instanceId;
    // RRG 1.8 "Upgrade" (p. 46): no "attach to" text, so it attaches to nothing, near p1's identity.
    expect(mustInstance(flipped.state, security).controllerId).toBe(P1);
    expect(mustInstance(flipped.state, security).attachedTo).toBeNull();
    expect(mustPlayer(flipped.state, P1).playArea).toContain(security);
    expect(mustInstance(flipped.state, p1Identity).attachments).not.toContain(security);
    expect(hasKeyword(flipped.state, grunt.id, "quickstrike", deps)).toBe(false);
  });

  /** Beacon put into the villain's area, `minions` grunts engaged with p1, and Flip Beacon in p1's hand. */
  function beaconWithGrunts(minions: number) {
    const start = gameAtFirstTurn({
      cards,
      deps,
      players: 2,
      deck: [PLACE_BEACON.card.id, FLIP_BEACON.card.id],
      encounter: ["beacon", "grunt", "grunt", ...Array(20).fill("treachery")] as CardId[],
    });
    const place = giveCard(start, P1, PLACE_BEACON.card.id);
    let state = runCommands(place.state, deps, {
      type: "playCard",
      playerId: P1,
      cardInstanceId: place.id,
      payment: [],
      attachToInstanceId: null,
    }).state;
    const grunts: InstanceId[] = [];
    for (let i = 0; i < minions; i++) {
      const engaged = minionEngagedWith(state, GRUNT.id, P1);
      state = engaged.state;
      grunts.push(engaged.id);
    }
    const flip = giveCard(state, P1, FLIP_BEACON.card.id);
    const command: Command = {
      type: "playCard",
      playerId: P1,
      cardInstanceId: flip.id,
      payment: [],
      attachToInstanceId: null,
    };
    return { state: flip.state, grunts, command };
  }

  it("an upgrade face with attach-to text and one legal host attaches there unasked", () => {
    const { state, grunts, command } = beaconWithGrunts(1);
    let asked = false;
    const pick = (s: GameState): readonly string[] => {
      const prompt = s.pendingChoice?.prompt;
      if (prompt?.kind === "chooseTarget" && prompt.slot === "flipHost") asked = true;
      return defaultPick(s);
    };
    const flipped = runCommandsPicking(state, deps, pick, command);
    const tracker = idOf(flipped.state, "tracker");
    expect(asked).toBe(false);
    expect(mustInstance(flipped.state, tracker).attachedTo).toBe(grunts[0]);
    expect(mustInstance(flipped.state, tracker).controllerId).toBe(P1);
  });

  it("an upgrade face with several legal hosts goes on the one its controller chooses (RRG 1.8 p. 12)", () => {
    const { state, grunts, command } = beaconWithGrunts(2);
    let askedOf: string | null = null;
    let offered: readonly string[] = [];
    const pick = (s: GameState): readonly string[] => {
      const choice = s.pendingChoice;
      if (choice?.prompt.kind === "chooseTarget" && choice.prompt.slot === "flipHost") {
        askedOf = choice.playerId;
        offered = choice.options.map((o) => o.optionId);
        return [grunts[1]!];
      }
      return defaultPick(s);
    };
    const flipped = runCommandsPicking(state, deps, pick, command);
    const tracker = idOf(flipped.state, "tracker");
    expect(askedOf).toBe(P1);
    expect([...offered].sort()).toEqual([...grunts].sort());
    expect(mustInstance(flipped.state, tracker).attachedTo).toBe(grunts[1]);
    expect(mustInstance(flipped.state, grunts[1]!).attachments).toContain(tracker);
    expect(mustInstance(flipped.state, grunts[0]!).attachments).not.toContain(tracker);
    const replayed = replay(flipped.session.log, deps);
    if (!replayed.ok) throw new Error(replayed.error.message);
    expect(replayed.state).toEqual(flipped.state);
  });

  it("offers its triggerableBy response to each player, as that player", () => {
    const first = placed();
    const components = idOf(first.state, "components");
    // p2 on their turn spends a resource: the response is p2's, and "you spend" reads p2.
    const p2Turn = runCommands(first.state, deps, { type: "endTurn", playerId: P1 });
    const priced = giveCard(p2Turn.state, P2, PRICED.id);
    const resource = mustPlayer(priced.state, P2).hand.find(
      (id) => priced.state.instances[id]?.cardId === "res",
    ) as InstanceId;
    let offeredTo: string | null = null;
    const pick = (state: GameState): readonly string[] => {
      const choice = state.pendingChoice;
      const option = choice?.options.find((o) => o.optionId.includes(COMPONENTS_RESPONSE.ref.id));
      if (choice && option) {
        offeredTo = choice.playerId;
        return [option.optionId];
      }
      return defaultPick(state);
    };
    const after = runCommandsPicking(priced.state, deps, pick, {
      type: "playCard",
      playerId: P2,
      cardInstanceId: priced.id,
      payment: [{ fromHand: resource }],
      attachToInstanceId: null,
    });
    expect(offeredTo).toBe(P2);
    expect(mustInstance(after.state, components).counters["item"]).toBe(1);
  });

  it("replays to the same state", () => {
    const first = placed();
    const p1Turn = runCommands(first.state, deps, useFires(first.state, P1));
    const p2Turn = runCommands(p1Turn.state, deps, { type: "endTurn", playerId: P1 }, useFires(p1Turn.state, P2));
    const replayed = replay(p2Turn.session.log, deps);
    if (!replayed.ok) throw new Error(replayed.error.message);
    expect(replayed.state).toEqual(p2Turn.state);
  });
});
