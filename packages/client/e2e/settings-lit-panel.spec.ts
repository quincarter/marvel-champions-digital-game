import { expect, test, type Page } from "@playwright/test";
import { pressKey, trackPageErrors, waitFor } from "./helpers.js";
import { installMediaShell } from "./media-shell.js";
import { openApp } from "./wave6-helpers-b.js";

/**
 * Settings is one Lit element over the canvas (`mc-settings-page`): the keyboard walks its rows
 * and switches one with Enter, a tap on a switch flips it, and on a phone a swipe that lifts over a switch only
 * scrolls the list (CLAUDE.md, no tap on finger lift).
 */

type States = Record<string, () => { focus: string | null; ringShown: boolean }>;
const focusOf = (page: Page) =>
  page.evaluate(() => (window as unknown as { __mcFocusState: States }).__mcFocusState.SettingsOverlay!().focus);

const body = (page: Page) => page.locator('#mc-ui [data-scene="SettingsOverlay"] mc-settings-page');
/** A row's switch (`mc-switch-row`, the stop `row:<id>`). */
const row = (page: Page, id: string) => body(page).locator(`[data-stop="row:${id}"]`);

/** The word on a row's switch ("ON" / "OFF"), read from the panel. */
async function switchLabel(page: Page, id: string): Promise<string | null> {
  const found = row(page, id);
  return (await found.count()) > 0 ? ((await found.locator(".switch").textContent()) ?? "").trim() : null;
}

/** A finger (phone) or mouse (desktop) drag from `from` to `to`, lifted at `to`. */
async function drag(page: Page, phone: boolean, from: { x: number; y: number }, to: { x: number; y: number }) {
  const steps = 10;
  const at = (i: number) => ({ x: from.x + ((to.x - from.x) * i) / steps, y: from.y + ((to.y - from.y) * i) / steps });
  if (!phone) {
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    for (let i = 1; i <= steps; i++) await page.mouse.move(at(i).x, at(i).y);
    await page.mouse.up();
    return;
  }
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ ...from, id: 1 }] });
  for (let i = 1; i <= steps; i++)
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ ...at(i), id: 1 }] });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await cdp.detach();
}

test("the Settings body is a Lit panel the keyboard walks and switches", async ({ page }) => {
  const errors = trackPageErrors(page);
  await openApp(page, "screen=settings", { landing: "SettingsOverlay" });
  await expect(body(page)).toBeVisible();
  await waitFor(async () => ((await switchLabel(page, "confirm-end-turn")) ? true : null), "rows drawn", 10000);

  // Down from the tabs into the rows: the ring is drawn over the panel.
  let focus: string | null = null;
  for (let i = 0; i < 12 && !focus?.startsWith("row:"); i++) {
    await pressKey(page, "ArrowDown");
    focus = (
      await page.evaluate(() => (window as unknown as { __mcFocusState: States }).__mcFocusState.SettingsOverlay!())
    ).focus;
  }
  expect(focus).toMatch(/^row:/);
  await expect(page.locator("#mc-ui .mc-focus-ring")).toBeVisible();

  // Enter switches the focused row.
  const id = focus!.slice("row:".length);
  const before = await switchLabel(page, id);
  await pressKey(page, "Enter");
  await waitFor(async () => ((await switchLabel(page, id)) !== before ? true : null), "the row switched", 5000);
  expect(errors).toEqual([]);
});

