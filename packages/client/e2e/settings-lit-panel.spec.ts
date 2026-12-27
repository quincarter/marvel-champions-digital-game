import { expect, test, type Page } from "@playwright/test";
import { pressKey, trackPageErrors, waitFor } from "./helpers.js";
import { openApp } from "./wave6-helpers-b.js";

/**
 * Settings is one Lit element over the canvas (`mc-settings-page`): the keyboard walks its rows
 * and switches one with Enter, a tap on a switch flips it, and on a phone a swipe that lifts over a switch only
 * scrolls the list (CLAUDE.md, no tap on finger lift).
 */

type States = Record<string, () => { focus: string | null; ringShown: boolean }>;

const body = (page: Page) => page.locator('#mc-ui [data-scene="SettingsOverlay"] mc-settings-page');
/** A row's switch (`mc-switch-row`, the stop `row:<id>`). */
const row = (page: Page, id: string) => body(page).locator(`[data-stop="row:${id}"]`);

/** The word on a row's switch ("ON" / "OFF"), read from the panel. */
async function switchLabel(page: Page, id: string): Promise<string | null> {
  const found = row(page, id);
  return (await found.count()) > 0 ? ((await found.locator(".switch").textContent()) ?? "").trim() : null;
}

/** A finger (phone) or mouse (desktop) drag from `from` to `to`, lifted at `to`. */
async function drag(page: Page, phone: boolean, from: { x: number; y: number }, to: { x: number; y: number }) {
  const steps = 10;
  const at = (i: number) => ({ x: from.x + ((to.x - from.x) * i) / steps, y: from.y + ((to.y - from.y) * i) / steps });
  if (!phone) {
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    for (let i = 1; i <= steps; i++) await page.mouse.move(at(i).x, at(i).y);
    await page.mouse.up();
    return;
  }
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ ...from, id: 1 }] });
  for (let i = 1; i <= steps; i++)
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ ...at(i), id: 1 }] });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await cdp.detach();
}

test("the Settings body is a Lit panel the keyboard walks and switches", async ({ page }) => {
  const errors = trackPageErrors(page);
  await openApp(page, "screen=settings", { landing: "SettingsOverlay" });
  await expect(body(page)).toBeVisible();
  await waitFor(async () => ((await switchLabel(page, "confirm-end-turn")) ? true : null), "rows drawn", 10000);

  // Down from the tabs into the rows: the ring is drawn over the panel.
  let focus: string | null = null;
  for (let i = 0; i < 12 && !focus?.startsWith("row:"); i++) {
    await pressKey(page, "ArrowDown");
    focus = (
      await page.evaluate(() => (window as unknown as { __mcFocusState: States }).__mcFocusState.SettingsOverlay!())
    ).focus;
  }
  expect(focus).toMatch(/^row:/);
  await expect(page.locator("#mc-ui .mc-focus-ring")).toBeVisible();

  // Enter switches the focused row.
  const id = focus!.slice("row:".length);
  const before = await switchLabel(page, id);
  await pressKey(page, "Enter");
  await waitFor(async () => ((await switchLabel(page, id)) !== before ? true : null), "the row switched", 5000);
  expect(errors).toEqual([]);
});

test("a tap flips a switch; a swipe that lifts over one only scrolls", async ({ page }, info) => {
  const phone = info.project.name === "phone";
  await openApp(page, "screen=settings", { landing: "SettingsOverlay" });
  await expect(body(page)).toBeVisible();
  const toggle = row(page, "confirm-end-turn");
  await expect(toggle).toBeVisible();
  const before = await switchLabel(page, "confirm-end-turn");

  // A swipe that starts on the switch, travels and lifts back over it: on a phone the list scrolls under the finger
  // (the switch rides along under it), with a mouse the pointer simply goes away and comes back. Neither is a tap.
  const box = (await toggle.boundingBox())!;
  const start = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  const scrollTop = () =>
    body(page)
      .locator('[data-key="settings-body"]')
      .evaluate((element) => element.scrollTop);
  const scrolledBefore = await scrollTop();
  if (phone) await drag(page, true, start, { x: start.x, y: start.y - 150 });
  else {
    await drag(page, false, start, { x: start.x, y: start.y + 80 });
    await drag(page, false, { x: start.x, y: start.y + 80 }, start);
  }
  await page.waitForTimeout(400);
  if (phone) expect(await scrollTop()).toBeGreaterThan(scrolledBefore);
  expect(await switchLabel(page, "confirm-end-turn")).toBe(before);

  // A tap flips it. The swipe carried the row up under the panel's header (the player scrolls it back to press it).
  await toggle.evaluate((element) => element.scrollIntoView({ block: "center" }));
  await page.waitForTimeout(200);
  const now = (await toggle.boundingBox())!;
  if (phone) await page.touchscreen.tap(now.x + now.width / 2, now.y + now.height / 2);
  else await page.mouse.click(now.x + now.width / 2, now.y + now.height / 2);
  await waitFor(
    async () => ((await switchLabel(page, "confirm-end-turn")) !== before ? true : null),
    "the tap flipped the switch",
    5000,
  );
});

