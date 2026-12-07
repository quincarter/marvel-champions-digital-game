import { expect, test, type Page } from "@playwright/test";
import { clickText, settle } from "./helpers.js";
import { installWave6Helpers, trackErrors } from "./wave6-helpers-a.js";
import { hook } from "./wave6-helpers-b.js";
import { SHOT, boardUp, facts } from "./x-men-helpers.js";

/**
 * Issue #1310: on a phone held upright, environments that do not fit under the villain in rows sit in one row that
 * scrolls sideways (Mole Man on Standard III starts with six, and only four were drawn). Baron Zemo's three Board
 * Members with a minion engaged already take the scrolling row on a 360px phone; the board's debug pad makes it six.
 * A controller alone walks the row to its last environment, scrolling each one in, and back to the first.
 */

const PAD_ID = "Xbox 360 Controller (STANDARD GAMEPAD Vendor: 045e Product: 028e)";
const UP = 12;
const DOWN = 13;
const LEFT = 14;
const RIGHT = 15;

async function installPad(page: Page): Promise<void> {
  await page.addInitScript((id) => {
    const pad = {
      connected: true,
      id,
      index: 0,
      mapping: "standard",
      timestamp: 0,
      buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })),
      axes: [0, 0, 0, 0],
    };
    (window as unknown as { __fakePad: unknown }).__fakePad = pad;
    Object.defineProperty(navigator, "getGamepads", {
      value: () => {
        pad.timestamp = performance.now();
        return [pad];
      },
      configurable: true,
    });
  }, PAD_ID);
}

