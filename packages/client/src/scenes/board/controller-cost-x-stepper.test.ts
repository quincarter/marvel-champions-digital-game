/**
 * The "Choose X" stepper's position lives on the controller's selection (review of #1204): a redraw or a focus move
 * keeps it, a new prompt starts at the smallest value, and Confirm sends the held value. The prompt is reached through
 * Sinking Ferry's action with a long, sparse `costX` list put on its legal entry.
 */
import { beforeEach, describe, expect, test, vi } from "vitest";
import { cardId } from "@mc/content";
import {
  activeEncounterDeckId,
  legalActions,
  type Command,
  type GameState,
  type InstanceId,
  type LegalAction,
} from "@mc/engine";
import { POOL_DEPS } from "../../content/pool.js";
import { LocalEngineHost } from "../../engine/local-host.js";
import { appSession } from "../../session.js";
import { defaultSettings } from "../../settings.js";
import { defaultGuidePrefs, withLevel } from "../../guide/guide-prefs.js";
import { resetGuidePrefsCacheForTests, setGuidePrefs } from "../../guide/guide-store.js";
import { startStrengthInNumbersDevGame } from "../../store/dev-in-play-cost-games.js";
import { SessionStore } from "../../store/session-store.js";
import type { Highlights } from "../../view/highlights.js";
import type { BoardModel } from "../../view/board-model.js";
import { BoardController, type BoardControllerHost } from "./controller.js";

class NoopWorker {
  addEventListener(): void {}
  removeEventListener(): void {}
  postMessage(): void {}
  terminate(): void {}
}
(globalThis as unknown as { Worker: unknown }).Worker = NoopWorker;

const FERRY_ACTION = "60178.sinking-ferry-action";

let table: GameState;
let ferry: InstanceId;
let dispatch: ReturnType<typeof vi.fn<(command: Command) => Promise<boolean>>>;

/** Sinking Ferry (an encounter card's instance, reprinted) in the villain area with 2 civilian counters; no hand. */
function withFerry(state: GameState): { readonly state: GameState; readonly id: InstanceId } {
  const deckId = activeEncounterDeckId(state);
  const pile = state.encounterDecks[deckId]!;
  const id = pile.deck[0]!;
  return {
    id,
    state: {
      ...state,
      encounterDecks: { ...state.encounterDecks, [deckId]: { ...pile, deck: pile.deck.slice(1) } },
      villainArea: [...state.villainArea, id],
      instances: {
        ...state.instances,
        [id]: { ...state.instances[id]!, cardId: cardId("60178"), faceup: true, counters: { civilian: 2 } },
      },
      players: state.players.map((p, i) => (i === 0 ? { ...p, hand: [] } : p)),
    },
  };
}

function host(): BoardControllerHost {
  return {
    model: (): BoardModel | null => ({ hand: [] }) as unknown as BoardModel,
    marks: (): Highlights | null => ({ playable: new Set() }) as unknown as Highlights,
    smallScreen: (): boolean => false,
    redraw: (): void => {},
    inspect: vi.fn<(id: InstanceId) => void>(),
    confirmEndTurn: vi.fn(),
    holdOn: vi.fn(),
  };
}

const _unused = (): LegalAction | undefined => {
  const actions = legalActions(table, table.players[0]!.playerId, POOL_DEPS);
  return actions.kind === "turn"
    ? actions.legal.find((e) => e.action.kind === "useAbility" && e.action.abilityId === FERRY_ACTION)
    : undefined;
};

const XS = [1, 2, 5, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 40];

const omitBranches = ({ costBranches: _dropped, ...rest }: LegalAction): LegalAction => rest;

/** Every Ferry entry gets a long sparse X list, so the board asks for X. */
function withX(actions: ReturnType<typeof legalActions>): ReturnType<typeof legalActions> {
  if (actions.kind !== "turn") return actions;
  return {
    ...actions,
    legal: actions.legal.map((e) =>
      e.action.kind === "useAbility" && e.action.abilityId === FERRY_ACTION ? { ...omitBranches(e), costX: XS } : e,
    ),
  };
}

beforeEach(async () => {
  const real = new SessionStore(new LocalEngineHost());
  await startStrengthInNumbersDevGame(real);
  const staged = withFerry(real.state.game!);
  table = staged.state;
  ferry = staged.id;
  dispatch = vi.fn<(command: Command) => Promise<boolean>>(async () => true);
  // The controller reads the table and its legal list from the store, and sends through `dispatch`.
  const actions = withX(legalActions(table, table.players[0]!.playerId, POOL_DEPS));
  const store = { state: { ...real.state, game: table, legal: { ...real.state.legal!, actions } }, dispatch };
  (appSession() as unknown as { store: unknown }).store = store;
  appSession().settings = defaultSettings();
  resetGuidePrefsCacheForTests();
  setGuidePrefs(withLevel(defaultGuidePrefs, "off"));
});

