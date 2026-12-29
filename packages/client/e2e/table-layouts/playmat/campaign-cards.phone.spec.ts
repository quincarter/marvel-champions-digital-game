import { expect, test } from "@playwright/test";
import { focusRect, waitFor } from "../../helpers.js";
import { openCampaignCards } from "../campaign-cards.js";
import { cardRect, centre } from "../shared.js";

test("on a phone the campaign's cards are a stack of their own, which fans out", async ({ page }) => {
  const { campaign } = await openCampaignCards(page, "playmat");
  await waitFor(() => focusRect(page, "playGroup:campaign"), "the campaign cards' own heading");
  const front = await cardRect(page, campaign[0]!);
  const at = centre(front);
  await page.touchscreen.tap(at.x, at.y);
  await waitFor(() => focusRect(page, "strip:close:campaign"), "the group fanned out");
  await expect.poll(async () => (await cardRect(page, campaign[0]!)).width).toBeGreaterThan(front.width);
});
