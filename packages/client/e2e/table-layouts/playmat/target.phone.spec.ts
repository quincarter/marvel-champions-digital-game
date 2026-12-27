/** Picking a target on a phone: on the table itself, each target's outcome on its card and Cancel at the thumb. */
import { expect, test, type Page } from "@playwright/test";
import { focusRect, settle, trackPageErrors, waitFor, zoneRect } from "../../helpers.js";
import { gameFacts, openApp, type Rect } from "../../wave6-helpers-b.js";
import { cardRect, centre, expectOnScreen, keepLayout, laidOut } from "./helpers.js";

const VILLAIN = "i1";
const MAIN_SCHEME = "i2";
const SIDE_SCHEME = "i66";
const MINION = "i69";

/** Every word drawn on the board now. */
const words = (page: Page) =>
  page.evaluate(() => {
    type Drawn = { type: string; text?: string; visible: boolean; list?: Drawn[] };
    const all = (list: Drawn[]): string[] =>
      list.flatMap((each) =>
        !each.visible ? [] : each.type === "Text" ? [each.text ?? ""] : each.list ? all(each.list) : [],
      );
    return all(window.__mcGame!.scene.getScene("Board").children.list as never).join("\n");
  });

const version = (page: Page) => gameFacts<number>(page, "(state) => state.version");

for (const size of [
  { width: 375, height: 667 },
  { width: 667, height: 375 },
])
  test(`a target is picked on the table at ${size.width}x${size.height}`, async ({ page }) => {
    test.setTimeout(120_000);
    const errors = trackPageErrors(page);
    await page.setViewportSize(size);
    await keepLayout(page);
    await openApp(page, "screen=board&unlock=all&fixture=play-area-full&cards=6&enemies=1", { landing: "Board" });
    await laidOut(page);
    // The deck's Team-Up art opens over the table once.
    await waitFor(
      () =>
        page.evaluate(() =>
          (window as unknown as { __mcTeamUpSplashLog?: { closed: boolean }[] }).__mcTeamUpSplashLog?.some(
            (entry) => entry.closed,
          )
            ? true
            : null,
        ),
      "the Team-Up splash to close",
      30_000,
    );
    await settle(page);
    const cdp = await page.context().newCDPSession(page);
    const send = (type: "touchStart" | "touchMove" | "touchEnd", at?: { x: number; y: number }) =>
      cdp.send("Input.dispatchTouchEvent", { type, touchPoints: at ? [at] : [] });
    const tap = async (rect: Rect) => {
      await send("touchStart", centre(rect));
      await page.waitForTimeout(40);
      await send("touchEnd");
      await settle(page);
    };
    const press = async (key: string) => tap((await focusRect(page, key))!);
    const ask = async (power: string) => {
      await press(power);
      await expect.poll(() => words(page)).toContain("Choose a target for Iron Man");
      expect(await words(page), "no list over the table").not.toMatch(/legal targets/i);
    };
    await press("basic:changeForm");
    await waitFor(() => focusRect(page, "basic:thwart"), "the hero's powers");

    // The table stays where it was, and what would happen is said before anything is pressed.
    const before = await cardRect(page, VILLAIN);
    await ask("basic:attack");
    expect(await cardRect(page, VILLAIN)).toEqual(before);
    expect(await words(page)).toMatch(/14 HP → 11\s+HP/);
    const cancel = (await focusRect(page, "cancel"))!;
    expectOnScreen(page, cancel, "Cancel");
    expect(cancel.y, "at the thumb").toBeGreaterThanOrEqual((await zoneRect(page, "hand"))!.y);
    const started = await version(page);

    // A finger that swipes from one target and lifts over another picks neither.
    const from = centre(before);
    const over = centre(await cardRect(page, MINION));
    await send("touchStart", from);
    for (let i = 1; i <= 8; i++)
      await send("touchMove", { x: from.x + ((over.x - from.x) * i) / 8, y: from.y + ((over.y - from.y) * i) / 8 });
    await send("touchEnd");
    await settle(page);
    expect(await version(page), "a swipe picked nothing").toBe(started);

    await press("cancel");
    await expect.poll(() => words(page)).not.toContain("Choose a target");

    // The main scheme is barred by a crisis icon: pressing it picks nothing and says so.
    await ask("basic:thwart");
    await tap(await cardRect(page, MAIN_SCHEME));
    expect(await words(page)).toContain("The Break-In! — ");
    expect(await version(page), "a barred card is not picked").toBe(started);

    await tap(await cardRect(page, SIDE_SCHEME));
    await expect.poll(() => version(page), "one tap picks").toBeGreaterThan(started);
    expect(errors).toEqual([]);
  });

