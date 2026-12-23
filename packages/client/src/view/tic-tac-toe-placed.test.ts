import type { GameState, PlayerId } from "@mc/engine";
import { describe, expect, test } from "vitest";
import { gameDeps } from "../content/game-deps.js";
import { LocalEngineHost } from "../engine/local-host.js";
import { codeOf } from "../store/dev-game-steps.js";
import { startDeadpoolQaGame } from "../store/dev-qa-deadpool-game.js";
import { SessionStore } from "../store/session-store.js";
import type { BackOutTrailEntry } from "./back-out.js";
import { optionNoticesOf } from "./option-notice.js";
import { unpayableTypes, ticTacToeGridOf } from "./tic-tac-toe-grid.js";
import { gridSpotlightLayout, gridSpotlightOf, gridSpotlightWords } from "./tic-tac-toe-placed.js";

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

describe("Tic-Tac-Toe's last space of a row (issue #1655)", () => {
  test("three uses fill the energy row: only the third plays the scene, with the token, and the card that paid", async () => {
    const { store, source, use } = await game();
    for (const column of [1, 2]) {
      await use(column);
      expect(gridSpotlightOf(store.state.commandTrail, store.state.game!)).toBeNull();
    }
    await use(3);
    const { commandTrail: trail, game: now } = store.state;
    const at = trail.findIndex((_, index) => gridSpotlightOf(trail.slice(0, index + 1), now!) !== null);
    const spot = gridSpotlightOf(trail.slice(0, at + 1), now!)!;
    expect(spot).toMatchObject({ source, placed: { row: 1, column: 3 } });
    expect(spot.grid.spaces.map((space) => space.state)).toEqual([
      ...Array(3).fill("filled"),
      ...Array(6).fill("closed"),
    ]);
    const paid = trail.flatMap(({ events }) =>
      events.flatMap((event) =>
        event.type === "paymentCommitted" ? event.fromHand.map((card) => card.instanceId) : [],
      ),
    );
    expect(spot.paidWith).toEqual([paid.at(-1)]);
    expect(gridSpotlightWords(spot)).toEqual({
      verdict: "Three in a line",
      outcome: "The damage goes on the last space of the row: top-right",
    });
    // The card is gone by then, and the notice that lists "Column 1 / Column 2 / Column 3" stays away.
    expect(now!.instances[source]!.counters.r1c3 ?? 0).toBe(0);
    expect(optionNoticesOf(trail[at]!.events, now!, null, gameDeps())).toEqual([]);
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
    const full: GameState = {
      ...store.state.game!,
      instances: {
        ...store.state.game!.instances,
        [source]: { ...store.state.game!.instances[source]!, counters: { r2c1: 1, r2c2: 1, r2c3: 1 } },
      },
    };
    const energyOnly = { ...choice, options: choice.options.filter((option) => !option.label.includes("mental")) };
    expect(unpayableTypes(ticTacToeGridOf(full, energyOnly)!, barred)).toEqual([]);
  });

  test("another card's lone option, or no command at all, plays nothing", async () => {
    const { store, source } = await game();
    const event = {
      type: "optionChosen",
      label: "Column 3",
      index: 2,
      onlyOption: true,
      unavailable: { sourceInstanceId: store.state.game!.players[0]!.hand[0], chooserId: null, options: [] },
    };
    const added = { type: "counterAdded", instanceId: source, counterType: "r1c3", amount: 1 };
    const command = { type: "resolveChoice", playerId: "p1" as PlayerId };
    const trail = [{ command, events: [event, added] }] as unknown as BackOutTrailEntry[];
    expect(gridSpotlightOf(trail, store.state.game!)).toBeNull();
    expect(gridSpotlightOf([], store.state.game!)).toBeNull();
  });

  test("the scene fits a small phone, a phone held sideways and a desktop", () => {
    for (const [width, height] of [
      [375, 667],
      [860, 360],
      [1440, 900],
    ] as const) {
      const layout = gridSpotlightLayout({ x: 0, y: 0, width, height }, 1)!;
      expect(layout.title.y).toBeGreaterThan(18);
      expect(layout.panel.x).toBeGreaterThanOrEqual(0);
      expect(layout.panel.x + layout.panel.width).toBeLessThanOrEqual(width);
      expect(layout.words.y + 70).toBeLessThanOrEqual(height);
    }
  });
});
