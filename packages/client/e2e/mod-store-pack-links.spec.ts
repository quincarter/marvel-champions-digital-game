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
const LINK = (id: string): string => `#mc-outlet [data-scene="ModStore"] mc-pack-link[data-key="link:includes:${id}"]`;
const WEB_LINK = `#mc-outlet [data-scene="ModStore"] mc-pack-web-links mc-button`;
const DISCORD = "https://discord.com/channels/1/2/3";
const GEAR = `#mc-outlet [data-scene="ModStore"] mc-pack-actions mc-icon-button[data-key="gear"]`;
const SHEET = `#mc-outlet [data-scene="ModStore"] mc-mod-settings-sheet`;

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
    await expect(webLinks.first()).toHaveAttribute("data-key", `weblink:${DISCORD}`);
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
    await expect(page.locator(`#mc-outlet [data-scene="ModStore"] mc-pack-link`)).toHaveCount(0);

    // Back goes to the box it came from, not the grid.
    await page.keyboard.press("Escape");
    await expect(link).toBeVisible({ timeout: 10_000 });

    // Not installed yet: no gear. Install the box (it brings the hero), and the gear appears.
    expect(await page.locator(GEAR).count()).toBe(0);
    await clickText(page, "INSTALL BOX SET", { sceneKey: "ModStore", timeoutMs: 30_000 });
    await waitFor(
      async () => (!(await has(page, "INSTALL BOX SET")) && (await has(page, "REMOVE")) ? true : null),
      "the box set installs",
      120_000,
    );
    const gear = page.locator(GEAR);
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

    // So does a tap on the dimmed store around it.
    await gear.click();
    await row.waitFor({ state: "visible", timeout: 10_000 });
    await page.mouse.click(6, 300);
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
    await expect(page.locator(`#mc-outlet [data-scene="ModStore"] mc-pack-link`)).toHaveCount(0);
    await expect(page.locator(`#mc-outlet [data-scene="ModStore"] mc-pack-tile[data-key="tile:${BOX}"]`)).toBeVisible({
      timeout: 10_000,
    });
    expect(errors).toEqual([]);
  } finally {
    staged.dispose();
  }
});

/** The page scroller's and the gallery's offsets, read through the shadow roots (the page is `.scroller`, the gallery `.list`). */
const offsets = (page: Page): Promise<{ page: number; gallery: number }> =>
  page.evaluate(() => {
    const find = (root: ParentNode, selector: string): Element | null => {
      const own = root.querySelector(selector);
      if (own) return own;
      for (const host of Array.from(root.querySelectorAll("*"))) {
        const found = host.shadowRoot ? find(host.shadowRoot, selector) : null;
        if (found) return found;
      }
      return null;
    };
    const detail = find(document, "mc-pack-detail")?.shadowRoot;
    const gallery = detail?.querySelector("mc-pack-gallery")?.shadowRoot?.querySelector(".list");
    return { page: detail?.querySelector(".scroller")?.scrollTop ?? 0, gallery: gallery?.scrollTop ?? 0 };
  });

/** A real finger: down at `at`, up by `pixels` in steps, then lifted (CDP touch events). */
async function swipeUp(page: Page, at: { x: number; y: number }, pixels: number): Promise<void> {
  const cdp = await page.context().newCDPSession(page);
  let y = at.y;
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: at.x, y }] });
  for (let step = 0; step < 12; step++) {
    y -= pixels / 12;
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: at.x, y }] });
    await page.waitForTimeout(16);
  }
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await settle(page);
}

/** The middle of the part of `locator` that is on screen (a swipe must start where the finger can land). */
async function visibleMiddle(page: Page, locator: ReturnType<Page["locator"]>): Promise<{ x: number; y: number }> {
  const box = (await locator.boundingBox())!;
  const top = Math.max(box.y, 70);
  const bottom = Math.min(box.y + box.height, page.viewportSize()!.height - 70);
  return { x: box.x + box.width / 2, y: (top + bottom) / 2 };
}

