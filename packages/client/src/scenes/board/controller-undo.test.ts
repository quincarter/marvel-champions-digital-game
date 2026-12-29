/**
 * Undo on the board (`BoardController.undo`, `undoOffer`, `undoWhy`): refused while any selection is open (Escape
 * closes the selection and only that), says why when pressed greyed, says what it undid, and takes one move per
 * deliberate press (the v0.20.0 QA's F2, F3, F8).
 */
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import type { Command } from "@mc/engine";
import { LocalEngineHost } from "../../engine/local-host.js";
import type { SessionConfig } from "../../engine/host.js";
import { appSession } from "../../session.js";
import { defaultSettings } from "../../settings.js";
import { defaultGuidePrefs, withLevel } from "../../guide/guide-prefs.js";
import { resetGuidePrefsCacheForTests, setGuidePrefs } from "../../guide/guide-store.js";
import { SessionStore } from "../../store/session-store.js";
import { UNDO_REASONS } from "../../view/undo.js";
import { t } from "../../i18n/translate.js";
import { useEnglish, useSpanish } from "../../i18n/test-language.js";
import { loadCardText, resetCardTextForTest } from "../../view/card-text.js";
import type { BoardModel } from "../../view/board-model.js";
import type { Highlights } from "../../view/highlights.js";
import { BoardController, type BoardControllerHost } from "./controller.js";

class NoopWorker {
  addEventListener(): void {}
  removeEventListener(): void {}
  postMessage(): void {}
  terminate(): void {}
}
(globalThis as unknown as { Worker: unknown }).Worker = NoopWorker;

const RHINO_SOLO: SessionConfig = {
  scenarioId: "rhino",
  difficulty: "standard",
  players: [{ starterDeckId: "core-spider-man-justice" }],
  seed: 2026,
};

let store: SessionStore;
let controller: BoardController;

let playable = new Set<string>();
const host = (): BoardControllerHost => ({
  model: (): BoardModel | null => ({ hand: [] }) as unknown as BoardModel,
  marks: (): Highlights | null => ({ playable }) as unknown as Highlights,
  smallScreen: (): boolean => false,
  redraw: (): void => {},
  inspect: vi.fn(),
  confirmEndTurn: vi.fn(),
  holdOn: vi.fn(),
  confirmAdjustGame: confirmAdjustGame,
});

const confirmAdjustGame = vi.fn((_sentence: string, _label: string, onConfirm: () => void) => onConfirm());

async function toFirstTurn(): Promise<void> {
  for (let guard = 0; guard < 50; guard += 1) {
    const legal = store.state.legal!.actions;
    if (legal.kind === "turn") return;
    if (legal.kind !== "choice") throw new Error(`unexpected legal kind ${legal.kind}`);
    await store.dispatch({
      type: "resolveChoice",
      playerId: legal.choice.playerId,
      choiceId: legal.choice.choiceId,
      selectedOptionIds: legal.choice.options.slice(0, legal.choice.minSelections).map((o) => o.optionId),
    });
  }
  throw new Error("never reached the hero's turn");
}

const flip = (): Command => {
  const legal = store.state.legal!.actions;
  if (legal.kind !== "turn") throw new Error("expected the hero's turn");
  return legal.legal.find((a) => a.action.kind === "changeForm")!.example;
};

/** A second plain move after the flip: Spider-Man's basic attack. */
const power = (): Command => {
  const legal = store.state.legal!.actions;
  if (legal.kind !== "turn") throw new Error("expected the hero's turn");
  return legal.legal.find((a) => a.action.kind === "basicAttack")!.example;
};

beforeEach(async () => {
  store = new SessionStore(new LocalEngineHost());
  await store.start(RHINO_SOLO);
  await toFirstTurn();
  (appSession() as unknown as { store: SessionStore }).store = store;
  appSession().settings = defaultSettings();
  resetGuidePrefsCacheForTests();
  setGuidePrefs(withLevel(defaultGuidePrefs, "off"));
  controller = new BoardController(host());
});

describe("Undo and open selections (F2)", () => {
  test("with a selection open Undo is greyed with the reason and a press takes nothing back", async () => {
    expect(await store.dispatch(flip())).toBe(true);
    expect(controller.undoOffer()).toMatchObject({ kind: "available" });
    const version = store.state.version;
    const legal = store.state.legal!.actions;
    if (legal.kind !== "turn") throw new Error("expected the hero's turn");
    const play = legal.legal.find(
      (a) => a.action.kind === "playCard" && a.example.type === "playCard" && a.example.payment.length > 1,
    );
    if (play?.action.kind !== "playCard") throw new Error("a card to pay for");
    playable = new Set([play.action.instanceId]);
    await controller.playCard(play.action.instanceId);
    expect(controller.selection.kind).not.toBe("idle");
    expect(controller.undoOffer()).toEqual({ kind: "unavailable", reason: UNDO_REASONS.selecting });
    await controller.undo();
    expect(store.state.version).toBe(version);
    expect(controller.selection.kind).not.toBe("idle");
    expect(controller.undoWhy()).toBe(t(UNDO_REASONS.selecting));
    controller.dispose();
    // Escape's own route closes the selection and only that; Undo is offered again.
    controller.cancel();
    expect(controller.undoOffer()).toMatchObject({ kind: "available" });
    expect(store.state.version).toBe(version);
  });
});

