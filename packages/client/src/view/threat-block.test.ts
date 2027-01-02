/**
 * Saying why nothing could take threat off a scheme in the Sinister Six (#1295, #1298), in a real game: Team Leader
 * (`sm` 27105) carries a crisis icon, so player cards cannot remove threat from the main scheme (RRG 1.8 "Crisis Icon",
 * p. 14), and Taunting Presence (27104) says "Threat cannot be removed from Light at the End". The engine already
 * refuses Agent 13's response, Captain America's thwart and Vulture's When Defeated; these check that the log, the
 * Thwart button and the villain's panel say which card did it.
 */
import { cardId, type AbilityId } from "@mc/content";
import { PLAYABLE_DEPS, playableScenario } from "@mc/cards";
import {
  applyCommand,
  createGame,
  legalActions,
  undefeatedVillains,
  type Command,
  type GameEvent,
  type GameState,
  type InstanceId,
  type PlayerId,
} from "@mc/engine";
import { beforeAll, describe, expect, test } from "vitest";
import { BoardController } from "../scenes/board/controller.js";
import { appSession } from "../session.js";
import { targetRefusalReason } from "./ability-refusal.js";
import { characterPanel } from "./board-model.js";
import { highlights } from "./highlights.js";
import { logLine } from "./log-lines.js";
import { withThwartBarWording } from "./thwart-bar.js";
import { useEnglish, useSpanish } from "../i18n/test-language.js";

/** The app session starts an engine worker, which Node has none of. */
class NoopWorker {
  addEventListener(): void {}
  removeEventListener(): void {}
  postMessage(): void {}
  terminate(): void {}
}
(globalThis as unknown as { Worker: unknown }).Worker = NoopWorker;

const deps = PLAYABLE_DEPS;
const LIGHT = "27102a";
const TAUNTING = "27104";
const TEAM_LEADER = "27105";
const AGENT_13 = "03002";
const AGENT_13_RESPONSE = "03002.agent-13-response" as AbilityId;

let game: GameState;
let me: PlayerId;
let identity: InstanceId;
let agent13: InstanceId;
let leaderHost: InstanceId;
let tauntHost: InstanceId;
let main: string;
let light: InstanceId;

function run(state: GameState, command: Command): { state: GameState; events: readonly GameEvent[] } {
  const result = applyCommand(state, command, deps);
  if (!result.ok) throw new Error(result.error.message);
  return { state: result.state, events: result.events };
}

/** Answers every open choice with the fewest options it allows, collecting the events, until none is left. */
function settle(state: GameState, events: GameEvent[] = []): { state: GameState; events: GameEvent[] } {
  let current = state;
  for (let guard = 0; current.pendingChoice && !current.outcome; guard++) {
    if (guard > 300) throw new Error("choices did not settle");
    const choice = current.pendingChoice;
    const ids = choice.options.slice(0, choice.minSelections).map((option) => option.optionId);
    const step = run(current, {
      type: "resolveChoice",
      playerId: choice.playerId,
      choiceId: choice.choiceId,
      selectedOptionIds: ids,
    });
    events.push(...step.events);
    current = step.state;
  }
  return { state: current, events };
}

const find = (state: GameState, code: string): InstanceId =>
  Object.values(state.instances).find((i) => i.cardId === cardId(code))!.instanceId;

/** Surgery: `id` out of every pile, faceup; attached to `host`, or into `player`'s play area. */
function intoPlay(state: GameState, id: InstanceId, at: { host: InstanceId } | { player: PlayerId }): GameState {
  const out = (pile: readonly InstanceId[]) => pile.filter((x) => x !== id);
  const host = "host" in at ? at.host : null;
  const players = state.players.map((p) => ({
    ...p,
    deck: out(p.deck),
    hand: out(p.hand),
    discard: out(p.discard),
    playArea: "player" in at && p.playerId === at.player ? [...out(p.playArea), id] : out(p.playArea),
  }));
  const encounterDecks = Object.fromEntries(
    Object.entries(state.encounterDecks).map(([key, pile]) => [
      key,
      { ...pile, deck: out(pile.deck), discard: out(pile.discard) },
    ]),
  );
  const instances = {
    ...state.instances,
    [id]: {
      ...state.instances[id]!,
      faceup: true,
      controllerId: "player" in at ? at.player : null,
      attachedTo: host,
    },
    ...(host
      ? { [host]: { ...state.instances[host]!, attachments: [...state.instances[host]!.attachments, id] } }
      : {}),
  };
  return {
    ...state,
    players,
    encounterDecks,
    encounterSetAside: out(state.encounterSetAside),
    instances,
  } as GameState;
}

const withThreat = (state: GameState, id: InstanceId, threat: number): GameState => ({
  ...state,
  instances: { ...state.instances, [id]: { ...state.instances[id]!, threat } },
});

beforeAll(() => {
  const created = createGame(
    playableScenario("sinister-six", {
      players: [{ starterDeckId: "cap-leadership" }],
      seed: 1,
      difficulty: "standard",
      modularSetIds: [],
    } as never),
    deps,
  );
  if (!created.ok) throw new Error(created.error.message);
  let state = settle(created.state).state;
  me = state.players[0]!.playerId;
  identity = state.players[0]!.identity.instanceId;
  const [first, second] = undefeatedVillains(state).map((v) => v.instanceId);
  leaderHost = first!;
  tauntHost = second!;
  light = find(state, LIGHT);
  agent13 = find(state, AGENT_13);
  state = intoPlay(state, find(state, TEAM_LEADER), { host: leaderHost });
  state = intoPlay(state, find(state, TAUNTING), { host: tauntHost });
  state = intoPlay(state, agent13, { player: me });
  state = withThreat(withThreat(state, light, 8), state.mainScheme.instanceId, 6);
  game = state;
  main = game.cardPool[game.instances[game.mainScheme.instanceId]!.cardId as string]!.name;
}, 120_000);

