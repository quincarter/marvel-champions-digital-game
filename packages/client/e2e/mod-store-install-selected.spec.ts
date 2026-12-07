import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test, type Page } from "@playwright/test";
import { installPageHelpers, trackPageErrors, waitFor } from "./helpers.js";
import { communityHeroPackIds, serveCatalog, stageCatalog, type StagedCatalog } from "./pack-catalog-helpers.js";
import { waitForScene } from "./wave6-helpers-a.js";

/**
 * Install selected or all (issue #1274), from the Mod Store's browse view. A catalog of three community packs, none
 * installed: Select mode picks two and installs them; Install all over a narrowed list installs only what is shown; and
 * on a phone the lift that ends a swipe of the grid over the bar, or over a tile in Select mode, presses nothing
 * (issue #227).
 */

const SCENE = "ModStore";
const sheet = (page: Page) => page.locator(`#mc-outlet [data-scene="${SCENE}"] mc-mod-store-page`);
const key = (page: Page, name: string) => sheet(page).locator(`[data-key="${name}"]`).first();
/** Every pack on the grid, a tile or the featured banner. */
const tiles = (page: Page) => sheet(page).locator("mc-pack-tile, mc-pack-feature");
const idOf = async (tile: ReturnType<typeof tiles>): Promise<string> => (await tile.getAttribute("data-key"))!.slice(5);
const idsShown = async (page: Page): Promise<string[]> => {
  const all = await tiles(page).all();
  return (await Promise.all(all.map(idOf))).sort();
};
const bar = (page: Page) => sheet(page).locator("mc-mod-update-bar");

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
/** Three standalone community hero packs, chosen on purpose (pnpm packs:fetch brings them). */
const packs = (): string[] => {
  const picked = communityHeroPackIds().filter(standalone).slice(0, 3);
  expect(picked.length, "three standalone community hero packs (pnpm packs:fetch)").toBe(3);
  return picked;
};
/** The pack each zip request was for, in the order made, from `/e2e-packs/<id>/<version>/<file>.zip`. */
const zipIds = (zips: readonly string[]): string[] => zips.map((url) => /\/e2e-packs\/([^/]+)\//.exec(url)![1]!);

test.beforeAll(async ({ baseURL }) => {
  test.setTimeout(420_000);
  staged = await stageCatalog(baseURL!, packs());
});
test.afterAll(() => staged?.dispose());

/** Every request for a pack's zip, so what a run never fetched can be checked. */
async function openStore(page: Page): Promise<string[]> {
  await installPageHelpers(page);
  // The first-visit heads-up about mods is answered, so it does not cover the store.
  await page.addInitScript(() => localStorage.setItem("mc-mod-notice-seen", "1"));
  await serveCatalog(page, staged!);
  const zips: string[] = [];
  page.on("request", (request) => {
    if (/\/e2e-packs\/.*\.zip/.test(request.url())) zips.push(request.url());
  });
  await page.goto("/?screen=mod-store");
  await waitForScene(page, SCENE);
  await expect(sheet(page)).toBeVisible();
  await waitFor(async () => ((await tiles(page).count()) === packs().length ? true : null), "pack tiles", 30_000);
  return zips;
}

/** A finger drag from `from` to `to`, lifted at `to` (a real touch sequence over CDP). */
async function swipe(page: Page, from: { x: number; y: number }, to: { x: number; y: number }): Promise<void> {
  const steps = 10;
  const at = (i: number) => ({ x: from.x + ((to.x - from.x) * i) / steps, y: from.y + ((to.y - from.y) * i) / steps });
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ ...from, id: 1 }] });
  for (let i = 1; i <= steps; i++)
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ ...at(i), id: 1 }] });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await cdp.detach();
}

const centerOf = async (locator: ReturnType<typeof key>): Promise<{ x: number; y: number }> => {
  const box = (await locator.boundingBox())!;
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
};

test("Select picks two packs, a tap toggles instead of opening a page, and Install selected installs just those", async ({
  page,
}) => {
  test.setTimeout(420_000);
  const errors = trackPageErrors(page);
  const zips = await openStore(page);
  await expect(bar(page)).toContainText(`${packs().length} packs shown are not installed`);
  await key(page, "bulk-select").click();
  await expect(bar(page)).toContainText("Pick the packs you want");
  await expect(key(page, "bulk-install-selected")).toHaveAttribute("disabled", "");
  // A tap on a tile picks it (the grid stays: no pack page opens); a second tap puts it back.
  const first = tiles(page).nth(0);
  const second = tiles(page).nth(1);
  const picked = [await idOf(first), await idOf(second)];
  await first.click();
  await expect(first).toHaveAttribute("aria-checked", "true");
  await expect(key(page, "list:grid")).toBeVisible();
  await first.click();
  await expect(first).toHaveAttribute("aria-checked", "false");
  await first.click();
  await second.click();
  await expect(bar(page)).toContainText("2 packs selected");
  await expect(key(page, "bulk-install-selected")).toContainText("Install selected (2)");
  // The picks survive a tab change and come back.
  await key(page, "tab:installed").click();
  await expect(bar(page)).toContainText("2 packs selected");
  await key(page, "tab:all").click();
  await key(page, "bulk-install-selected").click();
  await expect(bar(page)).toContainText("Installed 2 packs.", { timeout: 300_000 });
  expect(zipIds(zips).sort()).toEqual([...picked].sort());
  await expect(tiles(page).filter({ hasText: "Installed" })).toHaveCount(2);
  // The third is still on offer, and Select mode is over.
  await expect(bar(page)).toContainText("1 pack shown is not installed");
  expect(errors).toEqual([]);
});

