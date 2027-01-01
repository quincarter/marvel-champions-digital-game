/**
 * The wait after a mulligan (#1827): the new hand stays with Continue until the player presses it, on the setup screen
 * and on a table of loose cards, by mouse or touch and by keyboard. The engine has already moved on meanwhile, which is
 * why an online room's other machines are not held up. A kept hand draws nothing and asks for no wait.
 */
import { expect, test, type Page } from "@playwright/test";
import { pressAt, pressKey, settle, tapAt, trackPageErrors, waitFor } from "./helpers.js";
import { openApp } from "./wave6-helpers-b.js";

interface Rect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

type Read = "route" | "focus" | "rects" | "handScroll";

const read = <T>(page: Page, name: Read): Promise<T | null> =>
  page.evaluate(
    (key) =>
      (window as unknown as { __mcSetupDealDebug?: Record<string, () => unknown> }).__mcSetupDealDebug?.[key]?.() ??
      null,
    name,
  ) as Promise<T | null>;

const handScroll = (page: Page): Promise<number | null> => read<number>(page, "handScroll");
const route = async (page: Page): Promise<readonly string[]> => (await read<string[]>(page, "route")) ?? [];
const focus = async (page: Page): Promise<string> => (await read<string>(page, "focus")) ?? "";

/** Waits for a stop to be on the route: the hand dealt and asked, or Continue up once the cards lie still. */
const routeHas = async (page: Page, key: string): Promise<void> => {
  await waitFor(async () => ((await route(page)).includes(key) ? true : null), `"${key}" is on the screen`, 60_000);
  await settle(page);
};

const pendingChoice = (page: Page): Promise<string | null> =>
  page.evaluate(async () => {
    const { appSession } = (await import("/src/session.ts")) as unknown as {
      appSession: () => { store: { state: { game?: { pendingChoice?: { choiceId: string } } } } };
    };
    return appSession().store.state.game?.pendingChoice?.choiceId ?? null;
  });

const press = async (page: Page, touch: boolean, key: string): Promise<void> => {
  const rect = (await read<[string, Rect][]>(page, "rects"))!.find(([k]) => k === key)![1];
  const [x, y] = [rect.x + rect.width / 2, rect.y + rect.height / 2];
  await (touch ? tapAt(page, x, y) : pressAt(page, x, y));
};

/**
 * Continue takes no press in its first moment, and the next answer none just after it (`CONTINUE_ARM_MS`, 350 ms), so a
 * double click passes neither. A spec is quicker than that.
 */
const pastTheArmTime = (page: Page): Promise<void> => page.waitForTimeout(500);

const passContinue = async (page: Page, press_: () => Promise<void>): Promise<void> => {
  await pastTheArmTime(page);
  await press_();
  await pastTheArmTime(page);
};

const firstCard = async (page: Page): Promise<string> => (await route(page)).find((key) => key.startsWith("option:"))!;

const chooseLayout = (page: Page, layout: string): Promise<void> =>
  page.addInitScript((tableLayout) => {
    const saved = JSON.parse(localStorage.getItem("mc-settings") ?? '{"version":1}') as object;
    localStorage.setItem("mc-settings", JSON.stringify({ ...saved, tableLayout }));
  }, layout);

