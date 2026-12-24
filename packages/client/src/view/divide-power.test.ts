/** Dividing Wasp's basic attack among enemies that each take additional damage (issue #1655). */
import { expect, test } from "vitest";
import type { CardId } from "@mc/content";
import { applyCommand, type Command, type GameEvent, type GameState, type InstanceId } from "@mc/engine";
import { gameCardsById, gameDeps } from "../content/game-deps.js";
import { LocalEngineHost } from "../engine/local-host.js";
import { mercenaries, startGiantWaspDevGame } from "../store/dev-giant-wasp-game.js";
import { SessionStore } from "../store/session-store.js";
import { attackSourceLabel } from "./attacker-choice.js";
import { beginDividePower, divideCommand, dividePanelOf, tapDivideTarget } from "./divide-power.js";

const CRUISIN = "62009" as CardId;

/** The game with a Cruisin' for a Bruisin' ("deals 2 additional damage to it") on each of `hosts`. */
function boosted(game: GameState, hosts: readonly InstanceId[]): GameState {
  const instances = { ...game.instances };
  const deck = game.players[0]!.deck;
  hosts.forEach((host, i) => {
    const id = deck[i]!;
    instances[id] = { ...instances[id]!, cardId: CRUISIN, faceup: true, attachedTo: host };
    instances[host] = { ...instances[host]!, attachments: [...instances[host]!.attachments, id] };
  });
  return {
    ...game,
    instances,
    cardPool: { ...game.cardPool, [CRUISIN]: gameCardsById().get(CRUISIN)! },
    players: game.players.map((p, i) => (i === 0 ? { ...p, deck: deck.slice(hosts.length) } : p)),
  };
}

test("each target says its own additional damage, the source line only the ATK being divided", async () => {
  const store = new SessionStore(new LocalEngineHost());
  await startGiantWaspDevGame(store);
  const live = store.state.game!;
  const hosts = mercenaries(live).slice(0, 2) as InstanceId[];
  const game = boosted(live, hosts);
  const actions = store.state.legal!.actions;
  if (actions.kind !== "turn") throw new Error("expected a turn");
  const attack = actions.legal.find((e) => e.action.kind === "basicAttack" && e.targets.includes(hosts[0]!))!;
  let choice = beginDividePower(game, gameDeps(), attack)!;
  for (const host of hosts) choice = tapDivideTarget(game, gameDeps(), choice, host);

  const label = attackSourceLabel(game, gameDeps(), attack, true);
  const total = Number(/(\d+)$/.exec(label)![1]);
  expect(label).not.toContain("additional");
  const panel = dividePanelOf(game, gameDeps(), choice, { label, name: "", instanceId: hosts[0]! });
  expect(panel.title).toBe(`Divide ${total} damage`);
  const tiles = panel.options.filter((o) => hosts.includes(o.instanceId));
  expect(tiles.map((o) => o.lines.includes("+2 additional damage"))).toEqual([true, true]);

  // And that is what the engine deals: each share plus 2.
  for (let left = total - hosts.length; left > 0; left--) choice = tapDivideTarget(game, gameDeps(), choice, hosts[0]!);
  const events: GameEvent[] = [];
  let state = game;
  let command: Command | null = divideCommand(game, gameDeps(), choice)!;
  while (command) {
    const result = applyCommand(state, command, gameDeps());
    if (!result.ok) throw new Error(result.error.message);
    events.push(...result.events);
    state = result.state;
    const next = state.pendingChoice;
    command = next && {
      type: "resolveChoice",
      playerId: next.playerId,
      choiceId: next.choiceId,
      selectedOptionIds: next.options.slice(0, next.minSelections).map((o) => o.optionId),
    };
  }
  const dealt = events.flatMap((e) => (e.type === "damageDealt" ? [[e.targetInstanceId, e.amount]] : []));
  expect(dealt.slice(0, 2)).toEqual([
    [hosts[0], total - 1 + 2],
    [hosts[1], 1 + 2],
  ]);
}, 60_000);
