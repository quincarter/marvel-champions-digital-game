import { expect, test, type Page } from "@playwright/test";
import { settle } from "./helpers.js";
import { installPad, PAD, padTap } from "./pad-e2e-helpers.js";
import { trackErrors } from "./wave6-helpers-a.js";
import { openApp } from "./wave6-helpers-b.js";
import { SHOT } from "./x-men-helpers.js";

/**
 * Couch mode draws the canvas in FIT with black bars, painted on `#game` (`ui/render-resolution.ts`). `#game` is above the
 * routed Lit pages, so those bars once covered every page: a saved couch mode started the game on a black screen.
 */

test.use({ viewport: { width: 1920, height: 1080 } });

/** The share of the window's pixels that are black or the page's own near-black ground, as the player sees it. */
async function blackShare(page: Page): Promise<number> {
  const png = (await page.screenshot()).toString("base64");
  return page.evaluate(async (data) => {
    const bitmap = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob());
    const context = new OffscreenCanvas(bitmap.width, bitmap.height).getContext("2d")!;
    context.drawImage(bitmap, 0, 0);
    const { data: px } = context.getImageData(0, 0, bitmap.width, bitmap.height);
    let black = 0;
    for (let i = 0; i < px.length; i += 4) if (Math.max(px[i]!, px[i + 1]!, px[i + 2]!) <= 16) black += 1;
    return black / (px.length / 4);
  }, png);
}

for (const darkMode of [false, true]) {
  test(`a saved couch mode starts on a Title that can be seen (${darkMode ? "dark" : "light"})`, async ({
    page,
  }, info) => {
    const errors = trackErrors(page);
    await page.addInitScript(
      (settings) => localStorage.setItem("mc-settings", settings),
      JSON.stringify({ version: 1, couchMode: "250%", darkMode }),
    );
    await openApp(page, "unlock=all");
    await settle(page);

    // Couch mode is on: the bars' colour is on #game, and the canvas under the page is hidden.
    const game = page.locator("#game");
    expect(await game.evaluate((el) => (el as HTMLElement).style.background)).not.toBe("");
    const ground = () => game.evaluate((el) => getComputedStyle(el).backgroundColor);
    await expect(page.locator("mc-app")).toHaveAttribute("data-canvas", "hidden");
    await expect(page.locator("#mc-boot-loader")).toHaveCount(0);
    if (SHOT)
      await page.screenshot({ path: `${SHOT}/couch-title-${darkMode ? "dark" : "light"}-${info.project.name}.png` });
    expect(await blackShare(page)).toBeLessThan(0.5);
    expect(await ground()).toBe("rgba(0, 0, 0, 0)");

    // While the canvas shows, its bars are black again.
    await page.evaluate(() => document.querySelector("mc-app")!.removeAttribute("data-canvas"));
    expect(await ground()).toBe("rgb(0, 0, 0)");
    expect(errors).toEqual([]);
  });
}

/** The control holding focus and the page's focus ring, as drawn on screen. */
const focusAndRing = (page: Page) =>
  page.evaluate(() => {
    let active: Element | null = document.activeElement;
    while (active?.shadowRoot?.activeElement) active = active.shadowRoot.activeElement;
    const ring = [...document.querySelectorAll<HTMLElement>(".mc-focus-ring")].find((r) => r.offsetWidth > 0);
    const box = (el: Element) => {
      const r = el.getBoundingClientRect();
      return { left: r.left, top: r.top, right: r.right, bottom: r.bottom };
    };
    return active && ring ? { text: active.textContent?.trim() ?? "", at: box(active), ring: box(ring) } : null;
  });

const outletSize = (page: Page) =>
  page.evaluate(() => {
    const outlet = document.getElementById("mc-outlet")!;
    const drawn = outlet.getBoundingClientRect();
    return {
      laidOut: { width: outlet.clientWidth, height: outlet.clientHeight },
      drawn: [drawn.left, drawn.top, Math.round(drawn.width), Math.round(drawn.height)],
    };
  });