test("a tap flips a switch; a swipe that lifts over one only scrolls", async ({ page }, info) => {
  const phone = info.project.name === "phone";
  await openApp(page, "screen=settings", { landing: "SettingsOverlay" });
  await expect(body(page)).toBeVisible();
  const toggle = row(page, "confirm-end-turn");
  await expect(toggle).toBeVisible();
  const before = await switchLabel(page, "confirm-end-turn");

  // A swipe that starts on the switch, travels and lifts back over it: on a phone the list scrolls under the finger
  // (the switch rides along under it), with a mouse the pointer simply goes away and comes back. Neither is a tap.
  const box = (await toggle.boundingBox())!;
  const start = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  const scrollTop = () =>
    body(page)
      .locator('[data-key="settings-body"]')
      .evaluate((element) => element.scrollTop);
  const scrolledBefore = await scrollTop();
  if (phone) await drag(page, true, start, { x: start.x, y: start.y - 150 });
  else {
    await drag(page, false, start, { x: start.x, y: start.y + 80 });
    await drag(page, false, { x: start.x, y: start.y + 80 }, start);
  }
  await page.waitForTimeout(400);
  if (phone) expect(await scrollTop()).toBeGreaterThan(scrolledBefore);
  expect(await switchLabel(page, "confirm-end-turn")).toBe(before);

  // A tap flips it. The swipe carried the row up under the panel's header (the player scrolls it back to press it).
  await toggle.evaluate((element) => element.scrollIntoView({ block: "center" }));
  await page.waitForTimeout(200);
  const now = (await toggle.boundingBox())!;
  if (phone) await page.touchscreen.tap(now.x + now.width / 2, now.y + now.height / 2);
  else await page.mouse.click(now.x + now.width / 2, now.y + now.height / 2);
  await waitFor(
    async () => ((await switchLabel(page, "confirm-end-turn")) !== before ? true : null),
    "the tap flipped the switch",
    5000,
  );
});

test("putting the key hints away moves no control on the bar, so a press begun with them up still lands", async ({
  page,
}, info) => {
  test.skip(info.project.name !== "phone", "a finger puts the hints away as it goes down");
  // The largest hints: the most room to give back.
  await page.addInitScript(() => {
    const settings = JSON.parse(localStorage.getItem("mc-settings") ?? "{}");
    localStorage.setItem("mc-settings", JSON.stringify({ ...settings, glyphSize: 200 }));
  });
  await openApp(page, "screen=settings", { landing: "SettingsOverlay" });
  await expect(body(page)).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  await pressKey(page, "ArrowDown");
  const hint = body(page).locator(".hint mc-glyph");
  await expect(hint).toBeVisible();
  await expect(body(page).locator('[data-stop="back"] mc-glyph')).toBeVisible();
  const stops = ["search-toggle", "back", "tab:gameplay", "tab:more"];
  const boxes = () => Promise.all(stops.map((stop) => body(page).locator(`[data-stop="${stop}"]`).boundingBox()));
  const before = await boxes();

  // The page's own first heading: a press there does nothing but change the input in use.
  await body(page).locator("mc-section-heading").first().tap();
  await expect(hint).toBeHidden();
  await expect(body(page).locator('[data-stop="back"] mc-glyph')).toHaveCount(0);
  for (const [i, after] of (await boxes()).entries()) {
    expect(Math.abs(after!.x - before[i]!.x), `${stops[i]} moved`).toBeLessThan(1);
    expect(Math.abs(after!.width - before[i]!.width), `${stops[i]} changed width`).toBeLessThan(1);
  }
});

test("a swipe of the page that lifts over Close or over another tab presses neither", async ({ page }, info) => {
  test.skip(info.project.name !== "phone", "a finger's lift is the phone's case");
  await openApp(page, "screen=settings", { landing: "SettingsOverlay" });
  await expect(body(page)).toBeVisible();
  const middle = async (stop: string) => {
    const box = (await body(page).locator(`[data-stop="${stop}"]`).boundingBox())!;
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  };
  for (const stop of ["back", "tab:display"]) {
    const over = await middle(stop);
    await drag(page, true, { x: over.x, y: 500 }, over);
    await page.waitForTimeout(400);
    await expect(body(page)).toBeVisible();
    await expect(body(page).locator('[data-stop="tab:gameplay"]')).toHaveJSProperty("selected", true);
  }
});

