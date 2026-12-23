import {
  applyCommand,
  cardOf,
  paymentOptionsPool,
  printedResources,
  type GameState,
  type InstanceId,
  type PendingChoice,
} from "@mc/engine";
import { describe, expect, test } from "vitest";
import { gameDeps } from "../content/game-deps.js";
import { LocalEngineHost } from "../engine/local-host.js";
import { codeOf } from "../store/dev-game-steps.js";
import { startDeadpoolQaGame } from "../store/dev-qa-deadpool-game.js";
import { SessionStore } from "../store/session-store.js";
import type { BackOutTrailEntry } from "./back-out.js";
import { counterNote, countersOf } from "./board-model.js";
import { logLine } from "./log-lines.js";
import { shownSpendChoice } from "./spend-choice.js";
import {
  carriedSelection,
  CLOSED_BESIDE,
  gridPaidWith,
  gridWithClosedRows,
  pickedSpace,
  ticTacToeGridOf,
  ticTacToeLayout,
  type TicTacToeGrid,
} from "./tic-tac-toe-grid.js";
import { payableForType } from "./typed-spend.js";

const pendingOf = (store: SessionStore): PendingChoice => {
  const choice = store.state.game?.pendingChoice;
  if (!choice) throw new Error("no choice");
  return choice;
};
const gridOf = (store: SessionStore): TicTacToeGrid => ticTacToeGridOf(store.state.game!, pendingOf(store))!;
const states = (grid: TicTacToeGrid): string[] => grid.spaces.map((space) => space.state);

/** Tic-Tac-Toe in play and used, through the store: stopped on the resource type. */
async function used(): Promise<{ store: SessionStore; source: string }> {
  const store = new SessionStore(new LocalEngineHost());
  await startDeadpoolQaGame(store, "ticTacToe");
  const act = async (pick: (command: Record<string, unknown>) => boolean): Promise<void> => {
    const actions = store.state.legal!.actions;
    if (actions.kind !== "turn") throw new Error("not a turn");
    const entry = actions.legal.find((e) => pick(e.example as unknown as Record<string, unknown>))!;
    expect(await store.dispatch(entry.example)).toBe(true);
  };
  const isCard = (id: unknown): boolean => codeOf(store.state.game!, id as string) === "44057";
  await act((command) => command.type === "playCard" && isCard(command.cardInstanceId));
  await act((command) => command.type === "useAbility" && isCard(command.cardInstanceId));
  const source = Object.values(store.state.game!.instances).find((i) => (i.cardId as string) === "44057")!.instanceId;
  return { store, source };
}

const withToken = (game: GameState, source: string, cell: string): GameState => ({
  ...game,
  instances: {
    ...game.instances,
    [source]: { ...game.instances[source as never]!, counters: { [cell]: 1 } },
  },
});

