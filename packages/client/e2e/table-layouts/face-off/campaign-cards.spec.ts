import { expect, test } from "@playwright/test";
import { waitForScene } from "../../wave6-helpers-a.js";
import { openCampaignCards, placesOf } from "../campaign-cards.js";
import { cardRect, centre } from "../shared.js";

test("the campaign's cards lie on your hero's side, clear of the cards you played, and a press reads one", async ({
  page,
}) => {
  const { campaign, played } = await openCampaignCards(page, "face-off");
  const row = await placesOf(page, campaign);
  expect(row).toHaveLength(4);
  const field = Math.min(...(await Promise.all(played.map(async (id) => cardRect(page, id)))).map((r) => r.x));
  for (const at of row) expect(at.x + at.width).toBeLessThan(field);
  const at = centre(row[3]!);
  await page.mouse.click(at.x, at.y);
  await waitForScene(page, "InspectOverlay", 10_000);
});