for (const layout of ["classic", "playmat", "face-off"]) {
  test(`${layout}: a new hand waits for Continue, a kept one does not`, async ({ page }, info) => {
    test.setTimeout(180_000);
    const touch = info.project.name === "phone";
    const errors = trackPageErrors(page);
    await chooseLayout(page, layout);
    await openApp(page, "screen=setup-deal", { landing: "SetupDeal" });

    await routeHas(page, "confirm");
    const first = await pendingChoice(page);
    await press(page, touch, await firstCard(page));
    await settle(page);
    await press(page, touch, "confirm");
    await routeHas(page, "continue");
    // The game is already on the next seat's mulligan; this screen still shows the first one's new hand.
    expect(await pendingChoice(page)).not.toBe(first);
    await page.waitForTimeout(1500);
    expect(await route(page)).toContain("continue");
    expect(await route(page)).not.toContain("confirm");
    await passContinue(page, () => press(page, touch, "continue"));

    // The second seat keeps: nothing drawn, so the third is asked at once.
    await routeHas(page, "confirm");
    const second = await pendingChoice(page);
    await press(page, touch, "decline");
    await waitFor(async () => ((await pendingChoice(page)) !== second ? true : null), "the third is asked", 30_000);
    await routeHas(page, "confirm");
    expect(await route(page)).not.toContain("continue");

    // The third by keyboard alone: the ring is left on Continue, and Enter takes it.
    await page.keyboard.press("ArrowRight");
    await waitFor(async () => ((await focus(page)).startsWith("option:") ? true : null), "a card has the ring");
    await page.keyboard.press("Enter");
    await settle(page);
    for (let i = 0; i < 4 && !["confirm", "decline"].includes(await focus(page)); i++) {
      await page.keyboard.press("ArrowDown");
      await settle(page);
    }
    // Which side Mulligan is on differs: left of Keep on the setup screen, right of it in a table's box and on a phone.
    if ((await focus(page)) === "decline") {
      const stops = new Map((await read<[string, Rect][]>(page, "rects"))!);
      await page.keyboard.press(stops.get("confirm")!.x > stops.get("decline")!.x ? "ArrowRight" : "ArrowLeft");
    }
    await waitFor(async () => ((await focus(page)) === "confirm" ? true : null), "Mulligan has the ring");
    await page.keyboard.press("Enter");
    await routeHas(page, "continue");
    await waitFor(async () => ((await focus(page)) === "continue" ? true : null), "Continue has the ring");
    await passContinue(page, () => pressKey(page, "Enter"));

    // The last seat: its new hand is read too before the Board takes over.
    await routeHas(page, "confirm");
    // On a narrow screen the hand is a strip, which the new hand before this one was scrolled along.
    expect(await handScroll(page)).toBe(0);
    await press(page, touch, await firstCard(page));
    await settle(page);
    await press(page, touch, "confirm");
    await routeHas(page, "continue");
    expect(await pendingChoice(page)).toBeNull();
    await passContinue(page, () => press(page, touch, "continue"));
    await waitFor(
      async () =>
        (await page.evaluate(() =>
          (window as unknown as { __mcActiveScenes: () => string[] }).__mcActiveScenes().includes("Board"),
        ))
          ? true
          : null,
      "the Board takes over",
      60_000,
    );
    expect(errors).toEqual([]);
  });

  test(`${layout}: a swipe from the new hand that lifts over Continue fires nothing`, async ({ page }, info) => {
    test.skip(info.project.name !== "phone", "a touch screen's gesture");
    test.setTimeout(180_000);
    const errors = trackPageErrors(page);
    await chooseLayout(page, layout);
    await openApp(page, "screen=setup-deal", { landing: "SetupDeal" });
    await routeHas(page, "confirm");
    await press(page, true, await firstCard(page));
    await settle(page);
    await press(page, true, "confirm");
    await routeHas(page, "continue");
    // Past the time a press does not count yet.
    await page.waitForTimeout(700);

    const stops = (await read<[string, Rect][]>(page, "rects"))!;
    const centre = (rect: Rect) => ({ x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 });
    const from = centre(stops.find(([key]) => key.startsWith("option:"))![1]);
    const to = centre(stops.find(([key]) => key === "continue")![1]);
    const at = (i: number) => ({ x: from.x + ((to.x - from.x) * i) / 10, y: from.y + ((to.y - from.y) * i) / 10 });
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [at(0)] });
    for (let i = 1; i <= 10; i++)
      await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [at(i)] });
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await settle(page);
    await page.waitForTimeout(600);
    expect(await route(page)).toContain("continue");
    expect(await route(page)).not.toContain("confirm");
    expect(errors).toEqual([]);
  });
}

test("the Board logs what ran during the wait, and a resume leaves the past out of the cards' history", async ({
  page,
}) => {
  test.setTimeout(180_000);
  const errors = trackPageErrors(page);
  await openApp(page, "screen=setup-deal&unlock=all&scenario=rhino&deck=core-spider-man-justice&seed=7", {
    landing: "SetupDeal",
  });
  await routeHas(page, "confirm");
  const touch = test.info().project.name === "phone";
  await press(page, touch, await firstCard(page));
  await settle(page);
  await press(page, touch, "confirm");
  await routeHas(page, "continue");
  // A command while this screen still holds, as another player of an online room could send one.
  await page.evaluate(async () => {
    const { appSession } = (await import("/src/session.ts")) as unknown as { appSession: () => { store: any } };
    const { store } = appSession();
    await store.dispatch(store.state.legal.actions.legal.find((a: any) => a.action.kind === "changeForm").example);
  });
  await passContinue(page, () => press(page, touch, "continue"));
  const boardHistory = (): Promise<number | null> =>
    page.evaluate(() => {
      const board = (window as any).__mcGame.scene.getScene("Board");
      return board?.sys.isActive() ? board.cardHistory().entries.length : null;
    });
  const logged = (): Promise<string> =>
    page.evaluate(async () => {
      const { appSession } = (await import("/src/session.ts")) as unknown as { appSession: () => { gameLog: any } };
      const { shownLine } = (await import("/src/view/log-words.ts")) as unknown as { shownLine: (line: any) => any };
      return appSession()
        .gameLog.lines.map((line: any) => shownLine(line).text)
        .join("\n");
    });
  // The command that ended setup and the one sent during the wait, each in the cards' history on its own.
  await waitFor(async () => ((await boardHistory()) === 2 ? true : null), "the Board has both commands", 60_000);
  expect(await logged()).toContain("in the mulligan");

  await page.reload();
  await waitFor(
    async () => (await page.evaluate(() => Boolean((window as any).__mcGame?.scene))) || null,
    "the app boots again",
    30_000,
  );
  await page.evaluate(async () => {
    const { appSession } = (await import("/src/session.ts")) as unknown as { appSession: () => { store: any } };
    const { store } = appSession();
    await store.resume((await store.latestSave()).id);
    const scenes = (window as any).__mcGame.scene;
    for (const s of scenes.getScenes(true)) scenes.stop(s.sys.settings.key);
    scenes.start("Board");
  });
  await waitFor(async () => ((await boardHistory()) !== null ? true : null), "the resumed Board", 60_000);
  await waitFor(async () => ((await logged()).includes("in the mulligan") ? true : null), "its log", 30_000);
  expect(await boardHistory()).toBe(0);
  expect(errors).toEqual([]);
});
