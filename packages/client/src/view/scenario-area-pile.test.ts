/**
 * Issue #1655: The Collection as a pile (newest first, whose card each is) and the line its discard pick shows. Real
 * games of Infiltrate the Museum: its Setup puts the top card of each player's deck into The Collection.
 */
import { describe, expect, test } from "vitest";
import { applyCommand, type GameState, type InstanceId, type PlayerId } from "@mc/engine";
import { POOL_DEPS } from "../content/pool.js";
import type { SessionConfig } from "../engine/host.js";
import { LocalEngineHost } from "../engine/local-host.js";
import { useEnglish, useSpanish } from "../i18n/test-language.js";
import { SessionStore } from "../store/session-store.js";
import { scenarioAreaPickNote, scenarioAreaPile } from "./scenario-area-pile.js";

const TWO_SEATS: SessionConfig = {
  scenarioId: "infiltrate-the-museum",
  difficulty: "standard",
  players: [{ starterDeckId: "groot-protection" }, { starterDeckId: "rocket-raccoon-aggression" }],
  seed: 2026,
};

async function museum(): Promise<SessionStore> {
  const store = new SessionStore(new LocalEngineHost());
  await store.start(TWO_SEATS);
  await answerAll(store);
  return store;
}

async function answerAll(store: SessionStore): Promise<void> {
  for (let step = 0; step < 12 && store.state.legal?.actions.kind === "choice"; step++) {
    const { choice } = store.state.legal.actions;
    await store.resolveChoice(choice.options.slice(0, choice.minSelections).map((option) => option.optionId));
  }
}

/** Flips to hero and uses The Grand Collection's Hero Action up to its card pick. */
async function atDiscardPick(): Promise<SessionStore> {
  const store = await museum();
  const legal = () => {
    const actions = store.state.legal!.actions;
    if (actions.kind !== "turn") throw new Error(`expected a turn, got ${actions.kind}`);
    return actions.legal;
  };
  await store.dispatch(legal().find((entry) => entry.action.kind === "changeForm")!.example);
  const use = legal().find(
    (entry) => entry.action.kind === "useAbility" && entry.action.abilityId === "16073b.the-grand-collection-action",
  )!;
  await store.dispatch(use.example);
  for (let step = 0; step < 6; step++) {
    const actions = store.state.legal!.actions;
    if (actions.kind !== "choice") throw new Error("the action ended before its pick");
    const { choice } = actions;
    if (choice.prompt.kind === "chooseCards" && choice.prompt.slot === "card") return store;
    await store.resolveChoice(
      choice.options.slice(0, Math.max(1, choice.minSelections)).map((option) => option.optionId),
    );
  }
  throw new Error("never asked which card to discard");
}

describe("scenarioAreaPile", () => {
  test("lists the newest card first, marked, with whose it and the others are", async () => {
    const state = (await museum()).state.game as GameState;
    const inOrder = state.scenarioAreas!["The Collection"]!;
    expect(inOrder).toHaveLength(2);
    const pile = scenarioAreaPile(state, "The Collection");
    expect(pile.ids).toEqual([inOrder[1], inOrder[0]]);
    expect(pile.tags).toEqual({ [inOrder[1]!]: "Added last · Rocket Raccoon" });
    expect(pile.labels).toEqual({ [inOrder[0]!]: "Groot" });
  });

  test("an encounter card says so, and a facedown card names no one", async () => {
    const state = (await museum()).state.game as GameState;
    const [first, second] = state.scenarioAreas!["The Collection"]! as readonly [InstanceId, InstanceId];
    const patched: GameState = {
      ...state,
      instances: {
        ...state.instances,
        [first]: { ...state.instances[first]!, ownerId: null },
        [second]: { ...state.instances[second]!, faceup: false },
      },
    };
    const pile = scenarioAreaPile(patched, "The Collection");
    expect(pile.tags).toEqual({ [second]: "Added last" });
    expect(pile.labels).toEqual({ [first]: "Encounter" });
  });

  test("an area the game does not have is empty", async () => {
    const state = (await museum()).state.game as GameState;
    expect(scenarioAreaPile(state, "Nowhere")).toEqual({ name: "Nowhere", ids: [], tags: {}, labels: {} });
  });
});

