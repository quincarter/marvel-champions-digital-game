/**
 * One ability that eliminates its player and only then gives them a minion to engage. RRG 1.8 "Player Elimination"
 * (p. 34): "resolve the entire ability", and step 2 passes the minions already engaged with them to the next clockwise
 * player; nothing says who engages one that arrives afterwards. Owner decision 2026-12-23: the next clockwise player
 * does (`engagingPlayerFor`). Synthetic cards only.
 */
import { flat } from "@mc/content";
import { describe, expect, it } from "vitest";
import type { Command } from "../commands.js";
import { replay, startSession } from "../engine.js";
import type { GameEvent } from "../events.js";
import { playerId, type InstanceId, type PlayerId } from "../ids.js";
import { locateCard, mustInstance, mustPlayer } from "../query.js";
import type { EffectSpec } from "../spec.js";
import type { GameState } from "../state.js";
import { depsOf, stubAbility } from "../testing/abilities.js";
import { driveSession } from "../testing/drive.js";
import { stubMainScheme, stubMinion, stubSupport, stubTreachery, stubVillain } from "../testing/fixtures.js";
import { defaultPick } from "../testing/scenario.js";
import {
  copiesOf,
  gameAtFirstTurn,
  minionEngagedWith,
  onTopOfEncounterDeck,
  P1,
  P2,
  playerCardIntoPlay,
} from "../testing/wave3.js";

const P3: PlayerId = playerId("p3");
const you = { kind: "controller" } as const;
const eliminateYou: EffectSpec = {
  kind: "dealDamage",
  target: { kind: "identityOf", player: you },
  amount: { kind: "const", value: 99 },
};
const button = (id: string, ...effects: readonly EffectSpec[]) =>
  stubAbility(`${id}.action`, { trigger: { kind: "action" }, effects });

const GRUNT = stubMinion({ id: "grunt", atk: 1, sch: 1, hp: 3, keywords: [{ name: "quickstrike" }] });
const pickTop: EffectSpec = {
  kind: "selectCards",
  slot: "minion",
  cards: { kind: "encounter", zones: ["deck"], filter: { printedId: GRUNT.id }, topmostOnly: true },
};
const picked = { kind: "slot", slot: "minion" } as const;
const PUT = button("put", eliminateYou, pickTop, { kind: "putIntoPlay", card: picked, controller: you });
const PUT_ONLY = button("put-only", pickTop, { kind: "putIntoPlay", card: picked, controller: you });
const REVEAL = button("reveal", eliminateYou, pickTop, {
  kind: "revealCard",
  cards: picked,
  player: you,
  fromEncounterDeck: true,
});
const FACEDOWN = button(
  "facedown",
  eliminateYou,
  pickTop,
  { kind: "moveCards", cards: { kind: "ref", ref: picked }, to: "discard" },
  { kind: "putIntoPlayFacedown", player: you, from: "encounterDiscard", as: { kind: "minion", traits: [] } },
);
const ENGAGE = button("engage", eliminateYou, {
  kind: "engage",
  minion: { kind: "each", query: { categories: ["minion"] } },
  player: you,
});
/** The find reaches the Grunt in play: revealed where it is, it engages the revealing player. */
const FIND = button("find", eliminateYou, {
  kind: "revealCard",
  cards: { kind: "find", query: { name: "grunt" } },
  player: you,
});
const ABILITIES = [PUT, PUT_ONLY, REVEAL, FACEDOWN, ENGAGE, FIND];
const deps = depsOf(...ABILITIES);

const SCHEME = stubMainScheme({
  id: "plot",
  stages: [{ startingThreat: flat(0), targetThreat: flat(90), acceleration: flat(0) }],
});
const VILLAIN = stubVillain({ id: "boss", stages: [{ hp: flat(40), atk: 1, sch: 1 }] });
const BLANK = stubTreachery({ id: "blank", boostIcons: 0 });
const BUTTONS = stubSupport({ id: "buttons", cost: 0, abilities: ABILITIES.map((ability) => ability.ref) });

