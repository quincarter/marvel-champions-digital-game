/**
 * `BoardController`'s guard warning wiring (issue #1135, item 13): one dialog per guard minion per game, the exhaust
 * warning wins when both apply (and then the guard minion is not marked as warned), and `resetGuardWarnings()` starts a
 * new game's warnings over. Whether a command warns is `view/guard-attack-warning.test.ts`'s business, so both models
 * are mocked here.
 */
import { beforeEach, describe, expect, test, vi } from "vitest";
import type { Command, GameState, PlayerId } from "@mc/engine";
import { legalActions } from "@mc/engine";
import { POOL_DEPS } from "../../content/pool.js";
import { LocalEngineHost } from "../../engine/local-host.js";
import { SessionStore } from "../../store/session-store.js";
import { appSession } from "../../session.js";
import { defaultSettings } from "../../settings.js";
import type { BoardModel } from "../../view/board-model.js";
import type { Highlights } from "../../view/highlights.js";
import { BoardController, type BoardControllerHost } from "./controller.js";

const mocks = vi.hoisted(() => ({
  exhaust: { current: null as null | { heroName: string; cardName: string; sentence: string } },
}));

vi.mock("../../view/exhaust-before-defense.js", () => ({
  exhaustBeforeDefenseOf: () => mocks.exhaust.current,
}));

// Warns for each guard minion not yet in `warned`, like the real model.
vi.mock("../../view/guard-attack-warning.js", () => ({
  guardAttackWarningOf: (_state: unknown, _deps: unknown, _command: unknown, warned: ReadonlySet<string>) =>
    warned.has("minion-1")
      ? null
      : { villainName: "Rhino", minionName: "Bodyguard", guardInstanceId: "minion-1", sentence: "guard sentence" },
}));

class NoopWorker {
  addEventListener(): void {}
  removeEventListener(): void {}
  postMessage(): void {}
  terminate(): void {}
}
(globalThis as unknown as { Worker: unknown }).Worker = NoopWorker;

class StubStore {
  state: SessionStore["state"];
  readonly dispatch = vi.fn(async (_command: Command) => {});
  constructor(state: SessionStore["state"]) {
    this.state = state;
  }
}

let game: GameState;
let me: PlayerId;
let realStore: SessionStore;

beforeEach(async () => {
  mocks.exhaust.current = null;
  realStore = new SessionStore(new LocalEngineHost());
  await realStore.start({
    scenarioId: "rhino",
    difficulty: "standard",
    players: [{ starterDeckId: "core-spider-man-justice" }],
    seed: 4,
  });
  for (let step = 0; step < 12 && realStore.state.legal?.actions.kind === "choice"; step++) {
    const { choice } = realStore.state.legal.actions as {
      choice: { options: readonly { optionId: string }[]; minSelections: number };
    };
    await realStore.resolveChoice(choice.options.slice(0, choice.minSelections).map((option) => option.optionId));
  }
  game = realStore.state.game!;
  me = realStore.state.perspectiveId!;
  appSession().settings = defaultSettings();
});

function install(): StubStore {
  const actions = legalActions(game, me, POOL_DEPS);
  const stub = new StubStore({ ...realStore.state, game, perspectiveId: me, legal: { playerId: me, actions } });
  (appSession() as unknown as { store: StubStore }).store = stub;
  return stub;
}

type ConfirmExhaust = NonNullable<BoardControllerHost["confirmExhaust"]>;

function host(confirmExhaust: ConfirmExhaust): BoardControllerHost {
  return {
    model: (): BoardModel | null => null,
    marks: (): Highlights | null => null,
    smallScreen: (): boolean => false,
    redraw: () => {},
    inspect: (): void => {},
    confirmEndTurn: vi.fn(),
    holdOn: vi.fn(),
    confirmExhaust,
  };
}

const send = (controller: BoardController): Promise<void> => controller.dispatchExample("endTurn");
const confirming = (): ReturnType<typeof vi.fn<ConfirmExhaust>> =>
  vi.fn<ConfirmExhaust>((_title, _sentence, _label, onConfirm) => onConfirm());

describe("BoardController guard warning", () => {
  test("a guard-only attack shows the guard dialog", async () => {
    const stub = install();
    const confirm = confirming();
    await send(new BoardController(host(confirm)));
    expect(confirm).toHaveBeenCalledTimes(1);
    expect(confirm.mock.calls[0]![0]).toBe("Guard");
    expect(confirm.mock.calls[0]![1]).toBe("guard sentence");
    expect(stub.dispatch).toHaveBeenCalledTimes(1);
  });

  test("when both warnings apply only the exhaust dialog shows, and the guard minion is not marked as warned", async () => {
    install();
    mocks.exhaust.current = { heroName: "Hercules", cardName: "Protect Humanity", sentence: "warn" };
    const confirm = confirming();
    const controller = new BoardController(host(confirm));
    await send(controller);
    expect(confirm).toHaveBeenCalledTimes(1);
    expect(confirm.mock.calls[0]![0]).toBe("Exhaust Hercules?");

    mocks.exhaust.current = null;
    await send(controller);
    expect(confirm).toHaveBeenCalledTimes(2);
    expect(confirm.mock.calls[1]![0]).toBe("Guard");
  });

  test("a second attack against the same guard minion shows no dialog", async () => {
    const stub = install();
    const confirm = confirming();
    const controller = new BoardController(host(confirm));
    await send(controller);
    await send(controller);
    expect(confirm).toHaveBeenCalledTimes(1);
    expect(stub.dispatch).toHaveBeenCalledTimes(2);
  });

  test("in the yellow box it is asked again after it went unanswered, and not after a Cancel", async () => {
    const stub = install();
    const controller: BoardController = new BoardController(
      host((title, sentence, confirmLabel, onConfirm, onCancel) =>
        controller.askInBox({ title, sentence, confirmLabel, cancelLabel: "Cancel", onConfirm, onCancel }),
      ),
    );
    // A teammate's command brings a new state under the question.
    const first = send(controller);
    controller.reset();
    await first;
    const second = send(controller);
    expect(controller.warning()?.title).toBe("Guard");
    controller.cancel();
    await second;
    expect(stub.dispatch).not.toHaveBeenCalled();
    await send(controller);
    expect(controller.warning()).toBeNull();
    expect(stub.dispatch).toHaveBeenCalledTimes(1);
  });

  test("resetGuardWarnings() lets the dialog show again", async () => {
    install();
    const confirm = confirming();
    const controller = new BoardController(host(confirm));
    await send(controller);
    controller.resetGuardWarnings();
    await send(controller);
    expect(confirm).toHaveBeenCalledTimes(2);
  });

  test("an active guide step skips the guard dialog without marking the minion", async () => {
    install();
    const confirm = confirming();
    let guided = true;
    const controller = new BoardController({ ...host(confirm), guideStepActive: () => guided });
    await send(controller);
    expect(confirm).not.toHaveBeenCalled();
    guided = false;
    await send(controller);
    expect(confirm).toHaveBeenCalledTimes(1);
  });
});
