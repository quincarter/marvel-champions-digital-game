/** The new tables' game log (#659) by controller alone: open it, walk its rows and filters, and take a move back. */
import { expect, test } from "@playwright/test";
import { settle, trackPageErrors, waitFor } from "../../helpers.js";
import { installPad, PAD, padHold, padRelease, padTap, padWake } from "../../pad-e2e-helpers.js";
import { gameFacts } from "../../wave6-helpers-b.js";
import { playToThirdTurn, tableLog } from "../table-log.js";
import { LAYOUT } from "./helpers.js";

test("a controller opens the log, walks it and goes back to a move", async ({ page }) => {
  test.setTimeout(150_000);
  const errors = trackPageErrors(page);
  await installPad(page);
  await playToThirdTurn(page, LAYOUT);
  await padWake(page);
  // The log is a hold of View; a tap is the recap.
  await padHold(page, PAD.view);
  const log = tableLog(page);
  await log.waitFor({ state: "visible" });
  await padRelease(page, PAD.view);
  await settle(page);

  const marked = () =>
    log.evaluate((element) => {
      const { cuedCard } = element as HTMLElement & { cuedCard: HTMLElement | null };
      return cuedCard?.dataset.stop ?? cuedCard?.dataset.card ?? "";
    });
  // The newest move's undo is marked first.
  await expect.poll(marked).toMatch(/^undo:/);
  for (let step = 0; step < 40 && !(await marked()).startsWith("filter:"); step++) await padTap(page, PAD.up);
  expect(await marked()).toMatch(/^filter:/);
  const sideways = async (stop: string, way: number) => {
    for (let step = 0; step < 4 && (await marked()) !== stop; step++) await padTap(page, way);
    expect(await marked()).toBe(stop);
  };
  await sideways("filter:threat", PAD.right);
  await padTap(page, PAD.a);
  await expect(log.locator('[data-stop="filter:threat"]')).toHaveAttribute("aria-pressed", "true");
  await sideways("filter:all", PAD.left);
  await padTap(page, PAD.a);
  await expect(log.locator('[data-stop="filter:all"]')).toHaveAttribute("aria-pressed", "true");

  // Back down on the newest row, on its undo again.
  await padTap(page, PAD.down);
  expect(await marked()).toMatch(/^undo:/);
  const commands = () => gameFacts<number>(page, "(s) => s.commandTrail.length");
  const before = await commands();
  await padTap(page, PAD.a);
  await waitFor(async () => ((await commands()) < before ? true : null), "the move taken back");

  // On a small screen the log covers the table, so nothing under it takes the controller while it is open.
  await padTap(page, PAD.b);
  await log.waitFor({ state: "hidden" });
  await page.setViewportSize({ width: 412, height: 924 });
  await settle(page);
  await padHold(page, PAD.view);
  await log.waitFor({ state: "visible" });
  await padRelease(page, PAD.view);
  await settle(page);
  for (const way of [PAD.down, PAD.down, PAD.right, PAD.right, PAD.down]) await padTap(page, way);
  expect(await marked()).not.toBe("");
  const played = await commands();
  // The bumpers and a held trigger with a face button play nothing on the table under it.
  await padTap(page, PAD.rb);
  for (const button of [PAD.x, PAD.y, PAD.lb]) {
    await padHold(page, PAD.lt);
    await padTap(page, button);
    await padRelease(page, PAD.lt);
  }
  await settle(page);
  expect(await commands()).toBe(played);
  await expect(log).toBeVisible();
  await padTap(page, PAD.b);
  await log.waitFor({ state: "hidden" });
  expect(await commands()).toBe(played);
  expect(errors).toEqual([]);
});
