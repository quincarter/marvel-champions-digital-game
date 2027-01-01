/**
 * Issue #1827 (reported by @bluefireF5ran), sections 2.1 to 2.4, each played on the engine's own commands with the log
 * written after every command: a card an ability readied, a card discarded from the deck and then added to hand, a cost
 * paid from another card's counters, and a thwart for 0.
 */
import { cardId, PLAYABLE_CARDS } from "@mc/content";
import { applyCommand, type Command, type GameEvent, type GameState, type InstanceId } from "@mc/engine";
import { beforeAll, describe, expect, test } from "vitest";
import { POOL_DEPS } from "../content/pool.js";
import { LocalEngineHost } from "../engine/local-host.js";
import { inLanguage } from "../i18n/translate.js";
import { playToHeroForm } from "../store/dev-amplify-withheld-game.js";
import { recardFromDeck } from "../store/dev-weapon-cost-game.js";
import { SessionStore } from "../store/session-store.js";
import { appendEvents, emptyLog } from "./log-lines.js";
import { shownLine } from "./log-words.js";

const GAMORA = "19020";
const ANGELA = "18011";
const LEADING_BLOW = "19017";
const WE_ARE_GROOT = "16006";
const DIGGING_DEEP = "40060";

async function heroGame(starterDeckId: string): Promise<GameState> {
  const store = new SessionStore(new LocalEngineHost());
  await store.start({ scenarioId: "rhino", difficulty: "standard", players: [{ starterDeckId }], seed: 2026 });
  await playToHeroForm(store);
  return store.state.game!;
}

/** Plays `command`, takes the offered `accept` abilities, and answers every other choice with its fewest picks. */
function played(start: GameState, command: Command, ...accept: string[]) {
  let state = start;
  let log = emptyLog();
  const events: GameEvent[] = [];
  const step = (next: Command): void => {
    const result = applyCommand(state, next, POOL_DEPS);
    if (!result.ok) throw new Error(`${next.type}: ${JSON.stringify(result)}`);
    state = result.state;
    events.push(...result.events);
    log = appendEvents(log, result.events, state, state.players[0]!.playerId, POOL_DEPS);
  };
  step(command);
  for (let guard = 0; guard < 40 && state.pendingChoice && !state.outcome; guard++) {
    const choice = state.pendingChoice;
    const wanted = choice.options.find((option) => accept.some((ability) => option.optionId.includes(ability)));
    step({
      type: "resolveChoice",
      playerId: choice.playerId,
      choiceId: choice.choiceId,
      selectedOptionIds: wanted
        ? [wanted.optionId]
        : choice.options.slice(0, choice.minSelections).map((option) => option.optionId),
    });
  }
  const text = (): string[] => log.lines.map(shownLine).map((line) => line.text);
  return { state, events, en: text(), es: inLanguage("es", text) };
}

const seatOf = (state: GameState) => state.players[0]!;
const heroOf = (state: GameState): InstanceId => seatOf(state).identity.instanceId;
const patch = (state: GameState, id: InstanceId, change: object): GameState => ({
  ...state,
  instances: { ...state.instances, [id]: { ...state.instances[id]!, ...change } },
});
const schemeOf = (state: GameState): InstanceId => state.mainScheme.instanceId;
/** `id` printed as `code`. */
function printedAs(state: GameState, id: InstanceId, code: string): GameState {
  const card = PLAYABLE_CARDS.find((c) => c.id === cardId(code))!;
  return patch({ ...state, cardPool: { ...state.cardPool, [card.id]: card } }, id, { cardId: card.id });
}
const thwart = (state: GameState, thwarterInstanceId: InstanceId): Command => ({
  type: "basicThwart",
  playerId: seatOf(state).playerId,
  thwarterInstanceId,
  schemeInstanceId: schemeOf(state),
});
const readied = (lines: readonly string[]): string[] => lines.filter((line) => /\breadies\b|\bprepara\b/.test(line));

let groot: GameState;
beforeAll(async () => {
  groot = await heroGame("groot-protection");
  groot = patch(groot, schemeOf(groot), { threat: 3 });
}, 60_000);

describe("2.1: a card an ability readied", () => {
  test("names the card that readied it (Leading Blow, whose ready follows the whole attack)", () => {
    const { state, id } = recardFromDeck(groot, LEADING_BLOW, "hand");
    const game = played(
      state,
      {
        type: "basicAttack",
        playerId: seatOf(state).playerId,
        attackerInstanceId: heroOf(state),
        targetInstanceId: state.villains[0]!.instanceId,
      },
      LEADING_BLOW,
    );
    expect(game.events).toContainEqual({
      type: "cardReadied",
      instanceId: heroOf(state),
      sourceInstanceId: id,
    });
    expect(readied(game.en)).toEqual(["Leading Blow readies Groot."]);
    expect(readied(game.es)).toHaveLength(1);
    expect(readied(game.es)[0]).toContain("prepara a Groot");
  });

  test("the ready at the end of the player phase stays quiet", () => {
    const tired = patch(groot, heroOf(groot), { exhausted: true });
    const game = played(tired, { type: "endTurn", playerId: seatOf(tired).playerId });
    expect(game.events).toContainEqual({ type: "cardReadied", instanceId: heroOf(tired) });
    expect(readied(game.en)).toEqual([]);
  });
});

