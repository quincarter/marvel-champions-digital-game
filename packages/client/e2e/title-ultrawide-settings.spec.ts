import { expect, test, type Page } from "@playwright/test";
import { activeScenes, pressKey, trackPageErrors, waitFor } from "./helpers.js";
import { openApp } from "./wave6-helpers-b.js";

/**
 * Two owner reports from the desktop build on a 3440x1440 screen (PR #1071):
 * - the Title's picture keeps 45% of the width and the menu block is centred in the rest (it narrows only where the
 *   menu block, its padding and the divider need the room), through a resize across that threshold;
 * - Settings is an overlay region: the Title stays drawn under its scrim, takes no input, is hidden from assistive
 *   technology, and gets its input and focus back when Settings closes. Settings over Pause, and over a child page
 *   (Save data) and back, keep the right layer.
 */

type Focus = { focus: string | null; ringShown: boolean };
const focusOf = (page: Page, scene: string): Promise<Focus> =>
  page.evaluate(
    (key) => (window as unknown as { __mcFocusState: Record<string, () => Focus> }).__mcFocusState[key]!(),
    scene,
  );

const wrap = (page: Page, scene: string) => page.locator(`[data-scene="${scene}"]`);

/** The Title's picture column and menu block, measured in the page. */
async function titleLayout(page: Page) {
  return page.evaluate(() => {
    const root = document.querySelector<HTMLElement>('[data-scene="Title"] mc-title-page')!.shadowRoot!;
    const box = (selector: string) => root.querySelector<HTMLElement>(selector)!.getBoundingClientRect();
    const art = box(".art");
    const divider = box(".divider");
    const cols = box(".cols");
    const menu = root.querySelector<HTMLElement>(".menu")!;
    return {
      width: window.innerWidth,
      art: art.width,
      trackLeft: divider.right,
      colsMid: cols.left + cols.width / 2,
      colsWidth: cols.width,
      pad: parseFloat(getComputedStyle(menu).paddingLeft),
    };
  });
}

const near = (value: number, expected: number, tolerance = 2): void => {
  expect(Math.abs(value - expected), `${value} vs ${expected}`).toBeLessThanOrEqual(tolerance);
};

test("the Title's picture keeps 45% on an ultrawide screen, the menu block is centred in the rest, and a resize follows", async ({
  page,
}) => {
  test.setTimeout(120_000);
  const errors = trackPageErrors(page);
  await page.setViewportSize({ width: 3440, height: 1440 });
  await openApp(page, "", { landing: "Title" });
  let layout = await titleLayout(page);
  near(layout.art, 0.45 * 3440);
  near(layout.colsMid, (layout.trackLeft + 3440) / 2);

  // A narrower side layout: the menu block, its padding and the divider win over the 45%.
  await page.setViewportSize({ width: 1440, height: 900 });
  await waitFor(async () => ((await titleLayout(page)).art < 0.45 * 1440 - 20 ? true : null), "the picture narrows");
  layout = await titleLayout(page);
  expect(layout.colsWidth).toBeGreaterThan(800);
  near(layout.art, 1440 - layout.colsWidth - 2 * layout.pad - 4);
  near(layout.colsMid, (layout.trackLeft + 1440) / 2);

  // And back across the threshold to the ultrawide.
  await page.setViewportSize({ width: 3440, height: 1440 });
  await waitFor(async () => (Math.abs((await titleLayout(page)).art - 0.45 * 3440) <= 2 ? true : null), "45% again");
  layout = await titleLayout(page);
  near(layout.colsMid, (layout.trackLeft + 3440) / 2);
  expect(errors).toEqual([]);
});