test("Install all over a narrowed list installs only the packs shown", async ({ page }, info) => {
  test.setTimeout(420_000);
  const errors = trackPageErrors(page);
  const zips = await openStore(page);
  const total = packs().length;
  // A phone keeps the search behind its magnifier.
  if (info.project.name === "phone") await key(page, "finders-toggle").click();
  const input = sheet(page).locator('mc-search-field[data-key="search"] input');
  // The rig reports touch: press the field before typing.
  await input.click();
  await input.fill(staged!.packName[packs()[0]!]!);
  await expect.poll(async () => tiles(page).count(), { timeout: 10_000 }).toBeLessThan(total);
  const shownIds = await idsShown(page);
  const shown = shownIds.length;
  await expect(key(page, "bulk-install-all")).toContainText(`Install all (${shown})`);
  await key(page, "bulk-install-all").click();
  await expect(bar(page)).toContainText(shown === 1 ? "Installed 1 pack." : `Installed ${shown} packs.`, {
    timeout: 300_000,
  });
  expect(zipIds(zips).sort()).toEqual(shownIds);
  // Clear the search: what it hid was never touched.
  await sheet(page).locator('mc-search-field[data-key="search"] .clear').click();
  await expect.poll(async () => tiles(page).count(), { timeout: 10_000 }).toBe(total);
  await expect(tiles(page).filter({ hasText: "Install" }).filter({ hasNotText: "Installed" })).toHaveCount(
    total - shown,
  );
  expect(zipIds(zips).sort()).toEqual(shownIds);
  expect(errors).toEqual([]);
});

/** The `data-key` of the element that holds focus, through shadow roots. */
const focusedKey = (page: Page): Promise<string | null> =>
  page.evaluate(() => {
    let at: Element | null = document.activeElement;
    while (at?.shadowRoot?.activeElement) at = at.shadowRoot.activeElement;
    for (
      let node: Node | null = at;
      node;
      node = (node as Element).parentElement ?? (node.getRootNode() as ShadowRoot).host ?? null
    ) {
      if (node instanceof Element && node.hasAttribute("data-key")) return node.getAttribute("data-key");
      if (node === document.documentElement) break;
    }
    return null;
  });

test("Select opened from the keyboard keeps focus, on Select all (Install selected is not yet a stop)", async ({
  page,
}, info) => {
  test.skip(info.project.name === "phone", "a keyboard's");
  test.setTimeout(300_000);
  const errors = trackPageErrors(page);
  await openStore(page);
  await key(page, "bulk-select").locator("button").focus();
  await page.keyboard.press("Enter");
  await expect(bar(page)).toContainText("Pick the packs you want");
  await expect.poll(() => focusedKey(page), { timeout: 5_000 }).toBe("bulk-select-toggle");
  expect(errors).toEqual([]);
});

test("a swipe of the grid that lifts over the bar, or over a tile in Select mode, presses nothing (#227)", async ({
  page,
}, info) => {
  test.skip(info.project.name !== "phone", "the lift of a finger is a phone's");
  test.setTimeout(300_000);
  const errors = trackPageErrors(page);
  const zips = await openStore(page);
  const grid = await centerOf(key(page, "list:grid"));
  // Up the screen onto Install all, and off it.
  await swipe(page, grid, await centerOf(key(page, "bulk-install-all")));
  await page.waitForTimeout(1500);
  await expect(key(page, "bulk-install-all")).toBeVisible();
  await expect(bar(page)).toContainText(`${packs().length} packs shown are not installed`);
  expect(zips).toEqual([]);
  // In Select mode, the lift over a tile picks nothing.
  await key(page, "bulk-select").click();
  await expect(bar(page)).toContainText("Pick the packs you want");
  const from = await centerOf(tiles(page).nth(1));
  await swipe(page, from, await centerOf(tiles(page).nth(0)));
  await page.waitForTimeout(500);
  await expect(sheet(page).locator('mc-pack-tile[aria-checked="true"]')).toHaveCount(0);
  await expect(bar(page)).toContainText("Pick the packs you want");
  expect(zips).toEqual([]);
  expect(errors).toEqual([]);
});