test("on a phone the page scrolls by a real swipe that starts on the description, on a linked pack and on the gallery, with Install in view", async ({
  page,
  baseURL,
}, info) => {
  test.skip(info.project.name !== "phone", "the phone layout is checked on the phone run");
  test.setTimeout(240_000);
  const errors = trackPageErrors(page);
  const staged = await stageCatalog(baseURL!, [BOX, HERO], { [BOX]: boxWithSettings(), [HERO]: join(SAMPLES, HERO) });
  try {
    // The smallest phone: the page overflows there, so it is the one scroller.
    await page.setViewportSize({ width: 375, height: 667 });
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
    const install = page.locator(`#mc-outlet [data-scene="ModStore"] mc-pack-actions mc-button`).first();
    const viewport = page.viewportSize()!;
    const inView = async (): Promise<boolean> => {
      const box = (await install.boundingBox())!;
      return box.y >= 0 && box.y + box.height <= viewport.height;
    };
    expect(await inView()).toBe(true);

    // A swipe that starts on the description moves the page.
    const text = page.locator(`#mc-outlet [data-scene="ModStore"] mc-pack-detail mc-pack-text`);
    const before = await offsets(page);
    await swipeUp(page, await visibleMiddle(page, text), 150);
    const afterText = await offsets(page);
    expect(afterText.page).toBeGreaterThan(before.page);

    // One that starts on a linked pack moves it too (further down, or back up at the end) and opens nothing.
    await link.scrollIntoViewIfNeeded();
    const start = (await offsets(page)).page;
    await swipeUp(page, await visibleMiddle(page, link), 100);
    const afterLink = (await offsets(page)).page;
    expect(afterLink).not.toBe(start);
    await expect(link).toBeVisible();
    expect(await inView()).toBe(true);

    // Install the box (it brings the hero), open the hero's page and swipe from its gallery. Its description
    // is longer than a share of this page, so the page is the one scroller: the gallery is further down, and a swipe back
    // that starts on it moves the page.
    await clickText(page, "INSTALL BOX SET", { sceneKey: "ModStore", timeoutMs: 30_000 });
    await waitFor(
      async () => (!(await has(page, "INSTALL BOX SET")) && (await has(page, "REMOVE")) ? true : null),
      "the box set installs",
      120_000,
    );
    await link.click();
    const gallery = page.locator(`#mc-outlet [data-scene="ModStore"] mc-pack-detail mc-pack-gallery`);
    await expect(gallery).toBeVisible({ timeout: 30_000 });
    await settle(page);
    await gallery.scrollIntoViewIfNeeded();
    const first = await offsets(page);
    expect(first.page).toBeGreaterThan(0);
    await swipeUp(page, await visibleMiddle(page, gallery), -150);
    const second = await offsets(page);
    expect(second.page).toBeLessThan(first.page);
    expect(second.gallery).toBe(0);
    expect(errors).toEqual([]);
  } finally {
    staged.dispose();
  }
});

test("on a short landscape screen PageDown and PageUp move the overflowing page (keyboard route)", async ({
  page,
  baseURL,
}, info) => {
  test.skip(
    info.project.name !== "desktop",
    "the keyboard route is checked on the desktop run, at a phone-landscape size",
  );
  test.setTimeout(120_000);
  const errors = trackPageErrors(page);
  const staged = await stageCatalog(baseURL!, [BOX, HERO], { [BOX]: boxWithSettings(), [HERO]: join(SAMPLES, HERO) });
  try {
    await page.setViewportSize({ width: 860, height: 360 });
    await serveCatalog(page, staged);
    await installPageHelpers(page);
    await quietGuide(page);
    await page.goto(`/?unlock=all&screen=mod-store&pack=${BOX}`);
    await waitForScene(page, "ModStore");
    await answerModNotice(page);
    await settle(page);
    await expect(page.locator(LINK(HERO))).toBeVisible({ timeout: 30_000 });
    // Nothing is focused yet; the page is the region that overflows, so it is the one the keys move.
    const before = (await offsets(page)).page;
    await page.keyboard.press("PageDown");
    await waitFor(async () => ((await offsets(page)).page > before ? true : null), "PageDown scrolls the page", 10_000);
    const down = (await offsets(page)).page;
    await page.keyboard.press("PageUp");
    await waitFor(async () => ((await offsets(page)).page < down ? true : null), "PageUp scrolls it back", 10_000);
    expect(errors).toEqual([]);
  } finally {
    staged.dispose();
  }
});

