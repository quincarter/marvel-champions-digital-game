import { cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";
import { activeScenes, clickText, findText, installPageHelpers, settle, trackPageErrors, waitFor } from "./helpers.js";
import { serveCatalog, stageCatalog, answerModNotice } from "./pack-catalog-helpers.js";
import { clickStop, hasStop, seatDeckThroughTile, waitForScene } from "./wave6-helpers-a.js";
import { quietGuide } from "./wave6-helpers-b.js";

/**
 * Issue #1276: a pack scenario played on its own opens on the comic pages its installed pack campaign shows before
 * that issue, then goes on to the deal, the way a base scenario like Rhino opens on its intro. The spec stages the
 * repo's sample scenario pack with one comic page added before its campaign's first issue (the Clockmaker), installs
 * it, starts a one-off game of that scenario and expects the campaign opener, then the deal. Set `SHOOT_1276=<dir>` to
 * write the PR's screenshots.
 */
const PACK = "sample-scenario";
const SCENARIO = "sample-scenario-clockwork";
const PACKS = fileURLToPath(new URL("../../../content-packs", import.meta.url));
// Any small picture serves as the page: the opener shows it whole.
const PICTURE = join(PACKS, "community", "gwenpool-ptt", "art", "hero.webp");

const SIZES: readonly (readonly [string, number, number])[] = [
  ["se", 375, 667],
  ["pixel", 412, 924],
  ["tablet-portrait", 768, 1024],
  ["tablet", 1024, 768],
  ["desktop", 1440, 900],
];

/** A copy of the sample pack whose campaign shows one comic page before its first issue. */
function withComic(): string {
  const root = mkdtempSync(join(tmpdir(), "mc-e2e-1276-"));
  const dir = join(root, PACK);
  cpSync(join(PACKS, PACK), dir, { recursive: true });
  mkdirSync(join(dir, "art", "pages"), { recursive: true });
  cpSync(PICTURE, join(dir, "art", "pages", "01.webp"));
  const campaigns = join(dir, "campaigns");
  for (const name of readdirSync(campaigns)) {
    const file = join(campaigns, name);
    const campaign = JSON.parse(readFileSync(file, "utf8")) as { story: Record<string, unknown> };
    campaign.story.comic = [{ at: { before: 1 }, pages: [{ file: "art/pages/01.webp", width: 568, height: 900 }] }];
    writeFileSync(file, JSON.stringify(campaign, null, 2));
  }
  return dir;
}

test("a pack scenario played on its own opens on its campaign issue's comic page, then deals (#1276)", async ({
  page,
  baseURL,
}, info) => {
  test.skip(info.project.name !== "desktop", "one launch path; the opener itself is the campaign's own screen");
  test.setTimeout(300_000);
  const errors = trackPageErrors(page);
  const source = withComic();
  const staged = await stageCatalog(baseURL!, [PACK], { [PACK]: source });
  try {
    await serveCatalog(page, staged);
    await installPageHelpers(page);
    await quietGuide(page);

    await page.goto(`/?screen=mod-store&pack=${PACK}`);
    await waitForScene(page, "ModStore");
    await answerModNotice(page);
    await settle(page);
    await clickText(page, "INSTALL (", { sceneKey: "ModStore", timeoutMs: 30_000 });
    await waitFor(
      async () => ((await findText(page, "REMOVE", "ModStore")).length > 0 ? true : null),
      `${PACK} installs`,
      90_000,
    );

    for (let i = 0; i < 10 && !(await activeScenes(page)).includes("Title"); i++) {
      await page.keyboard.press("Escape");
      await settle(page);
      await page.waitForTimeout(500);
    }
    await waitForScene(page, "Title");
    await settle(page);
    await clickText(page, "NEW GAME", { sceneKey: "Title" });
    await waitForScene(page, "ScenarioSelect");
    if (!(await hasStop(page, "scenario-search", "ScenarioSelect")))
      await clickStop(page, "scenario-search-toggle", "ScenarioSelect");
    for (
      let attempt = 0;
      attempt === 0 || (attempt < 4 && !(await hasStop(page, `scenario:${SCENARIO}`, "ScenarioSelect")));
      attempt++
    ) {
      await clickStop(page, "scenario-search", "ScenarioSelect");
      await page.keyboard.press("Control+A");
      await page.keyboard.press("Backspace");
      await page.keyboard.type("Clockmaker");
      await settle(page);
      await waitFor(
        async () => (await hasStop(page, `scenario:${SCENARIO}`, "ScenarioSelect")) || null,
        "the scenario",
        10_000,
      ).catch(() => null);
    }
    await clickStop(page, `scenario:${SCENARIO}`, "ScenarioSelect");
    await settle(page);
    await clickStop(page, "next", "ScenarioSelect");
    await waitForScene(page, "Seats");
    await waitFor(
      async () =>
        (await hasStop(page, "hero-search", "Seats")) || (await hasStop(page, "hero-search-toggle", "Seats"))
          ? true
          : null,
      "hero search",
      10_000,
    );
    if (!(await hasStop(page, "hero-search", "Seats"))) await clickStop(page, "hero-search-toggle", "Seats");
    await seatDeckThroughTile(page, "precon:core-spider-man-justice", { search: "Spider-Man" });
    await settle(page);
    await clickStop(page, "play", "Seats");
    await waitForScene(page, "Setup");
    await settle(page);
    await clickStop(page, "deal-it-out", "Setup");

    // The campaign's opener for the Clockmaker issue, not the deal.
    await waitForScene(page, "CampaignOpener");
    await settle(page);
    if (process.env.SHOOT_1276) {
      for (const [name, width, height] of SIZES) {
        await page.setViewportSize({ width, height });
        await page.waitForTimeout(1200);
        await page.screenshot({ path: `${process.env.SHOOT_1276}/one-off-opener-${name}.png` });
      }
      await page.setViewportSize({ width: 1440, height: 900 });
      await settle(page);
    }
    await clickText(page, "SKIP", { sceneKey: "CampaignOpener" });
    await waitForScene(page, "SetupDeal");
    expect(errors).toEqual([]);
  } finally {
    staged.dispose();
    rmSync(source, { recursive: true, force: true });
  }
});
