import { expect, test, type Page } from "@playwright/test";
import { waitFor } from "./helpers.js";
import { installWave6Helpers } from "./wave6-helpers-a.js";
import { openApp } from "./wave6-helpers-b.js";

/**
 * The deck rail ("Your deck", on the ink panel) lists the deck's cards by name in a light colour once the builder has loaded,
 * at a desktop, a tablet and a pixel-sized screen, with and without the aspect tip open. (The list once read ink on ink: lines
 * were there, with nothing to read.) Set `RAIL_SHOTS` to a folder to save the screenshots there.
 */

const SIZES = [
  { name: "desktop", width: 1440, height: 900 },
  { name: "tablet", width: 1024, height: 768 },
  { name: "pixel", width: 412, height: 924 },
] as const;

interface Line {
  readonly text: string;
  readonly light: boolean;
}

/** Every drawn `mc-deck-line` under the page, through shadow roots: its words and whether they are a light colour. */
const lines = (page: Page): Promise<Line[]> =>
  page.evaluate(() => {
    const found: Element[] = [];
    const walk = (root: ParentNode): void => {
      for (const el of Array.from(root.querySelectorAll("*"))) {
        if (el.localName === "mc-deck-line") found.push(el);
        if (el.shadowRoot) walk(el.shadowRoot);
      }
    };
    walk(document.querySelector('[data-scene="DeckBuilder"]')!);
    const read = (node: Node): string =>
      node instanceof Element
        ? (node.shadowRoot ? Array.from(node.shadowRoot.childNodes).map(read).join(" ") : "") +
          Array.from(node.childNodes).map(read).join(" ")
        : (node.textContent ?? "");
    return found
      .filter((el) => el.getBoundingClientRect().width > 0)
      .map((el) => {
        const [r = 0] = getComputedStyle(el).color.match(/\d+/g)?.map(Number) ?? [];
        return { text: read(el).replace(/\s+/g, " ").trim(), light: r > 150 };
      });
  });

/** Named lines, light on the wide layout's ink panel and ink on the narrow layout's paper. */
const readable = (found: readonly Line[], onInk: boolean): boolean =>
  found.length > 5 && found.every((line) => /[A-Za-z]{3}/.test(line.text) && line.light === onInk);

for (const size of SIZES) {
  test(`the deck rail shows card names at ${size.name}, with and without the aspect tip`, async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name === "phone", "sizes are set here");
    test.setTimeout(120_000);
    await page.setViewportSize({ width: size.width, height: size.height });
    await installWave6Helpers(page);
    await openApp(page, "screen=deck-builder", { landing: "DeckBuilder" });
    const tab = page.locator('[data-scene="DeckBuilder"] [data-stop="tab:deck"]');
    // A narrow layout shows the deck on its own tab.
    if (size.name === "pixel") {
      await waitFor(() => tab.count().then((n) => (n > 0 ? true : null)), "the Deck tab");
      await tab.click();
    }
    await waitFor(async () => ((await lines(page)).length > 5 ? true : null), "deck lines");
    await page.waitForTimeout(800);
    const onInk = size.width >= 1000;
    expect(readable(await lines(page), onInk), "the rail's lines name their cards in a colour that reads").toBe(true);
    const dir = process.env.RAIL_SHOTS;
    if (dir) await page.screenshot({ path: `${dir}/${size.name}-no-tip.png` });
    // The aspect tip opens when the mouse rests on an aspect's "i" (where the aspect picker is on screen).
    const chip = await page.evaluate(
      () =>
        (
          window as unknown as {
            __mcFocusRoutes: Record<
              string,
              () => { key: string; rect: { x: number; y: number; width: number; height: number } }[]
            >;
          }
        ).__mcFocusRoutes["DeckBuilder"]!().find((stop) => stop.key === "aspect:justice")?.rect ?? null,
    );
    if (chip) {
      await page.mouse.move(chip.x + chip.width + 12, chip.y + chip.height / 2, { steps: 4 });
      await page.waitForTimeout(1200);
      if (dir) await page.screenshot({ path: `${dir}/${size.name}-tip.png` });
      expect(readable(await lines(page), onInk), "the rail keeps its readable lines with the tip open").toBe(true);
    }
  });
}
