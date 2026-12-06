import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test, type Page } from "@playwright/test";
import { clickText, hasText, installPageHelpers, settle, trackPageErrors, waitFor } from "./helpers.js";
import { serveCatalog, stageCatalog } from "./pack-catalog-helpers.js";
import { waitForScene } from "./wave6-helpers-a.js";
import { quietGuide } from "./wave6-helpers-b.js";

/**
 * A Mod Store box set: a campaign pack whose `pack.json` includes another pack (`includes.packs`). The store labels it a
 * box set, its page lists what comes with it, and one Install fetches the included pack first, then the box. The box's
 * campaign then shows on The Saga's Custom campaigns shelf. Built from the repo's sample packs (the sample scenario
 * carries a campaign), so the spec needs no community packs.
 */

const SAMPLES = fileURLToPath(new URL("../../../content-packs", import.meta.url));

/** The sample scenario pack with `includes: { packs: ["sample-hero"] }` added: a one-hero box set. */
function boxCopy(): string {
  const dir = mkdtempSync(join(tmpdir(), "mc-e2e-box-"));
  cpSync(join(SAMPLES, "sample-scenario"), dir, { recursive: true });
  const path = join(dir, "pack.json");
  const manifest = JSON.parse(readFileSync(path, "utf8")) as Record<string, unknown>;
  writeFileSync(path, JSON.stringify({ ...manifest, includes: { packs: ["sample-hero"] } }, null, 2));
  return dir;
}

const has = (page: Page, text: string, scene = "ModStore"): Promise<boolean> => hasText(page, text, scene);

test("a box set installs the packs it includes with one press, and its campaign joins The Saga", async ({
  page,
  baseURL,
}) => {
  test.setTimeout(300_000);
  const errors = trackPageErrors(page);
  const box = boxCopy();
  const staged = await stageCatalog(baseURL!, ["sample-scenario", "sample-hero"], {
    "sample-scenario": box,
    "sample-hero": join(SAMPLES, "sample-hero"),
  });
  try {
    const zips: string[] = [];
    page.on("request", (request) => {
      const match = /\/e2e-packs\/([^/]+)\/[^/]+\/[^/]+\.zip/.exec(request.url());
      if (match) zips.push(match[1]!);
    });
    await serveCatalog(page, staged);
    await installPageHelpers(page);
    await quietGuide(page);
    await page.addInitScript(() => localStorage.setItem("mc-mod-notice-seen", "1"));

    // The store's front features the box set as a banner over the grid; a press opens its page.
    await page.goto("/?unlock=all&screen=mod-store");
    await waitForScene(page, "ModStore");
    await settle(page);
    const banner = page.locator("mc-pack-feature");
    await expect(banner).toBeVisible({ timeout: 30_000 });
    await expect(banner).toContainText(/featured box set/i);
    await expect(banner).toContainText(staged.packName["sample-scenario"]!);
    await expect(banner).toContainText(/2 packs in one install/i);
    await banner.click();
    await waitFor(async () => ((await has(page, "INSTALL BOX SET (2 PACKS)")) ? true : null), "the box set's page");
    await page.keyboard.press("Escape");

    await page.goto("/?unlock=all&screen=mod-store&pack=sample-scenario");
    await waitForScene(page, "ModStore");
    await settle(page);
    await waitFor(async () => ((await has(page, "INSTALL BOX SET (2 PACKS)")) ? true : null), "the box set's Install");
    expect(await has(page, "Box set: one install also brings this pack:")).toBe(true);
    expect(await has(page, staged.packName["sample-hero"]!)).toBe(true);

    await clickText(page, "INSTALL BOX SET", { sceneKey: "ModStore" });
    await waitFor(
      async () => (!(await has(page, "INSTALL BOX SET")) && (await has(page, "REMOVE")) ? true : null),
      "the box set installs",
      120_000,
    );
    // The included pack is fetched before the box itself.
    expect(zips.filter((id, i) => id !== zips[i - 1])).toEqual(["sample-hero", "sample-scenario"]);
    expect(await has(page, `${staged.packName["sample-hero"]} (installed)`)).toBe(true);

    // Both packs are on the Installed tab.
    await page.keyboard.press("Escape");
    await clickText(page, "INSTALLED", { sceneKey: "ModStore" });
    await waitFor(async () => ((await has(page, staged.packName["sample-hero"]!)) ? true : null), "the hero installed");
    expect(await has(page, staged.packName["sample-scenario"]!)).toBe(true);

    // The box's campaign is on The Saga's shelf.
    await page.goto("/?unlock=all&screen=saga");
    await waitForScene(page, "CampaignSaga");
    await settle(page);
    // Under Custom campaigns, below the base volumes (off screen until the shelf scrolls).
    const volume = page.getByRole("button", { name: /Clockwork Crisis/ });
    await expect(volume).toBeAttached({ timeout: 30_000 });
    await volume.scrollIntoViewIfNeeded();
    await expect(page.getByText("Custom campaigns")).toBeVisible();
    expect(errors).toEqual([]);
  } finally {
    staged.dispose();
    rmSync(box, { recursive: true, force: true });
  }
});

test("a box set the player has only part of shows on The Saga as incomplete, and its button opens the box", async ({
  page,
  baseURL,
}) => {
  test.setTimeout(300_000);
  const errors = trackPageErrors(page);
  const box = boxCopy();
  const staged = await stageCatalog(baseURL!, ["sample-scenario", "sample-hero"], {
    "sample-scenario": box,
    "sample-hero": join(SAMPLES, "sample-hero"),
  });
  try {
    await serveCatalog(page, staged);
    await installPageHelpers(page);
    await quietGuide(page);
    await page.addInitScript(() => localStorage.setItem("mc-mod-notice-seen", "1"));

    // Only the hero the box includes, installed from its own page.
    await page.goto("/?unlock=all&screen=mod-store&pack=sample-hero");
    await waitForScene(page, "ModStore");
    await settle(page);
    await waitFor(async () => ((await has(page, "INSTALL (")) ? true : null), "the hero's Install");
    await clickText(page, "INSTALL (", { sceneKey: "ModStore" });
    await waitFor(async () => ((await has(page, "REMOVE")) ? true : null), "the hero installs", 120_000);

    await page.goto("/?unlock=all&screen=saga");
    await waitForScene(page, "CampaignSaga");
    await settle(page);
    const volume = page.getByRole("button", { name: new RegExp(staged.packName["sample-scenario"]!) }).first();
    await expect(volume).toBeAttached({ timeout: 30_000 });
    await volume.scrollIntoViewIfNeeded();
    await volume.click();
    await expect(page.getByText(/1 of 2 packs/i).first()).toBeVisible();
    await page.getByRole("button", { name: /get the box set/i }).click();
    await waitForScene(page, "ModStore");
    await waitFor(async () => ((await has(page, "INSTALL BOX SET")) ? true : null), "the box's page");
    expect(errors).toEqual([]);
  } finally {
    staged.dispose();
    rmSync(box, { recursive: true, force: true });
  }
});