const open = (): BoardController => {
  const controller = new BoardController(host());
  controller.useAbilityById(ferry, FERRY_ACTION as never);
  return controller;
};

describe("Choose X stepper position", () => {
  test("starts at the smallest and steps over the gaps between payable values", () => {
    const controller = open();
    expect(controller.selection.kind).toBe("choosingCostSelection");
    expect(controller.costStepValue()).toBe(1);
    controller.stepCostX(1);
    expect(controller.costStepValue()).toBe(2);
    controller.stepCostX(1);
    expect(controller.costStepValue()).toBe(5);
    controller.stepCostX(-5);
    expect(controller.costStepValue()).toBe(1);
  });

  test("survives a redraw and a focus move, and resets on a new prompt", () => {
    const controller = open();
    controller.stepCostX(1);
    controller.stepCostX(1);
    controller.stepCostX(1);
    expect(controller.costStepValue()).toBe(9);
    controller.costChoiceView();
    expect(controller.costStepValue()).toBe(9);
    controller.cancel();
    expect(controller.costStepValue()).toBeNull();
    controller.useAbilityById(ferry, FERRY_ACTION as never);
    expect(controller.costStepValue()).toBe(1);
  });

  test("a quick number holds that value, not its place in the list, and one that cannot be paid changes nothing", async () => {
    const controller = open();
    controller.setCostX(5);
    expect(controller.costStepValue()).toBe(5);
    controller.setCostX(6);
    expect(controller.costStepValue()).toBe(5);
    const pick = vi.spyOn(controller, "chooseCostCounters").mockResolvedValue();
    await controller.confirmCostStep();
    expect(pick).toHaveBeenCalledWith(5);
  });

  test("Confirm sends the held value as the cost's X", async () => {
    const controller = open();
    controller.stepCostX(1);
    controller.stepCostX(1);
    controller.stepCostX(1);
    const pick = vi.spyOn(controller, "chooseCostCounters").mockResolvedValue();
    await controller.confirmCostStep();
    expect(pick).toHaveBeenCalledWith(9);
  });
});

describe("a cost with a branch and an X (review of #1204)", () => {
  /** The Ferry entry keeps two payable branches and also lists X values. */
  const withBranchesAndX = (): void => {
    const store = (
      appSession() as unknown as { store: { state: { legal: { actions: ReturnType<typeof legalActions> } } } }
    ).store;
    const actions = store.state.legal.actions;
    if (actions.kind !== "turn") throw new Error("expected a turn");
    store.state.legal = {
      ...store.state.legal,
      actions: {
        ...actions,
        legal: actions.legal.map((e) =>
          e.action.kind === "useAbility" && e.action.abilityId === FERRY_ACTION
            ? { ...e, costBranches: [0, 1], costX: [1, 2, 5] }
            : e,
        ),
      },
    };
  };

  test("answering the branch opens the X prompt, keeps the branch, and Cancel backs out of the play", async () => {
    withBranchesAndX();
    const controller = open();
    expect(controller.costChoiceView()?.kind).toBe("branch");
    await controller.chooseCostBranch(1);
    expect(controller.selection.kind).toBe("choosingCostSelection");
    expect(controller.costChoiceView()).toMatchObject({ kind: "counters", selects: "x", values: [1, 2, 5] });
    expect(controller.selection.kind === "choosingCostSelection" && controller.selection.answers).toEqual({
      branch: 1,
    });
    expect(dispatch).not.toHaveBeenCalled();
    controller.cancel();
    expect(controller.selection.kind).toBe("idle");
    expect(dispatch).not.toHaveBeenCalled();
  });

  test("each new prompt of the cost is counted, so focus can restart on its bar", async () => {
    withBranchesAndX();
    const controller = open();
    const first = controller.costPromptSerial();
    await controller.chooseCostBranch(1);
    expect(controller.costPromptSerial()).toBe(first + 1);
  });

  test("only after X is answered is the play paid or sent, with both answers", async () => {
    withBranchesAndX();
    const controller = open();
    await controller.chooseCostBranch(1);
    controller.stepCostX(1);
    await controller.confirmCostStep();
    expect(controller.costChoiceView()).toBeNull();
    // Branch 1 exhausts a card in play, so the answers go on into that picker, not back to the bar and not out yet.
    expect(controller.selection.kind).toBe("choosingInPlayCost");
    const inPlay = controller.selection.kind === "choosingInPlayCost" ? controller.selection : null;
    expect(inPlay?.costSelection).toEqual({ branch: 1, x: 2 });
    expect(dispatch).not.toHaveBeenCalled();
  });
});
