import { expect, test, type Page } from "@playwright/test";
import { activeScenes, settle, trackPageErrors, waitFor, waitForTitleDrawn } from "./helpers.js";
import { clickStop, routeStops, waitForScene } from "./wave6-helpers-a.js";
import { openApp } from "./wave6-helpers-b.js";

/**
 * Setting up Tower Defense (issue #1677): The Armies of Thanos 2A searches for a copy of Black Order Besieger, which is
 * no choice at all, so nobody is asked which copy. The first decision is the Besieger's own Forced Response (which of
 * two damages), and the mulligan follows it. The screen has a way out: MENU opens Pause over that decision, Save & quit
 * reaches the title, and Continue comes back to it.
 */

const SETUP = "screen=setup-deal&scenario=tower-defense&deck=core-spider-man-justice&seed=11";

interface Rect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

const sceneUp = (page: Page, key: string) => async (): Promise<boolean | null> =>
  (await activeScenes(page)).includes(key) ? true : null;

const debug = <T>(page: Page, name: "route" | "rects" | "choiceId"): Promise<T | null> =>
  page.evaluate(
    (read) =>
      ((window as unknown as { __mcSetupDealDebug?: Record<string, () => unknown> }).__mcSetupDealDebug?.[read]?.() ??
        null) as never,
    name,
  );

/** The pending choice's kind, and how many Black Order Besiegers are engaged with the first player. */
const table = (page: Page) =>
  page.evaluate(async () => {
    const { appSession } = (await import("/src/session.ts")) as unknown as {
      appSession: () => {
        store: {
          state: {
            game: {
              pendingChoice: { prompt: { kind: string } } | null;
              players: { playerId: string }[];
              instances: Record<string, { cardId: string; engagedWith?: string | null }>;
            } | null;
          };
        };
      };
    };
    const game = appSession().store.state.game;
    if (!game) return null;
    const first = game.players[0]!.playerId;
    return {
      pending: game.pendingChoice?.prompt.kind ?? null,
      engaged: Object.values(game.instances).filter((i) => i.cardId === "21102" && i.engagedWith === first).length,
    };
  });

const mulliganUp = async (page: Page): Promise<void> => {
  await waitFor(
    async () => (((await debug<string[]>(page, "route")) ?? []).includes("confirm") ? true : null),
    "the hand is dealt and the mulligan is asked",
    60_000,
  );
  await settle(page);
};

/** Waits for the Besieger's own decision (never a search for which copy), then picks its first option in the store. */
const besiegerAsked = async (page: Page): Promise<void> => {
  await waitFor(sceneUp(page, "ChoiceOverlay"), "the Besieger's Forced Response is asked", 60_000);
  await settle(page);
  expect(await table(page)).toEqual({ pending: "chooseOption", engaged: 1 });
  // A phone held upright quotes the asking card in a strip on the sheet (a wide screen has the source rail).
  if ((page.viewportSize()?.width ?? 0) >= 600) return;
  const strip = await page.evaluate(() =>
    (
      window as unknown as { __mcChoiceDebug: { sourceStrip: () => { text: string; whole: boolean } | null } }
    ).__mcChoiceDebug.sourceStrip(),
  );
  expect(strip?.text).toContain("Forced Response");
  expect(strip?.whole).toBe(true);
};

const answerFirstOption = (page: Page) =>
  page.evaluate(async () => {
    const { appSession } = (await import("/src/session.ts")) as unknown as {
      appSession: () => {
        store: {
          state: { game: { pendingChoice: { options: { optionId: string }[] } } };
          resolveChoice: (ids: string[]) => Promise<boolean>;
        };
      };
    };
    const { store } = appSession();
    await store.resolveChoice([store.state.game.pendingChoice.options[0]!.optionId]);
  });

const menuRect = async (page: Page): Promise<Rect> =>
  new Map((await debug<[string, Rect][]>(page, "rects"))!).get("menu")!;

const tapMenu = async (page: Page, phone: boolean): Promise<void> => {
  const menu = await menuRect(page);
  const x = menu.x + menu.width / 2;
  const y = menu.y + menu.height / 2;
  if (phone) await page.touchscreen.tap(x, y);
  else await page.mouse.click(x, y);
  await waitFor(sceneUp(page, "PauseOverlay"), "MENU opens Pause", 15_000);
  await settle(page);
};

test("Tower Defense setup asks for no minion, and MENU saves and quits and Continue resumes", async ({
  page,
}, info) => {
  test.setTimeout(180_000);
  const phone = info.project.name === "phone";
  const errors = trackPageErrors(page);
  await openApp(page, SETUP, { landing: "SetupDeal" });
  await besiegerAsked(page);

  await tapMenu(page, phone);

  await page.getByRole("button", { name: /save & quit/i }).click();
  await waitFor(sceneUp(page, "Title"), "Save & quit reaches the title", 30_000);
  expect(await activeScenes(page)).not.toContain("SetupDeal");
  await waitForTitleDrawn(page);

  await page
    .getByRole("button", { name: /continue/i })
    .first()
    .click();
  await waitFor(sceneUp(page, "SetupDeal"), "Continue comes back to setup", 30_000);
  await besiegerAsked(page);
  await answerFirstOption(page);
  await mulliganUp(page);
  expect(await table(page)).toEqual({ pending: "mulligan", engaged: 1 });
  expect(errors).toEqual([]);
});

