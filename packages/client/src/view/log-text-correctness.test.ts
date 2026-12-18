/** Multi-villain QA: main scheme names, a mid-sentence "You", status words where there are no chips. */
import { beforeAll, describe, expect, test } from "vitest";
import { shownLine } from "./log-words.js";
import type { GameState, PlayerId } from "@mc/engine";
import { POOL_DEPS } from "../content/pool.js";
import { LocalEngineHost } from "../engine/local-host.js";
import { SessionStore } from "../store/session-store.js";
import { gameCardsById } from "../content/game-deps.js";
import { appendEvents, beatTextWithStatus, emptyLog, logLine } from "./log-lines.js";
import { cardName } from "./names.js";

let state: GameState;
let me: PlayerId;

beforeAll(async () => {
  const store = new SessionStore(new LocalEngineHost());
  await store.start({
    scenarioId: "klaw",
    difficulty: "standard",
    players: [{ starterDeckId: "core-spider-man-justice" }],
    seed: 3,
  });
  state = store.state.game!;
  me = store.state.perspectiveId!;
}, 30_000);

describe("main scheme names", () => {
  test("a main scheme is named for the stage it is at, not the card's stage-1 name", () => {
    const id = state.mainScheme.instanceId;
    const card = state.cardPool[state.mainScheme.cardId]!;
    if (card.type !== "main_scheme") throw new Error("not a main scheme");
    const second = card.stages[1];
    const stages = card.stages.map((stage, index) => (index === 1 ? { ...stage, name: "Stage Two Title" } : stage));
    const game: GameState = {
      ...state,
      cardPool: { ...state.cardPool, [card.id]: { ...card, stages: [stages[0]!, ...stages.slice(1)] } },
      mainScheme: { ...state.mainScheme, stageIndex: 1 },
    };
    if (!second) throw new Error("fixture needs a second stage");
    expect(cardName(game, id)).toBe("Stage Two Title");
    expect(
      logLine({ type: "threatPlaced", schemeInstanceId: id, amount: 2 } as never, game, me, POOL_DEPS)?.text,
    ).toContain("Stage Two Title");
  });
});

describe("a capital You", () => {
  test("the viewer's seat keeps its capital at the start of a sentence", () => {
    const line = logLine({ type: "turnStarted", playerId: me } as never, state, me, POOL_DEPS);
    expect(line?.text).toBe("You take a turn.");
  });

  /** A card of the pool revealed by the viewer: it stands in for a card of this game's encounter deck. */
  const revealed = (cardId: string) => {
    const card = gameCardsById().get(cardId)!;
    const deckId = state.encounterDeckOrder[0]!;
    const { deck, discard, ...piles } = state.encounterDecks[deckId]!;
    const id = deck[0]!;
    const game: GameState = {
      ...state,
      cardPool: { ...state.cardPool, [card.id]: card },
      // Resolved by the time its line is worded: a treachery is in the discard pile.
      encounterDecks: {
        ...state.encounterDecks,
        [deckId]: { ...piles, deck: deck.slice(1), discard: [...discard, id] },
      },
      instances: { ...state.instances, [id]: { ...state.instances[id]!, cardId: card.id } },
    };
    const event = { type: "encounterCardRevealed", instanceId: id, cardId: card.id, playerId: me } as never;
    const line = appendEvents(emptyLog(), [event], game, me, POOL_DEPS).lines.at(-1)!;
    return { card, line };
  };

  // Reported by GarethMagis: "You revealed "I Have you Now!"." was drawn with no link, because the line changed the
  // name's own "You" and the name was then not found in it.
  test.each(["16086", "02030"])("a card's name keeps its own You, and is linked (%s)", (cardId) => {
    const { card, line: entry } = revealed(cardId);
    const line = shownLine(entry);
    expect(line.text).toContain(card.name);
    expect((line.cards ?? []).map((m) => line.text.slice(m.start, m.end))).toContain(card.name);
  });

  test("an enemy activation against the viewer reads lowercase", () => {
    const enemy = state.activeVillainId;
    const line = logLine(
      { type: "enemyActivated", enemyInstanceId: enemy, activation: "scheme", playerId: me } as never,
      state,
      me,
      POOL_DEPS,
    );
    expect(line?.text).toMatch(/schemes against you\.$/);
  });
});

describe("status words", () => {
  test("a status line without chips ends in its status word", () => {
    const line = logLine(
      { type: "statusGiven", instanceId: state.activeVillainId, status: "stunned" } as never,
      state,
      me,
      POOL_DEPS,
    )!;
    expect(line.text.endsWith(" is")).toBe(true);
    expect(beatTextWithStatus(line)).toMatch(/ is stunned\.$/);
  });
});
