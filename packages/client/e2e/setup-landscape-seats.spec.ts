import { expect, test, type Page } from "@playwright/test";
import { settle, waitFor } from "./helpers.js";
import { installWave6Helpers, trackErrors } from "./wave6-helpers-a.js";
import { openApp } from "./wave6-helpers-b.js";
import { SHOT } from "./x-men-helpers.js";

/**
 * The opening hand on a phone held sideways (a Pixel, about 860 x 360; issue #1371). The other seats used to sit below
 * the fold under a hand strip that took every wheel and swipe, so they were hard to reach. Now the seats and the
 * Mulligan / Keep buttons show without scrolling, and over the hand strip an up/down gesture scrolls the page while a
 * sideways one scrolls the hand. Neither presses a card.
 */

interface Rect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

interface SetupDebug {
  route(): string[];
  selected(): string[];
  rects(): [string, Rect][];
  bodyOffset(): number;
  handScroll(): number;
  otherSeats(): Rect[];
  handRow(): Rect | null;
}

const setup = <T>(page: Page, read: (debug: SetupDebug) => T): Promise<T | null> =>
  page.evaluate(
    ([source]) => {
      const debug = (window as unknown as { __mcSetupDealDebug?: SetupDebug }).__mcSetupDealDebug;
      return debug ? (new Function("debug", `return (${source})(debug)`)(debug) as never) : null;
    },
    [read.toString()] as const,
  );

/** The distance a finger travels before a drag counts: not part of the scroll. */
const TOUCH_SLOP = 15;

/** A finger (phone) or a wheel (desktop) moving by (dx, dy) from `at`. */
async function gesture(page: Page, phone: boolean, at: { x: number; y: number }, dx: number, dy: number) {
  if (!phone) {
    await page.mouse.move(at.x, at.y);
    await page.mouse.wheel(dx, dy);
  } else {
    const cdp = await page.context().newCDPSession(page);
    const sign = (v: number) => (v === 0 ? 0 : v > 0 ? 1 : -1);
    const point = (t: number) => ({
      x: at.x - (dx + sign(dx) * TOUCH_SLOP) * t,
      y: at.y - (dy + sign(dy) * TOUCH_SLOP) * t,
      id: 1,
    });
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [point(0)] });
    const steps = 8;
    for (let i = 1; i <= steps; i++) {
      await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [point(i / steps)] });
      await page.waitForTimeout(20);
    }
    // Rests before lifting, so no flick carries the scroll on.
    await page.waitForTimeout(150);
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await cdp.detach();
  }
  await settle(page, { quietMs: 200, maxMs: 1500 });
}

test("the opening hand on a phone held sideways: other seats and the buttons show, the page and the hand each scroll", async ({
  page,
}, info) => {
  test.setTimeout(180_000);
  const phone = info.project.name === "phone";
  const errors = trackErrors(page);
  await page.setViewportSize({ width: 860, height: 360 });
  await installWave6Helpers(page);
  await openApp(page, "screen=setup-deal", { landing: "SetupDeal" });
  await waitFor(async () => ((await setup(page, (d) => d.route().length)) ?? 0) > 3, "the hand is dealt", 60_000);
  await settle(page);
  if (SHOT) await page.screenshot({ path: `${SHOT}/setup-landscape-seats-${info.project.name}-top.png` });

  // Every other seat and both commit buttons are on screen before any scroll.
  const seats = (await setup(page, (d) => d.otherSeats()))!;
  expect(seats.length).toBe(3);
  for (const seat of seats)
    expect(seat.y + seat.height, "an other seat shows without scrolling").toBeLessThanOrEqual(360);
  const rects = new Map((await setup(page, (d) => d.rects()))!);
  for (const key of ["confirm", "decline"]) {
    const rect = rects.get(key);
    expect(rect, `the ${key} button`).toBeTruthy();
    expect(rect!.y + rect!.height, `${key} shows without scrolling`).toBeLessThanOrEqual(360);
  }

  const hand = (await setup(page, (d) => d.handRow()))!;
  const onHand = { x: hand.x + hand.width / 2, y: hand.y + hand.height / 2 };

  // Up/down over the hand strip scrolls the page, not the hand, and marks no card.
  // As far as it goes, so the sideways gesture below lands on a strip the page has moved (the wheel's hit test).
  await gesture(page, phone, onHand, 0, phone ? 90 : 400);
  expect(await setup(page, (d) => d.bodyOffset()), "the page scrolled").toBeGreaterThan(0);
  expect(await setup(page, (d) => d.handScroll()), "the hand stayed put").toBe(0);
  expect(await setup(page, (d) => d.selected().length)).toBe(0);
  if (SHOT) await page.screenshot({ path: `${SHOT}/setup-landscape-seats-${info.project.name}-scrolled.png` });

  // Sideways over the hand strip scrolls the hand, not the page, and marks no card.
  const offset = (await setup(page, (d) => d.bodyOffset()))!;
  const moved = (await setup(page, (d) => d.handRow()))!;
  // The part of the strip still on screen under the compact header.
  const top = Math.max(moved.y, 60);
  const bottom = moved.y + moved.height;
  await gesture(page, phone, { x: moved.x + moved.width / 2, y: (top + bottom) / 2 }, 120, 0);
  expect(await setup(page, (d) => d.handScroll()), "the hand scrolled").toBeGreaterThan(0);
  expect(await setup(page, (d) => d.bodyOffset()), "the page stayed put").toBe(offset);
  expect(await setup(page, (d) => d.selected().length)).toBe(0);
  expect(errors).toEqual([]);
});