describe("Undo says why it is greyed (F3)", () => {
  test("hover and focus show the reason; leaving hides it", () => {
    expect(controller.undoOffer()).toEqual({ kind: "unavailable", reason: UNDO_REASONS.nothing });
    expect(controller.undoWhy()).toBeNull();
    controller.setUndoHover(true);
    expect(controller.undoWhy()).toBe(t(UNDO_REASONS.nothing));
    controller.setUndoHover(false);
    controller.setUndoFocus(true);
    expect(controller.undoWhy()).toBe(t(UNDO_REASONS.nothing));
    controller.setUndoFocus(false);
    expect(controller.undoWhy()).toBeNull();
  });

  test("a press (or Z) on a greyed Undo says why, then the notice fades", async () => {
    vi.useFakeTimers();
    try {
      await controller.undo();
      expect(controller.undoWhy()).toBe(t(UNDO_REASONS.nothing));
      // The notice is worded as it is drawn, so it follows a change of language while it is up.
      useSpanish();
      expect(controller.undoWhy()).toBe("Nada que deshacer en este turno");
      useEnglish();
      vi.advanceTimersByTime(4000);
      expect(controller.undoWhy()).toBeNull();
    } finally {
      controller.dispose();
      vi.useRealTimers();
    }
  });
});

describe("Undo takes one move per press and says what it undid (F8)", () => {
  test("two presses at once take back one move, and the notice names it", async () => {
    expect(await store.dispatch(flip())).toBe(true);
    expect(await store.dispatch(power())).toBe(true);
    const version = store.state.version;
    await Promise.all([controller.undo(), controller.undo()]);
    expect(store.state.version).toBe(version - 1);
    expect(controller.undoWhy()).toMatch(/^Undid: /);
    controller.dispose();
  });

  test("a press right after an undo is ignored; a deliberate one later takes the next move", async () => {
    expect(await store.dispatch(flip())).toBe(true);
    expect(await store.dispatch(power())).toBe(true);
    const version = store.state.version;
    await controller.undo();
    await controller.undo();
    expect(store.state.version).toBe(version - 1);
    await new Promise((r) => setTimeout(r, 400));
    await controller.undo();
    expect(store.state.version).toBe(version - 2);
    controller.dispose();
  });
});

describe("Undo in a Spanish game", () => {
  afterEach(() => {
    controller.dispose();
    useEnglish();
    resetCardTextForTest();
  });

  test("the notice and the card's name are Spanish, and reword when the language changes back", async () => {
    const legal = store.state.legal!.actions;
    if (legal.kind !== "turn") throw new Error("expected the hero's turn");
    let played: Extract<Command, { type: "playCard" }> | null = null;
    for (const { example } of legal.legal) {
      if (example.type !== "playCard") continue;
      if (!(await store.dispatch(example))) continue;
      const offer = controller.undoOffer();
      if (offer?.kind === "available" && store.state.legal!.actions.kind === "turn") {
        played = example;
        break;
      }
      throw new Error("expected a play Undo can take back");
    }
    if (!played) throw new Error("a card to play");
    const cardId = store.state.game!.instances[played.cardInstanceId]!.cardId as string;
    const english = store.state.game!.cardPool[cardId]!.name;
    useSpanish();
    await loadCardText("es", async () => ({ [cardId]: { n: "Nombre en español" } }));
    await controller.undo();
    expect(controller.undoWhy()).toBe("Deshecho: Nombre en español (jugada)");
    useEnglish();
    expect(controller.undoWhy()).toBe(`Undid: played ${english}`);
  });

  test("several moves at once are counted in Spanish", async () => {
    expect(await store.dispatch(flip())).toBe(true);
    expect(await store.dispatch(power())).toBe(true);
    useSpanish();
    expect(await controller.undoTo(controller.undoTargets()[1]!)).toBe(true);
    expect(controller.undoWhy()).toBe("Deshecho: 2 jugadas");
  });

  test("the warning before an Undo past a reveal, and its button, are Spanish", async () => {
    expect(await store.dispatch({ type: "endTurn", playerId: store.state.perspectiveId! })).toBe(true);
    await toFirstTurn();
    appSession().settings = { ...defaultSettings(), undoPastTurn: "warn" };
    useSpanish();
    confirmAdjustGame.mockClear();
    await controller.undo();
    expect(confirmAdjustGame).toHaveBeenCalledOnce();
    expect(confirmAdjustGame.mock.calls[0]![0]).toMatch(/^Si deshaces esto/);
    expect(confirmAdjustGame.mock.calls[0]![1]).toBe("Deshacer de todos modos");
    expect(controller.undoWhy()).toBe("Deshecho: fin del turno");
  });
});
