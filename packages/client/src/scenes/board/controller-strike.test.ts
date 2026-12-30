/** "Attack it" and "Thwart it" on a card's Inspect sheet: the target is picked first, so only who goes is left to ask. */
import { beforeEach, describe, expect, test, vi } from "vitest";
import type { GameState, InstanceId } from "@mc/engine";
import { inLanguage } from "../../i18n/translate.js";
import { LocalEngineHost } from "../../engine/local-host.js";
import { appSession } from "../../session.js";
import { defaultSettings } from "../../settings.js";
import { defaultGuidePrefs, withLevel } from "../../guide/guide-prefs.js";
import { resetGuidePrefsCacheForTests, setGuidePrefs } from "../../guide/guide-store.js";
import { startStrengthInNumbersDevGame } from "../../store/dev-in-play-cost-games.js";
import { nextTurn } from "../../store/dev-game-steps.js";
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

let store: SessionStore;
let dispatch: ReturnType<typeof vi.spyOn>;

const game = (): GameState => store.state.game!;

beforeEach(async () => {
  store = new SessionStore(new LocalEngineHost());
  await startStrengthInNumbersDevGame(store);
  // The dev game spends the opening hand on the allies; the next turn's draw gives the discard a real choice.
  const turn = await nextTurn(store);
  const endTurn = turn?.legal.find((entry) => entry.action.kind === "endTurn");
  if (!endTurn) throw new Error("expected to end the turn");
  await store.dispatch(endTurn.example);
  await nextTurn(store);
  (appSession() as unknown as { store: SessionStore }).store = store;
  appSession().settings = defaultSettings();
  resetGuidePrefsCacheForTests();
  setGuidePrefs(withLevel(defaultGuidePrefs, "off"));
  dispatch = vi.spyOn(store, "dispatch");
});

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

const villain = (): InstanceId => game().villains[0]!.instanceId;

describe("a basic power at the card inspected", () => {
  test("asks only who goes, then goes at that card with no target question", async () => {
    const controller = new BoardController(host());
    expect(controller.strikeAt(villain())).toBe("attack");
    controller.strike(villain());
    expect(controller.sourceChoice()?.power).toBe("attack");
    // Not Wonder Man, whose attack asks for a discard first.
    const ally = controller
      .sourceChoice()!
      .sources.find(({ instanceId }) => (game().instances[instanceId]!.cardId as string) !== "03014")!;
    controller.chooseSource(ally.instanceId);
    await vi.waitFor(() => expect(dispatch).toHaveBeenCalledTimes(1));
    expect(dispatch.mock.calls[0]![0]).toMatchObject({
      type: "basicAttack",
      attackerInstanceId: ally.instanceId,
      targetInstanceId: villain(),
    });
  });

  test("offers a thwart on a scheme, and nothing on a card no power goes at or while something else is asked", () => {
    const controller = new BoardController(host());
    const scheme = controller.powerSourcesFor("thwart")[0]!.entry.targets[0]!;
    expect(controller.strikeAt(scheme)).toBe("thwart");
    expect(controller.strikeAt(game().players[0]!.hand[0]!)).toBeNull();
    controller.strike(villain());
    expect(controller.strikeAt(villain())).toBeNull();
  });

  test("says what going costs in the player's language, also after a switch while it asks", () => {
    const controller = new BoardController(host());
    controller.strike(villain());
    const notes = (language: "en" | "es"): string[] =>
      inLanguage(language, () => controller.sourceChoice()!.sources.map(({ shortNote }) => shortNote));
    expect(notes("en")).toContain("No damage");
    expect(notes("es")).toContain("Sin daño");
    expect(notes("es")).toContain("Recibe 1 de daño");
  });

  test("a table that is only watched offers none", () => {
    expect(new BoardController(host(), { readOnly: true }).strikeAt(villain())).toBeNull();
  });
});
