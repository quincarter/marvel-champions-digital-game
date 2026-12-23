/** Issue #1655 §4.4: three cards spent together offered "Mister Fantastic" three times (the pack's Flexibility). */
import { describe, expect, test } from "vitest";
import {
  applyCommand,
  createGame,
  type ChoicePrompt,
  type EngineDeps,
  type GameState,
  type InstanceId,
} from "@mc/engine";
import { coreScenario, draw, forcedResponse, on, query, response, WAVE11_DEPS } from "@mc/cards";
import { firstLegal, settle, withForm } from "@mc/cards/testing";
import { abilityId } from "@mc/content";
import { groupIdenticalOptions } from "./choice-option-groups.js";
import { answeredCardNamesOf } from "./trigger-answered-card.js";
import { decisionNoticeOf } from "./villain-decision-notice.js";
import { inlineInterruptFor, interruptActionLabel } from "./villain-walkthrough.js";

/** Spider-Man's Spider-Sense replaced, for this test only, by an ability that answers each card spent from hand. */
const ABILITY = abilityId("01001a.spider-sense");
const DEPS: EngineDeps = {
  ...WAVE11_DEPS,
  abilities: {
    ...WAVE11_DEPS.abilities,
    [ABILITY]: response(on.cardSpentFromHand({ card: query([]), yours: true }), draw(1)),
  },
};

/** The window the engine opens once `spent` have paid for a card. */
const windowAfterSpending = (...spent: readonly string[]): GameState => windowOf(DEPS, "chooseTriggers", spent);

function windowOf(deps: EngineDeps, until: ChoicePrompt["kind"], spent: readonly string[]): GameState {
  const created = createGame(
    coreScenario("rhino", { players: [{ starterDeckId: "core-spider-man-justice" }], seed: 1 }),
    deps,
  );
  if (!created.ok) throw new Error(created.error.message);
  const opened = settle(created.state, firstLegal, (s) => s.step.phase === "player", deps);
  const state = withForm(opened, { heroForm: 0 });
  const player = state.players[0]!;
  const all = [...player.hand, ...player.deck];
  const web = all.find((id) => state.instances[id]?.cardId === "01008")!; // Web-Shooter, cost 1
  const paying = all.filter((id) => id !== web).slice(0, spent.length);
  const instances = { ...state.instances };
  paying.forEach((id, i) => (instances[id] = { ...instances[id]!, cardId: spent[i] as never }));
  const hand = [web, ...paying];
  const ready: GameState = {
    ...state,
    instances,
    players: [{ ...player, hand, deck: all.filter((id) => !hand.includes(id)) }],
  };
  const played = applyCommand(
    ready,
    {
      type: "playCard",
      playerId: player.playerId,
      cardInstanceId: web,
      payment: paying.map((fromHand) => ({ fromHand })),
      attachToInstanceId: null,
    },
    deps,
  );
  if (!played.ok) throw new Error(played.error.message);
  return settle(played.state, firstLegal, (s) => s.pendingChoice?.prompt.kind === until, deps);
}

const namesIn = (state: GameState): string[] => [...answeredCardNamesOf(state, state.pendingChoice!).values()].sort();

describe("decisionNoticeOf", () => {
  test("a held window lists which card each repeated option answers", () => {
    const state = windowAfterSpending("01088", "01089");
    const choice = state.pendingChoice!;
    const lines = decisionNoticeOf(state, choice, choice.playerId, DEPS).split("\n");
    expect(lines.filter((line) => line.endsWith(" · Energy") || line.endsWith(" · Genius"))).toHaveLength(2);
  });
});

