import type { Page } from "@playwright/test";
import { activeScenes, clickFocus, focusRect, pressAt, settle, tapFocus, waitFor, warnedInBox } from "./helpers.js";
import { answerChoiceSheet } from "./wave6-helpers-a.js";
import type { Rect } from "./wave6-helpers-b.js";

/** Shared driving code for the overlay specs (`overlay-input-block`, `overlay-controls`): the villain-phase recap. */

/** The host's command count and the hand size: a press that did something to the game moves one of them. */
export const gameMarks = (page: Page): Promise<{ version: number; hand: number; discard: number }> =>
  page.evaluate(async () => {
    const { appSession } = (await import("/src/session.ts")) as unknown as {
      appSession: () => {
        store: {
          state: {
            version: number;
            perspectiveId: unknown;
            game?: { players: { playerId: unknown; hand: unknown[]; discard: unknown[] }[] };
          };
        };
      };
    };
    const s = appSession().store.state;
    const me = s.game?.players.find((p) => p.playerId === s.perspectiveId);
    return { version: s.version, hand: me?.hand.length ?? -1, discard: me?.discard.length ?? -1 };
  });

/** One of the villain phase's own control rects from its dev hook (`nextRect`, `resolveRect`, …), or null. */
export const villainDebugRect = (page: Page, name: string): Promise<Rect | null> =>
  page.evaluate(
    (n) =>
      (
        window as unknown as { __mcVillainPhaseDebug?: Record<string, (() => Rect | null) | undefined> }
      ).__mcVillainPhaseDebug?.[n]?.() ?? null,
    name,
  );

/** How long a question that has just come up ignores a press (`INLINE_ARM_MS`), so a double press never answers it. */
const armMs = (page: Page): Promise<number> =>
  page.evaluate(async () => {
    const { INLINE_ARM_MS } = (await import("/src/view/villain-walkthrough.ts")) as unknown as {
      INLINE_ARM_MS: number;
    };
    return INLINE_ARM_MS;
  });

/**
 * Waits until A counts on the stop a question has just put the focus ring on. The table ignores a press of A there for
 * its first moment (`view/question-ring.ts`), by the real clock.
 */
export async function ringArmed(page: Page): Promise<void> {
  await page.waitForTimeout((await armMs(page)) + 50);
}

/**
 * Waits until an interrupt window that has just come up takes a press. It ignores one for its first moment
 * (`INLINE_ARM_MS`), counted on the game's clock, which runs behind the real one while frames are slow.
 */
export async function interruptArmed(page: Page): Promise<void> {
  const clock = (): Promise<number> =>
    page.evaluate(() => {
      const game = (window as unknown as { __mcGame: { scene: { getScene(key: string): { time: { now: number } } } } })
        .__mcGame;
      return game.scene.getScene("VillainPhaseOverlay").time.now;
    });
  const from = await clock();
  const arm = await armMs(page);
  await waitFor(async () => (await clock()) - from > arm || null, "the interrupt window takes a press");
}

export const continueRect = (page: Page): Promise<Rect | null> =>
  page.evaluate(
    () =>
      (
        window as unknown as { __mcVillainPhaseDebug?: { continueRect(): Rect | null } }
      ).__mcVillainPhaseDebug?.continueRect() ?? null,
  );

/**
 * The recap's own controls: CONTINUE, SKIP and the cards it shows (they open Inspect on purpose). A press on one of
 * these is the overlay answering; anything else must not be answered at all. Read from the scene's input list, minus
 * a zone that covers most of the screen (the shield that stops presses reaching the table).
 */
export const overlayControls = (page: Page): Promise<Rect[]> =>
  page.evaluate(() => {
    const game = (
      window as unknown as {
        __mcGame: {
          scene: {
            getScene: (k: string) => {
              sys: { input: { _list: { x: number; y: number; width: number; height: number }[] } };
            };
          };
          scale: { gameSize: { width: number; height: number } };
        };
      }
    ).__mcGame;
    const { width, height } = game.scale.gameSize;
    return game.scene
      .getScene("VillainPhaseOverlay")
      .sys.input._list.filter((o) => o.width * o.height < width * height * 0.5)
      .map((o) => ({ x: o.x, y: o.y, width: o.width, height: o.height }));
  });

