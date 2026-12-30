import { expect, test, type Page } from "@playwright/test";
import { clickText, settle, waitFor } from "./helpers.js";
import { routeStops, scrollStopIntoView, trackErrors, waitForScene } from "./wave6-helpers-a.js";
import { openApp } from "./wave6-helpers-b.js";
import { SHOT } from "./x-men-helpers.js";

/**
 * The screen settings (`platform/screen-settings.ts`). A player's report showed the Android build drawing
 * 360 x 788 pixels on a 3x phone and stretching them; it now draws at the screen's own density, with Resolution and
 * Frame rate under Settings > Display > Screen. The web and desktop follow their display's scale the same way.
 * The rows sit in the Settings body's scroll region, so a swipe that lifts on one of their segments must press nothing
 * (issue #227).
 */

test.use({ viewport: { width: 360, height: 788 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });

const canvas = (page: Page) =>
  page.evaluate(() => {
    const c = document.querySelector("canvas")!;
    return { width: c.width, height: c.height, cssWidth: c.getBoundingClientRect().width };
  });

const stored = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem("mc-settings") ?? "{}"));

const fpsLimit = (page: Page) =>
  page.evaluate(() => (window as unknown as { __mcGame: { loop: { fpsLimit: number } } }).__mcGame.loop.fpsLimit);

async function stopRect(page: Page, key: string) {
  return waitFor(
    async () => (await routeStops(page, "SettingsOverlay"))?.stops.find((s) => s.key === key)?.rect ?? null,
    key,
    10_000,
  );
}

async function tap(page: Page, key: string): Promise<void> {
  // The rows sit below Table view: scrolled clear of the header and its tabs first.
  if (key.startsWith("row:")) await scrollStopIntoView(page, key, "SettingsOverlay", 150);
  const rect = await stopRect(page, key);
  await page.touchscreen.tap(rect.x + rect.width / 2, rect.y + rect.height / 2);
  await settle(page, { quietMs: 200, maxMs: 1500 });
}

/** A finger swipe from `from` to `to`, lifted at `to` after `beforeLift`, through CDP so it is a real touch sequence. */
async function swipe(
  page: Page,
  from: { x: number; y: number },
  to: { x: number; y: number },
  beforeLift: () => Promise<void>,
): Promise<void> {
  const steps = 10;
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ ...from, id: 1 }] });
  for (let i = 1; i <= steps; i++) {
    const at = { x: from.x + ((to.x - from.x) * i) / steps, y: from.y + ((to.y - from.y) * i) / steps };
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ ...at, id: 1 }] });
  }
  await beforeLift();
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await cdp.detach();
}

test("a 3x phone draws at 1080 x 2364, and Display > Screen changes the resolution and frame rate", async ({
  page,
}, info) => {
  test.setTimeout(120_000);
  const errors = trackErrors(page);
  await openApp(page, "unlock=all");
  expect(await canvas(page)).toEqual({ width: 1080, height: 2364, cssWidth: 360 });

  await settle(page);
  await clickText(page, "SETTINGS", { sceneKey: "Title" });
  await waitForScene(page, "SettingsOverlay");
  await settle(page);
  await tap(page, "tab:display");
  await stopRect(page, "row:render-scale:native");
  if (SHOT) await page.screenshot({ path: `${SHOT}/screen-settings-${info.project.name}.png` });

  // The body goes with the finger, so a swipe that starts on the 360p segment lifts on it too, and presses nothing.
  await scrollStopIntoView(page, "row:render-scale:1x", "SettingsOverlay", 250);
  const lowest = await stopRect(page, "row:render-scale:1x");
  const before = await stored(page);
  const at = { x: lowest.x + lowest.width / 2, y: lowest.y + lowest.height / 2 };
  const lift = { x: at.x, y: at.y - 80 };
  await swipe(page, at, lift, async () => {
    await settle(page, { quietMs: 150, maxMs: 1000 });
    const { y, height } = await stopRect(page, "row:render-scale:1x");
    expect(y, "the body went with the finger").toBeLessThan(lowest.y);
    expect(lift.y, "the finger is on the segment").toBeGreaterThan(y);
    expect(lift.y, "the finger is on the segment").toBeLessThan(y + height);
  });
  await settle(page);
  expect(await stored(page), "a swipe that lifted on a segment changed nothing").toEqual(before);
  expect((await canvas(page)).width).toBe(1080);

  // A tap on 360p draws at 1x; Native puts the screen's own resolution back.
  await tap(page, "row:render-scale:1x");
  expect((await stored(page)).renderScale).toBe("1x");
  expect(await canvas(page)).toEqual({ width: 360, height: 788, cssWidth: 360 });
  await tap(page, "row:render-scale:native");
  expect(await canvas(page)).toEqual({ width: 1080, height: 2364, cssWidth: 360 });

  // Frame rate: no cap by default, 30 fps on a tap.
  expect(await fpsLimit(page)).toBe(0);
  await tap(page, "row:frame-rate:30");
  expect((await stored(page)).frameRate).toBe("30");
  expect(await fpsLimit(page)).toBe(30);
  expect(errors).toEqual([]);
});

test("?renderscale=off draws the old 1x picture and leaves the Screen section out", async ({ page }) => {
  test.setTimeout(90_000);
  await openApp(page, "unlock=all&renderscale=off");
  expect((await canvas(page)).width).toBe(360);
  await settle(page);
  await clickText(page, "SETTINGS", { sceneKey: "Title" });
  await waitForScene(page, "SettingsOverlay");
  await tap(page, "tab:display");
  const keys = (await routeStops(page, "SettingsOverlay"))?.stops.map((s) => s.key) ?? [];
  expect(keys.some((key) => key.startsWith("row:frame-rate"))).toBe(false);
});

test.describe("a desktop browser at 150% display scaling", () => {
  test.use({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1.5, isMobile: false, hasTouch: false });

  test("draws 2160 x 1350 pixels for its 1440 x 900 window", async ({ page }) => {
    test.setTimeout(90_000);
    await openApp(page, "unlock=all");
    expect(await canvas(page)).toEqual({ width: 2160, height: 1350, cssWidth: 1440 });
  });
});
