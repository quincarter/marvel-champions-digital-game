import { expect, test } from "@playwright/test";
import { clickText } from "../../helpers.js";
import { trackErrors, waitForScene } from "../../wave6-helpers-a.js";
import { lose, outcomes, take, ways } from "../lost-issue.js";

test("from a lost issue the result opens, and Continue goes on to the logged Rewind", async ({ page }) => {
  test.setTimeout(120_000);
  const errors = trackErrors(page);
  await lose(page, "face-off");
  // A press meant for the table, landing as the choices appear, takes none of them.
  const early = await page.evaluate(async () => {
    const page = document.querySelector("mc-lost-issue") as HTMLElement & { model: unknown };
    while (!page.model) await new Promise(requestAnimationFrame);
    page.dispatchEvent(new CustomEvent("mc-lost-issue", { detail: { type: "map" } }));
    return page.hasAttribute("leaving") || (page as unknown as { leaving: boolean }).leaving;
  });
  expect(early).toBe(false);
  await expect.poll(() => ways(page), { timeout: 30_000 }).toContain("result");
  await take(page, "result");
  await waitForScene(page, "GameOver", 40_000);
  await clickText(page, "Continue the campaign", { sceneKey: "GameOver" });
  await waitForScene(page, "CampaignRewind", 40_000);
  expect((await outcomes(page)).filter((outcome) => outcome === "lost")).toHaveLength(1);
  expect(errors).toEqual([]);
});