for (const [name, viewport] of [
  ["a TV", { width: 1920, height: 1080 }],
  ["a Steam Deck", { width: 1280, height: 800 }],
] as const) {
  test(`couch mode enlarges the menus on ${name}, and a controller, a mouse and scrolling still land`, async ({
    page,
  }) => {
    const errors = trackErrors(page);
    await page.setViewportSize(viewport);
    await installPad(page);
    await page.addInitScript(
      (settings) => localStorage.setItem("mc-settings", settings),
      JSON.stringify({ version: 1, couchMode: "150%" }),
    );
    await openApp(page, "unlock=all");
    await settle(page);
    await expect(page.locator("#mc-boot-loader")).toHaveCount(0);

    // Laid out at the window over 1.5, and drawn over the whole window.
    const size = await outletSize(page);
    expect(size.laidOut.width).toBe(Math.floor(viewport.width / 1.5));
    expect(size.drawn).toEqual([0, 0, viewport.width, viewport.height]);

    // Down the whole menu: the ring frames the control with focus each time, and what was off screen is scrolled to.
    const seen = new Set<string>();
    for (let i = 0; i < 9; i += 1) {
      await padTap(page, PAD.down);
      await settle(page);
      const now = await focusAndRing(page);
      expect(now, `a ring after ${i + 1} presses`).not.toBeNull();
      const { at, ring, text } = now!;
      seen.add(text);
      for (const [gap, side] of [
        [at.left - ring.left, "left"],
        [at.top - ring.top, "top"],
        [ring.right - at.right, "right"],
        [ring.bottom - at.bottom, "bottom"],
      ] as const) {
        expect(gap, `${text}: ${side}`).toBeGreaterThanOrEqual(-1);
        expect(gap, `${text}: ${side}`).toBeLessThan(20);
      }
      expect(at.top, `${text} is on screen`).toBeGreaterThanOrEqual(-1);
      expect(at.bottom, `${text} is on screen`).toBeLessThanOrEqual(viewport.height + 1);
    }
    expect(seen.size).toBeGreaterThan(4);

    // A mouse press lands on the button drawn under it.
    await page
      .locator("#mc-outlet")
      .getByRole("button", { name: /Decks & Collection/ })
      .click();
    await expect(page.locator("#mc-outlet mc-decks-route")).toHaveCount(1);
    await settle(page);
    expect((await outletSize(page)).drawn).toEqual([0, 0, viewport.width, viewport.height]);
    expect(errors).toEqual([]);
  });
}

test("without couch mode a page is not scaled", async ({ page }) => {
  await openApp(page, "unlock=all");
  await settle(page);
  const outlet = page.locator("#mc-outlet");
  expect(await outlet.evaluate((el) => getComputedStyle(el).transform)).toBe("none");
  expect((await outletSize(page)).laidOut).toEqual({ width: 1920, height: 1080 });
});

/**
 * The desktop app's fixed resolution, put on the running game as `platform/desktop-window.ts` does (a browser has no such
 * setting). The page once filled the window while the panels over it and its focus ring kept to the canvas's box.
 */
for (const [width, height, couchMode] of [
  [1024, 768, "off"],
  [1280, 720, "off"],
  [2560, 1440, "250%"],
] as const) {
  test(`at ${width}x${height} with couch mode ${couchMode} a page is drawn over the canvas's box`, async ({ page }) => {
    const errors = trackErrors(page);
    await page.addInitScript(
      (settings) => localStorage.setItem("mc-settings", settings),
      JSON.stringify({ version: 1, couchMode }),
    );
    await openApp(page, "unlock=all");
    await settle(page);
    await page.evaluate(
      ([w, h]) =>
        (window as unknown as { __mcRenderSize: (size: object) => void }).__mcRenderSize({ width: w, height: h }),
      [width, height] as const,
    );
    const boxes = () =>
      page.evaluate(() =>
        ["#mc-outlet", "#mc-ui", "#game canvas"].map((selector) => {
          const r = document.querySelector(selector)!.getBoundingClientRect();
          return [r.left, r.top, r.width, r.height].map(Math.round);
        }),
      );
    const matched = async (): Promise<void> => {
      await expect
        .poll(async () => {
          const [outlet, panels, canvas] = await boxes();
          const near = (box: number[]) => box.every((value, i) => Math.abs(value - outlet![i]!) <= 1);
          return near(panels!) && near(canvas!);
        })
        .toBe(true);
    };
    await matched();
    expect((await outletSize(page)).laidOut.width).toBe(couchMode === "off" ? width : 1024);
    if (width === 1024) expect((await boxes())[0]).toEqual([240, 0, 1440, 1080]);

    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("ArrowDown");
    await settle(page);
    const now = await focusAndRing(page);
    expect(now).not.toBeNull();
    for (const gap of [now!.at.left - now!.ring.left, now!.ring.bottom - now!.at.bottom]) {
      expect(gap).toBeGreaterThanOrEqual(-1);
      expect(gap).toBeLessThan(20);
    }

    await page.setViewportSize({ width: 1500, height: 1000 });
    await matched();
    expect(errors).toEqual([]);
  });
}