test("a target half out of view comes in at the first press, with its outcome, and is picked at the next", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 667, height: 375 });
  await keepLayout(page);
  await page.addInitScript(() => {
    const settings = JSON.parse(localStorage.getItem("mc-settings") ?? "{}") as object;
    localStorage.setItem("mc-settings", JSON.stringify({ ...settings, cardSize: "xlarge" }));
  });
  await openApp(page, "screen=board&fixture=drones", { landing: "Board" });
  await laidOut(page);
  await settle(page);
  const tap = async (rect: Rect) => {
    const at = centre(rect);
    await page.touchscreen.tap(at.x, at.y);
    await settle(page);
  };
  await tap((await focusRect(page, "basic:attack"))!);
  await expect.poll(() => words(page)).toContain("Choose a target");
  // The table is taller than its window: the drones under the villain are not all in it, and the box says so.
  expect(await words(page)).toContain("Targets out of sight");
  const drone = await page.evaluate(() => {
    const debug = (window as unknown as { __mcBoardDebug: { allFocusRects(): [string, Rect][] } }).__mcBoardDebug;
    const villain = debug.allFocusRects().find(([key]) => key === "card:i1")![1];
    return debug
      .allFocusRects()
      .filter(([key, r]) => key.startsWith("card:") && r.y > villain.y + villain.height)[1]![0];
  });
  const started = await version(page);
  const before = (await focusRect(page, drone))!;
  const tableBottom = (await zoneRect(page, "hand"))!.y;
  await tap({ ...before, height: Math.min(before.height, tableBottom - before.y - 4) });
  expect(await version(page), "nothing picked yet").toBe(started);
  const after = (await focusRect(page, drone))!;
  expect(after.y, "it came up").toBeLessThan(before.y);
  await tap(after);
  await expect.poll(() => version(page)).toBeGreaterThan(started);
});

test("who thwarts is picked on the table too, with what going costs on each card", async ({ page }) => {
  test.setTimeout(120_000);
  const errors = trackPageErrors(page);
  await page.setViewportSize({ width: 375, height: 667 });
  await keepLayout(page);
  await openApp(page, "screen=board&fixture=play-area-full&cards=25&enemies=1", { landing: "Board" });
  await laidOut(page);
  await settle(page);
  const cdp = await page.context().newCDPSession(page);
  const tap = async (rect: Rect) => {
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [centre(rect)] });
    await page.waitForTimeout(60);
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await settle(page);
  };
  const thwart = async () => {
    await tap((await focusRect(page, "basic:thwart"))!);
    await expect.poll(() => words(page)).toContain("Tap who thwarts.");
  };
  await thwart();
  expect(await words(page)).toMatch(/THW 1\s+Takes 1\s+damage/);
  // Only the characters who can go answer: the villain does not.
  await tap(await cardRect(page, VILLAIN));
  expect(await words(page)).toContain("Tap who thwarts.");
  await tap((await focusRect(page, "cancel"))!);
  await expect.poll(() => words(page)).not.toContain("Tap who thwarts.");

  await thwart();
  await tap(await cardRect(page, "i7"));
  await expect.poll(() => words(page), "then what War Machine thwarts").toContain("Choose a target for War Machine");
  expect(errors).toEqual([]);
});
