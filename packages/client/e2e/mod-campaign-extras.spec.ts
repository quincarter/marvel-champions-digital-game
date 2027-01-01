import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test, type Page } from "@playwright/test";
import { activeScenes, clickText, hasText, installPageHelpers, settle, trackPageErrors, waitFor } from "./helpers.js";
import { serveCatalog, stageCatalog } from "./pack-catalog-helpers.js";
import { waitForScene } from "./wave6-helpers-a.js";
import { quietGuide } from "./wave6-helpers-b.js";

/**
 * The pictures a mod campaign gives away (`art.extras`): each is on Extras ▸ Artwork, locked and saying what opens it, and
 * opens with the win it names. Built from the repo's sample scenario pack with a picture added; the run is a row written
 * to the campaign store, since only what it has won matters here.
 */
const PACK = "sample-scenario";
const CAMPAIGN = "sample-scenario-crisis";
const SAMPLE = fileURLToPath(new URL(`../../../content-packs/${PACK}`, import.meta.url));
const PICTURE = fileURLToPath(new URL("../../../content-packs/community/gwenpool-ptt/art/hero.webp", import.meta.url));

function withExtras(): string {
  const dir = mkdtempSync(join(tmpdir(), "mc-e2e-extras-"));
  cpSync(SAMPLE, dir, { recursive: true });
  mkdirSync(join(dir, "art"), { recursive: true });
  cpSync(PICTURE, join(dir, "art/one.webp"));
  cpSync(PICTURE, join(dir, "art/two.webp"));
  const file = join(dir, "campaigns", `${CAMPAIGN}.json`);
  const extras = [
    { file: "art/one.webp", title: "First Picture", credit: "An Artist", at: { after: 1 } },
    { file: "art/two.webp", title: "Last Picture", at: { end: true } },
  ];
  const campaign = JSON.parse(readFileSync(file, "utf8")) as Record<string, unknown>;
  writeFileSync(file, JSON.stringify({ ...campaign, art: { extras } }, null, 2));
  return dir;
}

/** A run of the campaign with its first issue won, written over an empty store's schema. */
function winFirstIssue(page: Page): Promise<void> {
  return page.evaluate(
    ({ pack, campaignId }) =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open("mc-campaigns");
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const db = open.result;
          const write = db.transaction("campaigns", "readwrite");
          write.objectStore("campaigns").put({
            id: "e2e-run",
            campaignId,
            recordSchema: 1,
            schema: 1,
            definitionVersion: "1",
            name: "Run",
            box: "",
            status: "active",
            modes: {},
            position: { nextNodeId: "street-fight", resolved: { clockmaker: "completed" }, progress: {} },
            seats: [{ seatNumber: 1, identityCardId: "01001a" }],
            createdAt: 1,
            updatedAt: 1,
            pack: { id: pack, version: "1.0.0", name: "Sample", packs: [] },
          });
          write.oncomplete = () => (db.close(), resolve());
          write.onerror = () => (db.close(), reject(write.error));
        };
      }),
    { pack: PACK, campaignId: CAMPAIGN },
  );
}

test("a mod campaign's pictures are locked in Extras until the win that opens each", async ({ page, baseURL }) => {
  test.setTimeout(300_000);
  const errors = trackPageErrors(page);
  const source = withExtras();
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

    const shelf = async (): Promise<void> => {
      await page.goto("/?screen=extras&tab=art");
      await waitForScene(page, "Extras");
      await settle(page);
    };
    const tile = (words: string) => page.getByRole("button", { name: words });
    await shelf();
    await expect(tile("First Picture, Win issue #1 of Clockwork Crisis, LOCKED")).toBeAttached({ timeout: 30_000 });
    await expect(tile("Last Picture, Complete the Clockwork Crisis campaign, LOCKED")).toBeAttached();

    await winFirstIssue(page);
    await shelf();
    await expect(tile("Last Picture, Complete the Clockwork Crisis campaign, LOCKED")).toBeAttached({ timeout: 30_000 });
    const open = tile("First Picture, Clockwork Crisis, VIEW");
    await expect(open).toBeAttached();
    await open.scrollIntoViewIfNeeded();
    await open.click();
    await waitFor(
      async () => ((await activeScenes(page)).includes("ExtrasViewerOverlay") ? true : null),
      "the viewer opens",
      10_000,
    );
    const shown = page.locator("mc-viewer-slide img");
    await expect.poll(() => shown.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
    await expect(page.locator("mc-extras-viewer-page")).toContainText("An Artist");
    expect(errors).toEqual([]);
  } finally {
    staged.dispose();
    rmSync(source, { recursive: true, force: true });
  }
});