/** Captain America in hero form, ready to attack or thwart. */
const heroForm = (state: GameState): GameState =>
  settle(run(state, { type: "changeForm", playerId: me } as Command).state).state;

const name = (id: InstanceId): string => game.cardPool[game.instances[id]!.cardId as string]!.name;
const bothBlocked = (): string =>
  `threat cannot be removed from ${main} (crisis icon: Team Leader on ${name(leaderHost)}) or Light at the End ` +
  `(Taunting Presence on ${name(tauntHost)})`;

describe("why no scheme can lose threat (#1298)", () => {
  test("Agent 13's response names the crisis icon and Taunting Presence", () => {
    expect(targetRefusalReason(game, agent13, me, AGENT_13_RESPONSE, deps)).toBe(bothBlocked());
    const line = logLine(
      {
        type: "abilityNotOffered",
        instanceId: agent13,
        abilityId: AGENT_13_RESPONSE,
        playerId: me,
        timing: "response",
        reason: "noTarget",
      } as never,
      game,
      me,
      deps,
    );
    expect(line?.text).toBe(`Agent 13's response was not offered: ${bothBlocked()}.`);
  });

  test("the Thwart button says the same, and each scheme's hover names its own block", () => {
    const hero = heroForm(game);
    const actions = legalActions(hero, me, deps);
    const marks = withThwartBarWording(highlights(actions), actions, hero, deps);
    expect(marks.basics.find((basic) => basic.action === "thwart")).toMatchObject({
      enabled: false,
      reason: bothBlocked(),
    });
    expect(marks.blocked.get(light)).toBe(
      `threat cannot be removed from Light at the End (Taunting Presence on ${name(tauntHost)})`,
    );
    expect(marks.blocked.get(hero.mainScheme.instanceId)).toBe(
      `threat cannot be removed from ${main} (crisis icon: Team Leader on ${name(leaderHost)})`,
    );
  });

  test("an ally's block gives the same cause as the hero's button (#1827)", async () => {
    const hero = heroForm(game);
    const actions = legalActions(hero, me, deps);
    const session = appSession() as unknown as { store: unknown };
    // (`republish`: a change of language tells the store to.)
    session.store = { state: { game: hero, legal: { actions }, peekSeat: null }, republish() {} };
    const controller = new BoardController({} as never);
    expect(controller.basicRefusalFor("thwart", identity)).toBe(bothBlocked());
    expect(controller.basicRefusalFor("thwart", agent13)).toBe(bothBlocked());
  });

  test("the Thwart button names the cards in Spanish too", () => {
    const hero = heroForm(game);
    const actions = legalActions(hero, me, deps);
    useSpanish();
    const { reason } = withThwartBarWording(highlights(actions), actions, hero, deps).basics.find(
      (basic) => basic.action === "thwart",
    )!;
    useEnglish();
    expect(reason).toContain("Taunting Presence");
    expect(reason).not.toBe(bothBlocked());
  });

  test("a villain carrying Team Leader says Crisis on its panel; the other villain does not", () => {
    expect(characterPanel(game, leaderHost, deps).subtitle).toMatch(/ · Crisis$/);
    expect(characterPanel(game, tauntHost, deps).subtitle).not.toMatch(/Crisis/);
  });
});

describe("a When Defeated that removed no threat (#1295)", () => {
  test("the log says Taunting Presence kept the threat on Light at the End", () => {
    const hero = heroForm(game);
    const ready = {
      ...hero,
      instances: {
        ...hero.instances,
        [leaderHost]: { ...hero.instances[leaderHost]!, damage: 999 },
        [identity]: { ...hero.instances[identity]!, exhausted: false },
      },
    };
    const attacked = run(ready, {
      type: "basicAttack",
      playerId: me,
      attackerInstanceId: identity,
      targetInstanceId: leaderHost,
    });
    const { state, events } = settle(attacked.state, [...attacked.events]);
    const at = events.findIndex((event) => event.type === "choiceFoundNothing");
    expect(at).toBeGreaterThan(-1);
    // The engine records the block as the choice is made, so the line does not depend on what is in play afterwards.
    expect(events[at]).toMatchObject({
      blocked: [{ schemeInstanceId: light, reason: "rule", sources: [find(game, TAUNTING)] }],
    });
    const line = logLine(events[at]!, state, me, deps, false, undefined, { events, at });
    expect(line?.text).toBe(
      `${name(leaderHost)}: no threat removed — threat cannot be removed from Light at the End ` +
        `(Taunting Presence on ${name(tauntHost)}).`,
    );
    expect(state.instances[light]!.threat).toBe(8);

    // The blocker's host is recorded with it: a log read after Taunting Presence came off still names Kraven.
    expect(events[at]).toMatchObject({ blocked: [{ hosts: [tauntHost] }] });
    const taunting = find(game, TAUNTING);
    const detached = {
      ...state,
      instances: { ...state.instances, [taunting]: { ...state.instances[taunting]!, attachedTo: null } },
    } as typeof state;
    expect(logLine(events[at]!, detached, me, deps, false, undefined, { events, at })?.text).toBe(line?.text);
  });
});
