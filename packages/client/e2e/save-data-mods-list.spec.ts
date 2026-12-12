import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test, type Page } from "@playwright/test";
import { isSceneUp, settle, trackPageErrors, waitFor } from "./helpers.js";
import { communityHeroPackIds, serveCatalog, stageCatalog, type StagedCatalog } from "./pack-catalog-helpers.js";
import { clickStop } from "./wave6-helpers-a.js";
import { openApp } from "./wave6-helpers-b.js";
import { openSaveData, SAVE_DATA } from "./save-transfer-helpers.js";

/**
 * Issue #1424 §2: a save-data export lists the installed mods (never their bytes). Exported with a mod installed, the mod
 * uninstalled, then the file imported: the import reloads the app, whose Title opens Save data on the missing-mods step,
 * which lists the mod as in the Mod Store with Reinstall missing mods, and Reinstall brings it back through the store's
 * own install. A mod only the player can add back stays on the list over a reload, until Done. Desktop only: the file picker and the download are the
 * browser's.
 */

test.beforeEach(({ page: _page }, info) => {
  test.skip(info.project.name !== "desktop", "the file download and picker are the desktop browser's");
});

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

const sheet = (page: Page) => page.locator('#mc-ui [data-scene="SaveDataOverlay"] mc-save-data-page');
const mods = (page: Page) => sheet(page).locator("mc-save-data-mods");
const modRow = (page: Page, id: string) => mods(page).locator(`li.mod[data-id="${id}"]`);

/** The installed packs' ids, read from the app's own pack store. */
const installedIds = (page: Page): Promise<string[]> =>
  page.evaluate(async () => {
    const { sharedPackStore } = (await import("/src/packs/active-packs.ts")) as unknown as {
      sharedPackStore: () => { list: () => Promise<{ id: string }[]> };
    };
    return (await sharedPackStore().list()).map((pack) => pack.id);
  });

/** Installs a catalog pack through the Mod Store's own install, as its Install button would. */
async function installFromCatalog(page: Page, id: string): Promise<void> {
  await page.evaluate(async (packId) => {
    const { loadCatalog } = (await import("/src/packs/catalog.ts")) as unknown as {
      loadCatalog: () => Promise<{ index: { packs: { id: string }[] } }>;
    };
    const { installPack } = (await import("/src/packs/install-pack.ts")) as unknown as {
      installPack: (entry: unknown, deps: { store: unknown }) => Promise<unknown>;
    };
    const { sharedPackStore } = (await import("/src/packs/active-packs.ts")) as unknown as {
      sharedPackStore: () => unknown;
    };
    const { index } = await loadCatalog();
    const entry = index.packs.find((pack) => pack.id === packId);
    if (!entry) throw new Error(`${packId} is not in the catalog`);
    await installPack(entry, { store: sharedPackStore() });
  }, id);
}

/** From Title, as a player gets there: an import's reload then boots to Title. */
async function titleToSaveData(page: Page): Promise<void> {
  await openApp(page);
  await openSaveData(page);
  await expect(sheet(page)).toBeVisible();
}

/** Imports the file from the Save data menu: the picker, then the replace confirm. */
async function importFile(page: Page, path: string): Promise<void> {
  const choosing = page.waitForEvent("filechooser");
  await clickStop(page, "row:import", SAVE_DATA);
  await (await choosing).setFiles(path);
  // A plain click: the import reloads the page under the press, so there is no screen left to check it against.
  await sheet(page).locator('[data-stop="replace"]').click();
}

