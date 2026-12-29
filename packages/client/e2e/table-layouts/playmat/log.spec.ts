/** The new tables' game log (#659) with a mouse: its rows, an attack added up, the filters, and going back to a move. */
import { expect, test } from "@playwright/test";
import { settle, trackPageErrors, waitFor } from "../../helpers.js";
import { gameFacts, hook } from "../../wave6-helpers-b.js";
import { openLog, playToThirdTurn, tableLog } from "../table-log.js";
import { LAYOUT } from "./helpers.js";

test("adds an attack up, filters, shows a card and takes a move back", async ({ page }) => {
  test.setTimeout(150_000);
  const errors = trackPageErrors(page);
  await playToThirdTurn(page, LAYOUT);
  await openLog(page, false);
  const log = tableLog(page);

  // Each sum on screen ends on what its terms make.
  const sums = await log
    .locator(".sum")
    .evaluateAll((all) => all.map((sum) => [...sum.querySelectorAll("b")].map((value) => Number(value.textContent))));
  expect(sums.length).toBeGreaterThan(0);
  for (const numbers of sums) {
    const total = numbers.pop()!;
    expect(
      Math.max(
        0,
        numbers.reduce((sum, n) => sum + n, 0),
      ),
    ).toBe(total);
  }

  // One known scheme, term by term: a sum can come out right with a wrong term in it.
  await expect(log.locator(".sum").first()).toHaveText(
    /^\s*Rhino scheme\s*1\s*Boost: Shadow of the Past\s*\+2\s*Threat on The Break-In!\s*3\s*$/,
  );

  // The panel is inside the table's edge, with its close button whole.
  const close = (await log.locator(".close").boundingBox())!;
  expect(close.x + close.width).toBeLessThanOrEqual(page.viewportSize()!.width);

  const rows = log.locator(".row");
  const all = await rows.count();
  await log.locator('[data-stop="filter:threat"]').click();
  await expect(log.locator(".amount").first()).toHaveAttribute("data-kind", /^threat/);
  expect(await rows.count()).toBeLessThan(all);
  await log.locator('[data-stop="filter:all"]').click();
  await expect(rows).toHaveCount(all);
  // Back on every line, the newest is in view, not under the button that goes to it.
  await settle(page);
  await expect(log.locator(".newer")).toHaveCount(0);

  await log.locator(".row button.pic").first().hover();
  await waitFor(() => hook<string | null>(page, "__mcBoardDebug", "hoverShown"), "the picture's card, large");
  await page.mouse.move(5, 5);

  const hand = () => gameFacts<number>(page, "(s) => s.game.players[0].hand.length");
  const before = await hand();
  await log.locator(".undo").first().click();
  await waitFor(async () => ((await hand()) > before ? true : null), "the played card back in hand");
  await expect(rows).toHaveCount(all - 1);
  expect(errors).toEqual([]);
});
