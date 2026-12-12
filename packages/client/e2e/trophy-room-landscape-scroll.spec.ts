import { expect, test, type Page } from "@playwright/test";
import { settle, waitFor } from "./helpers.js";
import { clickStop } from "./wave6-helpers-a.js";
import { openApp } from "./wave6-helpers-b.js";

/**
 * Trophy Room on a phone held sideways (860x360) with the filters open: the page body scrolls the rank header, the
 * filters and the list as one. A finger that goes down on an achievement row must move that body, in both directions
 * (the list's own box must not swallow the swipe).
 */
test.use({ viewport: { width: 860, height: 360 }, hasTouch: true, isMobile: true });

const stops = (page: Page): Promise<string[]> =>
  page.evaluate(() =>
    (window as unknown as { __mcFocusRoutes: Record<string, () => { key: string }[]> }).__mcFocusRoutes
      .TrophyRoom!().map((s) => s.key),
  );

/** The page body's scroll offset, and the box of the first family heading that is on screen (a row of the list clear of the top bar). */
const probe = (page: Page) =>
  page.evaluate(() => {
    const find = (root: ParentNode, selector: string): HTMLElement | null => {
      const hit = root.querySelector<HTMLElement>(selector);
      if (hit) return hit;
      for (const node of root.querySelectorAll("*"))
        if (node.shadowRoot) {
          const inner = find(node.shadowRoot, selector);
          if (inner) return inner;
        }
      return null;
    };
    const body = find(document.body, ".body")!;
    const list = find(document.body, "mc-trophy-list") as (HTMLElement & { scroller: HTMLElement }) | null;
    const rows = [...(list?.shadowRoot?.querySelectorAll<HTMLElement>("mc-trophy-family") ?? [])]
      .map((row) => row.getBoundingClientRect())
      .filter((r) => r.top > 70 && r.bottom < innerHeight - 8);
    return {
      top: body.scrollTop,
      max: body.scrollHeight - body.clientHeight,
      listOverflow: list ? getComputedStyle(list.scroller).overflowY : "",
      row: rows[0] ? { x: rows[0].x + rows[0].width / 2, y: rows[0].y + rows[0].height / 2 } : null,
    };
  });

/** A real finger: touch start, moves and end through CDP. */
async function swipe(page: Page, from: { x: number; y: number }, dy: number) {
  const cdp = await page.context().newCDPSession(page);
  const steps = 12;
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ ...from, id: 1 }] });
  for (let i = 1; i <= steps; i++)
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [{ x: from.x, y: from.y + (dy * i) / steps, id: 1 }],
    });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await cdp.detach();
  await page.waitForTimeout(600);
}

test("a swipe that starts on an achievement row scrolls the page, down and back up, with the filters open", async ({
  page,
}) => {
  await openApp(page, "screen=trophies&unlock=all", { landing: "TrophyRoom" });
  await waitFor(async () => ((await stops(page)).includes("filters-toggle") ? true : null), "the bar", 30_000);
  await clickStop(page, "filters-toggle", "TrophyRoom");
  await waitFor(async () => ((await stops(page)).includes("sort:name") ? true : null), "the filters open", 10_000);
  await settle(page);
  const start = await probe(page);
  expect(start.listOverflow, "the list's own box does not scroll").toBe("visible");
  expect(start.max, "the page body has room to scroll").toBeGreaterThan(100);

  // Scroll down to where the rows are on screen, with a swipe that starts on a row.
  await swipe(page, { x: 430, y: 300 }, -250);
  const down = await probe(page);
  expect(down.top, "the first swipe moved the page").toBeGreaterThan(start.top);
  expect(down.row, "a row is on screen").not.toBeNull();
  const before = down.top;
  await swipe(page, down.row!, -120);
  const further = await probe(page);
  expect(further.top, "a swipe that starts on a row scrolls further down").toBeGreaterThan(before);
  const second = await probe(page);
  await swipe(page, second.row!, 120);
  expect((await probe(page)).top, "and back up").toBeLessThan(further.top);
});
