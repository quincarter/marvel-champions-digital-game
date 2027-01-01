/**
 * The wait after a mulligan (#1827) on the setup screen, and what the Board keeps of it. A table layout with a table of
 * its own runs the same wait from its own folder (`table-layouts/new-hand.ts`).
 */
import { expect, test } from "@playwright/test";
import { settle, trackPageErrors, waitFor } from "./helpers.js";
import {
  firstCard,
  newHandWaitsForContinue,
  passContinue,
  press,
  routeHas,
  swipeFromNewHandFiresNothing,
} from "./table-layouts/new-hand.js";
import { openApp } from "./wave6-helpers-b.js";

test("a new hand waits for Continue, a kept one does not", async ({ page }, info) => {
  test.setTimeout(180_000);
  await newHandWaitsForContinue(page, "classic", info.project.name === "phone");
});

test("a swipe from the new hand that lifts over Continue fires nothing", async ({ page }, info) => {
  test.skip(info.project.name !== "phone", "a touch screen's gesture");
  test.setTimeout(180_000);
  await swipeFromNewHandFiresNothing(page, "classic");
});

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
