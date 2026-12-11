import { cpSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test, type Page } from "@playwright/test";
import { clickText, findText, hasText, installPageHelpers, settle, trackPageErrors, waitFor } from "./helpers.js";
import { serveCatalog, stageCatalog, answerModNotice } from "./pack-catalog-helpers.js";
import { waitForScene } from "./wave6-helpers-a.js";
import { quietGuide } from "./wave6-helpers-b.js";

/**
 * Issue #1424: a pack's page in the Mod Store links the packs it includes (here, a box set that includes the sample hero)
 * and a press opens that pack's own page, Back returning to the box; and an installed mod that declares settings shows a
 * gear that opens its settings in a sheet over the store, where a switch saves the same setting Extras' Mod settings tab
 * does. Built from the repo's sample packs, so no community packs are needed.
 */
const SAMPLES = fileURLToPath(new URL("../../../content-packs", import.meta.url));
const BOX = "sample-scenario";
const HERO = "sample-hero";
const SETTING = "hard-mode";
const SHEET = `#mc-ui [data-scene="ModStore"] mc-mod-settings-sheet`;

/** The sample scenario pack as a one-hero box set that also declares a toggle. */
function boxWithSettings(): string {
  const dir = mkdtempSync(join(tmpdir(), "mc-e2e-pack-links-"));
  cpSync(join(SAMPLES, BOX), dir, { recursive: true });
  const path = join(dir, "pack.json");
  const manifest = JSON.parse(readFileSync(path, "utf8")) as Record<string, unknown>;
  writeFileSync(
    path,
    JSON.stringify({
      ...manifest,
      includes: { packs: [HERO] },
      settings: [{ id: SETTING, kind: "toggle", default: false, label: { en: "Hard mode", es: "Modo difícil" } }],
    }),
  );
  return dir;
}

const has = (page: Page, text: string): Promise<boolean> => hasText(page, text, "ModStore");
const saved = (page: Page): Promise<string | null> => page.evaluate(() => localStorage.getItem("mc-pack-settings"));

test("a linked pack opens its page and Back returns to the box; the gear opens an installed mod's settings", async ({
  page,
  baseURL,
}, info) => {
  test.skip(info.project.name !== "desktop", "the gear and the links are checked on the desktop run");
  test.setTimeout(300_000);
  const errors = trackPageErrors(page);
  const staged = await stageCatalog(baseURL!, [BOX, HERO], {
    [BOX]: boxWithSettings(),
    [HERO]: join(SAMPLES, HERO),
  });
  try {
    await serveCatalog(page, staged);
    await installPageHelpers(page);
    await quietGuide(page);

    // The box's page lists the hero it includes; pressing that link opens the hero's own page.
    await page.goto(`/?unlock=all&screen=mod-store&pack=${BOX}`);
    await waitForScene(page, "ModStore");
    await answerModNotice(page);
    await settle(page);
    const link = page.locator(`#mc-ui [data-scene="ModStore"] mc-pack-link[data-stop="link:${HERO}"]`);
    await expect(link).toBeVisible({ timeout: 30_000 });
    await link.click();
    await waitFor(
      async () => ((await findText(page, staged.packName[HERO]!, "ModStore")).length > 0 ? true : null),
      "the linked pack's page",
    );
    await expect(page.locator(`#mc-ui [data-scene="ModStore"] mc-pack-link`)).toHaveCount(0);

    // Back goes to the box it came from, not the grid.
    await page.keyboard.press("Escape");
    await expect(link).toBeVisible({ timeout: 10_000 });

    // Not installed yet: no gear. Install the box (it brings the hero), and the gear appears.
    expect(await page.locator("mc-pack-gear").count()).toBe(0);
    await clickText(page, "INSTALL BOX SET", { sceneKey: "ModStore", timeoutMs: 30_000 });
    await waitFor(
      async () => (!(await has(page, "INSTALL BOX SET")) && (await has(page, "REMOVE")) ? true : null),
      "the box set installs",
      120_000,
    );
    const gear = page.locator(`#mc-ui [data-scene="ModStore"] mc-pack-gear`);
    await expect(gear).toBeVisible({ timeout: 30_000 });
    await expect(gear).toHaveAttribute("aria-label", "Mod settings");

    // The gear opens the mod's settings over the store; its switch saves the setting.
    await gear.click();
    const sheet = page.locator(SHEET);
    await expect(sheet).toBeVisible();
    const row = sheet.locator(`[data-stop="mod:${BOX}:${SETTING}"]`);
    await row.waitFor({ state: "visible", timeout: 10_000 });
    expect(await saved(page)).toBeNull();
    await row.click();
    await waitFor(async () => ((await saved(page)) ? true : null), "the switch saves", 10_000);
    expect(JSON.parse((await saved(page))!)).toEqual({ [BOX]: { [SETTING]: true } });

    // Escape closes the sheet, not the page behind it.
    await page.keyboard.press("Escape");
    await expect(sheet).toHaveCount(0);
    await expect(gear).toBeVisible();
    expect(errors).toEqual([]);
  } finally {
    staged.dispose();
  }
});
