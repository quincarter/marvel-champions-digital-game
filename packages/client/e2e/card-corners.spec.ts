import { expect, test, type Page } from "@playwright/test";
import { settle, trackPageErrors } from "./helpers.js";
import { openApp } from "./wave6-helpers-b.js";

/**
 * Card corners (Settings ▸ Cards ▸ Card corners, a Discord request): every card rounded like a printed card (the default),
 * or square, as the scans come. The table's scans are cut when they are decoded (`art/card-corners.ts`), so the
 * corners are read off the decoded textures; the HTML pages (Inspect) round theirs with a clip.
 */

/** A card scan's texture on the table: its key and the alpha of its top-left pixel and of its middle. */
interface ScanAlpha {
  readonly key: string;
  readonly corner: number;
  readonly middle: number;
}

/** The Core Set scans the table holds (`art:` keys under bundles/cards), with their corner and middle alpha. */
const scanAlphas = (page: Page): Promise<ScanAlpha[]> =>
  page.evaluate(() => {
    type Source = CanvasImageSource & { width: number; height: number };
    const game = (
      window as unknown as {
        __mcGame: {
          textures: { getTextureKeys(): string[]; get(key: string): { getSourceImage(): Source } };
        };
      }
    ).__mcGame;
    return game.textures
      .getTextureKeys()
      .filter((key) => key.startsWith("art:") && key.includes("bundles") && /\/01\d{3}/.test(key))
      .map((key) => {
        const source = game.textures.get(key).getSourceImage();
        const copy = document.createElement("canvas");
        copy.width = source.width;
        copy.height = source.height;
        const context = copy.getContext("2d")!;
        context.drawImage(source, 0, 0);
        const alphaAt = (x: number, y: number): number => context.getImageData(x, y, 1, 1).data[3]!;
        return { key, corner: alphaAt(0, 0), middle: alphaAt(source.width >> 1, source.height >> 1) };
      });
  });

/**
 * What the screen shows around the first mulligan card (`snapshotPixel`, in game units): the pixels on the diagonal out
 * from its scan's top-left corner (through the gap and the card frame), the sheet just above the card, and the card's
 * middle. Read off what the mulligan sheet drew, frame and all, not off the texture alone.
 */
const mulliganCardPixels = (page: Page): Promise<{ diagonal: number[][]; above: number[]; middle: number[] } | null> =>
  page.evaluate(async () => {
    interface Drawn {
      type: string;
      visible: boolean;
      list?: Drawn[];
      texture?: { key: string };
      getBounds(): { x: number; y: number; width: number; height: number; centerX: number; centerY: number };
    }
    type Color = { red: number; green: number; blue: number };
    const game = (
      window as unknown as {
        __mcGame: {
          scene: {
            getScenes(active: boolean): { sys: { settings: { key: string } }; children: { list: Drawn[] } }[];
          };
          renderer: { snapshotPixel(x: number, y: number, done: (color: Color) => void): void };
        };
      }
    ).__mcGame;
    const found: Drawn[] = [];
    const walk = (list: Drawn[]): void => {
      for (const item of list) {
        if (item.list) walk(item.list);
        else if (item.type === "Image" && item.visible && /^art:.*\/01\d{3}/.test(item.texture?.key ?? ""))
          found.push(item);
      }
    };
    // The mulligan sheet is drawn over the Board, by a scene of its own.
    for (const scene of game.scene.getScenes(true)) if (scene.sys.settings.key !== "Board") walk(scene.children.list);
    const card = found
      .filter((item) => item.getBounds().height > item.getBounds().width)
      .sort((a, b) => a.getBounds().x - b.getBounds().x)[0];
    if (!card) return null;
    const bounds = card.getBounds();
    const at = (x: number, y: number): Promise<number[]> =>
      new Promise((done) =>
        game.renderer.snapshotPixel(Math.floor(x), Math.floor(y), (c) => done([c.red, c.green, c.blue])),
      );
    const diagonal: number[][] = [];
    for (let d = 1; d <= 12; d++) diagonal.push(await at(bounds.x - d, bounds.y - d));
    return {
      diagonal,
      above: await at(bounds.centerX, bounds.y - 16),
      middle: await at(bounds.centerX, bounds.centerY),
    };
  });

/** Whether two colors are the same within a few steps a channel (blending at an edge). */
const near = (a: number[], b: number[]): boolean => a.every((value, i) => Math.abs(value - b[i]!) <= 12);