test("the arrows keep to their line, and Down from a tab opens on the page's first setting", async ({ page }, info) => {
  test.skip(info.project.name === "phone", "options sit beside the words only on a wide screen");
  await openApp(page, "screen=settings", { landing: "SettingsOverlay" });
  await expect(body(page)).toBeVisible();
  // F steps to the next tab with the ring on it: Cards, whose first row is a choice at the far right.
  await pressKey(page, "f");
  expect(await focusOf(page)).toBe("tab:cards");
  await pressKey(page, "ArrowDown");
  expect(await focusOf(page)).toMatch(/^row:card-size:/);
  // Left through the row's options and past the first: still in the row, not on the switch under it or a tab over it.
  for (let i = 0; i < 5; i++) await pressKey(page, "ArrowLeft");
  const first = await focusOf(page);
  expect(first).toMatch(/^row:card-size:/);
  await pressKey(page, "ArrowRight");
  expect(await focusOf(page)).toMatch(/^row:card-size:/);
  expect(await focusOf(page)).not.toBe(first);

  // Along the tabs to each end, and no further.
  await pressKey(page, "f");
  await pressKey(page, "f");
  expect(await focusOf(page)).toBe("tab:sound");
  for (let i = 0; i < 5; i++) await pressKey(page, "ArrowLeft");
  expect(await focusOf(page)).toBe("tab:gameplay");
  for (let i = 0; i < 7; i++) await pressKey(page, "ArrowRight");
  expect(await focusOf(page)).toBe("tab:more");
  // Up from the first tab reaches the bar's right-hand controls.
  for (let i = 0; i < 6; i++) await pressKey(page, "ArrowLeft");
  await pressKey(page, "ArrowUp");
  expect(await focusOf(page)).toBe("search-toggle");
  // And Down from it is the open tab, not the one drawn under it.
  await pressKey(page, "ArrowDown");
  expect(await focusOf(page)).toBe("tab:sound");
  // Up from the first setting is the open tab, whatever tab is drawn over it.
  await pressKey(page, "ArrowDown");
  await pressKey(page, "f");
  await pressKey(page, "ArrowDown");
  const opened = await focusOf(page);
  expect(opened).toMatch(/^row:/);
  await pressKey(page, "ArrowUp");
  const tab = await focusOf(page);
  expect(tab).toMatch(/^tab:/);
  await expect(body(page).locator(`[data-stop="${tab}"]`)).toHaveAttribute("aria-selected", "true");

  // A page scrolled so that a full-width setting lies behind the tabs: they still lead to each other and to the bar.
  await body(page).locator('[data-stop="tab:display"]').click();
  for (let top = 60; top <= 300; top += 40) {
    // To the next tab and back puts the ring on Display, with the page at its top.
    await pressKey(page, "f");
    await pressKey(page, "r");
    await page.locator('[data-key="settings-body"]').evaluate((el, y) => el.scrollTo(0, y), top);
    expect(await focusOf(page)).toBe("tab:display");
    await pressKey(page, "ArrowRight");
    expect(await focusOf(page), `Right, scrolled ${top}`).toBe("tab:sound");
    await pressKey(page, "ArrowLeft");
    await pressKey(page, "ArrowUp");
    expect(await focusOf(page), `Up, scrolled ${top}`).toBe("search-toggle");
  }
});

