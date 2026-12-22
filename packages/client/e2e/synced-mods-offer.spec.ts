import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";
import { isSceneUp, trackPageErrors, waitFor } from "./helpers.js";
import { communityHeroPackIds, serveCatalog, stageCatalog, type StagedCatalog } from "./pack-catalog-helpers.js";
import { SAVE_DATA, SYNC_DATA, fakeSyncServer, openSyncScreen, syncStop, waitForSyncText } from "./sync-ui-helpers.js";
import { shotAtSizes } from "./shot-sizes.js";
import { clickStop, waitForScene } from "./wave6-helpers-a.js";
import { openApp } from "./wave6-helpers-b.js";

/**
 * Issue #1159: a linked device whose other devices list a mod it lacks is offered it at the top of the Mod Store's list.
 * The button opens Save data on that list; once the mod is installed there and the overlay closed, the offer is gone.
 * `SHOT_DIR` saves the offer and the list at every size.
 */

const SHOTS = process.env.SHOT_DIR ?? "";
const COMMUNITY = fileURLToPath(new URL("../../../content-packs/community", import.meta.url));

/** A hero pack that needs and includes no other pack, so one install is one zip. */
function standalone(id: string): boolean {
  const manifest = JSON.parse(readFileSync(join(COMMUNITY, id, "pack.json"), "utf8")) as {
    requires?: { packs?: unknown[] };
    includes?: unknown;
  };
  return (manifest.requires?.packs ?? []).length === 0 && manifest.includes === undefined;
}

let staged: StagedCatalog | undefined;
let packId = "";

test.beforeAll(async ({ baseURL }) => {
  test.setTimeout(300_000);
  packId = communityHeroPackIds().filter(standalone)[0] ?? "";
  expect(packId, "a standalone community hero pack (pnpm packs:fetch)").not.toBe("");
  staged = await stageCatalog(baseURL!, [packId]);
});
test.afterAll(() => staged?.dispose());

test("the Mod Store offers the mods the other synced devices have, and installs them", async ({ page }) => {
  test.setTimeout(180_000);
  const errors = trackPageErrors(page);
  const cloud = fakeSyncServer();
  await cloud.install(page.context());
  await page.addInitScript(() => localStorage.setItem("mc-mod-notice-seen", "1"));
  await serveCatalog(page, staged!);

  // Link this device, as a player does.
  await openApp(page);
  await openSyncScreen(page);
  await syncStop(page, SYNC_DATA, "sync:setup");
  await clickStop(page, "sync:setup", SYNC_DATA);
  await waitForSyncText(page, "Your recovery code");
  await syncStop(page, SYNC_DATA, "ack");
  await clickStop(page, "ack", SYNC_DATA);
  await waitForSyncText(page, "Status: Synced");

  // Another device's mod, as sync leaves it here.
  await page.evaluate(
    ({ id, version, name }) =>
      localStorage.setItem(
        `mc-installed-mod:${id}`,
        JSON.stringify({ id, version, name, kind: "hero", fromStore: true }),
      ),
    { id: packId, version: staged!.versions[packId]!, name: staged!.packName[packId]! },
  );
  await page.goto("/?screen=mod-store");
  await waitForScene(page, "ModStore");

  const offer = page.locator('mc-mod-store-page mc-mod-message[kind="synced"]');
  await expect(offer).toContainText("Your other synced devices have 1 mod this one doesn't.", { timeout: 30_000 });
  await shotAtSizes(page, SHOTS, "synced-mods-offer");
  await clickStop(page, "synced-mods", "ModStore");

  const mods = page.locator('#mc-ui [data-scene="SaveDataOverlay"] mc-save-data-page mc-save-data-mods');
  const row = mods.locator(`li.mod[data-id="${packId}"]`);
  await expect(row).toHaveAttribute("data-state", "missing", { timeout: 30_000 });
  await shotAtSizes(page, SHOTS, "synced-mods-list");
  await clickStop(page, "reinstall", SAVE_DATA);
  await expect(row).toHaveAttribute("data-state", "installed", { timeout: 60_000 });
  await clickStop(page, "done", SAVE_DATA);
  await waitFor(async () => ((await isSceneUp(page, SAVE_DATA)) ? null : true), "Save data closed", 10_000);
  await expect(offer).toHaveCount(0);
  expect(errors).toEqual([]);
});
