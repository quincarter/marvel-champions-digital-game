import { expect, test, type Page } from "@playwright/test";
import { clickText, findText, settle, waitFor } from "./helpers.js";
import { clickStop, routeStops, waitForScene } from "./wave6-helpers-a.js";
import { openApp } from "./wave6-helpers-b.js";

/**
 * #1408 and #1424: the Trophy Room's search field finds achievements by what their card says (a hero's or villain's
 * name, partial and accent-free), listed best match first with no family headings, and says so when nothing matches;
 * the "Hide earned" chip is kept between visits, off until the player turns it on.
 */

const keys = async (page: Page): Promise<string[]> =>
  ((await routeStops(page, "TrophyRoom"))?.stops ?? []).map((stop) => stop.key);

const type = async (page: Page, text: string): Promise<void> => {
  // A press on the field first (a touch rig only raises the keyboard once the field is pressed), then the text.
  await clickStop(page, "search", "TrophyRoom");
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.press("Backspace");
  if (text) await page.keyboard.type(text);
  await settle(page, { quietMs: 300, maxMs: 2000 });
};

test("searching a villain's partial name lists its achievements, and nothing says so", async ({ page }) => {
  await openApp(page, "screen=trophies&unlock=all", { landing: "TrophyRoom" });
  await waitFor(async () => ((await keys(page)).includes("search") ? true : null), "the search field", 30_000);
  expect(
    (await keys(page)).filter((k) => k.startsWith("row:")),
    "every family starts folded",
  ).toEqual([]);

  await type(page, "rhin");
  await waitFor(
    async () => {
      const now = await keys(page);
      return now.some((k) => k.startsWith("row:")) && !now.some((k) => k.startsWith("sec:")) ? true : null;
    },
    "matches are listed without family headings",
    10_000,
  );

  await type(page, "zzzzqqq");
  await waitFor(async () => ((await keys(page)).some((k) => k.startsWith("row:")) ? null : true), "no rows", 10_000);
  await clickText(page, "No achievements match that search.", { sceneKey: "TrophyRoom" });

  await type(page, "");
  await waitFor(async () => ((await keys(page)).includes("sec:wins") ? true : null), "the families are back", 10_000);
});

test("Hide earned is a chip in the filters, kept on the next visit", async ({ page }) => {
  await openApp(page, "screen=trophies&unlock=all", { landing: "TrophyRoom" });
  await waitFor(async () => ((await keys(page)).includes("filters-toggle") ? true : null), "the bar", 30_000);
  expect(await keys(page), "the chip starts folded away").not.toContain("hide:earned");

  await clickText(page, "Sort:", { sceneKey: "TrophyRoom" });
  await waitFor(async () => ((await keys(page)).includes("hide:earned") ? true : null), "the chip shows", 10_000);
  await clickStop(page, "hide:earned", "TrophyRoom");
  await waitFor(
    async () => (await page.evaluate(() => localStorage.getItem("mc-trophy-room-view")))?.includes('"hideEarned":true'),
    "the choice is kept",
    10_000,
  );

  await page.reload();
  await waitForScene(page, "TrophyRoom", 30_000);
  await waitFor(async () => ((await keys(page)).includes("filters-toggle") ? true : null), "the bar again", 30_000);
  // The filters come back folded, the choice still on: the Filters button says so, and the chip is chosen.
  expect(await page.evaluate(() => localStorage.getItem("mc-trophy-room-view"))).toContain('"hideEarned":true');
  expect(await keys(page), "the filters are folded again").not.toContain("hide:earned");
  expect(await findText(page, "· Hide earned", "TrophyRoom"), "the Filters button names the choice").not.toEqual([]);
  await clickStop(page, "filters-toggle", "TrophyRoom");
  await waitFor(async () => ((await keys(page)).includes("hide:earned") ? true : null), "the chip shows again", 10_000);
  await expect(page.locator('[data-stop="hide:earned"]')).toHaveAttribute("selected", "");

  await clickStop(page, "hide:earned", "TrophyRoom");
  await waitFor(
    async () =>
      (await page.evaluate(() => localStorage.getItem("mc-trophy-room-view")))?.includes('"hideEarned":false'),
    "the choice is turned off",
    10_000,
  );
  await expect(page.locator('[data-stop="hide:earned"]')).not.toHaveAttribute("selected", "");
});