// A page that scrolls and one that fits its window, with the desktop app's own rows (the downloads, the window's).
for (const [name, viewport] of [
  ["at the project's size", null],
  ["on a 4K screen", { width: 3840, height: 2160 }],
] as const)
  test.describe(`Up and Down ${name}`, () => {
    if (viewport) test.use({ viewport });
    test("meet every line of every tab, one after the other, and only then the open tab", async ({ page }, info) => {
      test.skip(viewport !== null && info.project.name === "phone", "a phone is never this large");
      test.setTimeout(120_000);
      // Everything is downloaded already, so no row's button changes during the walk.
      await installMediaShell(page, [""]);
      await openApp(page, "screen=settings&unlock=all", { landing: "SettingsOverlay" });
      await expect(body(page)).toBeVisible();
      const tabs = await body(page)
        .locator('[data-stop^="tab:"]')
        .evaluateAll((els) => els.map((el) => (el as HTMLElement).dataset.stop!));
      for (const tab of tabs) {
        await pressKey(page, "f");
        while ((await focusOf(page)) !== tab) await pressKey(page, "f");
        // Every control of the page by the line it is drawn on, wherever the page is scrolled.
        const boxes = await body(page)
          .locator('[data-stop^="row:"]')
          .evaluateAll((els) =>
            els
              .map((el) => ({ key: (el as HTMLElement).dataset.stop!, box: el.getBoundingClientRect() }))
              .filter(({ box }) => box.height > 0)
              .map(({ key, box }) => ({ key, top: box.top, bottom: box.bottom })),
          );
        const lines: { keys: string[]; top: number; bottom: number }[] = [];
        for (const { key, top, bottom } of boxes.sort((a, b) => a.top + a.bottom - b.top - b.bottom)) {
          const line = lines.at(-1);
          if (line && Math.min(bottom, line.bottom) - Math.max(top, line.top) >= (bottom - top) / 2)
            line.keys.push(key);
          else lines.push({ keys: [key], top, bottom });
        }
        const lineOf = (key: string | null) => lines.findIndex((line) => line.keys.includes(key ?? ""));
        const met: number[] = [];
        for (const _ of lines) {
          await pressKey(page, "ArrowDown");
          met.push(lineOf(await focusOf(page)));
        }
        const every = lines.map((_, n) => n);
        expect(met, `Down ${tab}`).toEqual(every);
        for (const _ of lines.slice(1)) {
          await pressKey(page, "ArrowUp");
          met.push(lineOf(await focusOf(page)));
        }
        expect(met.slice(lines.length), `Up ${tab}`).toEqual(every.slice(0, -1).reverse());
        await pressKey(page, "ArrowUp");
        expect(await focusOf(page)).toBe(tab);
      }
    });
  });

test("an option scrolled out of sight still steps along its row", async ({ page }) => {
  await openApp(page, "screen=settings", { landing: "SettingsOverlay" });
  await expect(body(page)).toBeVisible();
  await pressKey(page, "f");
  await pressKey(page, "ArrowDown");
  const option = await focusOf(page);
  await page.locator('[data-key="settings-body"]').evaluate((el) => el.scrollTo(0, el.scrollHeight));
  await pressKey(page, "ArrowRight");
  expect(await focusOf(page)).not.toBe(option);
  expect(await focusOf(page)).toMatch(/^row:card-size:/);
  // With nothing that way, the press still brings the setting back on screen.
  await page.locator('[data-key="settings-body"]').evaluate((el) => el.scrollTo(0, el.scrollHeight));
  for (let i = 0; i < 6; i++) await pressKey(page, "ArrowRight");
  await page.locator('[data-key="settings-body"]').evaluate((el) => el.scrollTo(0, el.scrollHeight));
  await pressKey(page, "ArrowRight");
  await expect(body(page).locator(`[data-stop="${await focusOf(page)}"]`)).toBeInViewport();
});

for (const [locale, width] of [
  ["en-US", null],
  ["es-ES", null],
  ["en-US", 360],
  ["es-ES", 360],
  ["es-ES", 375],
  ["en-US", 320],
  ["es-ES", 320],
] as const)
  test.describe(`options in ${locale} at ${width ?? "the project's"} px`, () => {
    test.use(width === null ? { locale } : { locale, viewport: { width, height: 740 } });
    test("no word of an option is cut in half", async ({ page }, info) => {
      test.skip(width !== null && info.project.name !== "phone", "a phone's width");
      await openApp(page, "screen=settings", { landing: "SettingsOverlay" });
      const tabs = await body(page).locator('[data-stop^="tab:"]').count();
      for (let i = 0; i < tabs; i++) {
        await body(page).locator('[data-stop^="tab:"]').nth(i).click();
        const cut = await body(page)
          .locator("mc-segment-cell .label")
          .evaluateAll((labels) =>
            labels.flatMap((label) => {
              const text =
                label.firstChild &&
                [...label.childNodes].find((n) => n.nodeType === Node.TEXT_NODE && n.textContent!.trim());
              if (!text) return [];
              const words = [...text.textContent!.matchAll(/\S+/g)];
              return words
                .filter((word) => {
                  const range = document.createRange();
                  range.setStart(text, word.index);
                  range.setEnd(text, word.index + word[0].length);
                  return new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size > 1;
                })
                .map((word) => word[0]);
            }),
          );
        const past = await body(page)
          .locator("mc-segment-cell .label")
          .evaluateAll((labels) => {
            const wide = (label: Element) => {
              const words = document.createRange();
              words.selectNodeContents(label);
              return (
                label.scrollWidth > label.clientWidth + 1 ||
                words.getBoundingClientRect().width > label.parentElement!.clientWidth
              );
            };
            return labels.filter(wide).map((label) => label.textContent);
          });
        expect(past).toEqual([]);
        expect(cut).toEqual([]);
      }
    });
  });