/** `user` uses the action on their turn; the Grunt is on top of the encounter deck, or engaged with `engagedWith`. */
function use(ability: (typeof ABILITIES)[number], players: 2 | 3, engagedWith?: PlayerId) {
  const base = gameAtFirstTurn({
    cards: [VILLAIN, SCHEME, BLANK, GRUNT, BUTTONS],
    deps,
    players,
    villain: VILLAIN,
    mainScheme: SCHEME,
    deck: [BUTTONS.id],
    encounter: [...copiesOf(BLANK.id, 20), GRUNT.id],
  });
  const heroes: GameState = {
    ...base,
    players: base.players.map((p) => ({ ...p, identity: { ...p.identity, form: "hero" } })),
  };
  const seated = playerCardIntoPlay(heroes, BUTTONS.id, P1);
  const state = engagedWith
    ? minionEngagedWith(seated.state, GRUNT.id, engagedWith).state
    : onTopOfEncounterDeck(seated.state, GRUNT.id);
  const command: Command = {
    type: "useAbility",
    playerId: P1,
    cardInstanceId: seated.id,
    abilityId: ability.ref.id as Extract<Command, { type: "useAbility" }>["abilityId"],
    payment: [],
  };
  const run = driveSession(startSession(state), deps, [command], defaultPick);
  const replayed = replay(run.session.log, deps);
  if (!replayed.ok) throw new Error(replayed.error.message);
  expect(replayed.state).toEqual(run.session.state);
  return { state: run.session.state, events: run.events };
}
const eliminated = (events: readonly GameEvent[]) =>
  events.flatMap((e) => (e.type === "playerEliminated" ? [e.playerId] : []));
const grunt = (state: GameState): InstanceId =>
  Object.values(state.instances).find((i) => i.cardId === GRUNT.id)!.instanceId;
function expectEngagedWith(state: GameState, player: PlayerId): void {
  expect(mustInstance(state, grunt(state)).engagedWith).toBe(player);
  expect(locateCard(state, grunt(state))).toMatchObject({ kind: "playArea", playerId: player });
}

describe("a minion that would engage a player the same ability just eliminated (owner decision 2026-12-23)", () => {
  it.each([
    ["put into play", PUT],
    ["revealed", REVEAL],
  ])("%s: it engages the next clockwise player", (_name, ability) => {
    for (const players of [2, 3] as const) {
      const { state, events } = use(ability, players);
      expect(eliminated(events)).toEqual([P1]);
      expectEngagedWith(state, P2);
    }
  });

  it("put into play facedown: it enters the next clockwise player's play area", () => {
    // Nothing gives the facedown card hit points here, so it is defeated at once: the entry's own event is read.
    const { state, events } = use(FACEDOWN, 2);
    expect(eliminated(events)).toEqual([P1]);
    expect(events.filter((e) => e.type === "cardPutIntoPlayFacedown")).toMatchObject([
      { instanceId: grunt(state), playerId: P2 },
    ]);
  });

  it("already in play and told to engage them: it engages the next clockwise player", () => {
    const { state, events } = use(ENGAGE, 3, P3);
    expect(eliminated(events)).toEqual([P1]);
    expectEngagedWith(state, P2);
  });

  it("found in play and revealed: it engages the next clockwise player, and its quickstrike attacks them", () => {
    const { state, events } = use(FIND, 3, P3);
    expect(eliminated(events)).toEqual([P1]);
    expectEngagedWith(state, P2);
    expect(events.filter((e) => e.type === "attackResolved")).toMatchObject([
      { enemyInstanceId: grunt(state), targetInstanceId: mustPlayer(state, P2).identity.instanceId },
    ]);
  });

  it("control: with nobody eliminated it engages 'you'", () => {
    const { state, events } = use(PUT_ONLY, 2);
    expect(eliminated(events)).toEqual([]);
    expectEngagedWith(state, P1);
  });
});
