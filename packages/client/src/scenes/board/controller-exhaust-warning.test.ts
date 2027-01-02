/**
 * `BoardController`'s "Exhaust <hero>?" wiring (issue #1135): confirm sends the command, cancel sends nothing and
 * redraws, and a host with no `confirmExhaust` just dispatches. Whether a command warns is
 * `view/exhaust-before-defense.test.ts`'s business, so the model is mocked here to always warn.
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
import { BoardController, WARNING_REST_MS, type BoardControllerHost } from "./controller.js";

vi.mock("../../view/exhaust-before-defense.js", () => ({
  exhaustBeforeDefenseOf: () => ({ heroName: "Hercules", cardName: "Protect Humanity", sentence: "warn" }),
}));

// The stunned/confused warning (#1589) is off unless a test turns it on; it then goes before the exhaust warning.
const statusWarning = vi.hoisted(() => ({ on: false }));
vi.mock("../../view/status-cancel-warning.js", () => ({
  statusCancelWarningOf: () =>
    statusWarning.on
      ? {
          status: "stunned",
          characterName: "She-Hulk",
          cardName: "One by One",
          title: "She-Hulk is stunned",
          sentence: "s",
        }
      : null,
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
  seatChanges = 0;
  readonly dispatch = vi.fn(async (_command: Command) => {});
  constructor(state: SessionStore["state"]) {
    this.state = state;
  }
}

let game: GameState;
let me: PlayerId;
let realStore: SessionStore;

beforeEach(async () => {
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
  statusWarning.on = false;
});

function install(): StubStore {
  const actions = legalActions(game, me, POOL_DEPS);
  const stub = new StubStore({ ...realStore.state, game, perspectiveId: me, legal: { playerId: me, actions } });
  (appSession() as unknown as { store: StubStore }).store = stub;
  return stub;
}

type ConfirmExhaust = NonNullable<BoardControllerHost["confirmExhaust"]>;

function host(confirmExhaust?: ConfirmExhaust, redraw: () => void = () => {}): BoardControllerHost {
  return {
    model: (): BoardModel | null => null,
    marks: (): Highlights | null => null,
    smallScreen: (): boolean => false,
    redraw,
    inspect: (): void => {},
    confirmEndTurn: vi.fn(),
    holdOn: vi.fn(),
    ...(confirmExhaust ? { confirmExhaust } : {}),
  };
}

/** Any command through the controller's one dispatch path; End turn is the cheapest legal one to reach. */
const send = (controller: BoardController): Promise<void> => controller.dispatchExample("endTurn");

describe("BoardController exhaust warning", () => {
  test("Exhaust anyway sends the command", async () => {
    const stub = install();
    const confirmExhaust = vi.fn<ConfirmExhaust>((_title, _sentence, _label, onConfirm) => onConfirm());
    await send(new BoardController(host(confirmExhaust)));
    expect(confirmExhaust).toHaveBeenCalledTimes(1);
    expect(confirmExhaust.mock.calls[0]![0]).toBe("Exhaust Hercules?");
    expect(stub.dispatch).toHaveBeenCalledTimes(1);
  });

  test("Cancel sends nothing and redraws the table", async () => {
    const stub = install();
    const redraw = vi.fn();
    const cancel: ConfirmExhaust = (_title, _sentence, _label, _onConfirm, onCancel) => onCancel();
    await send(new BoardController(host(cancel, redraw)));
    expect(stub.dispatch).not.toHaveBeenCalled();
    expect(redraw).toHaveBeenCalled();
  });

  test("a host without confirmExhaust still dispatches", async () => {
    const stub = install();
    await send(new BoardController(host()));
    expect(stub.dispatch).toHaveBeenCalledTimes(1);
  });
});

describe("BoardController stunned warning (#1589)", () => {
  test("is asked instead of the exhaust warning, with Pay anyway, and sends the command on confirm", async () => {
    statusWarning.on = true;
    const stub = install();
    const confirmExhaust = vi.fn<ConfirmExhaust>((_title, _sentence, _label, onConfirm) => onConfirm());
    await send(new BoardController(host(confirmExhaust)));
    expect(confirmExhaust).toHaveBeenCalledTimes(1);
    expect(confirmExhaust.mock.calls[0]!.slice(0, 3)).toEqual(["She-Hulk is stunned", "s", "Pay anyway"]);
    expect(stub.dispatch).toHaveBeenCalledTimes(1);
  });

  test("Cancel sends nothing", async () => {
    statusWarning.on = true;
    const stub = install();
    const cancel: ConfirmExhaust = (_title, _sentence, _label, _onConfirm, onCancel) => onCancel();
    await send(new BoardController(host(cancel)));
    expect(stub.dispatch).not.toHaveBeenCalled();
  });
});

describe("a warning in the yellow box", () => {
  /** A host whose warnings go to the controller's own box, as the Board's do on a table of loose cards. */
  function boxed(): BoardController {
    const controller: BoardController = new BoardController(
      host((title, sentence, confirmLabel, onConfirm, onCancel) =>
        controller.askInBox({ title, sentence, confirmLabel, cancelLabel: "Cancel", onConfirm, onCancel }),
      ),
    );
    return controller;
  }

  test("waits in the box, and its yes sends the command once", async () => {
    const stub = install();
    const controller = boxed();
    const sent = send(controller);
    expect(controller.warning()).toMatchObject({ title: "Exhaust Hercules?", sentence: "warn" });
    expect(stub.dispatch).not.toHaveBeenCalled();
    // The second press of a double tap comes too soon to have read it.
    controller.confirmWarning();
    expect(controller.warning()).not.toBeNull();
    vi.spyOn(performance, "now").mockReturnValue(performance.now() + WARNING_REST_MS);
    controller.confirmWarning();
    controller.confirmWarning();
    await sent;
    vi.restoreAllMocks();
    expect(controller.warning()).toBeNull();
    expect(stub.dispatch).toHaveBeenCalledTimes(1);
  });

  test.each(["cancel", "reset"] as const)("%s puts it away with nothing sent", async (way) => {
    const stub = install();
    const controller = boxed();
    const sent = send(controller);
    controller[way]();
    await sent;
    expect(controller.warning()).toBeNull();
    expect(stub.dispatch).not.toHaveBeenCalled();
  });

  test("read-only and another question in its place back out of it too", async () => {
    const stub = install();
    const controller = boxed();
    const first = send(controller);
    const second = send(controller);
    await first;
    controller.setReadOnly(true);
    await second;
    expect(stub.dispatch).not.toHaveBeenCalled();
  });

  test("another seat shown takes it away", async () => {
    const stub = install();
    const controller = boxed();
    const sent = send(controller);
    controller.dropOtherSeatsQuestion();
    expect(controller.warning()).not.toBeNull();
    stub.seatChanges++;
    controller.dropOtherSeatsQuestion();
    await sent;
    expect(controller.warning()).toBeNull();
    expect(stub.dispatch).not.toHaveBeenCalled();
  });

  test("another table layout landing takes it away", async () => {
    const stub = install();
    const controller = boxed();
    const sent = send(controller);
    controller.dropBoxQuestion();
    await sent;
    expect(controller.warning()).toBeNull();
    expect(stub.dispatch).not.toHaveBeenCalled();
  });

  test("a press on a card does not answer it", () => {
    install();
    const controller = boxed();
    void send(controller);
    expect(controller.tapInMode(game.players[0]!.hand[0]!)).toBe(true);
    expect(controller.warning()).not.toBeNull();
  });
});