test("the search button stays put under a mouse that rests on it, and opens the search", async ({ page }, info) => {
  test.skip(info.project.name === "phone", "a mouse");
  await openApp(page, "screen=settings", { landing: "SettingsOverlay" });
  await expect(body(page)).toBeVisible();
  await pressKey(page, "ArrowDown");
  const close = body(page).locator('[data-stop="back"]');
  await expect(close.locator("mc-glyph")).toBeVisible();
  const search = body(page).locator('[data-stop="search-toggle"]');
  const at = (await search.boundingBox())!;
  const spot = { x: at.x + at.width - 4, y: at.y + at.height / 2 };
  // Moving folds the key hints; resting (600 ms) opens them again.
  await page.mouse.move(spot.x - 60, spot.y + 60);
  await page.mouse.move(spot.x, spot.y, { steps: 4 });
  await expect(close.locator("mc-glyph")).toHaveJSProperty("openness", 0);
  expect((await search.boundingBox())!.x).toBeCloseTo(at.x, 0);
  await expect(close.locator("mc-glyph")).toHaveJSProperty("openness", 1);
  expect((await search.boundingBox())!.x).toBeCloseTo(at.x, 0);
  await page.mouse.down();
  await page.mouse.up();
  await expect(body(page).locator('[data-stop="search-field"]')).toBeVisible();
});

test("a large phone held sideways: Settings fills the screen", async ({ page }, info) => {
  test.skip(info.project.name !== "phone", "the phone layout");
  await page.setViewportSize({ width: 932, height: 430 });
  await openApp(page, "screen=settings", { landing: "SettingsOverlay" });
  await expect(body(page)).toBeVisible();
  const paper = (await body(page).locator('[data-key="settings-body"]').boundingBox())!;
  expect(paper.x).toBe(0);
  expect(paper.width).toBe(932);
});

test.describe("fading in", () => {
  test.use({ reducedMotion: "no-preference" });

  for (const [scene, element] of [
    ["SettingsOverlay", "mc-settings-page"],
    ["ControlsOverlay", "mc-controls-page"],
    ["UnlocksOverlay", "mc-unlocks-page"],
    ["SaveDataOverlay", "mc-save-data-page"],
  ] as const) {
    test(`${scene} is fully there after redraws while it fades in`, async ({ page }) => {
      await openApp(page);
      await page.evaluate(async (key) => {
        const game = (window as unknown as { __mcGame: Phaser.Game }).__mcGame;
        game.scene.getScene("Title").scene.launch(key);
        const frame = () => new Promise((resolve) => requestAnimationFrame(resolve));
        while (!game.scene.isActive(key)) await frame();
        // A resize redraws the page: a few of them, inside the entrance.
        for (let i = 0; i < 4; i++) {
          game.scale.refresh();
          await frame();
        }
      }, scene);
      const seen = (): Promise<number> =>
        page.locator(element).evaluate((node) => {
          let opacity = 1;
          for (let at: Element | null = node; at; at = at.parentElement)
            opacity *= Number(getComputedStyle(at).opacity);
          return opacity;
        });
      await page.waitForTimeout(800);
      // The page skips changes under 0.001.
      expect(await seen()).toBeCloseTo(1, 2);
    });
  }
});

