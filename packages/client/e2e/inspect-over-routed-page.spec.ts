import { expect, test, type Page } from "@playwright/test";
import { settle, waitFor } from "./helpers.js";
import { installWave6Helpers, trackErrors } from "./wave6-helpers-a.js";
import { openApp } from "./wave6-helpers-b.js";
import { press } from "./x-men-helpers.js";

/**
 * Issue #1148: Inspect opened over a routed Lit page (Decks & Collection) showed no card picture, and on a phone the
 * deck list scrolled inside the picture box: the scan was drawn in the canvas through a hole in the page, and a routed
 * page hides the canvas. The scan is now an image in the page. This opens Inspect over Decks with the canvas hidden and
 * checks that the picture is a loaded image of the card's own face, on top where the box is, through a side switch and
 * a second opening.
 */

const PAGE = '#mc-ui [data-scene="InspectOverlay"] mc-inspect-page';
const PICTURE = `${PAGE} mc-picture-tile img`;

/** The Inspect picture once it has loaded: its URL, and whether Inspect's page (not the page under it) is on top there. */
async function loadedPicture(page: Page): Promise<{ src: string; onTop: boolean }> {
  return waitFor(
    async () => {
      const img = page.locator(PICTURE).first();
      if ((await img.count()) === 0) return null;
      const state = await img.evaluate((el: HTMLImageElement) => {
        const box = el.getBoundingClientRect();
        if (!el.complete || el.naturalWidth === 0 || box.width < 20 || box.height < 20) return null;
        const x = box.left + box.width / 2;
        const y = box.top + box.height / 2;
        // The topmost element at the picture's middle, through every shadow root.
        let top: Element | null = document.elementFromPoint(x, y);
        while (top?.shadowRoot) {
          const inner = top.shadowRoot.elementFromPoint(x, y);
          if (!inner || inner === top) break;
          top = inner;
        }
        // The image itself takes no pointer, so the hit is its tile or the picture box: what matters is that it is
        // Inspect's page, and not the routed page under it (the bug showed Decks through the box).
        let node: Node | null = top;
        let inInspect = false;
        while (node) {
          if (node instanceof Element && node.tagName === "MC-INSPECT-PAGE") inInspect = true;
          node = node.parentNode instanceof ShadowRoot ? node.parentNode.host : node.parentNode;
        }
        return { src: el.currentSrc || el.src, onTop: inInspect };
      });
      return state;
    },
    "the Inspect picture, loaded",
    20_000,
  );
}

const canvasState = (page: Page): Promise<string | null> =>
  page.evaluate(() => document.querySelector("mc-app")?.getAttribute("data-canvas") ?? null);

async function openInspect(page: Page, card: unknown = { cardId: "01001a", face: { kind: "hero" } }): Promise<void> {
  await page.evaluate((subject) => {
    const game = (
      window as unknown as {
        __mcGame: { scene: { getScene(key: string): { scene: { launch(key: string, data: unknown): void } } } };
      }
    ).__mcGame;
    game.scene.getScene("Decks").scene.launch("InspectOverlay", { card: subject });
  }, card);
}

const closeInspect = (page: Page): Promise<void> =>
  page.evaluate(() => {
    const game = (
      window as unknown as { __mcGame: { scene: { getScene(key: string): { scene: { stop(key: string): void } } } } }
    ).__mcGame;
    game.scene.getScene("Decks").scene.stop("InspectOverlay");
  });

test("issue #1148: Inspect over Decks shows the card's picture with the canvas hidden, through a side switch and a reopen", async ({
  page,
}, info) => {
  test.setTimeout(150_000);
  const phone = info.project.name === "phone";
  const errors = trackErrors(page);
  await installWave6Helpers(page);
  await openApp(page, "screen=decks", { landing: "Decks" });
  await settle(page);
  expect(await canvasState(page), "Decks is a routed page: the canvas is hidden under it").toBe("hidden");

  await openInspect(page);
  const hero = await loadedPicture(page);
  expect(hero.src, "Spider-Man's hero side").toContain("01001a");
  expect(hero.onTop, "the picture, not the page behind, is what shows in its box").toBe(true);
  expect(await canvasState(page)).toBe("hidden");

  // The side toggle shows the Alter-Ego's scan in the same box.
  const toggle = page.locator(`${PAGE} [data-stop="side"]`).filter({ hasText: "Show Alter-Ego" }).first();
  await expect(toggle).toBeVisible();
  const box = (await toggle.boundingBox())!;
  await press(page, phone, box.x + box.width / 2, box.y + box.height / 2);
  const alterEgo = await waitFor(
    async () => {
      const picture = await loadedPicture(page);
      return picture.src.includes("01001b") ? picture : null;
    },
    "Peter Parker's picture",
    20_000,
  );
  expect(alterEgo.onTop).toBe(true);

  // Closed and opened again, the picture comes back.
  await closeInspect(page);
  await expect(page.locator(PAGE)).toHaveCount(0);
  await openInspect(page);
  const again = await loadedPicture(page);
  expect(again.src).toContain("01001a");
  expect(again.onTop).toBe(true);
  expect(errors).toEqual([]);
});

test("issue #1148: a landscape scheme's picture box takes the scan's own shape, read from the image", async ({
  page,
}) => {
  test.setTimeout(150_000);
  const errors = trackErrors(page);
  await installWave6Helpers(page);
  await openApp(page, "screen=decks", { landing: "Decks" });
  await settle(page);
  expect(await canvasState(page)).toBe("hidden");

  // Rhino's main scheme: a landscape scan, which no table texture holds here (the canvas is hidden on Decks).
  await openInspect(page, { cardId: "01097a", face: { kind: "mainSchemeStage", stageIndex: 0, side: "A" } });
  const picture = await loadedPicture(page);
  expect(picture.onTop).toBe(true);
  const shapes = await waitFor(
    async () => {
      const state = await page
        .locator(PICTURE)
        .first()
        .evaluate((el: HTMLImageElement) => {
          const tile = (el.getRootNode() as ShadowRoot).host.getBoundingClientRect();
          return { box: tile.height / tile.width, scan: el.naturalHeight / el.naturalWidth };
        });
      // The box is laid out again once the image's size is read: wait for that.
      return state.scan < 1 && Math.abs(state.box - state.scan) < 0.08 * state.scan ? state : null;
    },
    "the picture box in the scan's landscape shape",
    20_000,
  );
  expect(shapes.box).toBeLessThan(1);
  expect(errors).toEqual([]);
});
