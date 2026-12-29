import { expect, test } from "@playwright/test";
import { activeScenes, settle } from "../../helpers.js";
import { LOST, lose, tearsOpen, ways } from "../lost-issue.js";

test("a lost issue tears the table open, is logged once, and leads to its Briefing", async ({ page }) => {
  test.setTimeout(120_000);
  await tearsOpen(page, "playmat");
});

test("a swipe of the ways on that lifts over one of them presses nothing", async ({ page }) => {
  test.setTimeout(120_000);
  // Too low for all of them at once.
  await page.setViewportSize({ width: 568, height: 230 });
  await lose(page, "playmat");
  await expect.poll(() => ways(page), { timeout: 30_000 }).toContain("again");
  const list = page.locator("mc-lost-issue .ways");
  expect(await list.evaluate((el) => el.scrollHeight - el.clientHeight)).toBeGreaterThan(0);
  const box = (await list.boundingBox())!;
  const x = box.x + box.width / 2;
  const cdp = await page.context().newCDPSession(page);
  const touch = (type: string, y?: number) =>
    cdp.send("Input.dispatchTouchEvent", {
      type: type as "touchStart",
      touchPoints: y === undefined ? [] : [{ x, y, id: 1 }],
    });
  await touch("touchStart", box.y + box.height - 20);
  for (let i = 1; i <= 8; i++) await touch("touchMove", box.y + box.height - 20 - i * 14);
  await touch("touchEnd");
  await expect.poll(() => list.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
  await settle(page);
  expect(await activeScenes(page)).toEqual(expect.arrayContaining(["Board", LOST]));
  expect(await page.locator("mc-lost-issue").evaluate((el) => el.hasAttribute("leaving"))).toBe(false);
});
