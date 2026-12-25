import { expect, test, type Page } from "@playwright/test";
import { installPageHelpers, pressAt, settle, trackPageErrors, waitFor } from "./helpers.js";
import { continueRect, reachVillainRecap } from "./overlay-helpers.js";

/**
 * A campaign battle's story lines on the table (#1681): the bubble pops, a tap closes it, Escape closes the next one,
 * and a tip held back behind them appears after. On a phone a line is a one-line strip that opens on a tap, not on a
 * swipe that lifts on it. `?screen=campaign-battle&stop=fresh` is Ebony Maw at the start of The Mad Titan's Shadow.
 */

type Rect = { x: number; y: number; width: number; height: number };
type Story = { id: string; shape: "strip" | "bubble"; opened: boolean; rects: Rect[] };
type Debug = { story(): Story | null; tipDisplayed(): string | null };

// The pop and the reading time are what is under test.
test.use({ reducedMotion: "no-preference" });

const story = (page: Page): Promise<Story | null> =>
  page.evaluate(() => (window as unknown as { __mcBoardDebug?: Debug }).__mcBoardDebug?.story() ?? null);
const tip = (page: Page): Promise<string | null> =>
  page.evaluate(() => (window as unknown as { __mcBoardDebug?: Debug }).__mcBoardDebug?.tipDisplayed() ?? null);
const centre = (rect: Rect) => ({ x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 });

async function press(page: Page, phone: boolean, rect: Rect): Promise<void> {
  const { x, y } = centre(rect);
  if (phone) await page.touchscreen.tap(x, y);
  else await pressAt(page, x, y);
}

/** A finger that starts below the strip and lifts on it. */
async function swipeOnto(page: Page, rect: Rect): Promise<void> {
  const to = centre(rect);
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: to.x, y: to.y + 200, id: 1 }] });
  for (let i = 1; i <= 10; i++)
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [{ x: to.x, y: to.y + 200 - i * 20, id: 1 }],
    });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await cdp.detach();
}

test("a battle line pops, is closed by a tap or Escape, and a held tip follows", async ({ page }, info) => {
  test.setTimeout(240_000);
  const phone = info.project.name === "phone";
  const errors = trackPageErrors(page);
  await installPageHelpers(page);
  await page.addInitScript(() =>
    window.localStorage.setItem(
      "mc-guide",
      JSON.stringify({
        version: 1,
        level: "full",
        chooserSeen: true,
        tutorial: { lessonsDone: [], finished: false, skipped: false },
        aspectLessonsDone: [],
        silencedWarnings: [],
        seenTips: [],
      }),
    ),
  );
  await page.goto("/?screen=campaign-battle&stop=fresh");

  // Answer the setup's choices, if any are up, until the table is uncovered and the opening line shows.
  const first = await waitFor(
    async () => {
      const shown = await story(page);
      if (!shown) await page.keyboard.press("Enter");
      return shown;
    },
    "the opening line",
    60_000,
  );
  expect(first.shape).toBe(phone ? "strip" : "bubble");

  if (phone) {
    await swipeOnto(page, first.rects[0]!);
    await settle(page);
    expect((await story(page))?.opened, "a swipe that lifts on the strip opens nothing").toBe(false);
    await press(page, phone, first.rects[0]!);
    const opened = await waitFor(async () => ((await story(page))?.opened ? story(page) : null), "the line opens");
    expect(opened.shape).toBe("bubble");
    await press(page, phone, opened.rects[0]!);
  } else await press(page, phone, first.rects[0]!);
  await waitFor(async () => ((await story(page))?.id === first.id ? null : true), "a tap closes the line");

  // Play rounds on until the battle has more to say.
  let next: Story | null = await story(page);
  for (let round = 0; round < 6 && !next; round++) {
    await reachVillainRecap(page, phone);
    await press(page, phone, (await continueRect(page))!);
    await settle(page);
    next = await story(page);
  }
  expect(next, "a second line").not.toBeNull();
  expect(await tip(page), "no tip while the story has something to say").toBeNull();
  await page.keyboard.press("Escape");
  await waitFor(async () => ((await story(page))?.id === next!.id ? null : true), "Escape closes the line");
  await waitFor(() => tip(page), "the held tip appears", 30_000);
  expect(errors).toEqual([]);
});
