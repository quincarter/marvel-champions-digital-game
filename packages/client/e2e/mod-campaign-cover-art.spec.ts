import { cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";
import { clickText, hasText, installPageHelpers, settle, trackPageErrors, waitFor } from "./helpers.js";
import { serveCatalog, stageCatalog } from "./pack-catalog-helpers.js";
import { clickStop, waitForScene } from "./wave6-helpers-a.js";
import { quietGuide } from "./wave6-helpers-b.js";

/**
 * A mod campaign looks like the official ones: the picture its pack lists (`art.cover`) fills its Saga tile, its
 * featured card and its Cover page, the Cover's chip names it, and no small label sits on a tile's big title. Built
 * from the repo's sample scenario pack with a picture added.
 */
const PACK = "sample-scenario";
const SAMPLE = fileURLToPath(new URL(`../../../content-packs/${PACK}`, import.meta.url));
// Any full-page picture serves as the cover.
const PICTURE = fileURLToPath(new URL("../../../content-packs/community/gwenpool-ptt/art/hero.webp", import.meta.url));
const COVER = "art/key-art.webp";

function withCover(): string {
  const dir = mkdtempSync(join(tmpdir(), "mc-e2e-cover-"));
  cpSync(SAMPLE, dir, { recursive: true });
  mkdirSync(join(dir, "art"), { recursive: true });
  cpSync(PICTURE, join(dir, COVER));
  for (const name of readdirSync(join(dir, "campaigns"))) {
    const file = join(dir, "campaigns", name);
    const campaign = JSON.parse(readFileSync(file, "utf8")) as Record<string, unknown>;
    writeFileSync(file, JSON.stringify({ ...campaign, art: { cover: COVER } }, null, 2));
  }
  return dir;
}

test("a mod campaign's own picture fills its Saga tile, its card and its Cover page", async ({
  page,
  baseURL,
}, info) => {
  test.setTimeout(300_000);
  const errors = trackPageErrors(page);
  const source = withCover();
  const staged = await stageCatalog(baseURL!, [PACK], { [PACK]: source });
  try {
    await serveCatalog(page, staged);
    await installPageHelpers(page);
    await quietGuide(page);
    await page.addInitScript(() => localStorage.setItem("mc-mod-notice-seen", "1"));
    await page.goto(`/?unlock=all&screen=mod-store&pack=${PACK}`);
    await waitForScene(page, "ModStore");
    await settle(page);
    await clickText(page, "INSTALL (", { sceneKey: "ModStore", timeoutMs: 30_000 });
    await waitFor(
      async () => ((await hasText(page, "REMOVE", "ModStore")) ? true : null),
      "the pack installs",
      120_000,
    );

    await page.goto("/?unlock=all&screen=saga");
    await waitForScene(page, "CampaignSaga");
    await settle(page);
    // A wide screen's shelf is tiles; a phone's opens as rows, which have no picture or big title.
    const volume = page.getByRole("button", { name: /clockwork crisis/i });
    await expect(volume).toBeAttached({ timeout: 30_000 });
    await volume.scrollIntoViewIfNeeded();
    if (info.project.name === "desktop") {
      await expect(volume.locator("mc-picture-tile img")).toHaveAttribute("src", /^blob:/);
      // The pack's name (or a base box's code) stays at the tile's top, clear of the big VOL. or MOD PACK under it.
      const tiles = await page.locator("mc-saga-tile").all();
      expect(tiles.length).toBeGreaterThan(1);
      for (const tile of tiles) {
        const code = (await tile.locator(".code").boundingBox())!;
        const title = (await tile.locator(".title").boundingBox())!;
        expect(code.y + code.height, await tile.innerText()).toBeLessThanOrEqual(title.y);
      }
    }
    await volume.click();
    await expect(page.locator("mc-saga-art img")).toHaveAttribute("src", /^blob:/);

    await clickStop(page, "cta", "CampaignSaga");
    await waitForScene(page, "CampaignCover");
    const cover = page.locator("mc-cover-page .art img");
    await expect(cover).toHaveAttribute("src", /^blob:/);
    await expect.poll(() => cover.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
    await expect(page.locator("mc-cover-page .chip")).toHaveAttribute("label", /^MOD PACK/);
    expect(errors).toEqual([]);
  } finally {
    staged.dispose();
    rmSync(source, { recursive: true, force: true });
  }
});