/** Concede used to hand setup to the Board, whose entrance fade swallowed its hand-over to Game over. */
test.describe("with motion on", () => {
  // The fade is the bug: the suite's reduced motion hides it.
  test.use({ reducedMotion: "no-preference" });

  test("conceding from setup reaches Game over", async ({ page }, info) => {
    test.setTimeout(180_000);
    const phone = info.project.name === "phone";
    const errors = trackPageErrors(page);
    await openApp(page, SETUP, { landing: "SetupDeal" });
    await besiegerAsked(page);
    await answerFirstOption(page);
    await mulliganUp(page);
    await tapMenu(page, phone);
    await expect
      .poll(
        async () => {
          const keys = (await routeStops(page, "PauseOverlay"))?.stops.map((stop) => stop.key) ?? [];
          if (!keys.includes("concede-confirm-yes"))
            await clickStop(page, "concede", "PauseOverlay").catch(() => undefined);
          return keys.includes("concede-confirm-yes");
        },
        { timeout: 30_000, intervals: [1000] },
      )
      .toBe(true);
    await clickStop(page, "concede-confirm-yes", "PauseOverlay");
    await waitForScene(page, "GameOver", 30_000);
    await settle(page);
    expect(await activeScenes(page)).not.toContain("SetupDeal");
    expect(await activeScenes(page)).not.toContain("Board");
    expect(errors).toEqual([]);
  });
});

test("a game that ends with Pause open over setup leaves Pause behind", async ({ page }) => {
  test.setTimeout(180_000);
  const errors = trackPageErrors(page);
  await openApp(page, SETUP, { landing: "SetupDeal" });
  await besiegerAsked(page);
  await answerFirstOption(page);
  await mulliganUp(page);
  await page.keyboard.press("Escape");
  await waitFor(sceneUp(page, "PauseOverlay"), "Escape opens Pause", 15_000);
  // As a host's concession reaches a guest: the game is over, and nobody pressed anything here.
  await page.evaluate(async () => {
    const { appSession } = (await import("/src/session.ts")) as unknown as {
      appSession: () => {
        store: {
          state: { perspectiveId: string };
          dispatch: (command: { type: "concede"; playerId: string }) => Promise<boolean>;
        };
      };
    };
    const { store } = appSession();
    await store.dispatch({ type: "concede", playerId: store.state.perspectiveId });
  });
  await waitForScene(page, "GameOver", 30_000);
  await settle(page);
  const scenes = await activeScenes(page);
  expect(scenes).not.toContain("SetupDeal");
  expect(scenes).not.toContain("PauseOverlay");
  expect(errors).toEqual([]);
});

/** A finger drag from `from`, lifted at `to` (CDP, as `villain-review-handle.spec.ts`). */
async function swipe(page: Page, from: { x: number; y: number }, to: { x: number; y: number }): Promise<void> {
  const steps = 10;
  const at = (i: number) => ({
    x: from.x + ((to.x - from.x) * i) / steps,
    y: from.y + ((to.y - from.y) * i) / steps,
    id: 1,
  });
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [at(0)] });
  for (let i = 1; i <= steps; i++)
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [at(i)] });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await cdp.detach();
}

test("on a phone, a swipe that lifts over MENU or GUIDE presses neither (issue #227)", async ({ page }, info) => {
  test.skip(info.project.name !== "phone", "a finger's lift");
  test.setTimeout(180_000);
  const errors = trackPageErrors(page);
  await openApp(page, SETUP, { landing: "SetupDeal" });
  await besiegerAsked(page);
  const view = page.viewportSize()!;
  const nothingFired = async (what: string): Promise<void> => {
    await settle(page);
    const scenes = await activeScenes(page);
    expect(scenes, what).not.toContain("PauseOverlay");
    expect(scenes, what).not.toContain("MissionGuideOverlay");
  };
  const swipeOnto = async (fromY: number, what: string): Promise<void> => {
    for (const key of ["menu", "guide"]) {
      const rect = new Map((await debug<[string, Rect][]>(page, "rects"))!).get(key)!;
      const to = { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
      await swipe(page, { x: to.x - 60, y: fromY }, to);
      await nothingFired(`${what}, lifted over ${key}`);
    }
  };
  // Over the sheet's options.
  await swipeOnto(view.height * 0.45, "a swipe from the sheet's options");
  await answerFirstOption(page);
  await mulliganUp(page);
  // Over the setup body and the hand.
  await swipeOnto(view.height * 0.4, "a swipe from the setup body");
  await tapMenu(page, true);
  expect(errors).toEqual([]);
});