test("putting the key hints away moves no control on the bar, so a press begun with them up still lands", async ({
  page,
}, info) => {
  test.skip(info.project.name !== "phone", "a finger puts the hints away as it goes down; a mouse leaves them up");
  await openApp(page, "screen=settings", { landing: "SettingsOverlay" });
  await expect(body(page)).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  await pressKey(page, "ArrowDown");
  const hint = body(page).locator(".hint");
  await expect(hint).toBeVisible();
  await expect(body(page).locator('[data-stop="back"] mc-glyph')).toBeVisible();
  const stops = ["search-toggle", "back", "tab:gameplay", "tab:more"];
  const boxes = () => Promise.all(stops.map((stop) => body(page).locator(`[data-stop="${stop}"]`).boundingBox()));
  const before = await boxes();

  // The page's own first heading: a press there does nothing but change the input in use.
  await body(page).locator("mc-section-heading").first().tap();
  await expect(hint).toBeHidden();
  await expect(body(page).locator('[data-stop="back"] mc-glyph')).toHaveCount(0);
  for (const [i, after] of (await boxes()).entries()) {
    // Under a pixel is a tab's word settling in its font.
    expect(Math.abs(after!.x - before[i]!.x), `${stops[i]} moved`).toBeLessThan(1);
    expect(Math.abs(after!.width - before[i]!.width), `${stops[i]} changed width`).toBeLessThan(1);
  }
});

for (const locale of ["en-US", "es-ES"]) {
  test.describe(locale, () => {
    test.use({ locale });

    test("all six tabs fit on the bar, open their own page and leave nothing off the side, and Close closes", async ({
      page,
    }, info) => {
      const phone = info.project.name === "phone";
      // The narrowest phone the game is laid out for.
      if (phone) await page.setViewportSize({ width: 375, height: 667 });
      await openApp(page, "screen=settings", { landing: "SettingsOverlay" });
      await expect(body(page)).toBeVisible();
      const press = async (stop: string) => {
        const target = body(page).locator(`[data-stop="${stop}"]`);
        if (phone) await target.tap();
        else await target.click();
      };
      const tabs = body(page).locator('mc-tab-rail [data-stop^="tab:"]');
      await expect(tabs).toHaveCount(6);
      const width = page.viewportSize()!.width;
      for (const box of await Promise.all((await tabs.all()).map((tab) => tab.boundingBox()))) {
        expect(box!.x).toBeGreaterThanOrEqual(0);
        expect(box!.x + box!.width).toBeLessThanOrEqual(width);
      }

      // Every word whole and readable: a tab too narrow for its word shrinks it, then cuts it with an ellipsis.
      for (const label of await tabs.locator(".label").all()) {
        const drawn = await label.evaluate((element) => ({
          word: element.textContent,
          cut: element.scrollWidth - element.clientWidth,
          size: Number.parseFloat(getComputedStyle(element).fontSize),
        }));
        expect(drawn.cut, `${drawn.word} is cut`).toBeLessThanOrEqual(0);
        expect(drawn.size, `${drawn.word} is too small`).toBeGreaterThanOrEqual(11);
      }

      for (const id of ["cards", "display", "sound", "guide", "more", "gameplay"]) {
        await press(`tab:${id}`);
        await expect(body(page).locator(`[data-stop="tab:${id}"]`)).toHaveJSProperty("selected", true);
        const spill = await body(page)
          .locator('[data-key="settings-body"]')
          .evaluate((element) => element.scrollWidth - element.clientWidth);
        expect(spill, `${id} runs off the side`).toBeLessThanOrEqual(0);
      }

      await press("back");
      await expect(body(page)).toHaveCount(0);
    });
  });
}