test("a long room server address wraps in its cell instead of widening the page", async ({ page }, info) => {
  // A phone, and a tablet held upright.
  const phone = info.project.name === "phone";
  await page.setViewportSize(phone ? { width: 375, height: 667 } : { width: 768, height: 1024 });
  await page.addInitScript(() =>
    localStorage.setItem(
      "mc-settings",
      JSON.stringify({ roomServer: `https://marvelroom.${"jollymoss.".repeat(9)}example` }),
    ),
  );
  await openApp(page, "screen=settings", { landing: "SettingsOverlay" });
  await body(page).locator('[data-stop="tab:more"]').click();
  await expect(body(page).getByText("marvelroom.jollymoss")).toBeVisible();
  const spill = await page
    .locator('[data-key="settings-body"]')
    .evaluate((element) => element.scrollWidth - element.clientWidth);
  expect(spill).toBeLessThanOrEqual(0);
});

// 320 is the narrowest phone there is: its tab words may be smaller than elsewhere, never cut.
for (const [locale, phoneWidth, smallest] of [
  ["en-US", 360, 11],
  ["es-ES", 360, 11],
  ["en-US", 320, 9],
  ["es-ES", 320, 9],
] as const) {
  test.describe(`${locale}, a phone ${phoneWidth} px wide`, () => {
    test.use({ locale });

    test("all six tabs fit on the bar, open their own page and leave nothing off the side, and Close closes", async ({
      page,
    }, info) => {
      const phone = info.project.name === "phone";
      test.skip(!phone && phoneWidth === 320, "the desktop run is at its own size");
      if (phone) await page.setViewportSize({ width: phoneWidth, height: 667 });
      await openApp(page, "screen=settings", { landing: "SettingsOverlay" });
      await expect(body(page)).toBeVisible();
      const press = async (stop: string) => {
        const target = body(page).locator(`[data-stop="${stop}"]`);
        if (phone) await target.tap();
        else await target.click();
      };
      const tabs = body(page).locator('mc-tab-rail [data-stop^="tab:"]');
      await expect(tabs).toHaveCount(6);
      const width = page.viewportSize()!.width;
      for (const box of await Promise.all((await tabs.all()).map((tab) => tab.boundingBox()))) {
        expect(box!.x).toBeGreaterThanOrEqual(0);
        expect(box!.x + box!.width).toBeLessThanOrEqual(width);
      }

      // With the key hints up, which take their room from the tabs.
      await pressKey(page, "ArrowDown");
      await expect(body(page).locator(".hint mc-glyph")).toBeVisible();
      // Every word whole and readable: a tab too narrow for its word shrinks it, then cuts it with an ellipsis.
      for (const label of await tabs.locator(".label").all()) {
        const drawn = await label.evaluate((element) => {
          const word = document.createRange();
          word.selectNodeContents(element);
          return {
            word: element.textContent,
            // In fractions: a tenth of a pixel is enough for the ellipsis, and `scrollWidth` rounds it away.
            cut: word.getBoundingClientRect().width - element.getBoundingClientRect().width,
            size: Number.parseFloat(getComputedStyle(element).fontSize),
          };
        });
        expect(drawn.cut, `${drawn.word} is cut`).toBeLessThan(0.05);
        expect(drawn.size, `${drawn.word} is too small`).toBeGreaterThanOrEqual(smallest);
      }

      for (const id of ["cards", "display", "sound", "guide", "more", "gameplay"]) {
        await press(`tab:${id}`);
        await expect(body(page).locator(`[data-stop="tab:${id}"]`)).toHaveJSProperty("selected", true);
        const spill = await body(page)
          .locator('[data-key="settings-body"]')
          .evaluate((element) => element.scrollWidth - element.clientWidth);
        expect(spill, `${id} runs off the side`).toBeLessThanOrEqual(0);
        for (const heading of await body(page).locator("mc-section-heading .title").all()) {
          const cut = await heading.evaluate((element) => element.scrollWidth - element.clientWidth);
          expect(cut, `the heading "${await heading.textContent()}" is cut`).toBeLessThanOrEqual(0);
        }
      }

      await press("back");
      await expect(body(page)).toHaveCount(0);
    });
  });
}
