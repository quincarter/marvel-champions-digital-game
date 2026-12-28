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
    log.evaluate((element) => (element as HTMLElement & { cuedCard: HTMLElement | null }).cuedCard?.dataset.stop ?? "");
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

  for (let step = 0; step < 60 && !(await marked()).startsWith("undo:"); step++) await padTap(page, PAD.down);
  const commands = () => gameFacts<number>(page, "(s) => s.commandTrail.length");
  const before = await commands();
  await padTap(page, PAD.a);
  await waitFor(async () => ((await commands()) < before ? true : null), "the move taken back");
  expect(errors).toEqual([]);
});
