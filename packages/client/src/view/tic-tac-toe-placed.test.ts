import type { GameEvent, GameState, InstanceId } from "@mc/engine";
import { describe, expect, test } from "vitest";
import { gameDeps } from "../content/game-deps.js";
import { LocalEngineHost } from "../engine/local-host.js";
import { codeOf } from "../store/dev-game-steps.js";
import { startDeadpoolQaGame } from "../store/dev-qa-deadpool-game.js";
import { SessionStore } from "../store/session-store.js";
import { logLine } from "./log-lines.js";
import { optionNoticesOf } from "./option-notice.js";
import { unpayableTypes, ticTacToeGridOf } from "./tic-tac-toe-grid.js";
import { isLastSpaceTaken } from "./grid-space-name.js";
import { gridSpotlightLayout, gridSpotlightOf, gridSpotlightWords, type GridSpotlight } from "./tic-tac-toe-placed.js";

type Command = Record<string, unknown>;

/** The card played and used through the engine, answering each question with its first way on. */
async function game() {
  const store = new SessionStore(new LocalEngineHost());
  await startDeadpoolQaGame(store, "ticTacToe");
  const act = async (type: string): Promise<void> => {
    const actions = store.state.legal!.actions;
    if (actions.kind !== "turn") throw new Error("not a turn");
    const entry = actions.legal.find(({ example }) => {
      const command = example as unknown as Command;
      return command.type === type && codeOf(store.state.game!, command.cardInstanceId as string) === "44057";
    })!;
    expect(await store.dispatch(entry.example)).toBe(true);
  };
  await act("playCard");
  const source = Object.values(store.state.game!.instances).find((i) => (i.cardId as string) === "44057")!.instanceId;
  /** Spends an energy, and takes `column` when asked for a space. */
  const use = async (column: number): Promise<void> => {
    await act("useAbility");
    for (let choice = store.state.game!.pendingChoice; choice; choice = store.state.game!.pendingChoice) {
      const energy = choice.options.find((option) => option.label.startsWith("Spend an [energy]"));
      const space = choice.options.find((option) => option.label === `Column ${column}`);
      const hand = choice.options.find((option) => option.optionId.startsWith("hand:"));
      await store.resolveChoice([(energy ?? space ?? hand ?? choice.options[0]!).optionId]);
    }
  };
  return { store, source, use, act };
}

/** Every scene the store's updates would queue, with the events and the game each came from. */
function watch(store: SessionStore) {
  const seen: { spot: GridSpotlight; events: readonly GameEvent[]; game: GameState }[] = [];
  let [version, before] = [store.state.version, store.state.game!];
  store.subscribe((state) => {
    if (state.version === version || !state.game) return;
    const spot = gridSpotlightOf(state.lastEvents, before, state.commandTrail, state.version);
    if (spot) seen.push({ spot, events: state.lastEvents, game: state.game });
    [version, before] = [state.version, state.game];
  });
  return seen;
}

/** `state` with a token already on each of `spaces`. */
const withTokens = (state: GameState, source: InstanceId, spaces: readonly string[]): GameState => ({
  ...state,
  instances: {
    ...state.instances,
    [source]: { ...state.instances[source]!, counters: Object.fromEntries(spaces.map((space) => [space, 1])) },
  },
});

