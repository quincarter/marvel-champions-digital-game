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

test("the families keep their own place through a search, and a search's is not put back on them", async ({ page }) => {
  const scroller = page.locator("mc-trophy-list .scroller");
  const top = (): Promise<number> => scroller.evaluate((el) => Math.round(el.scrollTop));
  // What the player sees first. The offset alone moves a few pixels on a new visit: rows not yet near the view are laid
  // out at an estimated height until they are drawn, and the browser keeps the view on the row it showed.
  const firstRow = (): Promise<string | undefined> =>
    scroller.evaluate((el) => {
      const edge = el.getBoundingClientRect().top;
      const row = [...el.children].find((child) => child.getBoundingClientRect().bottom > edge + 1);
      return (row as (Element & { stop?: string }) | undefined)?.stop;
    });
  const wheelTo = async (pixels: number): Promise<number> => {
    await scroller.hover();
    await page.mouse.wheel(0, pixels);
    await settle(page, { quietMs: 300, maxMs: 2000 });
    return top();
  };
  await openApp(page, "screen=trophies&unlock=all", { landing: "TrophyRoom" });
  await waitFor(async () => ((await keys(page)).includes("sec:wins") ? true : null), "the headings", 30_000);
  await clickText(page, "BATTLES WON", { sceneKey: "TrophyRoom" });
  await waitFor(async () => ((await keys(page)).some((k) => k.startsWith("row:")) ? true : null), "it opens", 10_000);
  const families = await wheelTo(180);
  expect(families, "the families scroll").toBeGreaterThan(0);
  const shown = await firstRow();
  expect(shown, "a row is at the top").toMatch(/^(sec|row):/);

  const searched = async (): Promise<void> => {
    await type(page, "win");
    await waitFor(
      async () => ((await keys(page)).some((k) => k.startsWith("sec:")) ? null : true),
      "the results",
      10_000,
    );
  };
  await searched();
  expect(await top(), "a search starts at the top").toBe(0);
  expect(await wheelTo(500), "the results scroll further").toBeGreaterThan(families);
  // Changed without clearing it: still a search, so nothing but the new text takes the list to its best matches.
  await type(page, "wi");
  await settle(page, { quietMs: 500, maxMs: 4000 });
  expect(await top(), "a changed search starts at the top").toBe(0);
  expect(await wheelTo(500), "its results scroll too").toBeGreaterThan(families);
  await type(page, "");
  await waitFor(async () => ((await keys(page)).includes("sec:wins") ? true : null), "the families are back", 10_000);
  expect(await top(), "the families are where they were left").toBe(families);

  // Leaving with a search on and scrolled: the next visit has no search, and is the families at their own place.
  await searched();
  await wheelTo(500);
  await clickStop(page, "stats", "TrophyRoom");
  await waitForScene(page, "PlayerStats", 30_000);
  await page.goBack();
  await waitForScene(page, "TrophyRoom", 30_000);
  await waitFor(async () => ((await keys(page)).includes("sec:wins") ? true : null), "the families again", 30_000);
  await settle(page);
  expect(await firstRow()).toBe(shown);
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
