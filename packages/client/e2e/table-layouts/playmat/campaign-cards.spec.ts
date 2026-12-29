import { expect, test } from "@playwright/test";
import { waitForScene } from "../../wave6-helpers-a.js";
import { openCampaignCards, placesOf } from "../campaign-cards.js";
import { cardRect, centre } from "../shared.js";

test("the campaign's cards lie in a row of their own under the cards you played, and a press reads one", async ({
  page,
}) => {
  const { campaign, played } = await openCampaignCards(page, "playmat");
  const row = await placesOf(page, campaign);
  expect(row).toHaveLength(4);
  const foot = Math.max(
    ...(await Promise.all(played.map(async (id) => cardRect(page, id)))).map((r) => r.y + r.height),
  );
  for (const at of row) expect(at.y).toBeGreaterThan(foot);
  const at = centre(row[3]!);
  await page.mouse.click(at.x, at.y);
  await waitForScene(page, "InspectOverlay", 10_000);
});
