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
async function pirates(card: string, deck?: string): Promise<Played> {
  const store = new SessionStore(new LocalEngineHost());
  expect(await playToSpacePirates(store, card, deck)).toBe(true);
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

/** The pile the engine's own log says a removed card was taken from. */
const takenFrom = ({ events }: Played, id: InstanceId): string | undefined =>
  events.flatMap((event) =>
    event.type === "cardMoved" && event.instanceId === id && event.to.kind === "removedFromGame"
      ? [event.from.kind]
      : [],
  )[0];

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
    expect(takenFrom(lackey, removals[0]!.instanceId)).toBe("deck");
    expect(removals[0]).toMatchObject({ zone: "removedFromGame", playerId: "p1" });
    expect(lackey.after.removedFromGame).toContain(removals[0]!.instanceId);
  });

  test("Pirate Commander's card is found, taken from the hand", () => {
    const quiet = new Set(quietRemovalsOf(commander.events, commander.after));
    const { removals } = tableChanges(commander.before, commander.after, quiet);
    expect(removals).toHaveLength(1);
    expect(removals[0]).toMatchObject({ zone: "removedFromGame" });
    expect(takenFrom(commander, removals[0]!.instanceId)).toBe("hand");
  });

  test("one put into The Collection says so", () => {
    const id = lackey.before.players[0]!.hand[0]!;
    const { removals } = tableChanges(lackey.before, removedIn(lackey.before, id, "collection"));
    expect(removals).toEqual([expect.objectContaining({ instanceId: id, zone: "collection" })]);
  });

  test("setup removes cards without telling", () => {
    const id = lackey.before.players[0]!.deck[0]!;
    const setup: GameState = { ...lackey.before, step: { phase: "setup", kind: "mulligan" } as GameState["step"] };
    expect(tableChanges(setup, removedIn(setup, id, "removedFromGame")).removals).toEqual([]);
  });

  test.each(["nebula-justice", "rogue-protection"])(
    "a hero whose own ability resolves later in the same command (%s) still sees the card Pirate Lackey took",
    async (deck) => {
      const { before, after, events } = await pirates(PIRATE_LACKEY, deck);
      const move = events.findIndex((event) => event.type === "cardMoved" && event.to.kind === "removedFromGame");
      const identity = after.players[0]!.identity.instanceId;
      // The case this is about: the hero's ability is the next one the log announces after the removal.
      expect(events.slice(move).find((event) => event.type === "abilityResolved")).toMatchObject({
        instanceId: identity,
      });
      expect(tableChanges(before, after, new Set(quietRemovalsOf(events, after))).removals).toHaveLength(1);
    },
    60_000,
  );

  test("the engine names the pirate on each move it makes", () => {
    for (const { events, after } of [lackey, commander]) {
      const move = events.find((event) => event.type === "cardMoved" && event.to.kind === "removedFromGame");
      const why = move?.type === "cardMoved" ? move.why : undefined;
      if (why?.kind !== "takenByEffect") throw new Error("the move names no source");
      expect([PIRATE_LACKEY, PIRATE_COMMANDER]).toContain(after.instances[why.sourceInstanceId]!.cardId);
    }
  });

  describe("whose doing it was", () => {
    const removedMove = (instanceId: InstanceId, by: InstanceId, from: "hand" | "deck" | "discard" = "hand") =>
      ({
        type: "cardMoved",
        instanceId,
        from: { kind: from },
        to: { kind: "removedFromGame" },
        why: { kind: "takenByEffect", sourceInstanceId: by },
      }) as GameEvent;

    test("a player card's ability is the player's own doing", () => {
      const [played, other] = lackey.before.players[0]!.hand as [InstanceId, InstanceId];
      const identity = lackey.before.players[0]!.identity.instanceId;
      expect(quietRemovalsOf([removedMove(other, identity)], lackey.before)).toEqual([other]);
      expect(quietRemovalsOf([removedMove(other, played)], lackey.before)).toEqual([other]);
    });

    test("a card played earlier in the phase is still told when an encounter card takes it later", () => {
      const played = lackey.before.players[0]!.hand[0]!;
      const events = [
        { type: "cardPlayed", instanceId: played } as GameEvent,
        removedMove(played, lackey.before.villains[0]!.instanceId, "deck"),
      ];
      expect(quietRemovalsOf(events, lackey.before)).toEqual([]);
    });

    test("an interrupt of the player's in the middle of the villain's ability does not hide what the villain took", () => {
      const [mine, taken] = lackey.before.players[0]!.hand as [InstanceId, InstanceId];
      const villain = lackey.before.villains[0]!.instanceId;
      const events = [
        { type: "abilityResolved", instanceId: villain } as GameEvent,
        { type: "abilityResolved", instanceId: mine } as GameEvent,
        removedMove(taken, villain, "deck"),
      ];
      expect(quietRemovalsOf(events, lackey.before)).toEqual([]);
    });

    test("a card shuffled out of the discard pile and then removed is told; one removed straight from it is not", () => {
      const id = lackey.before.players[0]!.deck[0]!;
      const discarded: GameState = {
        ...lackey.before,
        players: lackey.before.players.map((player) => ({
          ...player,
          deck: player.deck.filter((other) => other !== id),
          discard: [...player.discard, id],
        })),
      };
      const after = removedIn(discarded, id, "removedFromGame");
      const gone = {
        ...after,
        players: after.players.map((p) => ({ ...p, discard: p.discard.filter((c) => c !== id) })),
      };
      const told = (from: "deck" | "discard") =>
        tableChanges(
          discarded,
          gone,
          new Set(quietRemovalsOf([removedMove(id, gone.villains[0]!.instanceId, from)], gone)),
        ).removals;
      expect(told("deck")).toEqual([expect.objectContaining({ instanceId: id })]);
      expect(told("discard")).toEqual([]);
    });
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

  test("SP//dr's form change moves an upgrade between her own two cards, which hands nothing over", () => {
    const [stone] = tableChanges(before, after).handOvers;
    const ofHers: GameState = {
      ...after,
      players: after.players.map((player, seat) =>
        seat === 0 ? { ...player, identity: { ...player.identity, separatedCardInstanceId: stone!.from } } : player,
      ),
    };
    expect(tableChanges(before, ofHers).handOvers).toEqual([]);
  });

  test("is told once by the watch, and not after a reset", () => {
    const first = watchTable(FRESH_WATCH, before, new Set(), false);
    const second = watchTable(first.watch, after, new Set(), false);
    expect(second.changes.handOvers).toHaveLength(1);
    expect(watchTable(second.watch, after, new Set(), false).changes.handOvers).toEqual([]);
    // Undo, a seek, a new game or a resume starts the watch over: the table it then sees is only the starting point.
    expect(watchTable(FRESH_WATCH, after, new Set(), false).changes.handOvers).toEqual([]);
  });

  test("a resumed villain phase says nothing until its replay has caught up, then tells what is new", () => {
    const muted = { last: before, muted: true };
    const during = watchTable(muted, after, new Set(), true);
    expect(during.changes.handOvers).toEqual([]);
    // Caught up, with the phase still open: the jump to the engine's table is old news, the next change is not.
    const caughtUp = watchTable({ ...during.watch, last: after }, before, new Set(), false);
    expect(caughtUp.changes.handOvers).toEqual([]);
    expect(watchTable(caughtUp.watch, after, new Set(), false).changes.handOvers).toHaveLength(1);
  });
});
