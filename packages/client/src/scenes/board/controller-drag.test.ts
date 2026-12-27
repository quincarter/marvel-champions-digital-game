/**
 * A hero or an ally dropped on a target (issue #1341) goes on where a target picked any other way does: the cost still
 * to choose, the points still to place, or the command. Real content and real sessions, like the tests of those flows.
 */
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { cardsInPlay, type InstanceId } from "@mc/engine";
import { LocalEngineHost } from "../../engine/local-host.js";
import { defaultGuidePrefs, withLevel } from "../../guide/guide-prefs.js";
import { resetGuidePrefsCacheForTests, setGuidePrefs } from "../../guide/guide-store.js";
import { appSession } from "../../session.js";
import { defaultSettings } from "../../settings.js";
import { nextTurn } from "../../store/dev-game-steps.js";
import { mercenaries, startGiantWaspDevGame } from "../../store/dev-giant-wasp-game.js";
import { startStrengthInNumbersDevGame } from "../../store/dev-in-play-cost-games.js";
import { SessionStore } from "../../store/session-store.js";
import type { BoardModel } from "../../view/board-model.js";
import type { Highlights } from "../../view/highlights.js";
import { PREVIEW_PENDING, setPreviewSource } from "../../view/previews.js";
import { BoardController, type BoardControllerHost } from "./controller.js";

class NoopWorker {
  addEventListener(): void {}
  removeEventListener(): void {}
  postMessage(): void {}
  terminate(): void {}
}
(globalThis as unknown as { Worker: unknown }).Worker = NoopWorker;

const host = (): BoardControllerHost => ({
  model: (): BoardModel | null => ({ hand: [] }) as unknown as BoardModel,
  marks: (): Highlights | null => ({ playable: new Set() }) as unknown as Highlights,
  smallScreen: (): boolean => false,
  redraw: (): void => {},
  inspect: vi.fn(),
  confirmEndTurn: vi.fn(),
  holdOn: vi.fn(),
});

let store: SessionStore;

async function open(start: (store: SessionStore) => Promise<unknown>) {
  store = new SessionStore(new LocalEngineHost());
  await start(store);
  (appSession() as unknown as { store: SessionStore }).store = store;
  return { controller: new BoardController(host()), dispatch: vi.spyOn(store, "dispatch") };
}

afterEach(() => setPreviewSource());

beforeEach(() => {
  appSession().settings = defaultSettings();
  resetGuidePrefsCacheForTests();
  setGuidePrefs(withLevel(defaultGuidePrefs, "off"));
});

describe("Giant Wasp, whose attack can be divided", () => {
  const wasp = (): InstanceId => store.state.game!.players[0]!.identity.instanceId;

  test("the drop places the first point and leaves the rest to the player", async () => {
    const { controller, dispatch } = await open(startGiantWaspDevGame);
    const [, second] = mercenaries(store.state.game!) as [InstanceId, InstanceId];
    await controller.commitDrag(wasp(), "attack", second);
    const { selection } = controller;
    expect(selection.kind === "dividingPower" && selection.choice.shares).toEqual([
      { targetInstanceId: second, amount: 1 },
    ]);
    expect(dispatch).not.toHaveBeenCalled();
  });

  test("the arrow says an outcome once it is known", async () => {
    const { controller } = await open(startGiantWaspDevGame);
    const [first] = mercenaries(store.state.game!) as [InstanceId, InstanceId];
    const said = () => {
      const start = controller.dragStart(wasp());
      return start?.kind === "aim" ? start.aim.targets.get(first)!.lines : [];
    };
    setPreviewSource(() => null);
    expect(said()).toContain(PREVIEW_PENDING);
    setPreviewSource();
    controller.forgetDragStart();
    expect(said()).not.toContain(PREVIEW_PENDING);
    expect(said().join()).toMatch(/HP/);
  });

  test("nothing is dragged while something else is being decided, and a drop then does nothing", async () => {
    const { controller, dispatch } = await open(startGiantWaspDevGame);
    const [first] = mercenaries(store.state.game!) as [InstanceId, InstanceId];
    const start = controller.dragStart(wasp());
    expect(start?.kind).toBe("aim");
    // Asked again by a redraw, with nothing changed, it previews nothing a second time.
    expect(controller.dragStart(wasp())).toBe(start);
    controller.chooseBasic("attack");
    const { selection } = controller;
    expect(controller.dragStart(wasp())).toBeNull();
    await controller.commitDrag(wasp(), "attack", first);
    expect(controller.selection).toBe(selection);
    expect(dispatch).not.toHaveBeenCalled();
  });

  test("a drop on what is no legal target does nothing", async () => {
    const { controller, dispatch } = await open(startGiantWaspDevGame);
    await controller.commitDrag(wasp(), "attack", wasp());
    expect(controller.selection.kind).toBe("idle");
    expect(dispatch).not.toHaveBeenCalled();
  });

  test("a guided step that teaches one power lets the drag do only that one", async () => {
    const { controller } = await open(startGiantWaspDevGame);
    const powers = (): string[] => {
      const start = controller.dragStart(wasp());
      return start?.kind === "aim" ? [...new Set([...start.aim.targets.values()].map((words) => words.power))] : [];
    };
    controller.setGuideGate({ actions: new Set(["attack"]), cards: new Set() });
    expect(powers()).toEqual(["attack"]);
    expect(controller.dragHeldBack()).toBe(false);
    controller.setGuideGate({ actions: new Set(["endTurn"]), cards: new Set() });
    expect(controller.dragHeldBack()).toBe(true);
  });
});

test("Wonder Man's attack asks for its discard before anything is sent", async () => {
  const { controller, dispatch } = await open(async (session) => {
    await startStrengthInNumbersDevGame(session);
    const turn = await nextTurn(session);
    await session.dispatch(turn!.legal.find((entry) => entry.action.kind === "endTurn")!.example);
    await nextTurn(session);
  });
  const game = store.state.game!;
  const wonderMan = cardsInPlay(game).find((id) => game.instances[id]!.cardId === "03014")!;
  await controller.commitDrag(wonderMan, "attack", game.activeVillainId);
  expect(["idle", "targeting"]).not.toContain(controller.selection.kind);
  expect(dispatch).not.toHaveBeenCalled();
});
