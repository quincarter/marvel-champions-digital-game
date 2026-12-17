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
 * What the screen shows around the bottom-most hand card (`snapshotPixel`, in game units): the hand slot's own top-left
 * corner (its frame sits 3 px outside the scan), the table just above the slot, and the card's middle. Read off what the
 * Board scene drew, frame and all, not off the texture alone.
 */
const handCardPixels = (page: Page): Promise<{ corner: number[]; above: number[]; middle: number[] } | null> =>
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
          scene: { getScene(key: string): { children: { list: Drawn[] } } | null };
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
    walk(game.scene.getScene("Board")?.children.list ?? []);
    // The hand is the bottom row: the scan lowest on the table, portrait like a card.
    const card = found
      .filter((item) => item.getBounds().height > item.getBounds().width)
      .sort((a, b) => b.getBounds().y - a.getBounds().y || a.getBounds().x - b.getBounds().x)[0];
    if (!card) return null;
    const bounds = card.getBounds();
    const at = (x: number, y: number): Promise<number[]> =>
      new Promise((done) =>
        game.renderer.snapshotPixel(Math.floor(x), Math.floor(y), (c) => done([c.red, c.green, c.blue])),
      );
    const slot = { x: bounds.x - 3, y: bounds.y - 3 };
    return {
      corner: await at(slot.x, slot.y),
      above: await at(bounds.centerX, slot.y - 3),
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

test("a rounded hand card is rounded frame and all: the table shows past its corner", async ({ page }) => {
  await openApp(page, "screen=board&seed=79874", { landing: "Board" });
  await expect.poll(() => handCardPixels(page), { timeout: 30000 }).not.toBeNull();
  await settle(page);
  const rounded = (await handCardPixels(page))!;
  // Past the cut corner is whatever is behind the card, as just above it, not a square frame.
  expect(near(rounded.corner, rounded.above), JSON.stringify(rounded)).toBe(true);

  await page.evaluate(() => {
    const saved = JSON.parse(localStorage.getItem("mc-settings") ?? "{}") as Record<string, unknown>;
    localStorage.setItem("mc-settings", JSON.stringify({ ...saved, version: 1, cardCorners: "square" }));
  });
  await openApp(page, "screen=board&seed=79874", { landing: "Board" });
  await expect.poll(() => handCardPixels(page), { timeout: 30000 }).not.toBeNull();
  await settle(page);
  const square = (await handCardPixels(page))!;
  // Square, the frame fills the corner; the card's middle is the same either way.
  expect(near(square.corner, square.above), JSON.stringify(square)).toBe(false);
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