test("Settings over the Title: the Title stays drawn under the scrim, takes no input, and gets focus back", async ({
  page,
}) => {
  test.setTimeout(120_000);
  const errors = trackPageErrors(page);
  await page.setViewportSize({ width: 3440, height: 1440 });
  await openApp(page, "", { landing: "Title" });
  const title = wrap(page, "Title");
  const menuButton = (stop: string) => title.locator(`[data-stop="${stop}"]`).first();
  const settingsButton = menuButton("settings");
  await expect(settingsButton).toBeVisible();
  await settingsButton.click();
  await waitFor(async () => ((await activeScenes(page)).includes("SettingsOverlay") ? true : null), "Settings opens");

  // Drawn, but not reachable: visible, inert (so hidden from assistive technology), under a scrim that covers the whole screen and sits above it.
  await expect(title).toHaveCSS("visibility", "visible");
  await expect(page.locator("#mc-outlet")).toHaveAttribute("inert", "");
  const scrim = await page.evaluate(() => {
    const settings = document.querySelector<HTMLElement>('#mc-ui [data-scene="SettingsOverlay"]')!;
    const titleWrap = document.querySelector<HTMLElement>('[data-scene="Title"]')!;
    const find = (root: ParentNode): HTMLElement | null => {
      for (const node of Array.from(root.querySelectorAll<HTMLElement>("*"))) {
        if (node.classList.contains("scrim")) return node;
        const inside = node.shadowRoot ? find(node.shadowRoot) : null;
        if (inside) return inside;
      }
      return null;
    };
    const found = find(settings);
    const rect = found?.getBoundingClientRect();
    if (!found) throw new Error("no scrim in the Settings page");
    // The computed colour in any of the syntaxes Chromium serializes; an unknown one fails the spec, never counts as opaque.
    const parseAlpha = (colour: string): number => {
      if (colour === "transparent") return 0;
      const legacy = /^rgba?\(([^)]+)\)$/.exec(colour);
      if (legacy) {
        const parts = legacy[1]!.split(/[,\s/]+/).filter(Boolean);
        return parts.length >= 4 ? Number(parts[3]) : 1;
      }
      const modern = /^color\([^/)]+(?:\/\s*([\d.]+%?))?\)$/.exec(colour);
      if (modern)
        return modern[1] === undefined ? 1 : modern[1].endsWith("%") ? parseFloat(modern[1]) / 100 : Number(modern[1]);
      throw new Error(`unrecognized colour ${colour}`);
    };
    const style = getComputedStyle(found);
    const alpha = parseAlpha(style.backgroundColor) * Number(style.opacity);
    return {
      width: rect?.width ?? 0,
      alpha,
      above: Number(settings.style.zIndex) > Number(titleWrap.style.zIndex),
    };
  });
  expect(scrim.width).toBe(3440);
  expect(Number.isFinite(scrim.alpha)).toBe(true);
  expect(scrim.alpha).toBeGreaterThanOrEqual(0.5);
  expect(scrim.alpha).toBeLessThanOrEqual(0.95);
  expect(scrim.above).toBe(true);

  // A press on a Title control outside Settings' column opens nothing and leaves Settings up; the keys do not walk the Title.
  const before = (await activeScenes(page)).slice().sort();
  const titleFocusBefore = (await focusOf(page, "Title")).focus;
  const at = (await menuButton("new-game").boundingBox()) ?? (await menuButton("decks").boundingBox())!;
  const point = { x: at.x + at.width / 2, y: at.y + at.height / 2 };
  // The press lands on a Title control, outside Settings' centred panel (880 wide), and Settings' region is what it
  // hits.
  expect(Math.abs(point.x - 3440 / 2)).toBeGreaterThan(440);
  expect(
    await page.evaluate(
      ({ x, y }) => document.elementsFromPoint(x, y)[0]?.closest("[data-scene]")?.getAttribute("data-scene"),
      point,
    ),
  ).toBe("SettingsOverlay");
  await page.mouse.click(point.x, point.y);
  await page.mouse.move(point.x, point.y);
  await page.mouse.down();
  await page.waitForTimeout(700);
  await page.mouse.up();
  await pressKey(page, "ArrowDown");
  // The ring that may show now is Settings' own (the one ring is shared); the Title's focus must not have moved.
  expect((await focusOf(page, "Title")).focus).toBe(titleFocusBefore);
  await page.waitForTimeout(500);
  expect((await activeScenes(page)).slice().sort()).toEqual(before);

  // Closing Settings gives the Title its input back: no aria-hidden, and the keys walk it.
  await pressKey(page, "Escape");
  await waitFor(async () => (!(await activeScenes(page)).includes("SettingsOverlay") ? true : null), "Settings closes");
  await expect(title).not.toHaveAttribute("aria-hidden", "true");
  await pressKey(page, "ArrowDown");
  await waitFor(async () => ((await focusOf(page, "Title")).ringShown ? true : null), "the Title's ring");
  expect(errors).toEqual([]);
});

test("Settings over Pause, then over its own child page, keeps the right layer and leaks no input", async ({
  page,
}) => {
  test.setTimeout(150_000);
  const errors = trackPageErrors(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await openApp(page, "screen=pause", { landing: "PauseOverlay" });
  const pause = wrap(page, "PauseOverlay");
  const settings = wrap(page, "SettingsOverlay");
  await pause.locator('[data-stop="settings"]').first().click();
  await waitFor(async () => ((await activeScenes(page)).includes("SettingsOverlay") ? true : null), "Settings opens");
  await expect(settings).toHaveCSS("visibility", "visible");
  await expect(pause).toHaveAttribute("aria-hidden", "true");

  // A press on Pause's Resume (under Settings' scrim) must not reach it.
  const resume = await pause.locator('[data-stop="resume"]').first().boundingBox();
  if (resume) await page.mouse.click(resume.x + resume.width / 2, resume.y + resume.height / 2);
  await page.waitForTimeout(500);
  expect(await activeScenes(page)).toContain("PauseOverlay");

  // Into a child page and back: Settings is hidden behind it, Pause stays covered, then Settings is whole again.
  await settings.locator('[data-stop="tab:more"]').first().click();
  const door = settings.locator('[data-stop="row:save-data"]').first();
  await expect(door).toBeVisible();
  await door.click();
  await waitFor(async () => ((await activeScenes(page)).includes("SaveDataOverlay") ? true : null), "Save data opens");
  await expect(settings).toHaveCSS("visibility", "hidden");
  await expect(pause).toHaveCSS("visibility", "hidden");
  await pressKey(page, "Escape");
  await waitFor(
    async () => (!(await activeScenes(page)).includes("SaveDataOverlay") ? true : null),
    "Save data closes",
  );
  await expect(settings).toHaveCSS("visibility", "visible");
  await expect(settings).not.toHaveAttribute("aria-hidden", "true");
  await expect(pause).toHaveAttribute("aria-hidden", "true");
  await pressKey(page, "ArrowDown");
  await waitFor(async () => ((await focusOf(page, "SettingsOverlay")).ringShown ? true : null), "Settings' ring");
  expect((await focusOf(page, "PauseOverlay")).ringShown).toBe(false);

  // Close Settings: Pause is reachable again and keeps its own ring.
  await pressKey(page, "Escape");
  await waitFor(async () => (!(await activeScenes(page)).includes("SettingsOverlay") ? true : null), "Settings closes");
  await expect(pause).not.toHaveAttribute("aria-hidden", "true");
  expect(errors).toEqual([]);
});