describe("scenarioAreaPickNote", () => {
  test("The Grand Collection's pick says the card is discarded from The Collection", async () => {
    const store = await atDiscardPick();
    const game = store.state.game as GameState;
    const actions = store.state.legal!.actions;
    if (actions.kind !== "choice") throw new Error("no choice");
    expect(scenarioAreaPickNote(game, actions.choice)).toBe(
      "The card you pick is discarded from The Collection to its owner's discard pile.",
    );
    useSpanish();
    try {
      expect(scenarioAreaPickNote(game, actions.choice)).toBe(
        "La carta que elijas se descarta de The Collection a la pila de descartes de su propietario.",
      );
    } finally {
      useEnglish();
    }
  });

  test("a pick whose cards then go into an area says that", async () => {
    const store = await atDiscardPick();
    const game = store.state.game as GameState;
    const actions = store.state.legal!.actions;
    if (actions.kind !== "choice") throw new Error("no choice");
    const stack = game.stack.map((frame) =>
      frame.frameId !== actions.choice.frameId || frame.kind !== "effects"
        ? frame
        : {
            ...frame,
            effects: frame.effects.map((effect) =>
              effect.kind === "moveCards" ? { ...effect, to: { scenarioArea: "The Collection" } } : effect,
            ),
          },
    );
    expect(scenarioAreaPickNote({ ...game, stack }, actions.choice)).toBe(
      "The card you pick is put into The Collection.",
    );
  });

  test("a card in play that goes into an area says so too: Inconspicuous Box asks for it as a target", async () => {
    let state = (await museum()).state.game as GameState;
    // Two supports of the same cost under the first player's control tie for the lowest, so the player picks.
    const player = state.players[0]!;
    const boxes = Object.values(state.encounterDecks)[0]!.deck.slice(0, 6); // the boosts, then the reveals
    const [first, second] = player.deck as readonly InstanceId[];
    const inPlay = (id: InstanceId) => ({
      ...state.instances[id]!,
      cardId: "01092" as never,
      faceup: true,
      controllerId: player.playerId,
    });
    state = {
      ...state,
      instances: {
        ...state.instances,
        ...Object.fromEntries(boxes.map((id) => [id, { ...state.instances[id]!, cardId: "16076" as never }])),
        [first!]: inPlay(first!),
        [second!]: inPlay(second!),
      },
      players: state.players.map((seat, i) =>
        i === 0 ? { ...seat, deck: seat.deck.slice(2), playArea: [...seat.playArea, first!, second!] } : seat,
      ),
    };
    for (let step = 0; step < 60; step++) {
      const choice = state.pendingChoice;
      if (choice?.prompt.kind === "chooseTarget" && choice.options.some((option) => option.optionId === first)) {
        expect(scenarioAreaPickNote(state, choice)).toBe("The card you pick is put into The Collection.");
        return;
      }
      const result = applyCommand(
        state,
        choice
          ? {
              type: "resolveChoice",
              playerId: choice.playerId,
              choiceId: choice.choiceId,
              selectedOptionIds: choice.options.slice(0, choice.minSelections).map((option) => option.optionId),
            }
          : { type: "endTurn", playerId: (state.step as { activePlayerId: PlayerId }).activePlayerId },
        POOL_DEPS,
      );
      if (!result.ok) throw new Error(result.error.message);
      state = result.state;
    }
    throw new Error("never asked which card goes into The Collection");
  });

  test("any other choice has no line", async () => {
    const store = new SessionStore(new LocalEngineHost());
    await store.start(TWO_SEATS);
    const actions = store.state.legal!.actions;
    if (actions.kind !== "choice") throw new Error("expected the mulligan");
    expect(scenarioAreaPickNote(store.state.game as GameState, actions.choice)).toBeNull();
  });
});