test("a linked pack opens at its top, and Back finds each earlier page where it was left", async ({
  page,
  baseURL,
}, info) => {
  test.skip(
    info.project.name !== "desktop",
    "checked on the desktop run, at a phone-landscape size, where pages overflow",
  );
  test.setTimeout(120_000);
  const errors = trackPageErrors(page);
  const staged = await stageCatalog(baseURL!, [BOX, HERO], { [BOX]: boxWithSettings(), [HERO]: heroLinkingBack() });
  try {
    await page.setViewportSize({ width: 860, height: 360 });
    await serveCatalog(page, staged);
    await installPageHelpers(page);
    await quietGuide(page);
    await page.goto(`/?unlock=all&screen=mod-store&pack=${BOX}`);
    await waitForScene(page, "ModStore");
    await answerModNotice(page);
    await settle(page);

    /** Scrolls down to the link and presses it; where the page stood as it was left. */
    const follow = async (id: string): Promise<number> => {
      const link = page.locator(LINK(id));
      await expect(link).toBeVisible({ timeout: 30_000 });
      await link.scrollIntoViewIfNeeded();
      await settle(page);
      const left = (await offsets(page)).page;
      expect(left).toBeGreaterThan(0);
      await link.click();
      await expect(link).toHaveCount(0);
      await settle(page);
      return left;
    };
    const box = await follow(HERO);
    expect((await offsets(page)).page).toBe(0);
    const hero = await follow(BOX);
    // The box again, left part-way down a moment ago: a page opened anew.
    expect((await offsets(page)).page).toBe(0);

    await page.keyboard.press("Escape");
    await expect(page.locator(LINK(BOX))).toBeVisible({ timeout: 10_000 });
    await expect.poll(async () => (await offsets(page)).page).toBe(hero);
    await page.keyboard.press("Escape");
    await expect(page.locator(LINK(HERO))).toBeVisible({ timeout: 10_000 });
    await expect.poll(async () => (await offsets(page)).page).toBe(box);
    expect(errors).toEqual([]);
  } finally {
    staged.dispose();
  }
});

test("a long description on a page that fits: the page is the one scroller, from a wheel over the description", async ({
  page,
  baseURL,
}, info) => {
  test.skip(info.project.name !== "desktop", "phones have the swipe test above");
  test.setTimeout(240_000);
  const errors = trackPageErrors(page);
  const dir = mkdtempSync(join(tmpdir(), "mc-e2e-pack-long-"));
  cpSync(join(SAMPLES, HERO), dir, { recursive: true });
  const path = join(dir, "pack.json");
  const manifest = JSON.parse(readFileSync(path, "utf8")) as Record<string, unknown>;
  const description = Array.from({ length: 24 }, (_, i) => `Paragraph ${i + 1} of a long description.`).join("\n\n");
  writeFileSync(path, JSON.stringify({ ...manifest, description }));
  const staged = await stageCatalog(baseURL!, [HERO], { [HERO]: dir });
  try {
    await serveCatalog(page, staged);
    await installPageHelpers(page);
    await quietGuide(page);
    await page.goto(`/?unlock=all&screen=mod-store&pack=${HERO}`);
    await waitForScene(page, "ModStore");
    await answerModNotice(page);
    await settle(page);
    const detail = page.locator(`#mc-outlet [data-scene="ModStore"] mc-pack-detail`);
    const text = detail.locator("mc-pack-text");
    // The pictures come with the pack's preview and move the description beside them: what is hovered before that is not it.
    await expect(detail.locator("mc-pack-faces .face").first()).toBeVisible({ timeout: 15_000 });
    await expect(text).toBeVisible({ timeout: 15_000 });
    // Beside the pictures too, the description's box is as tall as its words: none run out under what follows it.
    const spill = await text.evaluate((host) => {
      const words = host.shadowRoot!.querySelector(".body")!.getBoundingClientRect();
      return words.bottom - host.getBoundingClientRect().bottom;
    });
    expect(spill).toBeLessThanOrEqual(0);
    await text.hover({ position: { x: 40, y: 20 } });
    await page.mouse.wheel(0, 300);
    await waitFor(async () => ((await offsets(page)).page > 0 ? true : null), "the page scrolls", 5000);
    await page.screenshot({ path: info.outputPath("long-description.png") });
    expect(errors).toEqual([]);
  } finally {
    staged.dispose();
  }
});
