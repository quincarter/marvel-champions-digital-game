/**
 * "Which form?" in the yellow box, in each of its three looks (`Settings.formPicker`): a form is one press of a mouse,
 * a key, a controller or a finger, and its card can be read first. Each layout's own specs call these with its way of
 * opening the app.
 */
import { expect, test, type Page } from "@playwright/test";
import { clickFocus, focusRect, isSceneUp, settle, trackPageErrors, waitFor } from "../helpers.js";
import { installPad, PAD, padTap, padWake } from "../pad-e2e-helpers.js";
import { gameFacts, openApp, type Rect } from "../wave6-helpers-b.js";
import type { Layout } from "./asked-box.js";
import { centre, expectOnScreen, finger, hoverShown } from "./shared.js";

type Look = "panels" | "cards" | "buttons";
const LOOKS: readonly Look[] = ["panels", "cards", "buttons"];

const keepLook = (page: Page, formPicker: Look) =>
  page.addInitScript((picked) => {
    const settings = JSON.parse(localStorage.getItem("mc-settings") ?? "{}") as object;
    localStorage.setItem("mc-settings", JSON.stringify({ ...settings, formPicker: picked }));
  }, formPicker);

/** Ant-Man as Scott Lang on his first turn: his two ways to go are Tiny and Giant. */
async function open(page: Page, layout: Layout, look: Look): Promise<void> {
  await layout.keep(page);
  await keepLook(page, look);
  await openApp(page, "screen=board&unlock=all&fixture=forms&hero=antman", { landing: "Board" });
  await waitFor(() => focusRect(page, "basic:changeForm"), "the change form button", 60_000);
  await settle(page);
}

const form = (page: Page) =>
  gameFacts<string>(
    page,
    "(s) => { const i = s.game.players[0].identity; return i.form === 'hero' ? `hero ${i.heroFormIndex ?? 0}` : i.form; }",
  );
const becomes = (page: Page, wanted: string) =>
  waitFor(async () => (await form(page)) === wanted || null, `Ant-Man to be ${wanted}`);
const formAt = (page: Page, index: number): Promise<Rect> =>
  waitFor(() => focusRect(page, `bar:${index}`), `the form ${index} in the box`);
const boxGone = (page: Page) =>
  waitFor(async () => (await focusRect(page, "bar:0")) === null || null, "the box to be gone");
const focused = (page: Page) =>
  page.evaluate(() =>
    (window as unknown as { __mcBoardDebug: { focusedKey(): string | null } }).__mcBoardDebug.focusedKey(),
  );

/** Moves the ring with `press` until it is on `key`. */
async function ringTo(page: Page, key: string, press: () => Promise<unknown>): Promise<void> {
  for (let i = 0; i < 6 && (await focused(page)) !== key; i++) {
    await press();
    await settle(page);
  }
  expect(await focused(page)).toBe(key);
}

export function formBoxTests(layout: Layout): void {
  for (const look of LOOKS)
    test(`${look}: a mouse zooms a form's card and one press takes it`, async ({ page }) => {
      const errors = trackPageErrors(page);
      await open(page, layout, look);
      await clickFocus(page, "basic:changeForm");
      const [tiny, giant] = [await formAt(page, 0), await formAt(page, 1)];
      for (const rect of [tiny, giant]) expectOnScreen(page, rect, "a form");
      await page.mouse.move(centre(tiny).x, centre(tiny).y);
      const first = await waitFor(() => hoverShown(page), "Tiny's card large");
      await page.mouse.move(centre(giant).x, centre(giant).y);
      await waitFor(async () => {
        const shown = await hoverShown(page);
        return (shown !== null && shown !== first) || null;
      }, "Giant's card large");
      expect(await form(page)).toBe("alterEgo");
      await page.mouse.click(centre(giant).x, centre(giant).y);
      await becomes(page, "hero 1");
      await boxGone(page);
      expect(errors).toEqual([]);
    });

  test("the keyboard backs out, and takes a form with Enter", async ({ page }) => {
    await open(page, layout, "panels");
    await page.keyboard.press("v");
    await formAt(page, 1);
    await page.keyboard.press("Escape");
    await boxGone(page);
    expect(await form(page)).toBe("alterEgo");
    await page.keyboard.press("v");
    await formAt(page, 1);
    await ringTo(page, "bar:1", () => page.keyboard.press("ArrowRight"));
    await page.keyboard.press("Enter");
    await becomes(page, "hero 1");
  });

  test("a controller takes a form with A", async ({ page }) => {
    await installPad(page);
    await open(page, layout, "cards");
    await padWake(page);
    await clickFocus(page, "basic:changeForm");
    await formAt(page, 1);
    await ringTo(page, "bar:1", () => padTap(page, PAD.right));
    await padTap(page, PAD.a);
    await becomes(page, "hero 1");
  });

  test("the look picked in Table view is the one the question then has", async ({ page }) => {
    await open(page, layout, "panels");
    await clickFocus(page, "basic:changeForm");
    const panel = await formAt(page, 0);
    await page.keyboard.press("Escape");
    await boxGone(page);
    await clickFocus(page, "tableView");
    await page.locator('[data-stop="option:forms-buttons"]').click();
    await page.locator('[data-stop="done"]').click();
    await page.locator("mc-table-view-page").waitFor({ state: "detached" });
    await settle(page);
    await clickFocus(page, "basic:changeForm");
    expect((await formAt(page, 0)).height).toBeLessThan(panel.height);
  });
}

export function formBoxPhoneTests(layout: Layout): void {
  for (const look of LOOKS)
    test(`${look}: a swipe lifted over a form takes nothing, a hold reads it and a tap takes it`, async ({ page }) => {
      const errors = trackPageErrors(page);
      await open(page, layout, look);
      const { swipe, tap } = await finger(page);
      await tap(centre((await focusRect(page, "basic:changeForm"))!));
      const [tiny, giant] = [await formAt(page, 0), await formAt(page, 1)];
      for (const rect of [tiny, giant]) expectOnScreen(page, rect, "a form");
      await settle(page);

      await swipe(centre(tiny), centre(giant), 20);
      await swipe({ x: centre(giant).x, y: centre(giant).y - 200 }, centre(giant), 20);
      await settle(page);
      expect(await form(page)).toBe("alterEgo");
      await formAt(page, 1);

      await swipe(centre(giant), centre(giant), 120);
      await waitFor(async () => (await isSceneUp(page, "InspectOverlay")) || null, "Giant's card to be read");
      expect(await form(page)).toBe("alterEgo");
      await page.keyboard.press("Escape");
      await waitFor(async () => !(await isSceneUp(page, "InspectOverlay")) || null, "Inspect to close");
      await settle(page);

      await tap(centre(await formAt(page, 1)));
      await becomes(page, "hero 1");
      await boxGone(page);
      expect(errors).toEqual([]);
    });
}