describe("Tic-Tac-Toe's three in a line (issue #1655)", () => {
  test("three uses fill the energy row: only the third plays the scene, with the token and the card that paid", async () => {
    const { store, source, use } = await game();
    const seen = watch(store);
    for (const column of [1, 2]) await use(column);
    expect(seen).toEqual([]);
    await use(3);
    expect(seen).toHaveLength(1);
    const { spot, events, game: now } = seen[0]!;
    expect(spot).toMatchObject({ source, placed: { row: 1, column: 3 } });
    expect(spot.grid.spaces.map((space) => space.state)).toEqual([
      ...Array(3).fill("filled"),
      ...Array(6).fill("closed"),
    ]);
    expect(spot.lines).toEqual([spot.grid.spaces.slice(0, 3)]);
    const paid = store.state.commandTrail.flatMap((entry) =>
      entry.events.flatMap((event) =>
        event.type === "paymentCommitted" ? event.fromHand.map((card) => card.instanceId) : [],
      ),
    );
    expect(spot.paidWith).toEqual([paid.at(-1)]);
    expect(gridSpotlightWords(spot)).toEqual({
      verdict: "Three in a line",
      outcome: "The last damage goes here: top-right",
    });
    // The space was never asked for: neither the notice nor the log calls it "Column 3".
    expect(events.some((event) => isLastSpaceTaken(event, now))).toBe(true);
    expect(optionNoticesOf(events, now, [now.players[0]!.playerId], gameDeps())).toEqual([]);
    const log = events.map((event) => logLine(event, now, null, gameDeps())?.text ?? "").join("\n");
    expect(log).toContain("Tic-Tac-Toe gets 1 top-right counter.");
    expect(log).not.toMatch(/Column|r1c3/);
  });

  test("a space the player picks plays it too, for a column, a diagonal, or both at once", async () => {
    const { store, source, use } = await game();
    let before = store.state.game!;
    let picked: readonly GameEvent[] = [];
    store.subscribe((state) => {
      if (!state.lastEvents.some((event) => event.type === "counterAdded")) before = state.game!;
      else picked = state.lastEvents;
    });
    await use(1);
    const made = (spaces: readonly string[]) =>
      gridSpotlightOf(picked, withTokens(before, source, spaces), store.state.commandTrail, 1)?.lines.map((line) =>
        line.map((space) => `r${space.row}c${space.column}`),
      );
    expect(made(["r2c1", "r3c1"])).toEqual([["r1c1", "r2c1", "r3c1"]]);
    expect(made(["r2c2", "r3c3"])).toEqual([["r1c1", "r2c2", "r3c3"]]);
    expect(made(["r2c1", "r3c1", "r2c2", "r3c3"])).toHaveLength(2);
    expect(made(["r2c1", "r3c3"])).toBeUndefined();
  });

  test("a resource nothing pays is named as closed, a full row is not", async () => {
    const { store, source, act } = await game();
    await act("useAbility");
    while (store.state.game!.pendingChoice!.prompt.kind === "chooseTarget")
      await store.resolveChoice([store.state.game!.pendingChoice!.options[0]!.optionId]);
    const choice = store.state.game!.pendingChoice!;
    const barred = [{ label: "Spend an [mental] resource" }];
    const grid = (state: GameState) => ticTacToeGridOf(state, choice)!;
    expect(unpayableTypes(grid(store.state.game!), barred)).toEqual(["mental"]);
    const full = withTokens(store.state.game!, source, ["r2c1", "r2c2", "r2c3"]);
    const energyOnly = { ...choice, options: choice.options.filter((option) => !option.label.includes("mental")) };
    expect(unpayableTypes(ticTacToeGridOf(full, energyOnly)!, barred)).toEqual([]);
  });

  test("another card's column, or a token put on by hand, plays nothing", async () => {
    const { store, source } = await game();
    const before = withTokens(store.state.game!, source, ["r1c1", "r1c2"]);
    const choice = { type: "optionChosen", label: "Column 3", index: 2 };
    const added = (instanceId: InstanceId) => ({ type: "counterAdded", instanceId, counterType: "r1c3", amount: 1 });
    const spotOf = (...events: object[]) => gridSpotlightOf(events as unknown as GameEvent[], before, [], 1);
    expect(spotOf(choice, added(source))).not.toBeNull();
    expect(spotOf(choice, added(before.players[0]!.hand[0]!))).toBeNull();
    expect(spotOf(added(source))).toBeNull();
    expect(spotOf()).toBeNull();
  });

  test("the scene fits a small phone, a phone held sideways and a desktop", () => {
    for (const [width, height] of [
      [375, 667],
      [860, 360],
      [1440, 900],
    ] as const) {
      const layout = gridSpotlightLayout({ x: 0, y: 0, width, height }, 1);
      const { panel } = layout.shown!;
      expect(layout.title.y).toBeGreaterThan(18);
      expect(panel.x).toBeGreaterThanOrEqual(0);
      expect(panel.x + panel.width).toBeLessThanOrEqual(width);
      expect(layout.words.y + 70).toBeLessThanOrEqual(height);
    }
    // Too short for the grid: the words alone, still on the screen.
    const short = gridSpotlightLayout({ x: 0, y: 0, width: 568, height: 270 }, 1);
    expect(short.shown).toBeNull();
    expect(short.title.y).toBeGreaterThan(18);
    expect(short.words.y + 70).toBeLessThanOrEqual(270);
  });
});
