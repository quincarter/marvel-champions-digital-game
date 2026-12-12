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
 * does. Built from the repo's sample packs, so no community packs are needed. The box also lists two web links (its
 * `links`), shown as buttons on its page; and Back walks back through every linked page, then to the grid.
 *
 * A pack's controls are found by `data-key` (the focus key the route reads); `data-stop` is only on a few controls.
 */
const SAMPLES = fileURLToPath(new URL("../../../content-packs", import.meta.url));
const BOX = "sample-scenario";
const HERO = "sample-hero";
const SETTING = "hard-mode";
const LINK = (id: string): string => `#mc-ui [data-scene="ModStore"] mc-pack-link[data-key="link:includes:${id}"]`;
const WEB_LINK = `#mc-ui [data-scene="ModStore"] mc-pack-web-links mc-button`;
const DISCORD = "https://discord.com/channels/1/2/3";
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
      links: [
        { label: "Discord thread", url: DISCORD, lang: "en" },
        { label: "Shared folder", url: "https://drive.google.com/drive/folders/abc" },
      ],
      settings: [{ id: SETTING, kind: "toggle", default: false, label: { en: "Hard mode", es: "Modo difícil" } }],
    }),
  );
  return dir;
}

/** The sample hero as a box set that includes the scenario back: two pages that link to each other. */
function heroLinkingBack(): string {
  const dir = mkdtempSync(join(tmpdir(), "mc-e2e-pack-links-back-"));
  cpSync(join(SAMPLES, HERO), dir, { recursive: true });
  const path = join(dir, "pack.json");
  const manifest = JSON.parse(readFileSync(path, "utf8")) as Record<string, unknown>;
  writeFileSync(path, JSON.stringify({ ...manifest, includes: { packs: [BOX] } }));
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
    const link = page.locator(LINK(HERO));
    await expect(link).toBeVisible({ timeout: 30_000 });

    // The box's own links are buttons; a press opens the address outside the game (a new tab on the web).
    const webLinks = page.locator(WEB_LINK);
    await expect(webLinks).toHaveCount(2);
    await expect(webLinks.first()).toHaveAttribute("data-key", "weblink:0");
    await page.evaluate(() => {
      const opened: unknown[] = [];
      Object.assign(globalThis, { __opened: opened, open: (url: string) => opened.push(url) });
    });
    await webLinks.first().click();
    await waitFor(
      async () => (await page.evaluate(() => (globalThis as unknown as { __opened: string[] }).__opened[0])) ?? null,
      "the link opens",
      10_000,
    );
    expect(await page.evaluate(() => (globalThis as unknown as { __opened: string[] }).__opened)).toEqual([DISCORD]);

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

test("Back walks back through every linked page, then returns to the grid", async ({ page, baseURL }, info) => {
  test.skip(info.project.name !== "desktop", "the links are checked on the desktop run");
  test.setTimeout(120_000);
  const errors = trackPageErrors(page);
  const staged = await stageCatalog(baseURL!, [BOX, HERO], { [BOX]: boxWithSettings(), [HERO]: heroLinkingBack() });
  try {
    await serveCatalog(page, staged);
    await installPageHelpers(page);
    await quietGuide(page);
    await page.goto(`/?unlock=all&screen=mod-store&pack=${BOX}`);
    await waitForScene(page, "ModStore");
    await answerModNotice(page);
    await settle(page);

    // The box, then the hero, then the box again through the hero's link: three pages deep.
    await expect(page.locator(LINK(HERO))).toBeVisible({ timeout: 30_000 });
    await page.locator(LINK(HERO)).click();
    await expect(page.locator(LINK(BOX))).toBeVisible({ timeout: 10_000 });
    await page.locator(LINK(BOX)).click();
    await expect(page.locator(LINK(HERO))).toBeVisible({ timeout: 10_000 });

    // Each Back is one page: the hero, the box, then the grid.
    await page.keyboard.press("Escape");
    await expect(page.locator(LINK(BOX))).toBeVisible({ timeout: 10_000 });
    await expect(page.locator(LINK(HERO))).toHaveCount(0);
    await page.keyboard.press("Escape");
    await expect(page.locator(LINK(HERO))).toBeVisible({ timeout: 10_000 });
    await expect(page.locator(LINK(BOX))).toHaveCount(0);
    await page.keyboard.press("Escape");
    await expect(page.locator(`#mc-ui [data-scene="ModStore"] mc-pack-link`)).toHaveCount(0);
    await expect(page.locator(`#mc-ui [data-scene="ModStore"] mc-pack-tile[data-key="tile:${BOX}"]`)).toBeVisible({
      timeout: 10_000,
    });
    expect(errors).toEqual([]);
  } finally {
    staged.dispose();
  }
});

test("on a phone the box's page scrolls by touch, Install stays in view, and a swipe over a linked pack opens nothing", async ({
  page,
  baseURL,
}, info) => {
  test.skip(info.project.name !== "phone", "the phone layout is checked on the phone run");
  test.setTimeout(120_000);
  const errors = trackPageErrors(page);
  const staged = await stageCatalog(baseURL!, [BOX, HERO], { [BOX]: boxWithSettings(), [HERO]: join(SAMPLES, HERO) });
  try {
    await serveCatalog(page, staged);
    await installPageHelpers(page);
    await quietGuide(page);
    await page.goto(`/?unlock=all&screen=mod-store&pack=${BOX}`);
    await waitForScene(page, "ModStore");
    await answerModNotice(page);
    await settle(page);
    const link = page.locator(LINK(HERO));
    await expect(link).toBeVisible({ timeout: 30_000 });

    // The buttons are never pushed off the screen by the rows above them.
    const install = page.locator(`#mc-ui [data-scene="ModStore"] mc-pack-actions mc-button`).first();
    await expect(install).toBeVisible();
    const viewport = page.viewportSize()!;
    const inView = async (): Promise<boolean> => {
      const box = (await install.boundingBox())!;
      return box.y >= 0 && box.y + box.height <= viewport.height;
    };
    expect(await inView()).toBe(true);

    // A real touch swipe that starts and lifts over the linked pack scrolls the page and presses nothing.
    const at = (await link.boundingBox())!;
    const cdp = await page.context().newCDPSession(page);
    const x = at.x + at.width / 2;
    let y = at.y + at.height - 4;
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
    for (let step = 0; step < 6; step++) {
      y -= 3;
      await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x, y }] });
    }
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await settle(page);
    await expect(link).toBeVisible();
    expect(await inView()).toBe(true);
    expect(errors).toEqual([]);
  } finally {
    staged.dispose();
  }
});