/** Waits for `count` drawn frames, so the game has stepped over what the page just changed. */
const frames = (page: Page, count: number): Promise<void> =>
  page.evaluate(
    (n) =>
      new Promise<void>((resolve) => {
        let seen = 0;
        const tick = (): void => {
          seen += 1;
          if (seen >= n) resolve();
          else requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      }),
    count,
  );

async function setButton(page: Page, index: number, down: boolean): Promise<void> {
  await page.evaluate(
    ([i, on]) => {
      const pad = (window as unknown as { __fakePad: { buttons: unknown[] } }).__fakePad;
      pad.buttons[i as number] = { pressed: on as boolean, touched: on as boolean, value: on ? 1 : 0 };
    },
    [index, down] as const,
  );
}

/** One press of a pad button: down until the page reads it and the game has stepped, then up and stepped again. */
async function padTap(page: Page, index: number): Promise<void> {
  await setButton(page, index, true);
  await page.waitForFunction((i) => navigator.getGamepads()[0]?.buttons[i]?.pressed === true, index);
  await frames(page, 8);
  await setButton(page, index, false);
  await page.waitForFunction((i) => navigator.getGamepads()[0]?.buttons[i]?.pressed === false, index);
  await frames(page, 8);
}

const board = <T>(page: Page, method: string, ...args: unknown[]): Promise<T | null> =>
  hook<T>(page, "__mcBoardDebug", method, ...args);
const focusedKey = (page: Page): Promise<string | null> => board<string>(page, "focusedKey");
type StripScroll = {
  scrollX: number;
  maxScroll: number;
  area: { x: number; y: number; width: number; height: number } | null;
  coasting: boolean;
};
const scrollOf = async (page: Page): Promise<StripScroll> => (await board<StripScroll>(page, "environmentScroll"))!;

/** Presses `button` until focus reads `wanted`, at most `limit` times; returns the focus keys passed on the way. */
async function stepUntil(page: Page, button: number, wanted: RegExp, limit: number): Promise<string[]> {
  const seen: string[] = [];
  for (let i = 0; i < limit; i++) {
    const key = await focusedKey(page);
    if (key && wanted.test(key)) return seen;
    await padTap(page, button);
    seen.push((await focusedKey(page)) ?? "none");
  }
  return seen;
}

/** Baron Zemo with a minion engaged on the phone's Enemies tab, his three Board Members padded to six environments. */
async function sixEnvironments(page: Page): Promise<string[]> {
  await installWave6Helpers(page);
  await page.goto("/?screen=board&fixture=zemo&minions=1");
  await page.waitForFunction(() => !!(window as unknown as { __mcZemo?: unknown }).__mcZemo, undefined, {
    timeout: 60000,
  });
  await boardUp(page);
  await clickText(page, "ENEMIES", { sceneKey: "Board" });
  await settle(page, { quietMs: 400, maxMs: 3000 });
  const boardMembers = await facts(
    page,
    (game) =>
      game.villainArea.filter(
        (id: string) => game.cardPool[game.instances[id].cardId]?.type === "environment",
      ) as string[],
  );
  await board(page, "setBoardPad", { environments: 6 });
  await settle(page);
  return boardMembers;
}

test.describe("portrait phone, a scrolling environment row", () => {
  test.use({ viewport: { width: 360, height: 788 }, hasTouch: true, isMobile: true });

  // The phone project only runs its listed specs; like phone-minions-beside-environment.spec.ts, this one runs in the
  // desktop project with a phone's viewport and touch.
  test("a controller walks the row to its last environment and back, scrolling each in", async ({ page }) => {
    test.setTimeout(180_000);
    const errors = trackErrors(page);
    await installPad(page);
    const boardMembers = await sixEnvironments(page);
    const first = boardMembers[0]!;
    expect((await scrollOf(page)).maxScroll, "six environments run past the strip").toBeGreaterThan(0);
    // Environments that come into play scroll in, as new cards in the play area do.
    expect((await scrollOf(page)).scrollX, "the new environments scrolled in").toBeGreaterThan(0);

    // Onto the row with the D-pad alone, from wherever focus starts: it lands on an environment in view.
    const anyEnvironment = new RegExp(`^card:(${boardMembers.join("|")}|pade-[0-9]+)$`);
    let path = await stepUntil(page, DOWN, anyEnvironment, 8);
    if (!anyEnvironment.test((await focusedKey(page)) ?? "")) {
      path = path.concat(await stepUntil(page, UP, anyEnvironment, 12));
    }
    expect(await focusedKey(page), `the D-pad reaches the environment row (${path.join(", ")})`).toMatch(
      anyEnvironment,
    );

    // Left to the first environment, the strip scrolling back to its start.
    const wanted = new RegExp(`^card:${first}$`);
    const toFirst = await stepUntil(page, LEFT, wanted, 8);
    expect(toFirst.at(-1), `left walks to the first environment (${toFirst.join(", ")})`).toBe(`card:${first}`);
    expect((await scrollOf(page)).scrollX, "the strip scrolled to its start").toBeCloseTo(0, 0);

    // Right along the row: the two other Board Members, then the padded ones, the last ones scrolled in.
    const right = await stepUntil(page, RIGHT, /^card:pade-5$/, 8);
    expect(right.at(-1), `right walks to the last environment (${right.join(", ")})`).toBe("card:pade-5");
    expect(right.slice(-3)).toEqual(["card:pade-3", "card:pade-4", "card:pade-5"]);
    const end = await scrollOf(page);
    expect(end.scrollX, "the strip scrolled to its last environment").toBeCloseTo(end.maxScroll, 0);
    if (SHOT) await page.screenshot({ path: `${SHOT}/issue-1310-pad-end.png` });

    // And back to the first, the strip scrolling back to its start.
    const left = await stepUntil(page, LEFT, wanted, 8);
    expect(left.at(-1), `left walks back to the first environment (${left.join(", ")})`).toBe(`card:${first}`);
    expect((await scrollOf(page)).scrollX, "the strip scrolled back to its start").toBeCloseTo(0, 0);
    expect(errors).toEqual([]);
  });

  test("switching tabs mid-flick stops the strip and leaves no error, and the strip is back on return", async ({
    page,
  }) => {
    test.setTimeout(180_000);
    const errors = trackErrors(page);
    await sixEnvironments(page);
    const before = await scrollOf(page);
    expect(before.maxScroll, "six environments run past the strip").toBeGreaterThan(0);
    const area = before.area!;

    // A quick swipe to the right over the strip (it starts scrolled to its end), lifted while it still coasts.
    const y = area.y + area.height / 2;
    const from = { x: area.x + 20, y };
    const to = { x: area.x + area.width - 20, y };
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ ...from, id: 1 }] });
    for (let i = 1; i <= 4; i++) {
      const at = { x: from.x + ((to.x - from.x) * i) / 4, y };
      await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ ...at, id: 1 }] });
    }
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    const flicked = await scrollOf(page);
    expect(flicked.coasting, "the flick carries the strip on").toBe(true);

    // Straight to the Threat tab while it coasts: the strip is gone, so its flick stops with it.
    await clickText(page, "THREAT", { sceneKey: "Board" });
    await frames(page, 30);
    const away = await scrollOf(page);
    expect(away.coasting, "nothing coasts off the table").toBe(false);
    expect(away.area, "the hidden strip is let go").toBeNull();
    expect((await focusedKey(page)) ?? "").not.toMatch(/^card:pade-/);

    await clickText(page, "ENEMIES", { sceneKey: "Board" });
    await settle(page);
    const back = await scrollOf(page);
    expect(back.maxScroll, "the strip is back").toBeGreaterThan(0);
    expect(back.scrollX).toBeGreaterThanOrEqual(0);
    expect(back.scrollX).toBeLessThanOrEqual(back.maxScroll);
    expect(back.coasting).toBe(false);
    expect(errors).toEqual([]);
  });
});