/** Any of these up means End turn was taken (or is being asked about). */
const REACTED = ["EndTurnConfirmOverlay", "ChoiceOverlay", "VillainPhaseOverlay"];
/** How long a press on End turn may show nothing before it counts as lost. */
const REPRESS_MS = 5000;

/** The game's round, step and active seat (`phase:kind:seat`), and whether a decision waits, from the session store. */
const turnOf = (page: Page): Promise<{ round: number; step: string; pending: boolean }> =>
  page.evaluate(async () => {
    const { appSession } = (await import("/src/session.ts")) as unknown as {
      appSession: () => {
        store: {
          state: {
            game?: {
              round: number;
              step: { phase: string; kind: string; activePlayerId?: unknown; ended?: boolean };
              pendingChoice?: unknown;
            };
          };
        };
      };
    };
    const game = appSession().store.state.game;
    return {
      round: game?.round ?? -1,
      // The seat too: in a game with more than one hero, End turn hands the same step to the next player.
      step: game
        ? `${game.step.phase}:${game.step.kind}:${String(game.step.activePlayerId)}${game.step.ended ? ":ended" : ""}`
        : "",
      pending: game?.pendingChoice != null,
    };
  });

/** Ends the turn and answers every prompt until the recap's last step (CONTINUE showing) is up. */
export async function reachVillainRecap(page: Page, phone: boolean): Promise<void> {
  const endTurn = (): Promise<unknown> => (phone ? tapFocus : clickFocus)(page, "basic:endTurn");
  const start = await turnOf(page);
  await endTurn();
  let pressedAt = Date.now();
  let seen = "";
  await waitFor(
    async () => {
      const scenes = await activeScenes(page);
      const turn = await turnOf(page);
      seen = `round ${turn.round}, step ${turn.step}, scenes ${scenes.join(" ")}`;
      // A press on End turn that lands while the board redraws is lost on a loaded runner (#1154): the game stays in the
      // same player turn with nothing open, and nothing here would ever press again. Pressed again after a while.
      if (
        turn.round === start.round &&
        turn.step === start.step &&
        !turn.pending &&
        !REACTED.some((key) => scenes.includes(key)) &&
        !(await warnedInBox(page)) &&
        Date.now() - pressedAt > REPRESS_MS &&
        (await focusRect(page, "basic:endTurn"))
      ) {
        await endTurn();
        pressedAt = Date.now();
        return null;
      }
      if (await warnedInBox(page)) {
        await (phone ? tapFocus : clickFocus)(page, "bar:0");
        return null;
      }
      if (scenes.includes("EndTurnConfirmOverlay")) {
        const rect = await page.evaluate(
          () =>
            (
              window as unknown as { __mcEndTurnConfirmDebug?: { endRect(): Rect } }
            ).__mcEndTurnConfirmDebug?.endRect() ?? null,
        );
        if (rect) {
          if (phone) await page.touchscreen.tap(rect.x + rect.width / 2, rect.y + rect.height / 2);
          else await pressAt(page, rect.x + rect.width / 2, rect.y + rect.height / 2);
        }
        return null;
      }
      // The recap's last step comes first: a response that opened with the player phase is already pending behind it
      // (its sheet is running), and answering it here would skip the very thing under test.
      if (await continueRect(page)) return true;
      // Auto-advance off: the docked phase waits on START VILLAIN PHASE, then holds each decision behind ANSWER.
      for (const gate of ["startRect", "answerRect", "flipRect"]) {
        const rect = await villainDebugRect(page, gate);
        if (rect) {
          if (phone) await page.touchscreen.tap(rect.x + rect.width / 2, rect.y + rect.height / 2);
          else await pressAt(page, rect.x + rect.width / 2, rect.y + rect.height / 2);
          return null;
        }
      }
      // "Hold encounter cards" (motion on): the docked phase waits on Next card before it moves to the next card.
      const next = await villainDebugRect(page, "nextRect");
      if (next) {
        if (phone) await page.touchscreen.tap(next.x + next.width / 2, next.y + next.height / 2);
        else await pressAt(page, next.x + next.width / 2, next.y + next.height / 2);
        return null;
      }
      if (scenes.includes("ChoiceOverlay")) {
        await answerChoiceSheet(page);
        return null;
      }
      return null;
    },
    "the villain-phase recap's last step",
    90_000,
  ).catch((error: unknown) => {
    throw new Error(`${error instanceof Error ? error.message : String(error)}; last seen: ${seen}`);
  });
  await settle(page);
}
