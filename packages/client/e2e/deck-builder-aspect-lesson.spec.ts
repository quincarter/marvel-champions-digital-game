import { expect, test, type Page } from "@playwright/test";
import { activeScenes, findText, waitFor } from "./helpers.js";
import { installWave6Helpers } from "./wave6-helpers-a.js";
import { openApp } from "./wave6-helpers-b.js";
import { texts } from "./wave7-deck-builder-helpers.js";

/**
 * The builder's aspect tip links to the aspect lesson, a screen scene that draws on the canvas. Launched over the routed
 * builder page it must show (the canvas up, the page hidden under it), own the keys, and give the builder back on Back.
 */

interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

const stopRect = (page: Page, key: string): Promise<Rect | null> =>
  page.evaluate(
    (k) =>
      (window as unknown as { __mcFocusRoutes: Record<string, () => { key: string; rect: Rect }[]> }).__mcFocusRoutes[
        "DeckBuilder"
      ]!().find((stop) => stop.key === k)?.rect ?? null,
    key,
  );

const canvasState = (page: Page): Promise<string | undefined> =>
  page.evaluate(() => document.querySelector<HTMLElement>("mc-app")?.dataset.canvas);

test("the tip's lesson link shows the lesson over the builder, and Escape comes back to the builder", async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name === "phone", "the tip opens on hover");
  test.setTimeout(120_000);
  await installWave6Helpers(page);
  await openApp(page, "screen=deck-builder", { landing: "DeckBuilder" });
  const chip = await waitFor(() => stopRect(page, "aspect:justice"), "the Justice chip", 30_000);
  await page.mouse.move(chip.x + chip.width + 12, chip.y + chip.height / 2, { steps: 4 });
  const link = await waitFor(async () => {
    const found = (await findText(page, "Aspects", "DeckBuilder")).find((m) => /▸/.test(m.text));
    return found ?? null;
  }, "the tip's lesson link");
  await page.mouse.move(link.x, link.y, { steps: 12 });
  await page.mouse.click(link.x, link.y);
  await waitFor(
    async () => ((await activeScenes(page)).includes("AspectLesson") ? true : null),
    "the aspect lesson",
    15_000,
  );
  // The lesson draws on the canvas: it is shown and the page hides under it.
  await page.waitForTimeout(1000);
  expect(
    await page.evaluate(() => {
      const app = document.querySelector<HTMLElement>("mc-app");
      return `${app?.dataset.route}|${app?.dataset.canvas}|${document.querySelectorAll("mc-deck-builder-route").length}`;
    }),
  ).toBe("deck-builder|overlay|1");
  // Escape is the lesson's, not the builder's Back: the builder is still there after it.
  await page.keyboard.press("Escape");
  await waitFor(
    async () => (!(await activeScenes(page)).includes("AspectLesson") ? true : null),
    "the lesson closing",
    15_000,
  );
  expect(await activeScenes(page)).toContain("DeckBuilder");
  await waitFor(async () => ((await canvasState(page)) === "hidden" ? true : null), "the page back", 5_000);
  expect((await texts(page, "DeckBuilder")).length).toBeGreaterThan(5);
});