describe("Tic-Tac-Toe as a grid (issue #1655)", () => {
  test("a use from the resource to the space: every answer is on the grid, and the card that paid is found", async () => {
    const { store, source } = await used();
    const type = gridOf(store);
    expect(type).toMatchObject({ source, step: "type" });
    const offered = pendingOf(store).options.length;
    expect(type.spaces.filter((space) => space.state === "open")).toHaveLength(offered * 3);
    // Each space has a stop of its own, and each option's id is one of them.
    const stops = type.spaces.flatMap((space) => space.stop ?? []);
    expect(new Set(stops).size).toBe(offered * 3);
    for (const option of pendingOf(store).options) expect(stops).toContain(option.optionId);

    const space = type.spaces.find((at) => at.state === "open" && at.column === 3)!;
    const tapped = { source: type.source, choiceId: pendingOf(store).choiceId, row: space.row, column: 3 };
    expect(pickedSpace(type, [space.optionId!], tapped)).toBe(space);
    expect(pickedSpace(type, [space.optionId!], null)).toMatchObject({ row: space.row, column: 1 });
    expect(pickedSpace(type, [], tapped)).toBeNull();
    await store.resolveChoice([space.optionId!]);

    const spend = pendingOf(store);
    expect(spend.prompt.kind).toBe("spendResources");
    const shown = payableForType(store.state.game!, spend, gameDeps());
    expect(shown.options.length).toBeGreaterThan(0);
    const paid = shown.options.find((option) => option.optionId.startsWith("hand:"))!;
    await store.resolveChoice([paid.optionId]);
    // Whom to heal is asked between the payment and the space; the space tapped at the start is still kept.
    expect(pendingOf(store).prompt.kind).toBe("chooseTarget");
    while (pendingOf(store).prompt.kind === "chooseTarget")
      await store.resolveChoice([pendingOf(store).options[0]!.optionId]);

    const place = gridOf(store);
    expect(place.step).toBe("space");
    expect(place.spaces.filter((at) => at.state === "open").map((at) => at.row)).toEqual(Array(3).fill(space.row));
    const trail = store.state.commandTrail;
    expect(carriedSelection(place, tapped, trail)).toEqual([
      place.spaces.find((at) => at.state === "open" && at.column === 3)!.optionId,
    ]);
    expect(carriedSelection(place, null, trail)).toEqual([]);
    // A pick left over from a use that was given up: this use never answered that question.
    const again = trail.find((entry) => entry.command.type === "useAbility")!;
    expect(carriedSelection(place, tapped, [...trail, again])).toEqual([]);
    expect(gridPaidWith(store.state.commandTrail, place.source)).toEqual([paid.optionId.slice("hand:".length)]);
    await store.resolveChoice(carriedSelection(place, tapped, trail));
    expect(store.state.game!.instances[place.source]!.counters[`r${space.row}c3`]).toBe(1);
    // The table and the log name the space, never the counter's id ("r1c3").
    const named = `1 ${["top-right", "middle-right", "bottom-right"][space.row - 1]} counter`;
    expect(counterNote(countersOf(store.state.game!, place.source))).toBe(named);
    const added = {
      type: "counterAdded",
      instanceId: place.source,
      counterType: `r${space.row}c3`,
      amount: 1,
    } as const;
    expect(logLine(added, store.state.game!, null, gameDeps())?.text).toBe(`Tic-Tac-Toe gets ${named}.`);
  });

  test("a filled space is not offered, and the option moves to the row's next space", async () => {
    const { store, source } = await used();
    const choice = pendingOf(store);
    const first = gridOf(store).spaces.find((at) => at.state === "open")!;
    const grid = ticTacToeGridOf(withToken(store.state.game!, source, `r${first.row}c1`), choice)!;
    const at = grid.spaces.indexOf(grid.spaces.find((s) => s.row === first.row)!);
    expect(states(grid).slice(at, at + 3)).toEqual(["filled", "open", "open"]);
    expect(grid.spaces[at + 1]!.stop).toBe(first.optionId);
  });

  test("only what pays the type is offered: the type, a wild, never another type", async () => {
    const { store } = await used();
    const game = store.state.game!;
    const spend = {
      ...pendingOf(store),
      prompt: { kind: "spendResources", requirement: { energy: 1 } },
      options: game.players[0]!.hand.map((id) => ({
        optionId: `hand:${id}`,
        label: id,
        ref: { kind: "card", instanceId: id },
      })),
      minSelections: 0,
      maxSelections: game.players[0]!.hand.length,
    } as unknown as PendingChoice;
    const pays = (optionId: string): boolean => {
      const pool = printedResources(cardOf(game, optionId.slice("hand:".length) as InstanceId)!);
      return pool.energy > 0 || pool.wild > 0;
    };
    const expected = spend.options.filter((option) => pays(option.optionId)).map((option) => option.optionId);
    expect(expected.length, "the hand holds both kinds").toBeGreaterThan(0);
    expect(expected.length).toBeLessThan(spend.options.length);
    expect(payableForType(game, spend, gameDeps()).options.map((option) => option.optionId)).toEqual(expected);
  });

  test("a card that pays only by exhausting another keeps its place, so its way of paying is still on the sheet", async () => {
    const { store } = await used();
    const base = store.state.game!;
    const [support, ally, ...others] = base.players[0]!.hand;
    // Organizational Support prints a mental; Headpool, who shares a Trait with Deadpool, prints a physical.
    const as = (id: InstanceId, cardId: string) => ({ ...base.instances[id]!, cardId: cardId as never });
    const game: GameState = {
      ...base,
      players: base.players.map((player) => ({
        ...player,
        hand: [support!, ...others],
        playArea: [...player.playArea, ally!],
      })),
      instances: { ...base.instances, [support!]: as(support!, "50014"), [ally!]: as(ally!, "44014") },
    };
    const way = `hand:${support}:50014.organizational-support-interrupt@exhausted=${ally}`;
    const player = base.players[0]!.playerId;
    expect(paymentOptionsPool(game, gameDeps(), player, [`hand:${support}`], null)?.physical).toBe(0);
    expect(paymentOptionsPool(game, gameDeps(), player, [way], null)?.physical).toBe(1);
    const spend = {
      ...pendingOf(store),
      prompt: { kind: "spendResources", requirement: { physical: 1 } },
      options: [`hand:${support}`, way].map((optionId) => ({
        optionId,
        label: optionId,
        ref: { kind: "card", instanceId: support },
      })),
      minSelections: 0,
      maxSelections: 2,
    } as unknown as PendingChoice;
    const shown = shownSpendChoice(payableForType(game, spend, gameDeps()));
    expect(shown.options.map((option) => option.optionId)).toContain(`hand:${support}`);
    expect(shown.options.length).toBe(2);
  });

  test("a card in play that generates the type is offered beside the hand, and shown as what paid", async () => {
    const { store, source } = await used();
    const base = store.state.game!;
    const [shooter, ...hand] = base.players[0]!.hand;
    const player = base.players[0]!.playerId;
    // Web-Shooter, whose web counter generates a wild.
    const webShooter = {
      ...base.instances[shooter!]!,
      cardId: "01008" as never,
      controllerId: player,
      counters: { web: 3 },
    };
    const start: GameState = {
      ...base,
      players: base.players.map((p) => ({ ...p, hand, playArea: [...p.playArea, shooter!] })),
      instances: { ...base.instances, [shooter!]: webShooter },
    };
    const answer = (game: GameState, optionId: string) => {
      const command = {
        type: "resolveChoice" as const,
        playerId: player,
        choiceId: game.pendingChoice!.choiceId,
        selectedOptionIds: [optionId],
      };
      const result = applyCommand(game, command, gameDeps());
      if (!result.ok) throw new Error(result.error.message);
      return { game: result.state, entry: { playerId: player, command, events: result.events } };
    };
    const energy = start.pendingChoice!.options.find((option) => option.label.startsWith("Spend an [energy]"))!;
    const paying = answer(start, energy.optionId).game;
    const offered = payableForType(paying, paying.pendingChoice!, gameDeps()).options;
    const generator = offered.find((option) => option.optionId.startsWith(`ability:${shooter}`));
    expect(generator, offered.map((option) => option.optionId).join()).toBeDefined();
    const paid = answer(paying, generator!.optionId);
    expect(paid.game.pendingChoice!.prompt.kind).toBe("chooseTarget");
    const healed = answer(paid.game, paid.game.pendingChoice!.options[0]!.optionId).game;
    expect(ticTacToeGridOf(healed, healed.pendingChoice!)?.step).toBe("space");
    const use = {
      command: { type: "useAbility", playerId: player, cardInstanceId: source },
      events: [],
    } as unknown as BackOutTrailEntry;
    const [other] = hand;
    const response = {
      ...paid.entry,
      events: [
        { type: "paymentCommitted", playerId: player, payingForInstanceId: other, fromHand: [{ instanceId: other }] },
      ],
    } as unknown as BackOutTrailEntry;
    expect(gridPaidWith([use, paid.entry, response], source as InstanceId)).toEqual([shooter]);
  });

  /** Pays with `first` while Wiggle Room prevents the damage it costs, and covers with an Energy when asked. */
  async function payingFails(first: string, withEnergy: boolean) {
    const { store, source } = await used();
    const base = store.state.game!;
    const [card, wiggle, energy, mental, ...others] = base.players[0]!.hand as [
      InstanceId,
      InstanceId,
      InstanceId,
      InstanceId,
    ];
    const player = base.players[0]!.playerId;
    const as = (id: InstanceId, cardId: string) => ({
      [id]: { ...base.instances[id]!, cardId: cardId as never, controllerId: player },
    });
    const inPlay = first === "43010";
    const hand = [...(inPlay ? [] : [card]), wiggle, energy, mental, ...others];
    let game: GameState = {
      ...base,
      players: base.players.map((p) => ({ ...p, hand, playArea: inPlay ? [...p.playArea, card] : p.playArea })),
      instances: {
        ...base.instances,
        ...as(card, first),
        ...as(wiggle, "05005"),
        ...as(energy, "01088"),
        ...as(mental, "01089"),
      },
    };
    const trail = [
      { command: { type: "useAbility", playerId: player, cardInstanceId: source }, events: [] },
    ] as unknown as BackOutTrailEntry[];
    let cover: PendingChoice | null = null;
    for (let choice = game.pendingChoice!; ticTacToeGridOf(game, choice)?.step !== "space";) {
      const { prompt, options } = choice;
      const having = (text: string) => options.filter((o) => `${o.optionId} ${o.label}`.includes(text));
      let picks = having(wiggle);
      if (prompt.kind === "spendResources" && prompt.shortfall) {
        cover = payableForType(game, choice, gameDeps());
        picks = having(energy);
      } else if (prompt.kind === "spendResources")
        // The card's own ability, where it has a way of paying besides its printed resource.
        picks = [...having(card).slice(-1), ...(withEnergy ? having(energy) : [])];
      else if (ticTacToeGridOf(game, choice)) picks = having("Spend an [energy]");
      const command = {
        type: "resolveChoice" as const,
        playerId: choice.playerId,
        choiceId: choice.choiceId,
        selectedOptionIds: (picks.length > 0 ? picks : options.slice(0, 1)).map((option) => option.optionId),
      };
      const result = applyCommand(game, command, gameDeps());
      if (!result.ok) throw new Error(result.error.message);
      trail.push({ playerId: player, command, events: result.events } as unknown as BackOutTrailEntry);
      game = result.state;
      choice = game.pendingChoice!;
    }
    const failed = trail.flatMap(({ events }) => events).some((event) => event.type === "resourceCostNotPaid");
    expect(failed, "the resource's own cost was not paid").toBe(true);
    return { card, energy, mental, cover, paidWith: gridPaidWith(trail, source as InstanceId) };
  }

  test("a resource whose own cost fails did not pay: the card that covers for it did", async () => {
    // Grim Resolve (43010) takes 1 damage for its resource.
    const { energy, mental, cover, paidWith } = await payingFails("43010", false);
    const offered = cover!.options.map((option) => option.optionId);
    expect(offered).toContain(`hand:${energy}`);
    expect(offered, "Genius (mental) cannot cover an energy").not.toContain(`hand:${mental}`);
    expect(paidWith).toEqual([energy]);
  });

  test("a failed resource beside a card that pays anyway is not shown, and one spent from hand is", async () => {
    const beside = await payingFails("43010", true);
    expect(beside.cover).toBeNull();
    expect(beside.paidWith).toEqual([beside.energy]);
    // Energy Siphon (58006) prints an energy of its own; only what its damage would have added is lost.
    const siphon = await payingFails("58006", false);
    expect(siphon.cover).toBeNull();
    expect(siphon.paidWith).toEqual([siphon.card]);
  });

  test("why a row is closed goes under the grid, or beside it on a phone held sideways", () => {
    const upright = gridWithClosedRows({ x: 20, y: 200, width: 335, height: 340 }, 0, 18)!;
    expect(upright.words!.place).toBe("under");
    expect(upright.words!.y + 18).toBeLessThanOrEqual(540);
    const area = { x: 310, y: 126, width: 488, height: 122 };
    const sideways = gridWithClosedRows(area, 0, 18)!;
    expect(sideways.words!.place).toBe("beside");
    expect(sideways.words!.x - CLOSED_BESIDE / 2).toBeGreaterThan(sideways.board.grid.x + sideways.board.grid.width);
    expect(sideways.words!.x + CLOSED_BESIDE / 2).toBeLessThanOrEqual(area.x + area.width);
    // A window too narrow for the side as well still says why, under a squashed grid.
    expect(gridWithClosedRows({ x: 0, y: 0, width: 280, height: 140 }, 0, 18)!.words!.place).toBe("under");
    expect(gridWithClosedRows(area, 0, null)).toEqual({ board: ticTacToeLayout(area, 0), words: null });
  });

  test("any other choice keeps its rows", async () => {
    const { store } = await used();
    const choice = pendingOf(store);
    const game = store.state.game!;
    const other = { ...choice, options: [{ ...choice.options[0]!, label: "Draw 1 card" }] };
    expect(ticTacToeGridOf(game, other)).toBeNull();
    expect(payableForType(game, choice, gameDeps())).toBe(choice);
  });

  test("the grid is square with spaces a finger can press, the card beside it, or not drawn at all", () => {
    const phone = ticTacToeLayout({ x: 20, y: 200, width: 335, height: 260 }, 1)!;
    expect(phone.grid.width).toBe(phone.grid.height);
    expect(phone.spaces[0]!.width).toBeGreaterThanOrEqual(44);
    const [card] = phone.cards;
    expect(card!.x).toBeGreaterThanOrEqual(phone.grid.x + phone.grid.width);
    expect(card!.x + card!.width).toBeLessThanOrEqual(355);
    expect(card!.y + card!.height).toBeLessThanOrEqual(460);
    // A phone held sideways: shorter than a square grid needs, so the spaces are wider than tall.
    const sideways = ticTacToeLayout({ x: 310, y: 126, width: 488, height: 122 }, 1)!;
    expect(sideways.spaces[0]!.height).toBeGreaterThanOrEqual(36);
    expect(sideways.spaces[0]!.width).toBeGreaterThanOrEqual(60);
    expect(sideways.cards[0]!.x + sideways.cards[0]!.width).toBeLessThanOrEqual(798);
    expect(sideways.cards[0]!.y + sideways.cards[0]!.height).toBeLessThanOrEqual(248);
    expect(ticTacToeLayout({ x: 0, y: 0, width: 600, height: 90 }, 0)).toBeNull();
  });
});