test("an export lists its mods; importing it where one is missing offers to reinstall it", async ({ page }, info) => {
  test.setTimeout(180_000);
  const errors = trackPageErrors(page);
  await page.addInitScript(() => localStorage.setItem("mc-mod-notice-seen", "1"));
  await serveCatalog(page, staged!);
  await titleToSaveData(page);

  await installFromCatalog(page, packId);
  expect(await installedIds(page)).toContain(packId);

  // Export: the browser's download.
  const downloading = page.waitForEvent("download");
  await clickStop(page, "row:export", SAVE_DATA);
  const download = await downloading;
  const path = info.outputPath("save.json");
  await download.saveAs(path);
  const file = JSON.parse(readFileSync(path, "utf8")) as { packs?: { id: string; version: string }[] };
  expect(file.packs?.map((pack) => pack.id)).toEqual([packId]);
  expect(file.packs?.[0]?.version).toBe(staged!.versions[packId]);
  // The exporting device also had a mod of the player's own, which no store can bring back.
  const own = { id: "my-own-mod", version: "1.0.0", name: "My own mod", kind: "house-rule", fromStore: false };
  writeFileSync(path, JSON.stringify({ ...file, packs: [...file.packs!, own] }));

  // Uninstall it, then come back to Save data.
  await page.evaluate(async (id) => {
    const { sharedPackStore } = (await import("/src/packs/active-packs.ts")) as unknown as {
      sharedPackStore: () => { remove: (id: string) => Promise<void> };
    };
    await sharedPackStore().remove(id);
  }, packId);
  await titleToSaveData(page);
  expect(await installedIds(page)).not.toContain(packId);

  await importFile(page, path);

  // The reloaded app, on the missing-mods step: the mod, in the Mod Store, with Reinstall missing mods.
  await expect(mods(page)).toBeVisible({ timeout: 30_000 });
  await expect(modRow(page, packId)).toHaveAttribute("data-state", "missing");
  await expect(modRow(page, packId)).toContainText(staged!.packName[packId]!);
  await expect(mods(page).locator('[data-stop="reinstall"]')).toBeVisible();
  await expect(mods(page).locator('[data-stop="done"]')).toBeVisible();

  // Loaded again before it was answered (a download that hangs, say): the offer is still there.
  await openApp(page);
  await expect(mods(page)).toBeVisible({ timeout: 30_000 });
  await expect(modRow(page, packId)).toHaveAttribute("data-state", "missing");

  // Reinstall brings it back through the store's install.
  await clickStop(page, "reinstall", SAVE_DATA);
  await expect(modRow(page, packId)).toHaveAttribute("data-state", "installed", { timeout: 60_000 });
  await expect(mods(page).locator('[data-stop="reinstall"]')).toHaveCount(0);
  await expect(modRow(page, own.id)).toHaveAttribute("data-state", "unavailable");

  // Loaded again before Done: the player's own mod is still missing, so it is still listed, and it alone.
  await openApp(page);
  await expect(modRow(page, own.id)).toHaveAttribute("data-state", "unavailable", { timeout: 30_000 });
  await expect(modRow(page, packId)).toHaveCount(0);

  // Done closes the step onto Title.
  await clickStop(page, "done", SAVE_DATA);
  await waitFor(async () => ((await isSceneUp(page, SAVE_DATA)) ? null : true), "Save data closed", 10_000);
  expect(await installedIds(page)).toContain(packId);

  // Answered: the next load of the app stays on Title.
  await openApp(page);
  await settle(page);
  expect(await isSceneUp(page, SAVE_DATA)).toBe(false);
  const leftOver = () => page.evaluate(() => sessionStorage.getItem("mcrestore.missing-mods"));
  expect(await leftOver()).toBeNull();

  // A file whose mods are all here and load: they are checked once the app is back, and there is nothing to answer.
  writeFileSync(path, JSON.stringify(file));
  await openSaveData(page);
  const reloaded = page.waitForEvent("load", { timeout: 60_000 });
  await importFile(page, path);
  await reloaded;
  await expect.poll(leftOver, { timeout: 30_000 }).not.toBeNull();
  await expect.poll(leftOver, { timeout: 30_000 }).toBeNull();
  await waitFor(async () => ((await isSceneUp(page, SAVE_DATA)) ? null : true), "Save data closed itself", 20_000);
  expect(await installedIds(page)).toContain(packId);
  expect(errors).toEqual([]);
});