describe("answeredCardNamesOf", () => {
  test("each option names the card it answers, the window's own condition included", () => {
    const state = windowAfterSpending("01088", "01089", "01090");
    const choice = state.pendingChoice!;
    expect(choice.options).toHaveLength(3);
    expect(namesIn(state)).toEqual(["Energy", "Genius", "Strength"]);
    const [option] = choice.options;
    const name = answeredCardNamesOf(state, choice).get(option!.optionId)!;
    const label = interruptActionLabel(state, {
      optionId: option!.optionId,
      instanceId: state.players[0]!.identity.instanceId as InstanceId,
      abilityId: ABILITY,
    });
    expect(label.endsWith(` · ${name}`)).toBe(true);
  });

  test("so does each option when the first player puts the same triggers in order", () => {
    const forced = forcedResponse(on.cardSpentFromHand({ card: query([]), yours: true }), draw(1));
    const deps = { ...DEPS, abilities: { ...DEPS.abilities, [ABILITY]: forced } };
    expect(namesIn(windowOf(deps, "orderTriggers", ["01088", "01089"]))).toEqual(["Energy", "Genius"]);
  });

  test("two copies of one card are numbered", () => {
    expect(namesIn(windowAfterSpending("01088", "01088", "01090"))).toEqual(["Energy (1)", "Energy (2)", "Strength"]);
  });

  test("an option that stands alone, or a window the frame no longer holds, names nothing", () => {
    expect(namesIn(windowAfterSpending("01088"))).toEqual([]);
    const two = windowAfterSpending("01088", "01089");
    expect(answeredCardNamesOf({ ...two, stack: [] }, two.pendingChoice!).size).toBe(0);
  });

  test("a hand card that answers damage names each character hurt together, and keeps a tile for each", () => {
    // Shake it Off's shape on Backflip: "After a character takes damage, …". Concussive Blast hurts them all at once.
    const backflip = abilityId("01003.backflip-interrupt");
    const deps: EngineDeps = {
      ...WAVE11_DEPS,
      abilities: {
        ...WAVE11_DEPS.abilities,
        [backflip]: response(on.damage(query("character"), { taken: true }), draw(1)),
      },
    };
    // Any opened game: its two cards become the hand card and an ally.
    let state = windowAfterSpending("01003", "01091");
    state = settle(state, firstLegal, undefined, DEPS);
    const player = state.players[0]!;
    const [card, ally, ...rest] = [...player.discard, ...player.hand, ...player.deck] as InstanceId[];
    const blast = Object.values(state.encounterDecks)[0]!.deck.slice(0, 2);
    state = {
      ...state,
      instances: {
        ...state.instances,
        [card!]: { ...state.instances[card!]!, cardId: "01003" as never },
        [ally!]: {
          ...state.instances[ally!]!,
          cardId: "01002" as never,
          faceup: true,
          controllerId: player.playerId,
        },
        ...Object.fromEntries(blast.map((id) => [id, { ...state.instances[id]!, cardId: "01154" as never }])),
      },
      players: [{ ...player, hand: [card!], discard: [], deck: rest, playArea: [...player.playArea, ally!] }],
    };
    for (let step = 0; step < 40; step++) {
      const choice = state.pendingChoice;
      if (choice?.prompt.kind === "chooseTriggers" && choice.options.length > 1) break;
      const result = applyCommand(
        state,
        choice
          ? {
              type: "resolveChoice",
              playerId: choice.playerId,
              choiceId: choice.choiceId,
              selectedOptionIds: choice.options.slice(0, choice.minSelections).map((option) => option.optionId),
            }
          : { type: "endTurn", playerId: player.playerId },
        deps,
      );
      if (!result.ok) throw new Error(result.error.message);
      state = result.state;
    }
    expect(namesIn(state)).toEqual(["Black Cat", "Spider-Man (Peter Parker)"]);
    const offered = inlineInterruptFor(state.pendingChoice!, player.playerId)!;
    expect(offered.map((option) => interruptActionLabel(state, option))).toEqual([
      "Play Backflip · Spider-Man (Peter Parker)",
      "Play Backflip · Black Cat",
    ]);
    expect(groupIdenticalOptions(state, state.pendingChoice!, deps).choice.options).toHaveLength(2);
  });
});