describe("2.2: a card discarded from the deck and then added to hand", () => {
  /** Gamora in play, over a deck of exactly one resource and then one event. */
  const gamora = (deckSize: 2 | "whole") => {
    const { state, id } = recardFromDeck(groot, GAMORA, "playArea");
    const [first, second] = seatOf(state).deck as [InstanceId, InstanceId];
    const stacked = printedAs(printedAs(state, first, "01088"), second, WE_ARE_GROOT);
    return {
      id,
      second,
      state:
        deckSize === "whole"
          ? stacked
          : {
              ...stacked,
              players: stacked.players.map((player) => ({ ...player, deck: [first, second] })),
            },
    };
  };

  test("is told when the emptied deck was shuffled in between", () => {
    const { state, id, second } = gamora(2);
    const game = played(state, thwart(state, id), `${GAMORA}.gamora-response`);
    expect(seatOf(game.state).hand).toContain(second);
    expect(game.en).toContain('"We Are Groot" goes from your deck to your hand.');
    expect(game.es.filter((line) => line.includes("pasa de tu mazo a tu mano"))).toHaveLength(1);
  });

  test("is still told once, from the discard pile, when the deck had cards left", () => {
    const { state, id, second } = gamora("whole");
    const game = played(state, thwart(state, id), `${GAMORA}.gamora-response`);
    expect(seatOf(game.state).hand).toContain(second);
    expect(game.en.filter((line) => line.includes("We Are Groot") && line.includes("hand"))).toHaveLength(1);
  });

  test("is told for a card that returns itself, a command after its discard (Digging Deep)", () => {
    const { state, id, second } = gamora(2);
    const only = {
      ...printedAs(state, second, DIGGING_DEEP),
      players: state.players.map((player) => ({ ...player, deck: [second] })),
    };
    const game = played(only, thwart(only, id), `${GAMORA}.gamora-response`, DIGGING_DEEP);
    expect(seatOf(game.state).hand).toContain(second);
    expect(game.en.filter((line) => /Digging Deep.* to your hand/.test(line))).toEqual([
      "Digging Deep goes from your deck to your hand.",
    ]);
  });

  test("a draw never names its card, not even one just discarded from that deck", () => {
    const playerId = seatOf(groot).playerId;
    const id = seatOf(groot).deck[0]!;
    const card = groot.instances[id]!.cardId;
    const deck = { kind: "deck", playerId } as const;
    const events: GameEvent[] = [
      { type: "cardMoved", instanceId: id, cardId: card, from: deck, to: { kind: "discard", playerId } },
      { type: "cardMoved", instanceId: id, cardId: card, from: deck, to: { kind: "hand", playerId } },
      { type: "cardDrawn", playerId, instanceId: id },
    ];
    const text = appendEvents(emptyLog(), events, groot, playerId, POOL_DEPS)
      .lines.map(shownLine)
      .map((line) => line.text);
    expect(text.filter((line) => line.includes("deck to your hand"))).toEqual([]);
  });
});

describe("2.3: a cost paid from another card's counters", () => {
  test('"We Are Groot" says the 3 counters Groot had, not the 4 it may take', () => {
    const { state: dealt, id } = recardFromDeck(groot, WE_ARE_GROOT, "hand");
    const state = patch(dealt, heroOf(dealt), { counters: { growth: 3 } });
    const payment = seatOf(state)
      .hand.filter((other) => other !== id)
      .slice(0, 1);
    const game = played(state, {
      type: "playCard",
      playerId: seatOf(state).playerId,
      cardInstanceId: id,
      payment: payment.map((fromHand) => ({ fromHand })),
      attachToInstanceId: null,
    } as unknown as Command);
    expect(game.events).toContainEqual(
      expect.objectContaining({ type: "counterRemoved", instanceId: heroOf(state), counterType: "growth" }),
    );
    expect(game.en.filter((line) => /remove \d/.test(line))).toEqual([]);
    expect(game.en).toContain("Groot loses 3 growth counters.");
  });
});

describe("2.4: a thwart for 0", () => {
  test("says it removed nothing (Angela's THW of 0)", () => {
    const { state, id } = recardFromDeck(groot, ANGELA, "playArea");
    const game = played(state, thwart(state, id));
    expect(game.events).toContainEqual({
      type: "thwartRemovedNothing",
      thwarterInstanceId: id,
      schemeInstanceId: schemeOf(state),
    });
    expect(game.en.filter((line) => line.includes("removes no threat from"))).toEqual([
      expect.stringMatching(/^Angela's thwart removes no threat from /),
    ]);
    expect(game.es.filter((line) => line.includes("no quita Amenaza de"))).toHaveLength(1);
  });

  test("a thwart that removes threat keeps its own line only", () => {
    const game = played(groot, thwart(groot, heroOf(groot)));
    expect(game.events.some((event) => event.type === "thwartRemovedNothing")).toBe(false);
  });
});
