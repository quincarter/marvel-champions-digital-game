import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test, type Page } from "@playwright/test";
import { clickText, hasText, installPageHelpers, settle, trackPageErrors, waitFor } from "./helpers.js";
import { serveCatalog, stageCatalog } from "./pack-catalog-helpers.js";
import { waitForScene } from "./wave6-helpers-a.js";
import { quietGuide } from "./wave6-helpers-b.js";

/**
 * Issue #1275: a pack campaign's story in the player's language. The repo's sample scenario pack carries its campaign's
 * story in Spanish (`story.translations.es`); installed from the Mod Store with the app in Spanish, the campaign's
 * Cover reads its Spanish tagline and pitch, and a fresh run's Briefing its Spanish briefing line. Set
 * `SHOOT_1275=<dir>` to write the PR's screenshots.
 */
const PACK = "sample-scenario";
const CAMPAIGN = "sample-scenario-crisis";
const SAMPLES = fileURLToPath(new URL("../../../content-packs", import.meta.url));

const SIZES: readonly (readonly [string, number, number])[] = [
  ["se", 375, 667],
  ["pixel-10", 412, 923],
  ["tablet-portrait", 820, 1180],
  ["tablet", 1180, 820],
  ["desktop", 1440, 900],
];

async function shoot(page: Page, name: string): Promise<void> {
  const dir = process.env.SHOOT_1275;
  if (!dir) return;
  mkdirSync(dir, { recursive: true });
  const before = page.viewportSize();
  for (const [size, width, height] of SIZES) {
    await page.setViewportSize({ width, height });
    await settle(page);
    await page.waitForTimeout(800);
    await page.screenshot({ path: join(dir, `${name}-${size}.png`) });
  }
  if (before) await page.setViewportSize(before);
  await settle(page);
}

test("a pack campaign's story reads in Spanish when the app is in Spanish (#1275)", async ({ page, baseURL }, info) => {
  test.skip(info.project.name !== "desktop", "one install path; the story's words are the same on a phone");
  test.setTimeout(300_000);
  const errors = trackPageErrors(page);
  const staged = await stageCatalog(baseURL!, [PACK], { [PACK]: join(SAMPLES, PACK) });
  try {
    await serveCatalog(page, staged);
    await installPageHelpers(page);
    await quietGuide(page);
    await page.addInitScript(() => {
      localStorage.setItem("mc-mod-notice-seen", "1");
      localStorage.setItem("mc-settings", JSON.stringify({ version: 1, cardLanguage: "es" }));
    });

    await page.goto(`/?unlock=all&screen=mod-store&pack=${PACK}`);
    await waitForScene(page, "ModStore");
    await settle(page);
    // The pack page's Install and Remove read in Spanish too (#1275 follow-up).
    await waitFor(async () => ((await hasText(page, "INSTALAR (", "ModStore")) ? true : null), "the Install button");
    await clickText(page, "INSTALAR (", { sceneKey: "ModStore" });
    await waitFor(
      async () => ((await hasText(page, "ELIMINAR", "ModStore")) ? true : null),
      `${PACK} installs`,
      120_000,
    );

    // The Cover, from The Saga's Custom campaigns shelf: the campaign's pitch in Spanish.
    await page.goto("/?unlock=all&screen=saga");
    await waitForScene(page, "CampaignSaga");
    await settle(page);
    const volume = page.getByRole("button", { name: /Clockwork Crisis/ }).first();
    await expect(volume).toBeAttached({ timeout: 30_000 });
    await volume.scrollIntoViewIfNeeded();
    await volume.click();
    await settle(page);
    await page
      .getByRole("button", { name: /^(empezar|comenzar|ver|abrir|leer)/i })
      .first()
      .click();
    await waitForScene(page, "CampaignCover", 20_000);
    await expect(page.getByText(/El taller del Relojero hace tictac bajo la ciudad/)).toBeVisible({ timeout: 20_000 });
    await expect(page.getByText(/Una historia en dos números/i).first()).toBeVisible();
    await shoot(page, "cover");

    // A fresh run's first Briefing: the issue's title and its briefing line in Spanish.
    await page.goto(`/?unlock=all&screen=campaign-briefing&campaign=${CAMPAIGN}`);
    await waitForScene(page, "CampaignBriefing", 30_000);
    await expect(page.getByText(/Alguien está dando cuerda a algo mucho más grande/).first()).toBeVisible({
      timeout: 20_000,
    });
    await shoot(page, "briefing");
    expect(errors).toEqual([]);
  } finally {
    staged.dispose();
  }
});