const storedCorners = (page: Page): Promise<string | undefined> =>
  page.evaluate(() => {
    const raw = localStorage.getItem("mc-settings");
    return raw ? (JSON.parse(raw) as { cardCorners?: string }).cardCorners : undefined;
  });

test("a new player's cards have rounded corners, on the table and in Inspect", async ({ page }) => {
  await openApp(page, "screen=inspect", { landing: "Board" });
  await expect.poll(async () => (await scanAlphas(page)).length, { timeout: 30000 }).toBeGreaterThan(0);
  await settle(page);
  for (const scan of await scanAlphas(page)) expect(scan, scan.key).toMatchObject({ corner: 0, middle: 255 });

  const scan = page.locator("#mc-ui mc-picture-tile[corners] img.cut").first();
  await expect(scan).toBeVisible({ timeout: 30000 });
  await expect.poll(() => scan.evaluate((img) => getComputedStyle(img).clipPath)).toMatch(/round [1-9]/);
});

test("saved square corners keep the scans as they come", async ({ page }) => {
  await page.addInitScript(() =>
    localStorage.setItem("mc-settings", JSON.stringify({ version: 1, cardCorners: "square" })),
  );
  await openApp(page, "screen=board&seed=79874", { landing: "Board" });
  await expect.poll(async () => (await scanAlphas(page)).length, { timeout: 30000 }).toBeGreaterThan(0);
  await settle(page);
  // The Core Set scans are square to their edges.
  for (const scan of await scanAlphas(page)) expect(scan, scan.key).toMatchObject({ corner: 255, middle: 255 });
});

test("a rounded card is rounded frame and all: the sheet shows past its corner", async ({ page }) => {
  await openApp(page, "screen=board&seed=79874", { landing: "Board" });
  await expect.poll(() => mulliganCardPixels(page), { timeout: 30000 }).not.toBeNull();
  await settle(page);
  const rounded = (await mulliganCardPixels(page))!;

  await page.evaluate(() => {
    const saved = JSON.parse(localStorage.getItem("mc-settings") ?? "{}") as Record<string, unknown>;
    localStorage.setItem("mc-settings", JSON.stringify({ ...saved, version: 1, cardCorners: "square" }));
  });
  await openApp(page, "screen=board&seed=79874", { landing: "Board" });
  await expect.poll(() => mulliganCardPixels(page), { timeout: 30000 }).not.toBeNull();
  await settle(page);
  const square = (await mulliganCardPixels(page))!;

  // Out along the diagonal from the scan's corner, the frame ends where the sheet begins. A square frame reaches out to
  // its own square corner; a rounded one curves in, so the sheet starts closer to the card.
  const frameReach = (pixels: { diagonal: number[][]; above: number[] }): number =>
    pixels.diagonal.findLastIndex((color) => !near(color, pixels.above));
  const report = JSON.stringify({ square, rounded });
  expect(frameReach(square), report).toBeGreaterThanOrEqual(0);
  expect(frameReach(rounded), report).toBeLessThan(frameReach(square));
  expect(square.middle).toEqual(rounded.middle);
});

test("picking Square in Settings saves it and redraws the table's cards behind with square corners", async ({
  page,
}, info) => {
  const errors = trackPageErrors(page);
  await openApp(page, "screen=settings", { landing: "SettingsOverlay" });
  await expect.poll(async () => (await scanAlphas(page)).length, { timeout: 30000 }).toBeGreaterThan(0);
  const before = await scanAlphas(page);
  expect(before.every((scan) => scan.corner === 0)).toBe(true);

  const settings = page.locator('#mc-ui [data-scene="SettingsOverlay"] mc-settings-page');
  await expect(settings).toBeVisible();
  await settings.getByText("Cards", { exact: true }).first().click();
  const option = settings.locator('[data-stop="row:card-corners:square"]');
  await option.evaluate((element) => element.scrollIntoView({ block: "center" }));
  await expect(option).toBeVisible();
  const box = (await option.boundingBox())!;
  if (info.project.name === "phone") await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
  else await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);

  await expect.poll(() => storedCorners(page), { timeout: 5000 }).toBe("square");
  // The same cards come back square, once their scans are decoded again.
  const shown = new Set(before.map((scan) => scan.key));
  await expect
    .poll(
      async () => {
        const after = (await scanAlphas(page)).filter((scan) => shown.has(scan.key));
        return after.length > 0 && after.every((scan) => scan.corner === 255 && scan.middle === 255);
      },
      { timeout: 30000 },
    )
    .toBe(true);
  expect(errors).toEqual([]);
});
