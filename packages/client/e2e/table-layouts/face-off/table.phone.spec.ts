import { expect, test } from "@playwright/test";
import { trackPageErrors, waitFor, zoneRect } from "../../helpers.js";
import { closeTableView, openPicked } from "./helpers.js";

/** Until Face-off has a phone drawing of its own (#659, step 7), a phone that picks it plays on today's table. */
test("a phone keeps today's table, tabs and all", async ({ page }) => {
  test.setTimeout(150_000);
  const errors = trackPageErrors(page);
  await openPicked(page);
  await closeTableView(page);
  expect(await waitFor(() => zoneRect(page, "tabs"), "the phone's tabs")).toBeTruthy();
  expect(await zoneRect(page, "villain")).toBeNull();
  expect(errors).toEqual([]);
});
