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

test("on a short table a few of the campaign's cards lie in the play area alone, not on your hero's side too", async ({
  page,
}) => {
  await page.setViewportSize({ width: 960, height: 540 });
  await openCampaignCards(page, "face-off", "campaign2");
  const drawn = () =>
    page.evaluate(() => {
      interface Made {
        type: string;
        texture?: { key: string };
        list?: Made[];
      }
      const count = (made: Made[]): number =>
        made.reduce(
          (sum, one) =>
            sum + (one.type === "Image" && /2718[23]a/.test(one.texture!.key) ? 1 : 0) + count(one.list ?? []),
          0,
        );
      return count(window.__mcGame!.scene.getScene("Board").children.list as unknown as Made[]);
    });
  await expect.poll(drawn, { timeout: 20_000 }).toBeGreaterThan(1);
  await page.waitForTimeout(500);
  expect(await drawn()).toBe(2);
});
