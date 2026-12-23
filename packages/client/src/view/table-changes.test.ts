import { readFileSync } from "node:fs";
import type { GameEvent, GameState, InstanceId } from "@mc/engine";
import { beforeAll, describe, expect, test } from "vitest";
import { LocalEngineHost } from "../engine/local-host.js";
import { nextTurn } from "../store/dev-game-steps.js";
import { PIRATE_COMMANDER, PIRATE_LACKEY, playToSpacePirates } from "../store/dev-space-pirates-game.js";
import { SessionStore } from "../store/session-store.js";
import { COLLECTION_AREA, FRESH_WATCH, quietRemovalsOf, tableChanges, watchTable } from "./table-changes.js";

interface Played {
  readonly before: GameState;
  readonly after: GameState;
  readonly events: readonly GameEvent[];
}

/** The dev fixture played through the villain phase that brings the pirate in. */
async function pirates(card: string): Promise<Played> {
  const store = new SessionStore(new LocalEngineHost());
  expect(await playToSpacePirates(store, card)).toBe(true);
  const turn = await nextTurn(store);
  const before = store.state.game!;
  const events: GameEvent[] = [];
  const unsubscribe = store.subscribe((state) => events.push(...state.lastEvents));
  events.length = 0;
  await store.dispatch(turn!.legal.find((entry) => entry.action.kind === "endTurn")!.example);
  await nextTurn(store);
  unsubscribe();
  return { before, after: store.state.game!, events };
}

/** `state` with `id` taken out of the first player's hand and deck and put in `area` (The Collection) or removed. */
function removedIn(state: GameState, id: InstanceId, area: "removedFromGame" | "collection"): GameState {
  const without = (list: readonly InstanceId[]) => list.filter((other) => other !== id);
  return {
    ...state,
    players: state.players.map((player) => ({ ...player, hand: without(player.hand), deck: without(player.deck) })),
    ...(area === "collection"
      ? { scenarioAreas: { ...state.scenarioAreas, [COLLECTION_AREA]: [id] } }
      : { removedFromGame: [...state.removedFromGame, id] }),
  };
}

describe("a player card an encounter effect removes from the game (#1655)", () => {
  let lackey: Played;
  let commander: Played;
  beforeAll(async () => {
    lackey = await pirates(PIRATE_LACKEY);
    commander = await pirates(PIRATE_COMMANDER);
  }, 60_000);

  test("Pirate Lackey's card is found as taken from the deck", () => {
    const quiet = new Set(quietRemovalsOf(lackey.events, lackey.after));
    const { removals } = tableChanges(lackey.before, lackey.after, quiet);
    expect(removals).toHaveLength(1);
    expect(removals[0]).toMatchObject({ from: "deck", zone: "removedFromGame", playerId: "p1" });
    expect(lackey.after.removedFromGame).toContain(removals[0]!.instanceId);
  });

  test("Pirate Commander's card is found as taken from the hand or deck", () => {
    const quiet = new Set(quietRemovalsOf(commander.events, commander.after));
    const { removals } = tableChanges(commander.before, commander.after, quiet);
    expect(removals).toHaveLength(1);
    expect(removals[0]).toMatchObject({ zone: "removedFromGame" });
  });

  test("one put into The Collection says so", () => {
    const id = lackey.before.players[0]!.hand[0]!;
    const { removals } = tableChanges(lackey.before, removedIn(lackey.before, id, "collection"));
    expect(removals).toEqual([expect.objectContaining({ instanceId: id, from: "hand", zone: "collection" })]);
  });

  test("setup removes cards without telling", () => {
    const id = lackey.before.players[0]!.deck[0]!;
    const setup: GameState = { ...lackey.before, step: { phase: "setup", kind: "mulligan" } as GameState["step"] };
    expect(tableChanges(setup, removedIn(setup, id, "removedFromGame")).removals).toEqual([]);
  });

  test("a card the player played, or whose removal a player card resolved, is not told", () => {
    const [played, other] = lackey.before.players[0]!.hand as [InstanceId, InstanceId];
    const identity = lackey.before.players[0]!.identity.instanceId;
    const removedMove = (instanceId: InstanceId) =>
      ({ type: "cardMoved", instanceId, to: { kind: "removedFromGame" } }) as GameEvent;
    const events: GameEvent[] = [
      { type: "cardPlayed", instanceId: played } as GameEvent,
      removedMove(played),
      removedMove(other),
      { type: "abilityResolved", instanceId: identity } as GameEvent,
    ];
    const quiet = new Set(quietRemovalsOf(events, lackey.before));
    expect([...quiet].sort()).toEqual([played, other].sort());
    expect(tableChanges(lackey.before, removedIn(lackey.before, played, "removedFromGame"), quiet).removals).toEqual(
      [],
    );
  });
});

describe("an attached card changing hands (#1655)", () => {
  let before: GameState;
  let after: GameState;
  beforeAll(async () => {
    // The reporter's own game (issue #678): command 11 moves the Power Stone from Nebula to Gamora.
    const replay = JSON.parse(readFileSync(new URL("./fixtures/issue-678-replay.json", import.meta.url), "utf8")) as {
      config: never;
      commands: { command: never }[];
    };
    const store = new SessionStore(new LocalEngineHost());
    await store.start(replay.config);
    for (const { command } of replay.commands.slice(0, 11)) await store.dispatch(command);
    before = store.state.game!;
    await store.dispatch(replay.commands[11]!.command);
    after = store.state.game!;
  }, 60_000);

  test("is found once, from the old holder to the new one", () => {
    expect(tableChanges(before, after).handOvers).toEqual([
      expect.objectContaining({ cardId: "16149", from: before.villains[0]!.instanceId }),
    ]);
    expect(tableChanges(before, after).handOvers[0]!.to).toBe(after.players[0]!.identity.instanceId);
  });

  test("is told once by the watch, and not after a reset", () => {
    const first = watchTable(FRESH_WATCH, before, new Set(), false);
    const second = watchTable(first.watch, after, new Set(), false);
    expect(second.changes.handOvers).toHaveLength(1);
    expect(watchTable(second.watch, after, new Set(), false).changes.handOvers).toEqual([]);
    // Undo, a seek, a new game or a resume starts the watch over: the table it then sees is only the starting point.
    expect(watchTable(FRESH_WATCH, after, new Set(), false).changes.handOvers).toEqual([]);
  });

  test("a resumed villain phase replaying it says nothing until it has caught up", () => {
    const muted = { last: before, muted: true };
    const during = watchTable(muted, after, new Set(), true);
    expect(during.changes.handOvers).toEqual([]);
    const closed = watchTable({ ...during.watch, last: before }, after, new Set(), false);
    expect(closed.changes.handOvers).toEqual([]);
    expect(closed.watch.muted).toBe(false);
  });
});
